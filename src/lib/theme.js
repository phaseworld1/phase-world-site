import themes from '../data/themes.json';
import site from '../data/site.json';
// Active colour identity: THEME env at build time wins, else site.json → theme.
export const themeName = import.meta.env.THEME || site.theme || 'phase';
export const theme = themes[themeName] ?? themes.phase;
export const themeCss = () => {
  const t = theme;
  const vars = {
    '--accent': t.accent, '--accent-hot': t.accent, '--accent-deep': t.accentDeep,
    '--grad': `linear-gradient(90deg, ${t.grad.join(', ')})`,
    ...Object.fromEntries(t.glows.map((g, i) => [`--glow-${i + 1}`, g])),
  };
  return `:root{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';')}}`;
};
