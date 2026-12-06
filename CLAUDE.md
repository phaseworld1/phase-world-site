# Notes for editing this site

- The live site is `index.html` only, served by GitHub Pages from `main` (root) at https://phaseworld.co. Every push to `main` goes live. No build step. Keep the `CNAME` and `.nojekyll` files.
- The wordmark is embedded as a base64 PNG in the header `<img>`; source files are in `brand/`.
- The 3D visual is a raw WebGL fragment shader (`<script id="fs">`), no libraries. The loop is 18s (`LOOP_SECONDS`) and all motion uses integer multiples of `uTheta` so it loops seamlessly.
- Palette lives in CSS variables in `:root`. Red accent is used only for the status dot, the COMING SOON strobe and a faint reflection — keep it sparse.
- The COMING SOON strobe must stay under 3 flashes per second (photosensitivity).
- Links: Instagram https://www.instagram.com/phase.world · Contact mailto:contact@phaseworld.co
- Test any change at desktop and 390px mobile widths; there must be no horizontal overflow and the footer must not overlap the headline.
