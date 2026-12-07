// PHASE.WORLD — submit-application
// Receives the Join the Team form, validates everything server-side, stores the
// CV in the private `cvs` bucket, saves the application and sends two emails.
//
// Secrets (supabase secrets set …):
//   RESEND_API_KEY     Resend key (emails are skipped if missing)
//   FROM_EMAIL         e.g. "PHASE.WORLD <team@phaseworld.co>" (domain verified in Resend)
//   NOTIFY_EMAIL       contact@phaseworld.co
//   ADMIN_URL          https://phaseworld.co/team-admin/
//   TURNSTILE_SECRET   Cloudflare Turnstile secret (check skipped if missing)
//   ALLOWED_ORIGINS    comma list, e.g. https://phaseworld.co,http://localhost:4321
//   IP_SALT            random string used to hash IPs for rate limiting
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import options from '../_shared/options.json' with { type: 'json' };

const env = (k: string) => Deno.env.get(k) ?? '';
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const allowed = env('ALLOWED_ORIGINS').split(',').map((s) => s.trim()).filter(Boolean);
const MAX_PER_HOUR = 5;
const CV_MAX = (options.cvMaxMB ?? 5) * 1024 * 1024;

function cors(origin: string | null) {
  const ok = origin && (allowed.length === 0 || allowed.includes(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : allowed[0] ?? '',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
const reply = (h: Record<string, string>, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } });

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const clean = (v: FormDataEntryValue | null, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sendEmail(to: string, subject: string, html: string, replyTo?: string) {
  if (!env('RESEND_API_KEY') || !env('FROM_EMAIL')) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('FROM_EMAIL'), to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) console.error('email failed', res.status, await res.text());
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get('origin'));
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  if (req.method !== 'POST') return reply(h, 405, { ok: false, error: 'Method not allowed.' });
  const origin = req.headers.get('origin');
  if (allowed.length && (!origin || !allowed.includes(origin))) return reply(h, 403, { ok: false, error: 'Not allowed.' });
  if (Number(req.headers.get('content-length') ?? 0) > CV_MAX + 200_000) {
    return reply(h, 413, { ok: false, error: `Your CV is too large. The limit is ${options.cvMaxMB} MB.`, field: 'cv' });
  }

  // ---- rate limit (hashed IP, last hour) ----
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const ipHash = await sha256(env('IP_SALT') + ip);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from('submission_log').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', since);
  if ((count ?? 0) >= MAX_PER_HOUR) return reply(h, 429, { ok: false, error: 'Too many submissions. Please try again later.' });

  let form: FormData;
  try { form = await req.formData(); } catch { return reply(h, 400, { ok: false, error: 'Invalid submission.' }); }

  // honeypot: pretend success, store nothing
  if (clean(form.get('company_website'), 200)) return reply(h, 200, { ok: true });

  // ---- spam protection ----
  if (env('TURNSTILE_SECRET')) {
    const token = clean(form.get('cf-turnstile-response'), 4000);
    const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: env('TURNSTILE_SECRET'), response: token, remoteip: ip }),
    }).then((r) => r.json()).catch(() => ({ success: false }));
    if (!v.success) return reply(h, 400, { ok: false, error: 'Please complete the verification and try again.' });
  }

  // ---- validation ----
  const f = {
    first_name: clean(form.get('first_name'), 80),
    last_name: clean(form.get('last_name'), 80),
    phone: clean(form.get('phone'), 24),
    email: clean(form.get('email'), 160).toLowerCase(),
    location: clean(form.get('location'), 120),
    job_title: clean(form.get('job_title'), 80),
    experience: clean(form.get('experience'), 80),
    categories: form.getAll('categories').map((c) => clean(c, 80)),
    equipment: clean(form.get('equipment'), 2000),
    portfolio_url: clean(form.get('portfolio_url'), 300),
    work_preference: clean(form.get('work_preference'), 80),
    availability: clean(form.get('availability'), 80),
    about: clean(form.get('about'), 1500),
    consent: clean(form.get('consent'), 10) === 'yes',
  };
  const bad = (field: string, error: string) => reply(h, 422, { ok: false, field, error });
  if (!f.first_name) return bad('first_name', 'Please enter your first name.');
  if (!f.last_name) return bad('last_name', 'Please enter your last name.');
  if (!/^\+?[0-9\s\-().]{7,20}$/.test(f.phone)) return bad('phone', 'Please enter a valid phone number.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) return bad('email', 'Please enter a valid email address.');
  if (!options.jobTitles.includes(f.job_title)) return bad('job_title', 'Please choose a position.');
  if (!options.experienceLevels.includes(f.experience)) return bad('experience', 'Please choose your experience level.');
  if (!f.categories.length || !f.categories.every((c) => options.categories.includes(c))) return bad('categories', 'Please select at least one category.');
  try {
    const u = new URL(f.portfolio_url);
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.')) throw 0;
  } catch { return bad('portfolio_url', 'Please enter a valid portfolio or Instagram link.'); }
  if (f.work_preference && !options.workPreferences.includes(f.work_preference)) return bad('work_preference', 'Invalid work preference.');
  if (f.availability && !options.availability.includes(f.availability)) return bad('availability', 'Invalid availability.');
  if (!f.consent) return bad('consent', 'Please confirm the privacy consent.');

  // ---- duplicate guard: same email + position within 24h ----
  const day = new Date(Date.now() - 86400_000).toISOString();
  const { count: dupes } = await db.from('applications').select('id', { count: 'exact', head: true })
    .eq('email', f.email).eq('job_title', f.job_title).gte('created_at', day);
  if ((dupes ?? 0) > 0) return reply(h, 409, { ok: false, error: 'We already received your application for this position. Thank you!' });

  // ---- CV (optional, PDF only) ----
  let cvPath: string | null = null;
  const cv = form.get('cv');
  if (cv instanceof File && cv.size > 0) {
    if (cv.size > CV_MAX) return bad('cv', `Your CV is too large. The limit is ${options.cvMaxMB} MB.`);
    const bytes = new Uint8Array(await cv.arrayBuffer());
    const magic = new TextDecoder().decode(bytes.slice(0, 5));
    if (magic !== '%PDF-') return bad('cv', 'The CV must be a PDF file.');
    cvPath = `${new Date().getFullYear()}/${crypto.randomUUID()}.pdf`;
    const up = await db.storage.from('cvs').upload(cvPath, bytes, { contentType: 'application/pdf', upsert: false });
    if (up.error) { console.error(up.error); return reply(h, 500, { ok: false, error: 'Your CV could not be uploaded. Please try again.' }); }
  }

  // ---- save ----
  const { data, error } = await db.from('applications').insert({ ...f, location: f.location || null, equipment: f.equipment || null,
    work_preference: f.work_preference || null, availability: f.availability || null, about: f.about || null, cv_path: cvPath })
    .select('id, created_at').single();
  if (error) {
    console.error(error);
    if (cvPath) await db.storage.from('cvs').remove([cvPath]);
    return reply(h, 500, { ok: false, error: 'Your application could not be saved. Please try again.' });
  }
  await db.from('submission_log').insert({ ip_hash: ipHash });

  // ---- emails (failures never fail the submission) ----
  const name = `${f.first_name} ${f.last_name}`;
  const when = new Date(data.created_at).toUTCString();
  const link = `${env('ADMIN_URL')}#app=${data.id}`;
  const wrap = (body: string) => `<div style="font-family:Helvetica,Arial,sans-serif;background:#050505;color:#fff;padding:32px;line-height:1.6">${body}<p style="color:#888;font-size:12px;margin-top:32px">PHASE.WORLD</p></div>`;
  await Promise.allSettled([
    env('NOTIFY_EMAIL') && sendEmail(env('NOTIFY_EMAIL'), `New application — ${f.job_title}`, wrap(
      `<h2 style="margin:0 0 16px">New application</h2>
       <p><b>${esc(name)}</b><br>${esc(f.job_title)} · ${esc(f.experience)}<br><span style="color:#888">${esc(when)}</span></p>
       <p><a href="${esc(link)}" style="color:#fff">Open in the recruitment dashboard →</a></p>`)),
    sendEmail(f.email, 'Application received — PHASE.WORLD', wrap(
      `<h2 style="margin:0 0 16px">Application received.</h2>
       <p>Hi ${esc(f.first_name)},</p>
       <p>Thank you for your interest in joining PHASE.WORLD. We’ve received your application for <b>${esc(f.job_title)}</b> and will be in touch if there’s a suitable opportunity.</p>`),
      env('NOTIFY_EMAIL') || undefined),
  ]);

  return reply(h, 200, { ok: true });
});
