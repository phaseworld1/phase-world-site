# PHASE.WORLD — notes for editing (branch `dev`)

## Branches & deployment — read first
- `main` = the LIVE Coming Soon page at https://phaseworld.co (GitHub Pages, root of `main`). Do not touch it.
- `dev` = the full website (Astro). Never merge `dev` into `main`, change Pages settings, or touch DNS without Kiro's explicit approval.
- `netlify.toml` on `dev` cancels every Netlify build from this branch.
- Review builds: `npm run preview:build` → `dist-preview/`, published privately as a claude.ai artifact. The artifact host serves files under a sub-path, so the preview build uses relative paths (scripts/relativize-preview.py), no client router (cross-document view transitions instead), and renames `_` files.

## Structure
- `src/data/*.json` — site copy, nav, contact, capabilities, categories, artists, clients, partners, team.
- `src/content/projects/*.json` — one file per project. `type` (photography | multicam | aftermovie | commercial) decides the project page layout; `placeholder: true` shows a Placeholder tag.
- `src/content.config.ts` — schemas for every collection (ready for a Git-based CMS such as Sveltia/Decap).
- `src/scripts/hero-gl.js` — the Coming Soon WebGL sculpture, reused as the Home hero. 18s loop; all motion uses integer multiples of `uTheta`.
- `src/scripts/motion.js` — loader, reveals, lazy video, header, menu, hero lifecycle (runs on every Astro page load).
- `src/lib/url.js` — `href()` for every internal link (pretty URLs on the domain, .html in preview).
- `public/media/ph/` — generated placeholder stills/loops. Replace with real media later.
- `coming-soon/index.html` — copy of the live Coming Soon page.

## Recruitment (Join the Team)
- `/join/` form, `/team-admin/` owner dashboard (noindex). Backend: Supabase (see `supabase/README.md`).
- Options and copy: `src/data/recruitment.json` → synced into `supabase/functions/_shared/options.json` by `npm run sync:recruit` (also runs on build). Redeploy the function after changing options.
- Public keys in `src/data/services.json`; secrets only as Supabase function secrets. Empty keys = form and dashboard show "not connected".

## Colour identities
- `src/data/themes.json`: `phase` (own palette, option B) and `recap` (recap.festival palette). Active: `site.json → theme`, or `THEME=recap` at build.
- Quotation language: corner-mark `.box` / `.box--hot`, coloured full stop via `Title.astro`, per-page airbrush `.glow`, `CameraPlan.astro` (project `cameraPlan`), `DayGrid.astro` (project `schedule`). Hero reflection/glow colours come from the theme.
- Option (a) — each project page in its client's colours — is on hold.

## Rules
- Palette: #050505, white, muted grey, deep red only as a signal (active nav dot, live indicator, errors, approach arrows).
- Never invent client, artist or partner names. Empty lists render labelled placeholder slots.
- Contact form posts to `site.json → contact.formEndpoint` (FormSubmit, needs one-time activation from the inbox).
- Test desktop and 390px: no horizontal overflow; respect prefers-reduced-motion.

## Backlog — waiting for Kiro's confirmation
- **Client Portal** (proposed 2026-12-11, on hold until Kiro confirms): private per-client page
  (unguessable revocable link, optional code) showing project status, quotation (line items,
  auto number PW-YYYY-NNN, PDF, Accept button) and delivery links (Drive, WeTransfer, Frame.io,
  Vimeo). Owner side in the same Supabase-backed "Studio" dashboard as recruitment.
  Open questions: currency (EGP/USD/both), VAT 14%?, quote language (EN/AR), link-only or link + code.
- **Private staging** of `dev` on Netlify (team-login only) to try /admin before launch — offered, not confirmed.
