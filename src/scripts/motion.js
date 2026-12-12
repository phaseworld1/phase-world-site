// Site-wide motion: loader, reveals, lazy video, header state, mobile menu,
// active nav, and the 3D hero. Re-runs on every Astro page navigation.
import { initHero } from './hero-gl.js';
import { initAmbient } from './ambient.js';

let cleanups = [];
const onCleanup = (fn) => cleanups.push(fn);

function loader() {
  const el = document.querySelector('[data-loader]');
  if (!el || document.documentElement.classList.contains('no-loader')) return;
  const done = () => {
    el.classList.add('is-done');
    try { sessionStorage.setItem('pw-intro', '1'); } catch (e) {}
    setTimeout(() => document.documentElement.classList.add('no-loader'), 1000);
  };
  const minTime = new Promise((r) => setTimeout(r, 1300));
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
  Promise.all([minTime, loaded]).then(done);
}

function reveals() {
  const els = document.querySelectorAll('[data-reveal]:not(.is-in)');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach((el) => io.observe(el));
  onCleanup(() => io.disconnect());
}

function lazyVideos() {
  const vids = document.querySelectorAll('video[data-autoplay]');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        v.play().catch(() => {});
      } else v.pause();
    }
  }, { rootMargin: '200px 0px' });
  vids.forEach((v) => io.observe(v));
  onCleanup(() => io.disconnect());
}

function header() {
  const h = document.querySelector('[data-header]');
  if (!h) return;
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    h.classList.toggle('is-scrolled', y > 40);
    h.classList.toggle('is-hidden', y > 400 && y > lastY && !document.documentElement.classList.contains('menu-open'));
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  onCleanup(() => removeEventListener('scroll', onScroll));

  // active link
  const path = document.querySelector('main')?.dataset.page || '/';
  h.querySelectorAll('[data-nav]').forEach((a) => {
    const p = a.dataset.nav;
    const on = p === '/' ? path === '/' : path === p || path.startsWith(p + '/');
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

function menu() {
  const root = document.documentElement;
  const btn = document.querySelector('[data-menu-toggle]');
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = '1';
  btn.addEventListener('click', () => {
    const open = !root.classList.contains('menu-open');
    root.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { root.classList.remove('menu-open'); btn.setAttribute('aria-expanded', 'false'); } });
}

function hero() {
  const root = document.querySelector('[data-hero]');
  if (!root) return;
  const destroy = initHero(root);
  onCleanup(destroy);
}

document.addEventListener('astro:page-load', () => {
  const amb = document.querySelector('[data-ambient]');
  if (amb && !amb.dataset.on) { amb.dataset.on = '1'; initAmbient(amb); }
  loader(); reveals(); lazyVideos(); header(); menu(); hero();
});
document.addEventListener('astro:before-swap', () => {
  document.documentElement.classList.remove('menu-open');
  cleanups.forEach((fn) => { try { fn(); } catch (e) {} });
  cleanups = [];
});
// <html> attributes are replaced on navigation; keep the loader switched off.
document.addEventListener('astro:after-swap', () => document.documentElement.classList.add('no-loader'));

// Private preview build has no client router (its host serves files under a
// sub-path); fire the same lifecycle event once the page has loaded.
if (import.meta.env.PREVIEW) addEventListener('load', () => document.dispatchEvent(new Event('astro:page-load')), { once: true });

// Page glow: each page gets its own airbrush colour and corner.
function glow() {
  const g = document.querySelector('[data-glow]');
  const i = document.querySelector('main')?.dataset.glowI ?? '0';
  if (g) g.dataset.i = i;
}
document.addEventListener('astro:page-load', glow);
