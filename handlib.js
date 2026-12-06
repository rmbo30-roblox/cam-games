// Utilidades de mano: letras del alfabeto manual, conteo de dedos y dibujo esquemático.
const d2 = (a, b) => Math.hypot((a.x - b.x) * 16, (a.y - b.y) * 9);
export const LET = {
  A: {f: [1, 0, 0, 0, 0]}, B: {f: [0, 1, 1, 1, 1]}, D: {f: [0, 1, 0, 0, 0]}, F: {f: [0, 0, 1, 1, 1], pn: 1},
  I: {f: [0, 0, 0, 0, 1]}, L: {f: [1, 1, 0, 0, 0]}, O: {f: [0, 0, 0, 0, 0], pn: 1}, U: {f: [0, 1, 1, 0, 0], sp: 0},
  V: {f: [0, 1, 1, 0, 0], sp: 1}, W: {f: [0, 1, 1, 1, 0], sp: 1}, Y: {f: [1, 0, 0, 0, 1]},
};
export const LETTERS = Object.keys(LET);
// dedos extendidos [pulgar, índice, medio, anular, meñique]
export function fingers(lm) {
  const w = lm[0], palm = Math.max(0.2, d2(lm[0], lm[9]));
  const ext = i => d2(w, lm[i * 4 + 4]) > d2(w, lm[i * 4 + 2]) * 1.08;
  return [d2(lm[4], lm[5]) / palm > 0.62 ? 1 : 0, ext(1) ? 1 : 0, ext(2) ? 1 : 0, ext(3) ? 1 : 0, ext(4) ? 1 : 0];
}
export const countFingers = lm => fingers(lm).reduce((a, b) => a + b, 0);
export function classify(lm) {
  const palm = Math.max(0.2, d2(lm[0], lm[9])), f = fingers(lm);
  const pn = d2(lm[4], lm[8]) / palm < 0.32, sp = d2(lm[8], lm[12]) / palm > 0.42;
  if (pn) { if (f[2] && f[3] && f[4]) return 'F'; if (!f[2] && !f[3] && !f[4]) return 'O'; }
  const key = f.join('');
  for (const k of LETTERS) { const L = LET[k]; if (L.pn) continue; if (L.f.join('') === key && (!('sp' in L) || (!!L.sp === sp))) return k; }
  return '';
}
export function drawHand(c, cx, cy, s, L, col) {
  const [t, i, m, r, p] = L.f, xs = [-30, -10, 10, 30], up = [i, m, r, p];
  c.save(); c.translate(cx, cy); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
  c.fillStyle = '#ffffff18'; c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.roundRect(-42, -10, 84, 92, 18); c.fill(); c.stroke();
  c.lineWidth = 11;
  up.forEach((u, k) => {
    let dx = 0; if (L.sp && k < 3 && (k === 0 || k === 1 || (k === 2 && m && r))) dx = (k - (L.f[3] ? 1 : 0.5)) * 14;
    if (u) { c.beginPath(); c.moveTo(xs[k], -10); c.lineTo(xs[k] + dx, -92); c.stroke(); }
    else { c.beginPath(); c.moveTo(xs[k], -6); c.lineTo(xs[k], 22); c.stroke(); }
  });
  c.beginPath();
  if (L.pn) { c.moveTo(-42, 50); c.lineTo(-30, 10); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ffd43b'; c.beginPath(); c.arc(-26, 0, 20, 0, 7); c.stroke(); }
  else if (t) { c.moveTo(-42, 52); c.lineTo(-82, i ? 22 : 4); c.stroke(); }
  else { c.moveTo(-42, 50); c.lineTo(-10, 40); c.stroke(); }
  c.restore();
}
