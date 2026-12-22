// What a project delivered, read from its content: used by the Work page's type filter.
export const SERVICE_LABELS = { multicam: 'Multicam', aftermovie: 'Aftermovie', photography: 'Photography' };
export function services(d) {
  const out = [];
  if (d.angles?.length) out.push('multicam');
  if (d.films?.length && (d.type === 'aftermovie' || /aftermovie/i.test(d.production?.type || ''))) out.push('aftermovie');
  if (d.gallery?.length || d.galleries?.some((g) => g.items?.length)) out.push('photography');
  return out;
}
