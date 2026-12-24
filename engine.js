// Motor compartido de los juegos con cámara: cámara + MediaPipe, seguimiento de 1-4 jugadores,
// calibración, test de cámara, pausa, pantalla completa, sonido y bucle principal.
// Cada juego define: { title, desc, music, maxPlayers, kbMax, kbLabel, hint, start(E), update(E,dt), draw(E,ctx), onKey?(E,e) }
import {poseModelFile, addModelSelect} from './posemodel.js';
import {drawCamTest} from './camtest.js?v=14';
import {unlock,sfx,playMusic,stopMusic,setSfx,setMusic,isSfx,isMus,pauseMusic,resumeMusic} from './audio.js?v=14';
export {sfx,playMusic,stopMusic,unlock};
export const COLORS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c'];
export const NAMES = ['J1', 'J2', 'J3', 'J4'];
export const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(circle at 50% 0,#1b2a52,#0a0d18 70%);color:#e6edf3;font-family:system-ui,Segoe UI,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
h1{font-size:18px;margin:10px 0 6px;letter-spacing:1px}
.back{position:absolute;left:14px;top:12px;color:#9aa4b2;font-size:13px;text-decoration:none}
.back:hover{color:#fff}
#wrap{position:relative;width:min(96vw,960px);aspect-ratio:16/9;border-radius:12px;overflow:hidden;box-shadow:0 10px 40px #000a,0 0 0 1px #ffffff18;background:#000}
#game{width:100%;height:100%;display:block;background:#222}
#cam{position:absolute;right:8px;bottom:8px;width:22%;border:2px solid #fff5;border-radius:8px;background:#000;display:none}
#menu{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:linear-gradient(#0b1020ee,#1b1030ee);text-align:center;padding:20px;z-index:10}
#menu h2{margin:0;font-size:clamp(26px,5vw,46px);letter-spacing:2px;background:linear-gradient(90deg,#ffa94d,#ff6b6b,#4dabf7);-webkit-background-clip:text;color:transparent}
#menu p{margin:0;max-width:640px;opacity:.88;font-size:clamp(13px,1.7vw,15px);line-height:1.55}
.row{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}
button,select{font:inherit;padding:10px 18px;border-radius:10px;border:0;cursor:pointer}
button{background:linear-gradient(#37b24d,#2b8a3e);color:#fff;font-weight:700;box-shadow:0 3px 0 #1b5e2b}
button:active{transform:translateY(2px);box-shadow:none}
button.alt{background:linear-gradient(#495057,#343a40);box-shadow:0 3px 0 #212529}
#panel{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:center;margin:10px;font-size:14px}
#panel label{display:flex;align-items:center;gap:6px}
select{background:#21262d;color:#e6edf3;padding:6px 8px}
#msg{min-height:20px;color:#f0b429;font-size:13px}
#testBar{display:none;gap:10px;margin:12px 0 0;justify-content:center}
#testBar button{padding:8px 16px;font-size:14px}
#btnMenu{display:none;position:absolute;top:14px;right:14px;font-size:13px;padding:8px 14px;z-index:5}
#btnFs{position:absolute;left:10px;bottom:10px;z-index:6;padding:6px 12px;font-size:12px;opacity:.88}
#btnPause{display:none;position:absolute;left:176px;bottom:10px;z-index:6;padding:6px 12px;font-size:12px;opacity:.88}
#pauseMenu{display:none;position:absolute;inset:0;z-index:20;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#050814cc;backdrop-filter:blur(3px)}
#pauseMenu h3{margin:0 0 6px;font-size:clamp(26px,5vw,42px);letter-spacing:4px}
#pauseMenu button{min-width:220px}
:fullscreen{background:#05070f;overflow:hidden}
:fullscreen h1,:fullscreen #panel,:fullscreen #msg,:fullscreen .back{display:none}
:fullscreen body{justify-content:center}
:fullscreen #wrap{width:min(100vw,calc((100vh - 64px)*16/9));border-radius:0;box-shadow:none}
`;

export function createEngine(cfg) {
  const W = 960, H = 540;
  const SIM = new URLSearchParams(location.search).has('sim');
  const maxN = cfg.maxPlayers || 4;
  // cfg.mode: 'pose' (cuerpo, por defecto) | 'hands' (manos y gestos) | 'face' (cara y expresiones)
  const MODE = cfg.mode || 'pose', BODY = MODE === 'pose';
  const MODELS = {pose: poseModelFile(), hands: 'gesture_recognizer.task', face: 'face_landmarker.task', seg: 'selfie_segmenter.tflite'};
  const modelUrl = () => new URL('./models/' + MODELS[MODE], location.href).href;
  const taskN = n => MODE === 'hands' ? (cfg.hands || 2) : MODE === 'seg' ? 1 : n;      // cuántas manos/caras/personas buscar
  document.title = cfg.title;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  document.body.insertAdjacentHTML('afterbegin', `
<a class="back" href="index.html">← Juegos</a>
<h1>${cfg.title}</h1>
<div id="wrap">
  <canvas id="game" width="960" height="540"></canvas>
  <canvas id="cam"></canvas>
  <button id="btnPause" class="alt">⏸ Pausa (P)</button>
  <button id="btnFs" class="alt">⛶ Pantalla completa (F)</button>
  <button id="btnMenu" class="alt">☰ Menú · cambiar cámara/teclado (M)</button>
  <div id="pauseMenu">
    <h3>PAUSA</h3>
    <button id="pResume">▶ Continuar (P)</button>
    <button id="pRestart" class="alt">↻ Reiniciar</button>
    <button id="pQual" class="alt"></button>
    <button id="pMenu" class="alt">☰ Salir al menú</button>
  </div>
  <div id="menu">
    <h2>${cfg.title}</h2>
    <p>${cfg.desc}</p>
    <div class="row">
      <label>Jugadores
        <select id="nPlayers">${Array.from({length: maxN}, (_, i) => `<option>${i + 1}</option>`).join('')}</select>
      </label>
    </div>
    <div class="row">
      <button id="btnCam">Jugar con cámara</button>
      <button id="btnTest" class="alt">Probar cámara</button>
      <button id="btnKey" class="alt${cfg.touchOk ? '' : ' kbd-only'}">${cfg.kbLabel || 'Teclado'}</button>
    </div>
  </div>
</div>
<div id="testBar"><button id="btnTestPlay">▶ Jugar (Enter)</button><button id="btnTestRecal" class="alt">↻ Recalibrar (R)</button><button id="btnTestMenu" class="alt">☰ Menú (M)</button></div>
<div id="panel">
  <label>Cámara <select id="camSel"><option value="">(por defecto)</option></select></label>
  <label>Sensibilidad <input id="sens" type="range" min="0.5" max="2" step="0.1" value="1"></label>
  <label><input id="half" type="checkbox"> Forzar mitad izquierda (cámara estéreo)</label>
  <label><input id="sfxOn" type="checkbox" checked> Sonido</label>
  <label><input id="musOn" type="checkbox" checked> Música</label>
</div>
<div id="msg"></div>`);
  const $ = id => document.getElementById(id);
  if (BODY) addModelSelect();
  const cv = $('game'), ctx = cv.getContext('2d'), camCv = $('cam'), pctx = camCv.getContext('2d');
  const msg = t => $('msg').textContent = t || '';
  addEventListener('error', e => { $('msg').style.color = '#ff8787'; $('msg').textContent = '⚠ Error en el juego: ' + e.message + ' — recarga con Ctrl+F5'; });
  addEventListener('unhandledrejection', e => { $('msg').style.color = '#ff8787'; $('msg').textContent = '⚠ Error: ' + ((e.reason && e.reason.message) || e.reason) + ' — recarga con Ctrl+F5'; });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';

  /* ---------------- cámara + poses ---------------- */
  const video = document.createElement('video'); video.playsInline = true; video.muted = true;
  const grab = document.createElement('canvas'), gctx = grab.getContext('2d');
  let worker = null, wBusy = false, wInfo = null, delegateName = '', detMs = 0, detHz = 0, detN = 0, detT0 = performance.now();
  const PERF = new URLSearchParams(location.search).has('perf') || localStorage.getItem('perf') === '1';
  let frameMs = 16, lastFrameT = performance.now();
  let landmarker = null, camOn = false, lastVT = -1, stream = null, lmN = 0, N = 1;
  const T = [];
  const mkTracker = () => ({x: null, base: null, cx: null, devS: 0, latch: false, edge: false, duck: false, axis: 0, present: false, lost: 0, midY: 0, mx: 0, lean: null, sw: 1, samples: [], lm: null, armRon: false, armLon: false});
  const jT = () => 0.28 / $('sens').value, dT = () => 0.45 / $('sens').value;
  let bright = 128, fps = 0, detCount = 0, lastFpsT = performance.now(), lastBrT = 0;
  const testInfo = {cand: [], w: 1000, h: 600};
  const bc = document.createElement('canvas'); bc.width = 32; bc.height = 18; const bctx = bc.getContext('2d', {willReadFrequently: true});

  /* ---- calidad adaptativa (celulares de gama baja) ---- */
  const QS = [1, 0.8, 0.6, 0.5], QGAP = [0, 0, 40, 70], QGRAB = [480, 384, 320, 256], QNAME = ['Alta', 'Media', 'Baja', 'Mínima'];
  let qMode = localStorage.getItem('camq') || 'auto';                       // auto | 0..3
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 4) <= 2;
  let Q = qMode === 'auto' ? (lowEnd ? 2 : 0) : +qMode, rs = 1, qAcc = 0, qN = 0, qToast = 0, lastDetStart = 0;
  function applyQ() {
    rs = QS[Q]; const w = Math.round(W * rs), h = Math.round(H * rs);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = Q >= 2 ? 'low' : 'high';
  }
  applyQ();
  const qLabel = () => 'Calidad: ' + (qMode === 'auto' ? 'Auto (' + QNAME[Q] + ')' : QNAME[Q]);

  const E = {
    ctx, W, H, T, sim: SIM, state: 'menu', usingCam: false, t: 0, overT: 0, restartReq: false, canvas: cv,
    mode: MODE, hands: [], faces: [], confirmT: 0,
    get N() { return N; }, set N(v) { N = v; },
    get imgW() { return testInfo.w; }, get imgH() { return testInfo.h; },
    get hasFeed() { return !SIM && camOn && grab.width > 0; },
    sens: () => +$('sens').value,
    get q() { return Q; },
  };

  async function listCams() {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const sel = $('camSel'), cur = sel.value; sel.innerHTML = '';
    devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || ('Cámara ' + (i + 1)); sel.appendChild(o); });
    if (cur) sel.value = cur;
  }
  async function openStream() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    const id = $('camSel').value;
    stream = await navigator.mediaDevices.getUserMedia({video: id ? {deviceId: {exact: id}, width: {ideal: 640}, height: {ideal: 360}} : {width: {ideal: 640}, height: {ideal: 360}}, audio: false});
    video.srcObject = stream; await video.play(); lastVT = -1;
    await listCams();
    const s = stream.getVideoTracks()[0].getSettings(); if (s.deviceId) $('camSel').value = s.deviceId;
  }
  function closeDetectors() {
    if (worker) { try { worker.postMessage({type: 'close'}); worker.terminate(); } catch (e) {} worker = null; }
    if (landmarker) { try { landmarker.close(); } catch (e) {} landmarker = null; }
    wBusy = false;
  }
  function initWorker(del, limit) {
    return new Promise((resolve, reject) => {
      const w = new Worker('poseworker.js?v=14'); let done = false;
      const fail = e => { if (done) return; done = true; clearTimeout(to); try { w.terminate(); } catch (x) {} reject(e); };
      const to = setTimeout(() => fail(new Error('timeout')), limit || 45000);
      w.onmessage = ev => {
        const m = ev.data;
        if (m.type === 'ready' && !done) { done = true; clearTimeout(to); delegateName = m.delegate + ' (worker)'; resolve(w); }
        else if (m.type === 'error') fail(new Error(m.msg));
        else if (m.type === 'result') onWorkerResult(m);
      };
      w.onerror = () => fail(new Error('error del worker'));
      w.postMessage({type: 'init', task: MODE, wasm: new URL('./vendor/mediapipe/wasm', location.href).href, model: modelUrl(), n: taskN(N), delegate: del || 'GPU'});
    });
  }
  function onWorkerResult(m) {
    wBusy = false; if (!camOn || !wInfo) return;
    detMs = detMs * 0.8 + m.ms * 0.2; detCount++; detN++;
    if (BODY) processPoses(m.lm || [], wInfo.sw, wInfo.vh, true);
    else if (MODE === 'hands') processHands((m.res && m.res.hands) || [], wInfo.sw, wInfo.vh);
    else if (MODE === 'seg') processSeg(m.res && m.res.mask, wInfo.sw, wInfo.vh);
    else processFaces((m.res && m.res.faces) || [], wInfo.sw, wInfo.vh);
  }
  async function startCamera() {
    if (SIM) { camOn = true; return; }
    if ((landmarker || worker) && lmN === N) {
      if (!stream || !stream.active) await openStream();
      camOn = true; return;
    }
    closeDetectors();
    const what = BODY ? 'pose' : MODE === 'hands' ? 'manos' : MODE === 'seg' ? 'silueta' : 'cara', t0 = Date.now();
    const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); msg('Cargando detector de ' + what + '… ' + s + ' s' + (s > 6 ? ' (la primera vez descarga unos MB, espera)' : '')); }, 500);
    msg('Cargando detector de ' + what + '…');
    try {
    if (typeof Worker !== 'undefined' && !new URLSearchParams(location.search).has('noworker')) {
      try { worker = await initWorker('GPU', 20000); }
      catch (e) {
        console.warn('Worker GPU no disponible, pruebo CPU:', e);
        try { worker = await initWorker('CPU', 40000); } catch (e2) { console.warn('Worker no disponible, uso hilo principal:', e2); worker = null; }
      }
    }
    if (!worker) {
      const mp = await import('./vendor/mediapipe/vision_bundle.mjs');
      const fs = await mp.FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe/wasm', location.href).href);
      const opts = d => {
        const o = {baseOptions: {modelAssetPath: modelUrl(), delegate: d}, runningMode: 'VIDEO'};
        if (BODY) o.numPoses = N; else if (MODE === 'hands') o.numHands = taskN(N); else if (MODE === 'seg') { o.outputCategoryMask = true; o.outputConfidenceMasks = false; } else { o.numFaces = N; o.outputFaceBlendshapes = true; }
        return o;
      };
      const Cls = BODY ? mp.PoseLandmarker : MODE === 'hands' ? mp.GestureRecognizer : MODE === 'seg' ? mp.ImageSegmenter : mp.FaceLandmarker;
      try { landmarker = await Cls.createFromOptions(fs, opts('GPU')); delegateName = 'GPU'; }
      catch (e) { landmarker = await Cls.createFromOptions(fs, opts('CPU')); delegateName = 'CPU'; }
    }
    lmN = N;
    clearInterval(tick);
    msg('Abriendo cámara…'); await openStream();
    camOn = true; msg('');
    } finally { clearInterval(tick); }
  }
  function stopCamera() {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    camOn = false;
  }
  $('camSel').addEventListener('change', () => { if (camOn && !SIM) openStream().catch(e => msg('Error cámara: ' + e.message)); });

  function detect() {
    if (!camOn) return;
    if (SIM) {
      detCount++; bright = 130;
      if (BODY) processPoses(window.__simPoses || [], 1000, 600);
      else if (MODE === 'hands') setHands(window.__simHands || []);
      else if (MODE === 'seg') setMask(window.__simMask || null);
      else setFaces(window.__simFaces || []);
      return;
    }
    if (video.readyState < 2 || video.currentTime === lastVT) return;
    lastVT = video.currentTime;
    const vw = video.videoWidth, vh0 = video.videoHeight;
    const half = $('half').checked || vw / vh0 > 2.5;
    const srcW = half ? Math.floor(vw / 2) : vw, gs = Math.min(1, QGRAB[Q] / srcW);
    const sw = Math.round(srcW * gs), vh = Math.round(vh0 * gs);
    if (grab.width !== sw || grab.height !== vh) { grab.width = sw; grab.height = vh; }
    gctx.drawImage(video, 0, 0, srcW, vh0, 0, 0, sw, vh);
    detCount++;
    if (performance.now() - lastBrT > 500) {
      lastBrT = performance.now(); bctx.drawImage(grab, 0, 0, 32, 18);
      const d = bctx.getImageData(0, 0, 32, 18).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      bright = s / (d.length / 4);
    }
    const nowM = performance.now(); if (nowM - lastDetStart < QGAP[Q]) return;
    if (worker) {
      if (wBusy) return;
      lastDetStart = nowM;
      wBusy = true; const ts = performance.now(), info = {sw, vh};
      createImageBitmap(grab).then(bmp => {
        if (!worker) { bmp.close(); wBusy = false; return; }
        wInfo = info; worker.postMessage({type: 'frame', bmp, ts}, [bmp]);
      }).catch(() => { wBusy = false; });
      return;
    }
    lastDetStart = nowM; const t0 = performance.now();
    if (BODY) {
      const res = landmarker.detectForVideo(grab, t0);
      detMs = detMs * 0.8 + (performance.now() - t0) * 0.2; detN++;
      processPoses(res.landmarks || [], sw, vh, true);
    } else if (MODE === 'hands') {
      const r = landmarker.recognizeForVideo(grab, t0);
      detMs = detMs * 0.8 + (performance.now() - t0) * 0.2; detN++;
      processHands((r.landmarks || []).map((l, i) => ({lm: l, gesture: r.gestures && r.gestures[i] && r.gestures[i][0] ? r.gestures[i][0].categoryName : 'None'})), sw, vh);
    } else if (MODE === 'seg') {
      const r = landmarker.segmentForVideo(grab, t0), mk = r.categoryMask;
      detMs = detMs * 0.8 + (performance.now() - t0) * 0.2; detN++;
      let mask = null;
      if (mk) {
        const src = mk.getAsUint8Array(), sw0 = mk.width, sh0 = mk.height, MW = 128, MH = 72, o = new Uint8Array(MW * MH);
        for (let y = 0; y < MH; y++) { const row = ((y + 0.5) * sh0 / MH | 0) * sw0; for (let x = 0; x < MW; x++) o[y * MW + x] = src[row + ((x + 0.5) * sw0 / MW | 0)] === 0 ? 1 : 0; }
        mask = {w: MW, h: MH, data: o};
      }
      try { r.close(); } catch (e) {}
      processSeg(mask, sw, vh);
    } else {
      const r = landmarker.detectForVideo(grab, t0);
      detMs = detMs * 0.8 + (performance.now() - t0) * 0.2; detN++;
      processFaces((r.faceLandmarks || []).map((l, i) => {
        const bs = {}; for (const c of (r.faceBlendshapes && r.faceBlendshapes[i] ? r.faceBlendshapes[i].categories : [])) bs[c.categoryName] = c.score;
        return {lm: l, bs};
      }), sw, vh);
    }
  }
  /* ---- manos y cara: de los puntos crudos a valores fáciles para los juegos (todo en píxeles del lienzo, en espejo) ---- */
  const HAND_BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  function processHands(list, sw, vh) {
    const hs = list.map(h => {
      const l = h.lm, px = i => (1 - l[i].x) * W, py = i => l[i].y * H;
      const cx = [0, 5, 9, 13, 17].reduce((s, i) => s + px(i), 0) / 5, cy = [0, 5, 9, 13, 17].reduce((s, i) => s + py(i), 0) / 5;
      const size = Math.hypot(px(0) - px(9), py(0) - py(9));
      const tip = [4, 8, 12, 16, 20].map(i => ({x: px(i), y: py(i)}));
      return {x: cx, y: cy, size, gesture: h.gesture || 'None', tip, index: tip[1], lm: l,
        pinch: Math.hypot(px(4) - px(8), py(4) - py(8)) / Math.max(10, size)};
    });
    hs.sort((a, b) => a.x - b.x);
    setHands(hs);
    testInfo.w = sw; testInfo.h = vh;
    drawPreviewTask();
  }
  function setHands(hs) {
    E.hands = hs;
    T.forEach((t, i) => { t.present = i === 0 ? hs.length > 0 : hs.length > i; });
  }
  /* ---- silueta: máscara 128x72 (1 = persona) en la orientación de la cámara; los helpers hacen el espejo ---- */
  let maskCv = null, maskImg = null, maskDirty = true;
  function processSeg(mask, sw, vh) {
    setMask(mask);
    testInfo.w = sw; testInfo.h = vh;
    drawPreviewTask();
  }
  function setMask(mask) {
    E.mask = mask; maskDirty = true;
    let n = 0; if (mask) { const d = mask.data; for (let i = 0; i < d.length; i += 3) n += d[i]; E.cover = n * 3 / d.length; } else E.cover = 0;
    T.forEach((t, i) => { t.present = i === 0 && E.cover >= 0.015; });
  }
  E.mask = null; E.cover = 0;
  E.maskAt = (x, y) => {
    const m = E.mask; if (!m) return 0;
    const mx = Math.floor((1 - x / W) * m.w), my = Math.floor(y / H * m.h);
    return mx < 0 || my < 0 || mx >= m.w || my >= m.h ? 0 : m.data[my * m.w + mx];
  };
  E.maskCover = (x, y, r) => {                                      // fracción (0..1) del círculo ocupada por el cuerpo
    let n = 0, k = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { if (i * i + j * j > 5) continue; k++; n += E.maskAt(x + i * r / 2, y + j * r / 2); }
    return n / k;
  };
  E.drawMask = (c, color, alpha) => {                               // pinta la silueta (en espejo) sobre el lienzo
    const m = E.mask; if (!m) return;
    if (!maskCv) { maskCv = document.createElement('canvas'); maskCv.width = m.w; maskCv.height = m.h; maskImg = maskCv.getContext('2d').createImageData(m.w, m.h); }
    if (maskDirty || E.maskColor !== color) {
      const rgb = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)], d = maskImg.data;
      for (let i = 0; i < m.data.length; i++) { const v = m.data[i]; d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = v ? 255 : 0; }
      maskCv.getContext('2d').putImageData(maskImg, 0, 0); maskDirty = false; E.maskColor = color;
    }
    c.save(); c.globalAlpha = alpha == null ? 1 : alpha; c.imageSmoothingEnabled = true; c.translate(W, 0); c.scale(-1, 1); c.drawImage(maskCv, 0, 0, W, H); c.restore();
  };
  const bsv = (bs, k) => (bs && bs[k]) || 0;
  const prevBs = [];                                                 // suavizado temporal de los blendshapes (quita el parpadeo del detector)
  function smoothBs(raw, i) {
    const p = prevBs[i] || (prevBs[i] = {}), out = {};
    for (const k in raw) { const a = k.startsWith('eyeBlink') ? 0.8 : 0.5; out[k] = p[k] === undefined ? raw[k] : p[k] + (raw[k] - p[k]) * a; p[k] = out[k]; }
    return out;
  }
  function processFaces(list, sw, vh) {
    const fs = list.map((f, fi) => {
      const l = f.lm, b = f.bs ? smoothBs(f.bs, fi) : {}, px = i => (1 - l[i].x) * W, py = i => l[i].y * H;
      const w = Math.max(20, Math.hypot(px(234) - px(454), py(234) - py(454)));
      const eyeA = {x: px(33), y: py(33)}, eyeB = {x: px(263), y: py(263)}, le = eyeA.x < eyeB.x ? eyeA : eyeB, re = eyeA.x < eyeB.x ? eyeB : eyeA;
      const mx = (px(234) + px(454)) / 2, midEyeY = (le.y + re.y) / 2, mouthY = py(13);
      return {x: px(1), y: py(1), w, lm: l, bs: b,
        smile: (bsv(b, 'mouthSmileLeft') + bsv(b, 'mouthSmileRight')) / 2,
        open: bsv(b, 'jawOpen'),
        brows: Math.max(bsv(b, 'browInnerUp'), (bsv(b, 'browOuterUpLeft') + bsv(b, 'browOuterUpRight')) / 2),
        frown: (bsv(b, 'browDownLeft') + bsv(b, 'browDownRight')) / 2,
        sad: (bsv(b, 'mouthFrownLeft') + bsv(b, 'mouthFrownRight')) / 2,
        blinkL: bsv(b, 'eyeBlinkLeft'), blinkR: bsv(b, 'eyeBlinkRight'),
        wide: (bsv(b, 'eyeWideLeft') + bsv(b, 'eyeWideRight')) / 2,
        pucker: bsv(b, 'mouthPucker'), cheek: bsv(b, 'cheekPuff'), tongue: bsv(b, 'tongueOut'),
        tilt: Math.atan2(re.y - le.y, re.x - le.x),                              // + = cabeza inclinada hacia la derecha de la pantalla
        yaw: (px(1) - mx) / (w / 2),                                             // -1..1 girar a los lados
        pitch: (py(1) - midEyeY) / Math.max(10, mouthY - midEyeY) - 0.55,         // + = mirar abajo
        mouth: {x: px(13), y: (py(13) + py(14)) / 2, w: Math.abs(px(61) - px(291))}};
    });
    fs.sort((a, b) => a.x - b.x);
    setFaces(fs);
    testInfo.w = sw; testInfo.h = vh;
    drawPreviewTask();
  }
  function setFaces(fs) {
    E.faces = fs;
    T.forEach((t, i) => { t.present = fs.length > i; });
  }
  function drawPreviewTask() {
    const pw = camCv.width = 360, ph = camCv.height = Math.round(360 * (testInfo.h || 9) / (testInfo.w || 16));
    pctx.save(); pctx.translate(pw, 0); pctx.scale(-1, 1); pctx.drawImage(grab, 0, 0, pw, ph); pctx.restore();
    pctx.fillStyle = '#69db7c'; pctx.strokeStyle = '#69db7c'; pctx.lineWidth = 2;
    for (const h of E.hands || []) {
      for (const [a, b] of HAND_BONES) { pctx.beginPath(); pctx.moveTo((1 - h.lm[a].x) * pw, h.lm[a].y * ph); pctx.lineTo((1 - h.lm[b].x) * pw, h.lm[b].y * ph); pctx.stroke(); }
    }
    if (MODE === 'seg' && E.mask) {
      const m = E.mask, id = pctx.getImageData(0, 0, pw, ph), d = id.data;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) if (m.data[Math.floor(y / ph * m.h) * m.w + Math.floor((1 - x / pw) * m.w)]) { const i = (y * pw + x) * 4; d[i] = d[i] * 0.4; d[i + 1] = d[i + 1] * 0.4 + 150; d[i + 2] = d[i + 2] * 0.4; }
      pctx.putImageData(id, 0, 0);
    }
    for (const f of E.faces || []) for (let i = 0; i < f.lm.length; i += 6) pctx.fillRect((1 - f.lm[i].x) * pw - 1, f.lm[i].y * ph - 1, 2, 2);
  }
  function processPoses(list, sw, vh, draw) {
    const cand = [];
    for (const lm of list) {
      if (!lm || lm[11].visibility < 0.5 || lm[12].visibility < 0.5) continue;
      const a = lm[11], b = lm[12];
      const c = {lm, mx: 1 - (a.x + b.x) / 2, midY: (a.y + b.y) / 2 * vh, swPx: Math.max(20, Math.hypot((a.x - b.x) * sw, (a.y - b.y) * vh)), tr: -1, lean: null};
      const wr = lm[16], wl = lm[15];
      c.armR = wr && wr.visibility > 0.4 ? (c.midY - wr.y * vh) / c.swPx : null;
      c.armL = wl && wl.visibility > 0.4 ? (c.midY - wl.y * vh) / c.swPx : null;
      const h1 = lm[23], h2 = lm[24];
      if (h1 && h2 && h1.visibility > 0.5 && h2.visibility > 0.5) {
        const hx = (h1.x + h2.x) / 2, hy = (h1.y + h2.y) / 2, sx = (a.x + b.x) / 2, sy = (a.y + b.y) / 2;
        const torso = Math.max(20, Math.hypot((hx - sx) * sw, (hy - sy) * vh));
        c.lean = (hx - sx) * sw / torso;
      }
      cand.push(c);
    }
    T.forEach(t => { t.present = false; });
    if (E.state === 'calib' || E.state === 'test') { cand.sort((a, b) => a.mx - b.mx); cand.slice(0, N).forEach((c, i) => c.tr = i); }
    else {
      const pairs = [];
      T.forEach((t, ti) => { if (t.x === null) return; cand.forEach((c, ci) => { const d = Math.abs(c.mx - t.x); if (d < 0.3) pairs.push([d, ti, ci]); }); });
      pairs.sort((p, q) => p[0] - q[0]);
      const tu = new Set(), cu = new Set();
      for (const [, ti, ci] of pairs) { if (tu.has(ti) || cu.has(ci)) continue; tu.add(ti); cu.add(ci); cand[ci].tr = ti; }
    }
    const sens = +$('sens').value;
    for (const c of cand) {
      if (c.tr < 0) continue;
      const t = T[c.tr];
      t.present = true; t.x = (E.state === 'calib' || t.x === null) ? c.mx : t.x * 0.7 + c.mx * 0.3;
      t.midY = c.midY; t.sw = c.swPx; t.mx = c.mx; t.lean = c.lean; t.lm = c.lm;
      t.swFrac = c.swPx / sw; t.shY = c.midY / vh; t.swH = c.swPx / vh; t.hips = c.lean != null; t.armsVis = c.armR !== null && c.armL !== null;
      const hi = 0.6 / sens, lo = 0.3 / sens;
      t.armRon = c.armR !== null && (t.armRon ? c.armR > lo : c.armR > hi);
      t.armLon = c.armL !== null && (t.armLon ? c.armL > lo : c.armL > hi);
      if (t.base !== null) {
        const dev = (t.base - c.midY) / c.swPx;
        t.devS = t.devS * 0.5 + dev * 0.5;
        if (!t.latch && t.devS > jT()) { t.latch = true; t.edge = true; }
        else if (t.latch && t.devS < jT() * 0.5) t.latch = false;
        t.duck = t.devS < -dT();
        if (Math.abs(t.devS) < 0.12) t.base += (c.midY - t.base) * 0.02;
      }
    }
    testInfo.cand = cand; testInfo.w = sw; testInfo.h = vh;
    if (draw) drawPreview(cand, sw, vh);
  }
  function drawPreview(cand, sw, vh) {
    const pw = camCv.width = 360, ph = camCv.height = Math.round(360 * vh / sw);
    pctx.save(); pctx.translate(pw, 0); pctx.scale(-1, 1); pctx.drawImage(grab, 0, 0, pw, ph); pctx.restore();
    pctx.lineWidth = 3;
    for (const c of cand) {
      pctx.strokeStyle = c.tr >= 0 ? COLORS[c.tr] : '#888';
      for (const [a, b] of BONES) {
        const p = c.lm[a], q = c.lm[b]; if (p.visibility < 0.4 || q.visibility < 0.4) continue;
        pctx.beginPath(); pctx.moveTo((1 - p.x) * pw, p.y * ph); pctx.lineTo((1 - q.x) * pw, q.y * ph); pctx.stroke();
      }
    }
  }

  /* ---------------- ayudas para los juegos ---------------- */
  // posición (en píxeles del lienzo, espejo) de la mano 'R' (derecha de la persona) o 'L' del jugador i; null si no se ve
  E.hand = (i, side) => {
    const t = T[i]; if (!t || !t.present || !t.lm) return null;
    const wr = t.lm[side === 'R' ? 16 : 15], el = t.lm[side === 'R' ? 14 : 13];
    if (!wr || wr.visibility < 0.35) return null;
    let x = wr.x, y = wr.y;
    if (el && el.visibility > 0.3) { x += (wr.x - el.x) * 0.35; y += (wr.y - el.y) * 0.35; }   // punta de la mano
    return {x: (1 - x) * W, y: y * H};
  };
  E.drawFeed = (c, alpha) => {
    if (!E.hasFeed || Q >= 3) return false;
    c.save(); c.globalAlpha = alpha; c.translate(W, 0); c.scale(-1, 1); c.drawImage(grab, 0, 0, W, H); c.restore();
    return true;
  };
  E.drawSkeleton = (c, i, lw = 4) => {
    const t = T[i]; if (!t || !t.present || !t.lm) return;
    c.strokeStyle = COLORS[i]; c.lineWidth = lw; c.lineCap = 'round';
    for (const [a, b] of BONES) {
      const p = t.lm[a], q = t.lm[b]; if (p.visibility < 0.4 || q.visibility < 0.4) continue;
      c.beginPath(); c.moveTo((1 - p.x) * W, p.y * H); c.lineTo((1 - q.x) * W, q.y * H); c.stroke();
    }
    const n = t.lm[0]; if (n && n.visibility > 0.4) { c.fillStyle = COLORS[i]; c.beginPath(); c.arc((1 - n.x) * W, n.y * H, 12, 0, 7); c.fill(); }
  };
  E.edgeAny = () => T.some(t => t.edge);
  E.bigText = (t, x, y, size, col) => {
    ctx.font = `800 ${size}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, size / 7); ctx.strokeStyle = '#000b'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y);
  };
  E.panel = (x, y, w, h) => { ctx.fillStyle = '#0a0d1acc'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 1; ctx.stroke(); };
  E.over = () => { E.state = 'over'; E.overT = 0; E.restartReq = false; stopMusic(); window.camAds && camAds.gameOver(); };
  E.ranking = (rows, title) => {       // rows: [{i, text}] ya ordenadas; pantalla de resultados estándar
    ctx.fillStyle = '#000c'; ctx.fillRect(0, 0, W, H);
    E.bigText(title, W / 2, 110, 54, '#ffd43b');
    const medals = ['#ffd43b', '#ced4da', '#e8a070', '#868e96'];
    rows.forEach((r, k) => {
      const y = 150 + k * 58; E.panel(W / 2 - 230, y, 460, 48);
      ctx.fillStyle = medals[k]; ctx.beginPath(); ctx.arc(W / 2 - 200, y + 24, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#10131f'; ctx.font = '800 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText(k + 1, W / 2 - 200, y + 30);
      ctx.textAlign = 'left'; ctx.font = '700 20px system-ui'; ctx.fillStyle = COLORS[r.i]; ctx.fillText(NAMES[r.i], W / 2 - 170, y + 31);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(r.text, W / 2 + 210, y + 31);
    });
    if (E.overT > 1.2) E.bigText(E.usingCam ? (BODY ? '¡Salta para jugar otra vez!' : MODE === 'hands' ? 'Muestra la mano abierta para jugar otra vez' : MODE === 'seg' ? 'Toca la pantalla o pulsa Espacio para jugar otra vez' : '¡Abre bien la boca para jugar otra vez!') : 'Pulsa Espacio para jugar otra vez', W / 2, H - 50, 26, '#69db7c');
  };

  /* ---------------- estados ---------------- */
  function begin() {
    E.t = 0; E.overT = 0; E.restartReq = false; E.confirmT = 0; E.state = 'play';
    $('pauseMenu').style.display = 'none';
    if (cfg.music) playMusic(cfg.music); else stopMusic();
    cfg.start(E);
  }
  E.begin = begin;
  function goMenu() {
    if (E.state === 'menu') return;
    E.state = 'menu'; stopMusic(); $('pauseMenu').style.display = 'none'; E.usingCam = false;
    $('menu').style.display = 'flex'; $('btnMenu').style.display = 'none'; msg('');
    if (cfg.onMenu) cfg.onMenu(E);
  }
  function pauseGame() { if (E.state !== 'play') return; E.state = 'pause'; $('pauseMenu').style.display = 'flex'; pauseMusic(); }
  function resumeGame() { if (E.state !== 'pause') return; E.state = 'play'; $('pauseMenu').style.display = 'none'; resumeMusic(); }
  const togglePause = () => { if (E.state === 'play') pauseGame(); else if (E.state === 'pause') resumeGame(); };

  $('btnKey').onclick = () => { unlock(); stopCamera(); N = Math.min(+$('nPlayers').value, cfg.kbMax || 1); E.usingCam = false; $('menu').style.display = 'none'; begin(); };
  $('btnCam').onclick = async () => {
    unlock(); N = +$('nPlayers').value;
    try { await startCamera(); } catch (e) { msg('No se pudo iniciar la cámara: ' + e.message); return; }
    T.length = 0; for (let i = 0; i < N; i++) T.push(mkTracker());
    E.usingCam = true; $('menu').style.display = 'none'; E.calT = 0; E.state = 'calib';
    if (!BODY) begin();                                    // manos y cara no necesitan calibración
  };
  $('btnTest').onclick = async () => {
    unlock(); N = +$('nPlayers').value;
    try { await startCamera(); } catch (e) { msg('No se pudo iniciar la cámara: ' + e.message); return; }
    T.length = 0; for (let i = 0; i < N; i++) T.push(mkTracker());
    E.usingCam = true; $('menu').style.display = 'none'; E.state = 'test';
  };
  const testRecal = () => T.forEach(t => { t.base = null; });
  const testPlay = () => { if (E.state !== 'test') return; if (!BODY) { begin(); return; } T.forEach(t => { t.base = null; t.samples = []; }); E.calT = 0; E.state = 'calib'; };
  $('btnTestPlay').onclick = testPlay; $('btnTestRecal').onclick = testRecal; $('btnTestMenu').onclick = goMenu;
  $('btnMenu').onclick = goMenu; $('btnPause').onclick = pauseGame; $('pResume').onclick = resumeGame;
  $('pRestart').onclick = () => { if (E.usingCam) { begin(); } else begin(); };
  $('pMenu').onclick = goMenu;
  $('pQual').textContent = qLabel();
  $('pQual').onclick = () => {
    const order = ['auto', '0', '1', '2', '3']; qMode = order[(order.indexOf(qMode) + 1) % order.length];
    localStorage.setItem('camq', qMode); Q = qMode === 'auto' ? (lowEnd ? 2 : 0) : +qMode; qAcc = 0; qN = 0; applyQ(); $('pQual').textContent = qLabel();
  };
  function toggleFs() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(e => msg('Pantalla completa no disponible: ' + e.message));
  }
  $('btnFs').onclick = toggleFs;
  document.addEventListener('fullscreenchange', () => { $('btnFs').textContent = document.fullscreenElement ? '✕ Salir (F)' : '⛶ Pantalla completa (F)'; });
  $('sfxOn').checked = isSfx(); $('musOn').checked = isMus();
  $('sfxOn').onchange = e => { unlock(); setSfx(e.target.checked); };
  $('musOn').onchange = e => { unlock(); setMusic(e.target.checked); };
  cv.addEventListener('pointerdown', () => { if (E.state === 'over') E.restartReq = true; });

  addEventListener('keydown', e => {
    if (e.repeat) { if (cfg.onKey) cfg.onKey(E, e); return; }
    if (e.code === 'KeyF') { toggleFs(); return; }
    if (e.code === 'KeyP') { togglePause(); return; }
    if (e.code === 'Escape') { if (E.state === 'play' || E.state === 'pause') togglePause(); else goMenu(); return; }
    if (e.code === 'KeyM') { if (E.state === 'play') pauseGame(); else goMenu(); return; }
    if (E.state === 'test') { if (e.code === 'Enter') testPlay(); if (e.code === 'KeyR') testRecal(); return; }
    if (E.state === 'over' && (e.code === 'Space' || e.code === 'Enter')) { E.restartReq = true; e.preventDefault(); return; }
    if (cfg.onKey) cfg.onKey(E, e);
  });
  addEventListener('keyup', e => { if (cfg.onKeyUp) cfg.onKeyUp(E, e); });

  /* ---------------- bucle ---------------- */
  function testTick(dt, now) {
    if (now - lastFpsT > 1000) { fps = detCount * 1000 / (now - lastFpsT); detCount = 0; lastFpsT = now; }
    const inTest = E.state === 'test';
    $('testBar').style.display = inTest ? 'flex' : 'none';
    if (!BODY) $('btnTestRecal').style.display = 'none';
    $('btnPause').style.display = E.state === 'play' ? 'block' : 'none';
    $('btnMenu').style.display = E.state === 'over' ? 'block' : 'none';
    camCv.style.display = (camOn && !inTest && !cfg.hidePreview) ? 'block' : 'none';
    if (!inTest) return;
    T.forEach(t => {
      if (t.present && t.base === null) { t.base = t.midY; t.cx = t.mx; t.devS = 0; t.latch = false; t.axis = 0; }
      if (t.edge) { t.flash = 0.45; t.edge = false; }
      if (t.flash > 0) t.flash -= dt;
    });
  }
  function drawOverlays() {
    ctx.textAlign = 'center';
    if (E.state === 'calib') {
      ctx.fillStyle = '#000b'; ctx.fillRect(0, 0, W, H);
      const have = T.filter(t => t.present).length;
      if (have < N) { E.bigText('Colócate frente a la cámara', W / 2, 215, 42, '#fff'); E.bigText(`Jugadores detectados ${have}/${N}`, W / 2, 275, 30, have ? '#ffd43b' : '#ff8787'); }
      else { E.bigText('¡Quieto, de pie y centrado! Calibrando…', W / 2, 215, 38, '#fff'); E.bigText(Math.max(0, 2.5 - E.calT).toFixed(1) + ' s', W / 2, 290, 60, '#69db7c'); }
      if (cfg.hint) E.bigText(cfg.hint, W / 2, 350, 22, '#cbd5e1');
      T.forEach((t, i) => {
        const x = W / 2 + (i - (N - 1) / 2) * 70; ctx.fillStyle = t.present ? COLORS[i] : '#ffffff22'; ctx.beginPath(); ctx.arc(x, 400, 20, 0, 7); ctx.fill();
        ctx.fillStyle = '#10131f'; ctx.font = '700 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText(NAMES[i], x, 405);
      });
    }
    if (E.state === 'paused') { ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, W, H); E.bigText('No te veo…', W / 2, 270, 56, '#f0b429'); }
  }
  const GNAME = {Closed_Fist: 'Puño ✊', Open_Palm: 'Mano abierta ✋', Victory: 'Victoria ✌', Pointing_Up: 'Índice ☝', Thumb_Up: 'Pulgar arriba 👍', Thumb_Down: 'Pulgar abajo 👎', ILoveYou: 'Te quiero 🤟', None: '—'};
  E.GNAME = GNAME;
  function drawTaskTest() {
    const c = ctx; c.fillStyle = '#05070f'; c.fillRect(0, 0, W, H);
    if (!SIM && grab.width) { c.save(); c.globalAlpha = 0.92; c.translate(W, 0); c.scale(-1, 1); c.drawImage(grab, 0, 0, W, H); c.restore(); }
    c.lineWidth = 3; c.lineCap = 'round';
    const lines = [];
    if (MODE === 'seg') {
      E.drawMask(c, '#69db7c', 0.55);
      lines.push(E.cover >= 0.015 ? 'Veo tu silueta (' + Math.round(E.cover * 100) + '% de la imagen): mueve los brazos y comprueba que te sigue' : 'No veo a nadie: ponte frente a la cámara, con buena luz');
    } else if (MODE === 'hands') {
      c.strokeStyle = '#69db7c'; c.fillStyle = '#ffd43b';
      for (const h of E.hands) {
        if (h.lm) for (const [a, b] of HAND_BONES) { c.beginPath(); c.moveTo((1 - h.lm[a].x) * W, h.lm[a].y * H); c.lineTo((1 - h.lm[b].x) * W, h.lm[b].y * H); c.stroke(); }
        for (const p of h.tip || []) { c.beginPath(); c.arc(p.x, p.y, 6, 0, 7); c.fill(); }
        E.bigText(GNAME[h.gesture] || h.gesture, h.x, h.y - h.size - 18, 30, '#fff');
      }
      lines.push(E.hands.length ? `Veo ${E.hands.length} mano${E.hands.length > 1 ? 's' : ''}: prueba puño, mano abierta y victoria ✌` : 'No veo tus manos: muéstralas frente a la cámara, con buena luz');
    } else {
      c.fillStyle = '#69db7c';
      const bars = [['Sonrisa', 'smile'], ['Boca abierta', 'open'], ['Cejas arriba', 'brows'], ['Ceño', 'frown'], ['Ojo izq.', 'blinkL'], ['Ojo der.', 'blinkR'], ['Beso', 'pucker']];
      E.faces.forEach((f, k) => {
        if (f.lm) for (let i = 0; i < f.lm.length; i += 3) c.fillRect((1 - f.lm[i].x) * W - 1, f.lm[i].y * H - 1, 3, 3);
        if (k === 0) bars.forEach(([name, key], j) => {
          const y = 120 + j * 34, v = Math.min(1, f[key] || 0);
          E.panel(18, y - 20, 250, 30); c.fillStyle = '#69db7c'; c.fillRect(24, y - 12, 150 * v, 14); c.strokeStyle = '#fff4'; c.strokeRect(24, y - 12, 150, 14);
          c.fillStyle = '#fff'; c.font = '600 13px system-ui'; c.textAlign = 'left'; c.fillText(name, 182, y); c.fillStyle = '#69db7c';
        });
      });
      lines.push(E.faces.length ? 'Veo tu cara: sonríe, abre la boca, levanta las cejas, guiña un ojo' : 'No veo tu cara: mira a la cámara con buena luz y sin gorra');
    }
    E.bigText('Prueba de cámara', W / 2, 52, 34, '#fff');
    E.bigText(lines[0], W / 2, H - 70, 20, (MODE === 'hands' ? E.hands.length : MODE === 'seg' ? E.cover >= 0.015 : E.faces.length) ? '#69db7c' : '#ff8787');
    c.textAlign = 'center';
  }
  function drawTestScreen() {
    if (!BODY) return drawTaskTest();
    drawCamTest(ctx, {W, H, grab, hasImg: !SIM && grab.width > 0, imgW: SIM ? testInfo.w : (grab.width || 16), imgH: SIM ? testInfo.h : (grab.height || 9),
      T, N, cand: testInfo.cand, COLORS, NAMES, mode: 'none', bright, fps, sim: SIM, jT: jT(), dT: dT()});
  }
  let last = performance.now();
  function frame(now) {
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt); last = now;
    ctx.setTransform(rs, 0, 0, rs, 0, 0);
    if (E.state === 'play' && qMode === 'auto' && Q < 3 && document.visibilityState === 'visible' && rawDt < 0.25) {
      qAcc += rawDt; qN++;
      if (qAcc >= 2.5) { if (qAcc / qN * 1000 > 30) { Q++; applyQ(); qToast = 2.5; $('pQual').textContent = qLabel(); } qAcc = 0; qN = 0; }
    } else { qAcc = 0; qN = 0; }
    frameMs = frameMs * 0.95 + (now - lastFrameT) * 0.05; lastFrameT = now;
    if (E.usingCam) { detect(); T.forEach(t => { t.lost = t.present ? 0 : t.lost + dt; }); }
    testTick(dt, now);
    if (E.state === 'calib') {
      const all = T.length === N && T.every(t => t.present);
      if (!all) { E.calT = 0; T.forEach(t => t.samples = []); }
      else {
        E.calT += dt; if (E.calT > 1.5) T.forEach(t => t.samples.push({y: t.midY, mx: t.mx}));
        if (E.calT >= 2.5 && T.every(t => t.samples.length)) {
          T.forEach(t => { t.base = t.samples.reduce((a, s) => a + s.y, 0) / t.samples.length; t.cx = t.samples.reduce((a, s) => a + s.mx, 0) / t.samples.length; t.devS = 0; t.latch = false; t.edge = false; t.duck = false; });
          begin();
        }
      }
    } else if (E.state === 'play') {
      if (E.usingCam && BODY && T.every(t => t.lost > 1.0)) E.state = 'paused';
      E.t += dt; cfg.update(E, dt);
    } else if (E.state === 'paused') {
      if (T.some(t => t.present)) E.state = 'play';
    } else if (E.state === 'pause') {
      T.forEach(t => t.edge = false);
    } else if (E.state === 'over') {
      E.overT += dt;
      if (!BODY && MODE !== 'seg' && E.usingCam) {     // manos: palma abierta · cara: boca bien abierta
        const ok = MODE === 'hands' ? E.hands.some(h => h.gesture === 'Open_Palm') : E.faces.some(f => f.open > 0.6);
        E.confirmT = ok ? E.confirmT + dt : 0;
      }
      const go = E.restartReq || T.some(t => t.edge) || E.confirmT > 0.7; T.forEach(t => t.edge = false);
      if (E.overT > 1.2 && go) begin();
    }
    if (E.state === 'test') drawTestScreen();
    else { cfg.draw(E, ctx); drawOverlays(); }
    if (qToast > 0) { qToast -= dt; ctx.save(); ctx.globalAlpha = Math.min(1, qToast); ctx.font = '700 14px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#000a'; ctx.fillRect(W / 2 - 150, H - 40, 300, 28); ctx.fillStyle = '#ffd43b'; ctx.fillText('Rendimiento: calidad ' + QNAME[Q].toLowerCase(), W / 2, H - 21); ctx.restore(); }
    if (PERF) {
      if (now - detT0 > 1000) { detHz = detN * 1000 / (now - detT0); detN = 0; detT0 = now; }
      ctx.save(); ctx.fillStyle = '#000b'; ctx.fillRect(W - 250, 6, 244, 56); ctx.fillStyle = '#7CFC00'; ctx.font = '700 13px monospace'; ctx.textAlign = 'left';
      ctx.fillText('juego ' + (1000 / frameMs).toFixed(0) + ' fps · ' + frameMs.toFixed(1) + ' ms', W - 242, 24);
      ctx.fillText('detec ' + detHz.toFixed(0) + ' Hz · ' + detMs.toFixed(0) + ' ms', W - 242, 42);
      ctx.fillText((delegateName || '-') + ' · calidad ' + QNAME[Q], W - 242, 58); ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__E = E;
  return E;
}
