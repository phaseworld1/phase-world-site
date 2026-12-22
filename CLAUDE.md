# PHASE.WORLD — notes for editing (branch `dev`)

## Branches & deployment — read first
- `main` = the LIVE Coming Soon page at https://phaseworld.co (GitHub Pages, root of `main`). Do not touch it.
- `dev` = the full website (Astro). Never merge `dev` into `main`, change Pages settings, or touch DNS without Kiro's explicit approval.
- `netlify.toml` on `dev` cancels every Netlify build from this branch.
- Review builds: `npm run preview:build` → `dist-preview/`, published privately as a claude.ai artifact. The artifact host serves files under a sub-path, so the preview build uses relative paths (scripts/relativize-preview.py), no client router (cross-document view transitions instead), and renames `_` files.
  When republishing, always include every file in `dist-preview/assets/` (page scripts get new hashed names too), not only HTML/CSS.

## Structure
- `src/data/*.json` — site copy, nav, contact, capabilities, categories, artists, clients, partners, team.
- `src/content/projects/*.json` — one file per project. `type` (photography | multicam | aftermovie | commercial) decides the project page layout; `placeholder: true` shows a Placeholder tag.
- `src/content.config.ts` — schemas for every collection (ready for a Git-based CMS such as Sveltia/Decap).
- `src/scripts/hero-gl.js` — the Coming Soon WebGL sculpture, reused as the Home hero. 18s loop; all motion uses integer multiples of `uTheta`.
- `src/scripts/motion.js` — loader, reveals, lazy video, header, menu, hero lifecycle (runs on every Astro page load).
- `src/lib/url.js` — `href()` for every internal link (pretty URLs on the domain, .html in preview).
- `public/media/ph/` — generated placeholder stills/loops. Replace with real media later.
- **Project videos live on Cloudflare R2** (bucket `phaseworld-media`), not in the repo. Base URL in `site.json → mediaBase`
  (currently the r2.dev dev URL; before launch move to a custom domain such as media.phaseworld.co — needs DNS on Cloudflare, ask Kiro first).
  Keys mirror the old paths: `projects/<slug>/multicam/part-NN.mp4`. Posters/photos stay in `public/media/projects/`.
  Upload: Claude uploads to R2 itself from the device shell with boto3 (script copy at `Phaseworld.co/.r2-upload.py`; keys in `Phaseworld.co/r2-credentials.txt`, bucket-scoped Object Read & Write — never print or commit them). Usage: `python3 r2.py put "<PROJECT>/R2 upload/projects" projects` (skips same-size files), then verify sizes. Never delete on R2 without asking Kiro.
  Encode: libx264 veryfast CRF 22, maxrate 6M, AAC 160k, +faststart, keep source resolution.
  The preview artifact can't load remote media: `media()` in src/lib/url.js maps mediaBase → /media in PREVIEW builds and
  scripts/preview-media.sh copies local copies from `.media-cache/` (git-ignored). Artifact cap 256 MiB total, so preview videos
  are uploaded to the artifact's asset store instead (upload_asset, 1 GiB) and listed in `src/data/preview-assets.json`
  (/media/… path → /_blob/<id>); scripts/preview-assets.py points pages at them and leaves the files out. One version holds
  at most 512 files, so new projects' gallery photos go to the asset store too (also og.jpg, non-latin fonts are left out of the preview). Preview copies: 540×720, CRF 28, maxrate 700k, AAC 80k.
- `coming-soon/index.html` — copy of the live Coming Soon page.
- Share images: `python3 scripts/make-og.py` writes `public/media/projects/<slug>/og.jpg` (1200×630, from hero/cover, or `ogImage`; crop `ogFocus`) and `public/og.jpg` (default). Run it after adding a project.
- Project page extras (src/content.config.ts): `galleries` (extra carousels, sections `gallery:<id>`), single films with their own heading/note (sections `film:<n>`), `facts` (number strip), `toc` (quick index), `reels` (video grids, e.g. interviews, sections `reel:<id>`), `alsoIn` (extra Work categories), `cardWide` (force Work card wide or vertical), `homeOrder` (place on the home page). PUBG uses all of them.
- Work page filters: category row + type row (Multicam / Aftermovie / Photography, read from content in src/lib/services.js).

## Recruitment (Join the Team)
- `/join/` form, `/team-admin/` owner dashboard (noindex). Backend: Supabase (see `supabase/README.md`).
- Options and copy: `src/data/recruitment.json` → synced into `supabase/functions/_shared/options.json` by `npm run sync:recruit` (also runs on build). Redeploy the function after changing options.
- Public keys in `src/data/services.json`; secrets only as Supabase function secrets. Empty keys = form and dashboard show "not connected".

## Rules
- New multicam project: copy Black Coffee's `cameraPlan` (src/content/projects/black-coffee-cairo.json) as is; Kiro edits the differences after. Page order: Overview, Multicam, Camera plan, then the rest.
- Camera plan (every project): FOH box centred under the DJ booth; FOH cameras (position starting "FOH") side by side in the FOH centre, aimed at the booth centre. Enforced in CameraPlan.astro.
- Palette: #050505, white, muted grey, deep red only as a signal (active nav dot, live indicator, errors, approach arrows). Exception Kiro asked for: camera-plan camera colours.
- Never invent client, artist or partner names. Empty lists render labelled placeholder slots.
- Contact form posts to `site.json → contact.formEndpoint` (FormSubmit, needs one-time activation from the inbox).
- Test desktop and 390px: no horizontal overflow; respect prefers-reduced-motion.

## Before launch — Kiro's priorities (2026-12-20)
- Must work for real at the end: owner dashboard + admin account, Client Portal, Join the Team — all on the database (Supabase).
- Project texts (Overview, Scope, Official release) are written all at once after all projects are added.
- Stats strip (home, site.json → home.stats): 250+ events, 150+ DJs & artists, 40+ crew, 6+ years, numbers in white (Kiro, 22 Dec).
- Home projects: site.json → home.featured (desktop 3 columns in list order, `wide` spans 2; `m` = order on phones, no `m` = hidden on phones). No quote/testimonial section (Kiro said no).

## Backlog — waiting for Kiro's confirmation
- **Client Portal** (proposed 2026-12-11, on hold until Kiro confirms): private per-client page
  (unguessable revocable link, optional code) showing project status, quotation (line items,
  auto number PW-YYYY-NNN, PDF, Accept button) and delivery links (Drive, WeTransfer, Frame.io,
  Vimeo). Owner side in the same Supabase-backed "Studio" dashboard as recruitment.
  Open questions: currency (EGP/USD/both), VAT 14%?, quote language (EN/AR), link-only or link + code.
- **Private staging** of `dev` on Netlify (team-login only) to try /admin before launch — offered, not confirmed.
