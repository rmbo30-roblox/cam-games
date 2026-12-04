// Ayudas comunes para los juegos nuevos: lectura del cuerpo, teclado y puntero, y marcadores.
import {COLORS, NAMES, clamp} from './engine.js?v=14';

export const lat = (E, i) => {                      // inclinación / posición lateral normalizada (-1..1, puede pasarse)
  const t = E.T[i];
  return t && t.present && t.cx != null ? (t.x - t.cx) / Math.max(0.05, t.swFrac * 1.25) : 0;
};
export const present = (E, i) => { const t = E.T[i]; return !!(t && t.present); };
export const jumped = (E, i) => { const t = E.T[i]; if (t && t.edge) { t.edge = false; return true; } return false; };
export const ducking = (E, i) => !!(E.T[i] && E.T[i].duck);
export const bestHand = (E, i) => E.hand(i, 'R') || E.hand(i, 'L');       // la mano que se vea
export const KBM = [{l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', a: 'Space'}, {l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', a: 'KeyF'},
  {l: 'KeyJ', r: 'KeyL', u: 'KeyI', d: 'KeyK', a: 'KeyH'}, {l: 'Numpad4', r: 'Numpad6', u: 'Numpad8', d: 'Numpad5', a: 'Numpad0'}];

export function makeKeys() {
  const keys = {}, press = {};
  addEventListener('keydown', e => { if (!e.repeat) { keys[e.code] = true; press[e.code] = true; } });
  addEventListener('keyup', e => { keys[e.code] = false; });
  keys.took = code => { const v = !!press[code]; press[code] = false; return v; };      // pulsación una sola vez
  keys.axis = (i, neg, pos) => { const k = KBM[i] || KBM[0]; return (keys[k[pos]] ? 1 : 0) - (keys[k[neg]] ? 1 : 0); };
  return keys;
}

// puntero (ratón o dedo) en coordenadas del lienzo; null si no está sobre él
export function makePointer(E) {
  const m = {x: 0, y: 0, has: false, down: false};
  const set = e => { const r = E.canvas.getBoundingClientRect(); m.x = (e.clientX - r.left) * E.W / r.width; m.y = (e.clientY - r.top) * E.H / r.height; m.has = true; };
  E.canvas.addEventListener('pointermove', set);
  E.canvas.addEventListener('pointerdown', e => { set(e); m.down = true; });
  addEventListener('pointerup', () => { m.down = false; });
  E.canvas.addEventListener('pointerleave', () => { m.has = false; m.down = false; });
  return m;
}

// panel de marcador por jugador (arriba a la izquierda), con una línea opcional de detalle
export function hud(E, c, n, label, value, extra) {
  for (let i = 0; i < n; i++) {
    const x = 16 + i * 196; E.panel(x, 12, 186, 52);
    c.fillStyle = COLORS[i]; c.beginPath(); c.roundRect(x, 12, 7, 52, [12, 0, 0, 12]); c.fill();
    c.textAlign = 'left'; c.font = '700 12px system-ui'; c.fillStyle = COLORS[i]; c.fillText(NAMES[i] + (label ? ' · ' + label : ''), x + 18, 29);
    c.font = '800 26px system-ui'; c.fillStyle = '#fff'; c.fillText(value(i), x + 18, 54);
    if (extra) { const t = extra(i); if (t) { c.textAlign = 'right'; c.font = '800 16px system-ui'; c.fillStyle = '#ffd43b'; c.fillText(t, x + 176, 54); } }
  }
}
export const rankRows = (vals, fmt) => vals.map((s, i) => ({i, s})).sort((a, b) => b.s - a.s).map(r => ({i: r.i, text: fmt(r.s, r.i)}));
export const playing = E => E.state === 'play' || E.state === 'pause' || E.state === 'paused' || E.state === 'over';
export {clamp};
