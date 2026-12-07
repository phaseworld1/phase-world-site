// Ambient background for every page: a faint dot field that a slow band of
// light passes through, a few drifting motes, and a rare hairline scan.
// Very low contrast on purpose — it should be felt more than seen.
export function initAmbient(canvas) {
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GAP = 34;
  let w = 0, h = 0, dpr = 1, cols = 0, rows = 0, motes = [], raf = 0, last = 0, t0 = performance.now();
  let scroll = 0;

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / GAP) + 1; rows = Math.ceil(h / GAP) + 2;
    const n = Math.round(Math.min(46, (w * h) / 30000));
    motes = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, z: Math.random(),
      vx: (Math.random() - 0.5) * 4, vy: -(2 + Math.random() * 6), ph: Math.random() * 6.28,
    }));
  }

  function draw(now) {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, w, h);
    // dot field, offset by scroll so it feels attached to the page
    const off = -(scroll * 0.15) % GAP;
    // a soft band of light drifting diagonally across the field
    const bx = (Math.sin(t * 0.05) * 0.5 + 0.5) * (w + h) - h * 0.5;
    for (let r = 0; r < rows; r++) {
      const y = r * GAP + off;
      for (let c = 0; c < cols; c++) {
        const x = c * GAP;
        const d = (x + y * 0.6 - bx) / 260;
        const band = Math.exp(-d * d);
        const shimmer = 0.5 + 0.5 * Math.sin(t * 0.6 + c * 0.7 + r * 1.3);
        const a = 0.075 + band * 0.22 * shimmer;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
      }
    }
    // drifting motes
    for (const m of motes) {
      m.x += m.vx * 0.016; m.y += m.vy * 0.016;
      if (m.y < -5) { m.y = h + 5; m.x = Math.random() * w; }
      if (m.x < -5) m.x = w + 5; else if (m.x > w + 5) m.x = -5;
      const a = (0.12 + 0.3 * m.z) * (0.6 + 0.4 * Math.sin(t * 1.1 + m.ph));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(m.x, m.y, 0.5 + m.z * 0.9, 0, 6.283); ctx.fill();
    }
    // a hairline that crosses the screen roughly every 14 seconds
    const cycle = (t % 14) / 14;
    if (cycle < 0.35) {
      const p = cycle / 0.35, y = p * h;
      const g = ctx.createLinearGradient(0, 0, w, 0);
      const a = Math.sin(p * Math.PI) * 0.12;
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, y, w, 1);
    }
  }

  function frame(now) {
    // ~30 fps is plenty for this, and halves the cost
    if (now - last > 32) { last = now; draw(now); }
    raf = requestAnimationFrame(frame);
  }
  const onScroll = () => { scroll = scrollY; if (reduce) draw(t0); };
  const start = () => { cancelAnimationFrame(raf); if (document.hidden) return; if (reduce) draw(t0); else raf = requestAnimationFrame(frame); };
  addEventListener('resize', () => { size(); start(); });
  addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', start);
  size(); start();
  canvas.classList.add('is-on');
}
