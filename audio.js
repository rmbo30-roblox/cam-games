// Sonido y música sintetizados con WebAudio (sin archivos de audio).
// Uso: unlock() dentro de un clic del usuario; sfx.jump(); playMusic('day'); stopMusic();
let ctx = null, master, sfxG, musG;
let sfxOn = localStorage.camSfx !== '0', musOn = localStorage.camMus !== '0';
let timer = null, cur = null, step = 0, nextT = 0;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    sfxG = ctx.createGain(); sfxG.gain.value = 1; sfxG.connect(master);
    musG = ctx.createGain(); musG.gain.value = 0.5; musG.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  if (cur && !timer) startTimer();
}
export const isSfx = () => sfxOn, isMus = () => musOn;
export function setSfx(b) { sfxOn = b; localStorage.camSfx = b ? '1' : '0'; }
export function setMusic(b) { musOn = b; localStorage.camMus = b ? '1' : '0'; if (!b) haltTimer(); else if (cur) startTimer(); }

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function tone(f, dur, type = 'square', vol = 0.15, slide = 0, delay = 0, dest = null) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.03);
}
let noiseBuf = null;
function noise(dur, vol = 0.2, freq = 1200, delay = 0, dest = null, q = 0.8) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t); s.stop(t + dur + 0.03);
}
const S = fn => (...a) => { if (sfxOn && ctx) fn(...a); };
const lastT = {};
const limit = (k, ms, fn) => (...a) => { const n = performance.now(); if (n - (lastT[k] || 0) < ms) return; lastT[k] = n; fn(...a); };

export const sfx = {
  jump: S(limit('jump', 120, () => { tone(300, 0.2, 'square', 0.13, 720); })),
  coin: S(limit('coin', 40, () => { tone(988, 0.07, 'square', 0.11); tone(1319, 0.2, 'square', 0.11, 0, 0.07); })),
  bump: S(() => { tone(150, 0.1, 'square', 0.18, 90); noise(0.06, 0.1, 500); }),
  stomp: S(() => { tone(260, 0.14, 'square', 0.2, 90); noise(0.08, 0.15, 900); }),
  hurt: S(() => { tone(380, 0.4, 'sawtooth', 0.18, 70); noise(0.2, 0.12, 400); }),
  star: S(() => { [0, 4, 7, 12, 16].forEach((n, i) => tone(mtof(72 + n), 0.16, 'square', 0.12, 0, i * 0.06)); }),
  warn: S(() => { tone(880, 0.09, 'square', 0.1); tone(880, 0.09, 'square', 0.1, 0, 0.2); tone(880, 0.09, 'square', 0.1, 0, 0.4); }),
  torpedo: S(() => { noise(0.7, 0.25, 700, 0, null, 0.5); tone(140, 0.7, 'sawtooth', 0.08, 60); }),
  bossRoar: S(() => { tone(110, 0.9, 'sawtooth', 0.2, 55); noise(0.9, 0.18, 300, 0, null, 0.4); }),
  bossHit: S(() => { tone(200, 0.3, 'square', 0.2, 60); noise(0.25, 0.22, 600); tone(880, 0.08, 'square', 0.1, 0, 0.05); }),
  bossDie: S(() => { for (let i = 0; i < 6; i++) { noise(0.35, 0.22, 500 + i * 200, i * 0.14); tone(400 - i * 50, 0.25, 'sawtooth', 0.12, 80, i * 0.14); } }),
  note: S((n) => { const sc = [0, 2, 4, 7, 9, 11, 12]; tone(mtof(64 + sc[n % 7]), 0.32, 'triangle', 0.18); tone(mtof(76 + sc[n % 7]), 0.2, 'sine', 0.06); }),
  slice: S(() => { noise(0.14, 0.22, 3200, 0, null, 0.6); tone(900, 0.1, 'square', 0.07, 300); }),
  boom: S(() => { noise(0.5, 0.35, 220, 0, null, 0.5); tone(90, 0.45, 'sawtooth', 0.2, 30); }),
  thud: S(() => { tone(90, 0.25, 'sine', 0.35, 40); noise(0.15, 0.15, 250); }),
  pass: S(limit('pass', 80, () => { tone(660, 0.05, 'triangle', 0.1); })),
  clear: S(() => { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(mtof(67 + n), 0.22, 'square', 0.13, 0, i * 0.13)); }),
  over: S(() => { [0, -2, -4, -7, -12].forEach((n, i) => tone(mtof(62 + n), 0.3, 'triangle', 0.18, 0, i * 0.22)); }),
};

/* ---------------- música ---------------- */
const TRACKS = {
  day:    { bpm: 150, root: 60, wave: 'square', prog: [0, 5, 7, 0],
    lead: [7, null, 7, null, 12, null, 11, 9, 7, null, 5, null, 4, null, 2, 0,
           4, null, 4, null, 9, null, 7, 5, 4, null, 2, null, 0, null, 2, 4] },
  dusk:   { bpm: 128, root: 57, wave: 'square', prog: [0, -4, -2, 0],
    lead: [0, null, 3, null, 7, null, 3, null, 5, null, 8, null, 12, null, 8, null,
           7, null, 10, null, 14, null, 10, null, 12, null, 7, null, 3, null, 0, null] },
  night:  { bpm: 108, root: 50, wave: 'triangle', prog: [0, -4, -2, -5],
    lead: [0, null, null, 3, null, 7, null, null, 5, null, null, 8, null, 12, null, null,
           3, null, null, 7, null, 10, null, null, 7, null, 5, null, 3, null, 2, null] },
  boss:   { bpm: 176, root: 52, wave: 'sawtooth', prog: [0, -4, -2, -1],
    lead: [0, 0, 12, 0, 0, 0, 11, 0, 3, 3, 15, 3, 3, 3, 14, 3,
           5, 5, 17, 5, 5, 5, 15, 5, 7, 7, 19, 7, 6, 6, 18, 6] },
  runner: { bpm: 160, root: 55, wave: 'square', prog: [0, 5, 7, 0],
    lead: [0, 2, 4, 7, 4, 2, 0, null, 5, 4, 5, 7, 9, 7, 5, null,
           4, 5, 7, 9, 11, 12, 11, 9, 7, null, 4, null, 2, null, 0, null] },
};
function schedule(s, t) {
  const tr = TRACKS[cur]; if (!tr) return;
  const sd = 60 / tr.bpm / 2, delay = Math.max(0, t - ctx.currentTime);
  const n = tr.lead[s];
  if (n !== null) tone(mtof(tr.root + 12 + n), sd * 0.9, tr.wave, tr.wave === 'sawtooth' ? 0.05 : 0.075, 0, delay, musG);
  const blk = tr.prog[Math.floor(s / 8)];
  if (s % 2 === 0) tone(mtof(tr.root - 12 + blk + (s % 4 === 2 ? 7 : 0)), sd * 1.7, 'triangle', 0.16, 0, delay, musG);
  if (s % 4 === 0) tone(120, 0.1, 'sine', 0.3, 45, delay, musG);              // bombo
  if (s % 4 === 2) noise(0.05, 0.05, 6000, delay, musG, 1.2);                  // hi-hat
}
function startTimer() {
  if (!ctx || timer || !musOn || !cur) return;
  nextT = ctx.currentTime + 0.08; step = 0;
  timer = setInterval(() => {
    const tr = TRACKS[cur]; if (!tr) return;
    const sd = 60 / tr.bpm / 2;
    while (nextT < ctx.currentTime + 0.18) { schedule(step, nextT); nextT += sd; step = (step + 1) % 32; }
  }, 40);
}
function haltTimer() { if (timer) { clearInterval(timer); timer = null; } }
export function playMusic(name) {
  if (cur === name && timer) return;
  haltTimer(); cur = name; step = 0;
  if (ctx) startTimer();
}
export function stopMusic() { haltTimer(); cur = null; }

export function pauseMusic() { haltTimer(); }
export function resumeMusic() { if (ctx) startTimer(); }
