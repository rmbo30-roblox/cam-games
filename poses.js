// Poses de cuerpo: detección (a partir de los puntos de MediaPipe) y siluetas dibujadas para mostrarlas.
export const POSES = [
  {id: 'arriba',    name: 'BRAZOS ARRIBA',        key: '1'},
  {id: 'cruz',      name: 'BRAZOS EN CRUZ',       key: '2'},
  {id: 'derecho',   name: 'BRAZO DERECHO ARRIBA', key: '3'},
  {id: 'izquierdo', name: 'BRAZO IZQUIERDO ARRIBA', key: '4'},
  {id: 'agachado',  name: 'AGÁCHATE',             key: '5'},
  {id: 'cabeza',    name: 'MANOS EN LA CABEZA',   key: '6'},
];
export const poseById = id => POSES.find(p => p.id === id);

// medidas del jugador i en "unidades de altura de imagen" y coordenadas espejadas (derecha de la persona = x mayor)
export function features(E, i) {
  const t = E.T[i];
  if (!t || !t.present || !t.lm) return null;
  const lm = t.lm, ar = E.imgW / E.imgH, ls = lm[11], rs = lm[12];
  const X = p => (1 - p.x) * ar;
  const w = p => (p && p.visibility > 0.35 ? {x: X(p), y: p.y} : null);
  return {
    sw: Math.max(0.02, Math.abs(X(ls) - X(rs))),
    sh: {x: (X(ls) + X(rs)) / 2, y: (ls.y + rs.y) / 2},
    nose: w(lm[0]), wR: w(lm[16]), wL: w(lm[15]), t,
  };
}

export function matchPose(id, f) {
  if (!f) return false;
  const {sw, sh, nose, wR, wL, t} = f;
  const up = w => !!w && (sh.y - w.y) / sw > 0.8;
  const down = w => !!w && (w.y - sh.y) / sw > 0.35;
  switch (id) {
    case 'arriba': return up(wR) && up(wL) && Math.abs(wR.x - wL.x) / sw > 1.6;
    case 'derecho': return up(wR) && down(wL);
    case 'izquierdo': return up(wL) && down(wR);
    case 'cruz': return !!wR && !!wL && Math.abs(wR.y - sh.y) / sw < 0.5 && Math.abs(wL.y - sh.y) / sw < 0.5 && (wR.x - sh.x) / sw > 1.3 && (sh.x - wL.x) / sw > 1.3;
    case 'agachado': return !!t.duck;
    case 'cabeza': return !!nose && up(wR) && up(wL) && Math.hypot(wR.x - nose.x, wR.y - nose.y) / sw < 1.2 && Math.hypot(wL.x - nose.x, wL.y - nose.y) / sw < 1.2 && Math.abs(wR.x - wL.x) / sw < 1.9;
  }
  return false;
}

// esqueleto de cada pose en unidades del cuerpo (x derecha, y abajo); la mano "derecha de la persona" va en x positivo
function skeleton(id) {
  const S = {head: [0, -1.55], r: 0.32, sh: [0.38, -1.15], hip: [0.22, -0.2], knee: [0.26, 0.5], foot: [0.3, 1.2],
    elR: [0.6, -0.6], wrR: [0.62, -0.05], elL: [-0.6, -0.6], wrL: [-0.62, -0.05]};
  const mirror = (p) => [-p[0], p[1]];
  switch (id) {
    case 'arriba': S.elR = [0.75, -1.8]; S.wrR = [1.0, -2.4]; S.elL = mirror(S.elR); S.wrL = mirror(S.wrR); break;
    case 'cruz': S.elR = [1.1, -1.15]; S.wrR = [1.85, -1.15]; S.elL = mirror(S.elR); S.wrL = mirror(S.wrR); break;
    case 'derecho': S.elR = [0.68, -1.8]; S.wrR = [0.85, -2.4]; break;
    case 'izquierdo': S.elL = [-0.68, -1.8]; S.wrL = [-0.85, -2.4]; break;
    case 'cabeza': S.elR = [0.85, -1.45]; S.wrR = [0.28, -1.95]; S.elL = mirror(S.elR); S.wrL = mirror(S.wrR); break;
    case 'agachado': S.head = [0.05, -0.7]; S.sh = [0.4, -0.3]; S.hip = [0.25, 0.45]; S.knee = [0.62, 0.8]; S.foot = [0.5, 1.2]; S.elR = [0.7, 0.05]; S.wrR = [0.75, 0.45]; S.elL = mirror(S.elR); S.wrL = mirror(S.wrR); break;
  }
  return S;
}

// dibuja la silueta de la pose id centrada en (cx,cy); s = píxeles por unidad; lw = grosor de las extremidades (en unidades)
export function drawFigure(ctx, cx, cy, s, id, color, lw = 0.3, fillHead = true) {
  const S = skeleton(id);
  const P = (p, sx = 1) => [cx + p[0] * sx * s, cy + p[1] * s];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw * s;
  const line = (...pts) => { ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
  const shR = P(S.sh), shL = P(S.sh, -1), hipR = P(S.hip), hipL = P(S.hip, -1);
  // torso
  ctx.lineWidth = lw * s * 2.4; line([(shR[0] + shL[0]) / 2, (shR[1] + shL[1]) / 2], [(hipR[0] + hipL[0]) / 2, (hipR[1] + hipL[1]) / 2]);
  ctx.lineWidth = lw * s;
  line(shL, shR);
  line(shR, P(S.elR), P(S.wrR)); line(shL, P(S.elL), P(S.wrL));          // brazos
  line(hipR, P(S.knee), P(S.foot)); line(hipL, P(S.knee, -1), P(S.foot, -1));   // piernas
  if (fillHead) { ctx.beginPath(); ctx.arc(cx + S.head[0] * s, cy + S.head[1] * s, S.r * s * 1.05, 0, 7); ctx.fill(); }
  ctx.restore();
}
