// Lectura de expresiones más robusta que los umbrales fijos:
//  · quita la "cara neutra" de cada persona (percentil bajo de los últimos segundos),
//  · normaliza cada rasgo (1 = gesto claro) y
//  · decide por el rasgo dominante, no solo porque pase un umbral.
const K = ['mouthSmileLeft', 'mouthSmileRight', 'jawOpen', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'browDownLeft', 'browDownRight',
  'mouthFrownLeft', 'mouthFrownRight', 'eyeWideLeft', 'eyeWideRight', 'mouthPucker', 'mouthFunnel', 'mouthStretchLeft', 'mouthStretchRight', 'cheekPuff', 'tongueOut'];
const CAP = 0.14;   // la cara neutra nunca "come" más de esto
export function makeFaceRead() {
  const hist = {}, base = {}; let frame = 0, lastBs = null;
  K.forEach(k => { hist[k] = []; base[k] = 0; });
  function update(face) {
    if (!face || !face.bs || face.bs === lastBs) return; lastBs = face.bs; frame++;
    for (const k of K) { const h = hist[k]; h.push(face.bs[k] || 0); if (h.length > 150) h.shift(); }
    if (frame % 8 === 0 && hist.jawOpen.length >= 36) for (const k of K) { const s = hist[k].slice().sort((a, b) => a - b); base[k] = Math.min(CAP, s[Math.floor(s.length * 0.2)]); }
  }
  const v = (f, k) => Math.max(0, ((f.bs && f.bs[k]) || 0) - base[k]);
  const av = (f, a, b) => (v(f, a) + v(f, b)) / 2;
  const n = (x, r) => Math.min(1.4, x / r);
  const raw = (f, k) => (f.bs && f.bs[k]) || 0;
  // rasgos normalizados (1 ≈ gesto claro)
  function read(f) {
    if (!f) return null;
    const bl = raw(f, 'eyeBlinkLeft'), br = raw(f, 'eyeBlinkRight');
    return {
      smile: n(Math.max(av(f, 'mouthSmileLeft', 'mouthSmileRight'), av(f, 'mouthStretchLeft', 'mouthStretchRight') * 0.8), 0.4),
      open: n(v(f, 'jawOpen'), 0.4),
      brows: n(Math.max(v(f, 'browInnerUp'), av(f, 'browOuterUpLeft', 'browOuterUpRight')), 0.35),
      wide: n(av(f, 'eyeWideLeft', 'eyeWideRight'), 0.3),
      frown: n(av(f, 'browDownLeft', 'browDownRight'), 0.35),
      sad: n(av(f, 'mouthFrownLeft', 'mouthFrownRight'), 0.25),
      pucker: n(v(f, 'mouthPucker'), 0.4),
      funnel: n(v(f, 'mouthFunnel'), 0.35),
      wink: Math.max(bl, br) > 0.4 ? n(Math.abs(bl - br), 0.4) : 0,
      cheek: n(v(f, 'cheekPuff'), 0.35),
      tongue: n(v(f, 'tongueOut'), 0.4),
    };
  }
  const c1 = x => Math.min(1, x);
  function emotions(f) {
    const r = read(f); if (!r) return null;
    return {
      alegria: r.smile,
      sorpresa: Math.min(r.open, Math.max(r.brows, r.wide)),
      tristeza: r.sad * (1 - c1(r.smile)),
      enojo: r.frown * (1 - 0.7 * c1(r.smile)) * (1 - 0.5 * c1(r.open)),
      cariño: r.pucker * (1 - 0.5 * c1(r.open)),
      picaro: r.wink,
    };
  }
  function vowels(f) {
    const r = read(f); if (!r) return null;
    return {
      A: r.open * (1 - 0.6 * c1(r.smile)) * (1 - 0.8 * c1(r.funnel)) * (1 - 0.6 * c1(r.pucker)),
      O: r.funnel * (0.35 + 0.65 * c1(r.open * 1.4)) * (1 - 0.3 * c1(r.pucker)),
      U: Math.max(r.pucker, r.funnel * 0.9) * (1 - c1(r.open * 1.1)),
      I: r.smile * (1 - c1(r.open * 1.5)),
      E: Math.min(r.smile * 1.2, r.open * 1.4) * (1 - c1(r.funnel)) * 1.05,
    };
  }
  return {update, read, emotions, vowels};
}
// ¿el rasgo `key` domina? (supera un mínimo y no hay otro claramente mayor)
export function dominant(scores, key, min = 0.6, dom = 0.9) {
  if (!scores) return false;
  let top = 0; for (const k in scores) if (k !== key) top = Math.max(top, scores[k]);
  return scores[key] >= min && scores[key] >= top * dom;
}
export function best(scores, min = 0.5) {
  if (!scores) return ''; let bk = '', bv = min;
  for (const k in scores) if (scores[k] > bv) { bv = scores[k]; bk = k; }
  return bk;
}
