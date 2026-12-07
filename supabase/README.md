# Recruitment backend — setup

The Join the Team form and the `/team-admin/` dashboard run on **Supabase**
(Postgres + private Storage + Auth + one Edge Function) and **Resend** (email).
Until the steps below are done, the form and dashboard say "not connected".

## 1. Supabase project
1. Create a project at supabase.com (region: EU Central is closest to Cairo).
2. SQL editor → run `migrations/0001_recruitment.sql`.
   Creates the `applications` table, the private `cvs` bucket and the
   row-level-security rules (only admins can read, update or delete).
3. Authentication → Providers → Email: keep enabled, **disable sign-ups**.
4. Authentication → Users → add the owner user (email + strong password).
5. SQL editor: `insert into public.admins (user_id) select id from auth.users where email = 'OWNER_EMAIL';`

## 2. Edge Function
```bash
npm run sync:recruit                      # copies form options to the function
npx supabase login
npx supabase link --project-ref <ref>
npx supabase secrets set \
  RESEND_API_KEY=… FROM_EMAIL="PHASE.WORLD <team@phaseworld.co>" \
  NOTIFY_EMAIL=contact@phaseworld.co ADMIN_URL=https://phaseworld.co/team-admin/ \
  ALLOWED_ORIGINS=https://phaseworld.co IP_SALT=$(openssl rand -hex 16) \
  TURNSTILE_SECRET=…                      # optional but recommended
npx supabase functions deploy submit-application
```

## 3. Site config (public values only)
`src/data/services.json` → `supabaseUrl`, `supabaseAnonKey` (the public anon /
publishable key — never the service-role key), `turnstileSiteKey`.

## 4. Email (Resend)
Verify `phaseworld.co` in Resend. It gives DNS records to **add** at Spaceship
(SPF/DKIM on a `send` sub-domain). They do not replace the Spacemail MX records.
Needs Kiro's approval before touching DNS.

## Security notes
- Applications are inserted only by the Edge Function (service role); the
  public key cannot read or write the table.
- CVs live in a private bucket; the dashboard opens them with 60-second signed links.
- Server-side: field validation, PDF magic-byte check, 5 MB limit, honeypot,
  optional Turnstile, 5 submissions / hour / hashed IP, 24 h duplicate guard.
- Emails contain no CV and no contact details beyond name, role, level and date.
