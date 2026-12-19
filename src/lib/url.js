// Every internal link goes through href() so the same pages work on the
// real domain (/work/) and in the private preview build (/work.html).
const PREVIEW = import.meta.env.PREVIEW;
export function href(path = '/') {
  const clean = path.replace(/\/+$/, '');
  if (!clean) return PREVIEW ? '/index.html' : '/';
  return PREVIEW ? `${clean}.html` : `${clean}/`;
}
import site from '../data/site.json';
// Videos live on Cloudflare R2 (site.mediaBase). The private preview artifact can only play its own
// files, so the preview build points them back to /media/… and ships local copies (scripts/preview-media.sh).
export const media = (src = '') =>
  PREVIEW && site.mediaBase && src.startsWith(site.mediaBase) ? '/media' + src.slice(site.mediaBase.length) : src;
