// Every internal link goes through href() so the same pages work on the
// real domain (/work/) and in the private preview build (/work.html).
const PREVIEW = import.meta.env.PREVIEW;
export function href(path = '/') {
  const clean = path.replace(/\/+$/, '');
  if (!clean) return PREVIEW ? '/index.html' : '/';
  return PREVIEW ? `${clean}.html` : `${clean}/`;
}
export const media = (src) => src; // hook for a future CDN / image service
