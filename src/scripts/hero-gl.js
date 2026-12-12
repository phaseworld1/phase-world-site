// PHASE.WORLD hero sculpture — the same raymarched shader as the Coming Soon page.
// init(root) expects: <section data-hero> containing canvas[data-gl], canvas[data-dust], [data-hero-slot]
const LOOP_SECONDS = 18;
const FS = `precision highp float;

uniform vec2  uRes;     /* drawing-buffer size, px            */
uniform vec2  uCenter;  /* sculpture centre, px (origin bottom-left) */
uniform float uSize;    /* height of the visual slot, px      */
uniform float uTheta;   /* loop phase 0..2PI — seamless loop  */
uniform float uTime;    /* free-running seconds (grain only)  */
uniform vec2  uMouse;   /* smoothed pointer, -1..1            */
uniform float uIntro;   /* 0..1 fade from darkness            */
uniform vec3  uEnvTop, uEnvSide, uEnvLow, uKick; /* theme: reflection colours */
uniform vec3  uBgTop, uBgLow;                     /* theme: airbrush glows      */

#define PI 3.14159265

float gMorph;   /* 0 = PHASE chevron, 1 = liquid */
float gTrans;   /* peaks mid-transition          */
mat3  gRot;

mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }

/* ---- exact polygon SDF, unrolled (iq) ---- */
void edge(vec2 p, vec2 a, vec2 b, inout float d, inout float s){
  vec2 e = a - b, w = p - b;
  vec2 q = w - e*clamp(dot(w,e)/dot(e,e), 0., 1.);
  d = min(d, dot(q,q));
  bool c1 = p.y >= b.y, c2 = p.y < a.y, c3 = e.x*w.y > e.y*w.x;
  if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
}
/* right half of the PHASE chevron mark, traced from the logo */
float sdMark2D(vec2 p){
  p.x = abs(p.x);
  vec2 v0 = vec2(0.000,  0.500);
  vec2 v1 = vec2(0.096,  0.500);
  vec2 v2 = vec2(0.771, -0.500);
  vec2 v3 = vec2(0.559, -0.500);
  vec2 v4 = vec2(0.000,  0.327);
  float d = dot(p-v0, p-v0), s = 1.0;
  edge(p, v4, v0, d, s);
  edge(p, v0, v1, d, s);
  edge(p, v1, v2, d, s);
  edge(p, v2, v3, d, s);
  edge(p, v3, v4, d, s);
  return s*sqrt(d);
}
float sdMark(vec3 p){
  p /= 1.1;
  float d2 = sdMark2D(p.xy) + 0.025;
  vec2 w = vec2(d2, abs(p.z) - 0.11);
  return (min(max(w.x, w.y), 0.) + length(max(w, 0.)) - 0.025) * 1.1;
}

float sdLiquid(vec3 p){
  float t = uTheta;
  float disp = 0.075*sin(3.1*p.x + t)*sin(2.7*p.y + 2.*t)*sin(3.3*p.z - t)
             + 0.035*sin(6.0*p.y - 2.*t + 3.*p.x)
             + 0.020*sin(9.0*p.z + 3.*t + 4.*p.y);
  return length(p*vec3(0.92, 1.12, 1.0)) - 0.5 + disp;
}

float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b-a)/k, 0., 1.);
  return mix(b, a, h) - k*h*(1.-h);
}

float map(vec3 p){
  vec3 q = gRot * p;
  float dm = sdMark(q);
  float dl = sdLiquid(q);
  /* melt wobble during the phase change */
  float wob = gTrans * 0.06 * sin(7.*q.y + 3.*uTheta) * sin(5.*q.x - 2.*uTheta);
  float d = mix(dm, dl, gMorph) + wob;

  /* satellite droplets that are absorbed / released */
  float k = 0.05 + 0.22*gMorph;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float a = uTheta*(fi == 1. ? -1. : 1.) + fi*2.094;
    vec3 c = vec3(cos(a)*0.82, 0.22*sin(2.*uTheta + fi*1.7), sin(a)*0.55);
    float r = (0.035 + 0.03*fi) * (0.25 + 0.75*gMorph);
    d = smin(d, length(p - c) - r, k);
  }
  return d;
}

/* hairline orbital rings — analytic, so they stay razor-thin at any resolution */
vec2 ringHit(vec3 ro, vec3 rd, vec3 n, float R){
  float dn = dot(rd, n);
  if (abs(dn) < 1e-4) return vec2(-1., 1e3);
  float t = -dot(ro, n) / dn;
  vec3 h = ro + rd*t;
  return vec2(t, abs(length(h) - R));
}
vec3 calcNormal(vec3 p){
  const vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy*map(p+e.xyy) + e.yyx*map(p+e.yyx) + e.yxy*map(p+e.yxy) + e.xxx*map(p+e.xxx));
}

/* procedural studio: overhead softbox, two light strips, one deep-red kicker */
vec3 env(vec3 r){
  float top    = smoothstep(0.55, 1.0, r.y);
  float strip1 = exp(-pow((r.x - 0.72)*7.0, 2.)) * smoothstep(-0.3, 0.5, r.y);
  float strip2 = exp(-pow((r.x + 0.78)*12.0, 2.)) * smoothstep(0.0, 0.7, r.y) * 0.55;
  float back   = exp(-pow((r.z - 0.85)*3.0, 2.)) * 0.25;
  vec3 c = uEnvTop * top*2.0 + uEnvSide * (strip1*1.5 + strip2*1.3) + vec3(1.0) * back;
  c += uKick * exp(-pow((r.x + 0.9)*6.0, 2.)) * smoothstep(0.2, -0.6, r.y) * 0.5;
  c += vec3(0.015) * (0.5 + 0.5*r.y);
  c += uEnvLow * 0.16 * smoothstep(-0.05, -0.7, r.y);      /* lit floor below */
  c += vec3(0.45) * exp(-r.y*r.y*60.);                       /* horizon line    */
  return c;
}

vec2 sphereHit(vec3 ro, vec3 rd, float r){
  float b = dot(ro, rd), c = dot(ro, ro) - r*r, h = b*b - c;
  if (h < 0.) return vec2(-1.);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter) / uSize;

  /* loop timing: hold the mark, melt, hold liquid briefly, re-form */
  float s = 0.5 - 0.5*cos(uTheta);
  gMorph = smoothstep(0.42, 0.97, s);
  gTrans = gMorph*(1. - gMorph)*4.;

  float ry = 0.5*sin(uTheta) + uMouse.x*0.28;
  float rx = 0.07*sin(2.*uTheta) - uMouse.y*0.16;
  gRot = rotX(rx) * rotY(ry);

  vec3 ro = vec3(0., 0.02*sin(2.*uTheta), 3.4);
  vec3 rd = normalize(vec3(uv, -1.55));

  vec3 col = vec3(0.);
  float hitT = -1.;

  vec2 bs = sphereHit(ro, rd, 1.5);
  if (bs.y > 0.){
    float t = max(bs.x, 0.);
    for (int i = 0; i < 96; i++){
      float d = map(ro + rd*t);
      if (d < 0.0012*t){ hitT = t; break; }
      t += d*0.75;
      if (t > bs.y) break;
    }
  }

  /* volumetric light shaft from above */
  vec2 o2 = ro.xz - vec2(0., -0.35);
  vec2 d2 = rd.xz;
  float tb = -dot(o2, d2) / max(dot(d2, d2), 1e-4);
  float yb = ro.y + rd.y*tb;
  float db = length(o2 + d2*tb);
  float wid = 0.16 + max(1.9 - yb, 0.)*0.26;
  float beam = exp(-db*db/(wid*wid)) * smoothstep(-1.6, 0.4, yb) * smoothstep(3.2, 1.0, yb);
  beam *= 0.85 + 0.15*sin(yb*9. - uTheta*3. + db*14.);
  float beamOcc = (hitT > 0. && hitT < tb) ? 0.25 : 1.0;
  col += vec3(0.95, 0.96, 1.0) * beam * 0.16 * beamOcc;

  /* atmospheric floor pool */
  if (rd.y < 0.){
    float tf = (-1.05 - ro.y) / rd.y;
    vec3 fp = ro + rd*tf;
    float pool = exp(-dot(fp.xz - vec2(0., -0.35), fp.xz - vec2(0., -0.35))*1.4);
    float fade = exp(-tf*0.12);
    if (hitT < 0. || hitT > tf) col += vec3(0.11) * pool * fade;
  }

  if (hitT > 0.){
    vec3 p = ro + rd*hitT;
    vec3 n = calcNormal(p);
    vec3 v = -rd;
    float ndv = max(dot(n, v), 0.);
    float fres = pow(1. - ndv, 3.);
    vec3 r = reflect(rd, n);
    vec3 refl = env(r);
    float ao = clamp(map(p + n*0.09)/0.09, 0., 1.);
    vec3 L = normalize(vec3(0.25, 1., 0.35));
    float spec = pow(max(dot(r, L), 0.), 80.) * 2.2;
    float rough = mix(0.0, 0.25, 1. - gMorph);           /* mark is satin, liquid is mirror */
    vec3 base = vec3(0.02) + vec3(0.06)*max(dot(n, L), 0.)*rough;
    col = base + refl*mix(0.32, 1.0, fres) + spec;
    col *= 0.55 + 0.45*ao;
    col += beam * 0.015;
  }

  /* rings: hairline glow, occluded by the sculpture */
  vec3 n1 = normalize(rotZ(0.16 + 0.04*sin(uTheta)) * rotX(0.22 + 0.06*cos(uTheta)) * vec3(0., 1., 0.));
  vec3 n2 = normalize(rotY(uTheta) * vec3(0.78, 0.42, 0.46));
  vec2 g1 = ringHit(ro, rd, n1, 1.22);
  vec2 g2 = ringHit(ro, rd, n2, 1.04);
  float ringGlow = 0.;
  if (g1.x > 0. && (hitT < 0. || g1.x < hitT)) ringGlow += exp(-g1.y*320.)*0.55 + exp(-g1.y*40.)*0.035;
  if (g2.x > 0. && (hitT < 0. || g2.x < hitT)) ringGlow += (exp(-g2.y*420.)*0.28 + exp(-g2.y*50.)*0.015) * (0.5 + 0.5*sin(uTheta + 1.));
  col += vec3(1.) * ringGlow * smoothstep(0.35, 1.0, uIntro);

  /* airbrush glows behind the sculpture (theme colours) */
  vec2 sp = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 dt = (sp - vec2(0.5, 1.05)) * vec2(asp, 1.0);
  vec2 dl = (sp - vec2(0.5, -0.15)) * vec2(asp, 1.0);
  float occ = hitT > 0. ? 0.35 : 1.0;
  col += (uBgTop * exp(-dot(dt, dt) * 3.2) + uBgLow * exp(-dot(dl, dl) * 3.6)) * occ;

  /* exposure, tone map, vignette, grain */
  col *= uIntro;
  col = 1. - exp(-col*1.35);
  vec2 sv = gl_FragCoord.xy / uRes - 0.5;
  col *= 1. - dot(sv, sv)*0.9;
  col = pow(max(col, 0.), vec3(0.4545));
  col += (hash(gl_FragCoord.xy + fract(uTime)*97.) - 0.5) * 0.028;
  vec3 bg = vec3(5./255.);
  col = bg + max(col, 0.)*(1. - bg);
  gl_FragColor = vec4(col, 1.);
}`;
const VS = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

export function initHero(root) {
  const canvas = root.querySelector('[data-gl]');
  const dustCanvas = root.querySelector('[data-dust]');
  const slotEl = root.querySelector('[data-hero-slot]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  };
  addEventListener('pointermove', onMove, { passive: true });

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  let prog = null; const U = {};
  try {
    if (!gl) throw new Error('no webgl');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uCenter', 'uSize', 'uTheta', 'uTime', 'uMouse', 'uIntro', 'uEnvTop', 'uEnvSide', 'uEnvLow', 'uKick', 'uBgTop', 'uBgLow'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
  } catch (err) {
    console.warn('PHASE.WORLD hero: WebGL unavailable', err);
    prog = null; root.classList.add('no-gl'); canvas.style.display = 'none';
  }

  let quality = matchMedia('(max-width: 760px)').matches ? 0.62 : 0.78;
  let bufW = 0, bufH = 0, pxScale = 1, center = [0, 0], slot = 1, cssW = 1, cssH = 1;
  const dctx = dustCanvas.getContext('2d');
  let motes = [];

  function layout() {
    const r = root.getBoundingClientRect();
    cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    pxScale = dpr * quality;
    const w = Math.round(cssW * pxScale), h = Math.round(cssH * pxScale);
    if (prog && (w !== bufW || h !== bufH)) { canvas.width = bufW = w; canvas.height = bufH = h; gl.viewport(0, 0, w, h); }
    const s = slotEl.getBoundingClientRect();
    const cx = s.left - r.left + s.width / 2, cy = s.top - r.top + s.height * 0.52;
    center = [cx * pxScale, (cssH - cy) * pxScale];
    slot = Math.min(s.height * 0.98, cssW * 0.72) * pxScale;
    const ddpr = Math.min(devicePixelRatio || 1, 2);
    dustCanvas.width = Math.round(cssW * ddpr); dustCanvas.height = Math.round(cssH * ddpr);
    dctx.setTransform(ddpr, 0, 0, ddpr, 0, 0);
    const target = Math.round(Math.min(140, (cssW * cssH) / 9000));
    while (motes.length < target) motes.push(newMote(true));
    motes.length = target;
  }
  function newMote(anywhere) {
    const z = Math.random(); const spread = Math.random() < 0.6 ? 0.22 : 0.55;
    return { x: cssW * (0.5 + (Math.random() - 0.5) * 2 * spread), y: anywhere ? Math.random() * cssH : cssH + 10, z,
      r: 0.35 + z * 1.15, vy: -(4 + z * 10), vx: (Math.random() - 0.5) * 3, ph: Math.random() * 6.283, a: 0.15 + Math.random() * 0.55 };
  }
  let intro = reduce ? 1 : 0;
  function drawDust(dt, t) {
    dctx.clearRect(0, 0, cssW, cssH);
    const mid = cssW / 2;
    for (const m of motes) {
      m.y += m.vy * dt; m.x += (m.vx + Math.sin(t * 0.4 + m.ph) * 2) * dt;
      if (m.y < -10) Object.assign(m, newMote(false));
      const px = m.x - mouse.x * 14 * m.z, py = m.y - mouse.y * 8 * m.z;
      const shaft = Math.exp(-Math.pow((px - mid) / (cssW * 0.22), 2));
      dctx.globalAlpha = m.a * (0.6 + 0.4 * Math.sin(t * 1.3 + m.ph)) * (0.25 + 0.75 * shaft) * intro;
      dctx.beginPath(); dctx.arc(px, py, m.r, 0, 6.283); dctx.fillStyle = '#fff'; dctx.fill();
    }
    dctx.globalAlpha = 1;
  }
  // theme colours come from <section data-hero data-colors='{"envTop":"#fff",...}'>
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const theme = Object.assign({ envTop: '#ffffff', envSide: '#ffffff', envLow: '#ffffff', kick: '#9e0814', bgTop: '#000000', bgLow: '#000000' },
    JSON.parse(root.dataset.colors || '{}'));
  function draw(theta, t, introVal) {
    if (!prog) return;
    gl.uniform3fv(U.uEnvTop, hex(theme.envTop)); gl.uniform3fv(U.uEnvSide, hex(theme.envSide)); gl.uniform3fv(U.uEnvLow, hex(theme.envLow));
    gl.uniform3fv(U.uKick, hex(theme.kick)); gl.uniform3fv(U.uBgTop, hex(theme.bgTop)); gl.uniform3fv(U.uBgLow, hex(theme.bgLow));
    gl.uniform2f(U.uRes, bufW, bufH); gl.uniform2f(U.uCenter, center[0], center[1]); gl.uniform1f(U.uSize, slot);
    gl.uniform1f(U.uTheta, theta); gl.uniform1f(U.uTime, t); gl.uniform2f(U.uMouse, mouse.x, mouse.y); gl.uniform1f(U.uIntro, introVal);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let raf = 0, last = performance.now(), start = last, frames = 0, acc = 0, visible = true, alive = true;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    const t = (now - start) / 1000;
    intro = Math.min(1, intro + dt / 2.6);
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2.2); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2.2);
    draw(((t % LOOP_SECONDS) / LOOP_SECONDS) * Math.PI * 2, t, 1 - Math.pow(1 - intro, 3));
    if (t > 1.5) { acc += dt; frames++;
      if (frames >= 45) { const ms = (acc / frames) * 1000;
        if (ms > 21 && quality > 0.38) { quality = Math.max(0.38, quality - 0.1); layout(); }
        else if (ms < 13 && quality < 1) { quality = Math.min(1, quality + 0.05); layout(); }
        frames = 0; acc = 0; } }
    drawDust(dt, t);
    raf = requestAnimationFrame(frame);
  }
  const run = () => { cancelAnimationFrame(raf); if (!alive || !visible || document.hidden) return;
    if (reduce) { draw(0.35, 0, 1); motes.forEach((m) => (m.vy = 0)); drawDust(0, 0); return; }
    last = performance.now(); raf = requestAnimationFrame(frame); };

  // render only while the hero is on screen
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }, { threshold: 0 });
  io.observe(root);
  const ro = new ResizeObserver(() => { layout(); if (reduce) run(); });
  ro.observe(root);
  const onVis = () => run();
  document.addEventListener('visibilitychange', onVis);
  layout(); run();
  root.classList.add('is-ready');

  return function destroy() {
    alive = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis);
    const ext = gl && gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
  };
}
