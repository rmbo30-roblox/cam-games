// Plantilla de juegos de "aprender": se muestra algo (número, palabra, gesto…) y hay que hacerlo frente a la cámara.
// Cada juego define sus rondas, cómo comprobar un paso (check) y, si quiere, un dibujo modelo (drawModel).
import {createEngine, sfx, clamp} from './engine.js?v=14';
import {createFx} from './fx.js?v=14';
import {makeKeys, rankRows, playing} from './ctl.js?v=14';

export function makeQuiz(cfg) {
  const fx = createFx(), keys = makeKeys();
  const HOLD = cfg.hold || 0.6, LIM = cfg.limit || 12;
  let rounds = [], ri = 0, idx = 0, pos = 0, hold = 0, tm = 0, score = 0, streak = 0, ok = 0, miss = 0, cur = null, seen = '', pops = [], flash = 0, bad = 0;
  const stepId = () => cur.steps[pos];
  const limit = () => LIM * (cur ? cur.steps.length : 1);
  function load() { cur = rounds[ri].items[idx]; pos = 0; hold = 0; tm = 0; }
  function nextItem(E) {
    idx++;
    if (idx >= rounds[ri].items.length) { ri++; idx = 0; if (ri >= rounds.length) { E.over(); sfx.clear(); return; } sfx.star(); }
    load();
  }
  function stepOK(E) {
    const bonus = Math.round(clamp(1 - tm / limit(), 0, 1) * 60), pts = 100 + bonus + (streak > 2 ? 10 * streak : 0);
    score += pts; pops.push({x: 480, y: 120, t: 0.8, txt: '+' + pts, col: '#ffd43b'}); sfx.pass(); fx.sparks(480, 260, 10, '#69db7c', 260); flash = 0.25;
    pos++; hold = 0; tm = 0;
    if (pos >= cur.steps.length) { ok++; streak++; sfx.coin(); if (cur.steps.length > 1) { score += 100; pops.push({x: 480, y: 165, t: 1, txt: '¡Completo! +100', col: '#69db7c'}); } nextItem(E); }
  }
  window.__quiz = {cfg, st: () => ({ri, idx, pos, score, ok, miss, step: cur && cur.steps[pos], hold})};
  return createEngine({
    title: cfg.title, mode: cfg.mode, hands: cfg.hands || 1, maxPlayers: 1, kbMax: 1, touchOk: false,
    kbLabel: cfg.kbLabel || 'Teclado', desc: cfg.desc, music: null, hidePreview: !!cfg.hidePreview, hint: cfg.hint,
    start(E) { rounds = cfg.rounds(); ri = 0; idx = 0; score = 0; streak = 0; ok = 0; miss = 0; pops = []; flash = 0; bad = 0; seen = ''; fx.clear(); load(); },
    update(E, dt) {
      fx.update(dt); pops.forEach(p => { p.t -= dt; p.y -= 34 * dt; }); pops = pops.filter(p => p.t > 0); flash = Math.max(0, flash - dt); bad = Math.max(0, bad - dt);
      if (!cur) return;
      tm += dt; const id = stepId(); if (cfg.tick) cfg.tick(E, dt);
      const k = cfg.keyOf ? cfg.keyOf(id) : null;
      if (k && (Array.isArray(k) ? k : [k]).some(c => keys.took(c))) { stepOK(E); return; }
      let m = false; seen = '';
      if (E.usingCam) { m = !!cfg.check(E, id); seen = cfg.seen ? cfg.seen(E) : ''; }
      hold = m ? hold + dt : Math.max(0, hold - dt * 2);
      if (hold >= HOLD) { stepOK(E); return; }
      if (tm >= limit() * (E.usingCam ? 1 : 3)) { miss++; streak = 0; sfx.bump(); bad = 0.4; pops.push({x: 480, y: 120, t: 0.9, txt: 'Tiempo…', col: '#ff8787'}); nextItem(E); }
    },
    draw(E, c) {
      const W = E.W, H = E.H, bg = cfg.bg || ['#102a43', '#0a1020'];
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (E.usingCam) E.drawFeed(c, 0.22);
      if (playing(E) && E.state !== 'over' && cur) {
        const R = rounds[ri], id = stepId();
        E.panel(W / 2 - 230, 10, 460, 50); c.textAlign = 'center'; c.font = '800 20px system-ui'; c.fillStyle = '#fff'; c.fillText(R.name + ' · ' + (idx + 1) + '/' + R.items.length, W / 2, 41);
        E.panel(16, 10, 190, 56); c.textAlign = 'left'; c.font = '700 12px system-ui'; c.fillStyle = '#ffd43b'; c.fillText('PUNTOS' + (streak > 1 ? ' · racha ' + streak : ''), 30, 30); c.font = '800 26px system-ui'; c.fillStyle = '#fff'; c.fillText(score, 30, 58);
        const left = clamp(1 - tm / limit(), 0, 1); E.panel(W - 206, 10, 190, 56); c.font = '700 12px system-ui'; c.fillStyle = '#ffd43b'; c.fillText('TIEMPO', W - 192, 30); c.fillStyle = '#ffffff22'; c.fillRect(W - 192, 40, 160, 12); c.fillStyle = left < 0.25 ? '#ff6b6b' : '#69db7c'; c.fillRect(W - 192, 40, 160 * left, 12);
        c.textAlign = 'center';
        if (cur.spell) { c.font = '800 54px system-ui'; const ls = cur.big.split(''), tw = ls.length * 58; ls.forEach((l, k) => { c.fillStyle = k < pos ? '#69db7c' : k === pos ? '#ffd43b' : '#ffffff55'; c.fillText(l, W / 2 - tw / 2 + 29 + k * 58, 130); }); }
        else { c.font = '800 ' + (cur.big.length > 12 ? 40 : 54) + 'px system-ui'; c.fillStyle = '#fff'; c.fillText(cur.big, W / 2, 128); }
        if (cur.sub) { c.font = '600 18px system-ui'; c.fillStyle = '#cbd5e1'; c.fillText(cur.sub, W / 2, 162); }
        if (cfg.drawModel) cfg.drawModel(c, E, cur, id, pos, W, H);
        c.strokeStyle = '#ffffff22'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(W / 2 - 150, 445); c.lineTo(W / 2 + 150, 445); c.stroke();
        c.strokeStyle = '#69db7c'; c.beginPath(); c.moveTo(W / 2 - 150, 445); c.lineTo(W / 2 - 150 + 300 * clamp(hold / HOLD, 0, 1), 445); c.stroke();
        c.font = '600 14px system-ui'; c.fillStyle = '#cbd5e1';
        c.fillText(E.usingCam ? (cfg.feedback ? cfg.feedback(E, id, seen) : (seen || 'Hazlo frente a la cámara y mantenlo')) : (cfg.kbHelp ? cfg.kbHelp(id) : 'Pulsa la tecla indicada'), W / 2, 474);
        if (flash > 0) { c.fillStyle = 'rgba(105,219,124,' + flash * 0.4 + ')'; c.fillRect(0, 0, W, H); }
        if (bad > 0) { c.fillStyle = 'rgba(255,107,107,' + bad * 0.3 + ')'; c.fillRect(0, 0, W, H); }
        for (const p of pops) { c.globalAlpha = Math.min(1, p.t * 2); E.bigText(p.txt, p.x, p.y, 28, p.col); c.globalAlpha = 1; }
        fx.draw(c, E.q);
      }
      if (E.state === 'over') E.ranking(rankRows([score], s => s + ' pts · ' + ok + ' bien · ' + miss + ' sin lograr'), cfg.overTitle || '¡MUY BIEN!');
    },
    onKey() {},
  });
}
