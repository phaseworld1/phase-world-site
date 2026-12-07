// Split a sentence into lines of n words, for line-by-line reveals.
export function chunk(text, n = 3) {
  const w = text.split(/\s+/); const out = [];
  for (let i = 0; i < w.length; i += n) out.push(w.slice(i, i + n).join(' '));
  return out;
}
