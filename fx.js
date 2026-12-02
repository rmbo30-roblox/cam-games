// Efectos compartidos: explosiones con cuadros pre-renderizados, humo, ondas de choque, chispas, sacudida de cámara y viñeta.
// Uso:  const fx = createFx();  fx.boom(x,y,size)  fx.ring(x,y,r,col)  fx.sparks(x,y,n,col)  fx.smoke(x,y,size)  fx.shake(px)
//       en update: fx.update(dt)     en draw: fx.begin(c) ... escena ... fx.end(c); fx.draw(c, E.q); fx.vignette(c, W, H)
const mk = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return cv; };
const FRAMES = 12, FS = 128;
let FIRE = null, PUFF = null, VIG = null;

function buildFire() {
  FIRE = [];
  let rnd = 5; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const blobs = Array.from({length: 9}, () => ({a: R() * 6.283, d: 0.25 + R() * 0.55, r: 0.35 + R() * 0.3}));
  for (let f = 0; f < FRAMES; f++) {
    const t = f / (FRAMES - 1), grow = 0.3 + 0.7 * Math.pow(t, 0.55), fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
    FIRE.push(mk(FS, FS, (g, w) => {
      const cx = w / 2, cy = w / 2, R0 = w / 2;
      for (const b of blobs) {
        const x = cx + Math.cos(b.a) * b.d * grow * R0 * 0.55, y = cy + Math.sin(b.a) * b.d * grow * R0 * 0.55, r = b.r * grow * R0 * 0.8;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(255,${240 - t * 90 | 0},${170 - t * 140 | 0},${fade})`); gr.addColorStop(0.45, `rgba(255,${150 - t * 90 | 0},40,${fade * 0.85})`); gr.addColorStop(1, 'rgba(120,20,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, w);
      }
      const core = g.createRadialGradient(cx, cy, 0, cx, cy, R0 * 0.5 * grow);
      core.addColorStop(0, `rgba(255,255,230,${fade * (1 - t * 0.6)})`); core.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = core; g.fillRect(0, 0, w, w);
    }));
  }
  PUFF = mk(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(70,70,76,0.85)'); gr.addColorStop(0.6, 'rgba(50,50,56,0.45)'); gr.addColorStop(1, 'rgba(40,40,44,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
}

export function createFx() {
  if (!FIRE) buildFire();
  const fx = {fire: [], smokes: [], rings: [], sp: [], later: [], amp: 0, ox: 0, oy: 0};
  const rr = (a, b) => a + Math.random() * (b - a);
  fx.boom = (x, y, size = 100, q = 0) => {
    fx.fire.push({x, y, size, t: 0, dur: 0.55 + size / 700, rot: Math.random() * 6.28});
    if (size > 90) fx.fire.push({x: x + rr(-size, size) * 0.25, y: y + rr(-size, size) * 0.25, size: size * 0.6, t: -0.08, dur: 0.5, rot: Math.random() * 6.28});
    fx.ring(x, y, size * 0.9, '#ffd89a');
    fx.sparks(x, y, q >= 2 ? 6 : Math.min(26, 8 + size / 10 | 0), '#ffd27a', 120 + size * 2.4);
    if (q < 3) for (let k = 0, n = size > 140 ? 6 : 3; k < n; k++) fx.smoke(x + rr(-size, size) * 0.3, y + rr(-size, size) * 0.3, size * rr(0.5, 0.8), 0.9 + k * 0.1);
    fx.shake(Math.min(16, size / 12));
  };
  fx.smoke = (x, y, size = 40, life = 1.1) => { if (fx.smokes.length < 70) fx.smokes.push({x, y, size, t: 0, dur: life, vx: rr(-18, 18), vy: rr(-30, -6), rot: Math.random() * 6.28}); };
  fx.ring = (x, y, r = 80, col = '#fff') => fx.rings.push({x, y, r, t: 0, dur: 0.38, col});
  fx.sparks = (x, y, n = 12, col = '#fff', speed = 300) => { for (let k = 0; k < n && fx.sp.length < 160; k++) { const a = Math.random() * 6.283, s = speed * rr(0.35, 1); fx.sp.push({x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, dur: rr(0.25, 0.6), col}); } };
  fx.shake = px => { fx.amp = Math.max(fx.amp, px); };
  fx.after = (sec, fn) => fx.later.push({t: sec, fn});
  fx.update = dt => {
    for (const l of fx.later) l.t -= dt; for (const l of fx.later.filter(l => l.t <= 0)) l.fn(); fx.later = fx.later.filter(l => l.t > 0);
    for (const a of [fx.fire, fx.smokes, fx.rings, fx.sp]) for (const p of a) p.t += dt;
    fx.fire = fx.fire.filter(p => p.t < p.dur); fx.smokes = fx.smokes.filter(p => p.t < p.dur); fx.rings = fx.rings.filter(p => p.t < p.dur); fx.sp = fx.sp.filter(p => p.t < p.dur);
    for (const p of fx.smokes) { p.x += p.vx * dt; p.y += p.vy * dt; }
    for (const p of fx.sp) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy = p.vy * 0.96 + 260 * dt; }
    fx.amp = Math.max(0, fx.amp - dt * 40);
    fx.ox = fx.amp ? (Math.random() - 0.5) * 2 * fx.amp : 0; fx.oy = fx.amp ? (Math.random() - 0.5) * 2 * fx.amp : 0;
  };
  fx.begin = c => { c.save(); if (fx.amp > 0.3) c.translate(fx.ox, fx.oy); };
  fx.end = c => c.restore();
  fx.draw = (c, q = 0) => {
    for (const p of fx.smokes) { const k = p.t / p.dur; c.globalAlpha = Math.max(0, 0.7 * (1 - k)); const s = p.size * (0.6 + k * 1.1); c.save(); c.translate(p.x, p.y); c.rotate(p.rot + k); c.drawImage(PUFF, -s / 2, -s / 2, s, s); c.restore(); }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const p of fx.fire) { if (p.t < 0) continue; const f = Math.min(FRAMES - 1, p.t / p.dur * FRAMES | 0), s = p.size * 1.5; c.globalAlpha = 1; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.drawImage(FIRE[f], -s / 2, -s / 2, s, s); c.restore(); }
    for (const p of fx.rings) { const k = p.t / p.dur; c.globalAlpha = (1 - k) * 0.85; c.strokeStyle = p.col; c.lineWidth = 2 + 8 * (1 - k); c.beginPath(); c.arc(p.x, p.y, p.r * (0.25 + 0.75 * Math.sqrt(k)), 0, 7); c.stroke(); }
    c.lineCap = 'round';
    for (const p of fx.sp) { const k = p.t / p.dur; c.globalAlpha = 1 - k; c.strokeStyle = p.col; c.lineWidth = 3 * (1 - k) + 1; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  };
  fx.vignette = (c, W, H, a = 0.45) => {
    if (!VIG || VIG.width !== W) VIG = mk(W, H, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 0.95); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    c.globalAlpha = a; c.drawImage(VIG, 0, 0); c.globalAlpha = 1;
  };
  fx.clear = () => { fx.fire = []; fx.smokes = []; fx.rings = []; fx.sp = []; fx.later = []; fx.amp = 0; };
  return fx;
}
