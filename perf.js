// Utilidades de rendimiento compartidas por Cam Bros y el corredor:
//  - createBackend: detector de pose en Web Worker (con respaldo al hilo principal)
//  - createQuality: calidad adaptativa (resolucion del lienzo, tamano de captura, hueco entre detecciones)
import {poseModelFile, addModelSelect} from './posemodel.js';
addModelSelect();

export async function createBackend(N, onResult) {
  const b = {worker: null, busy: false, delegate: '', info: null, landmarker: null};
  const wasm = new URL('./vendor/mediapipe/wasm', location.href).href, model = new URL('./models/' + poseModelFile(), location.href).href;
  if (typeof Worker !== 'undefined' && !new URLSearchParams(location.search).has('noworker')) {
    try {
      b.worker = await new Promise((resolve, reject) => {
        const w = new Worker('poseworker.js?v=14'); let done = false;
        const fail = e => { if (done) return; done = true; clearTimeout(to); try { w.terminate(); } catch (x) {} reject(e); };
        const to = setTimeout(() => fail(new Error('timeout')), 45000);
        w.onmessage = ev => {
          const m = ev.data;
          if (m.type === 'ready' && !done) { done = true; clearTimeout(to); b.delegate = m.delegate + ' (worker)'; resolve(w); }
          else if (m.type === 'error') fail(new Error(m.msg));
          else if (m.type === 'result') { b.busy = false; if (b.info) onResult(m.lm || [], b.info, m.ms); }
        };
        w.onerror = () => fail(new Error('error del worker'));
        w.postMessage({type: 'init', wasm, model, n: N});
      });
    } catch (e) { console.warn('Worker no disponible, uso hilo principal:', e); b.worker = null; }
  }
  if (!b.worker) {
    const mp = await import('./vendor/mediapipe/vision_bundle.mjs');
    const fs = await mp.FilesetResolver.forVisionTasks(wasm);
    const opts = d => ({baseOptions: {modelAssetPath: model, delegate: d}, runningMode: 'VIDEO', numPoses: N});
    try { b.landmarker = await mp.PoseLandmarker.createFromOptions(fs, opts('GPU')); b.delegate = 'GPU'; }
    catch (e) { b.landmarker = await mp.PoseLandmarker.createFromOptions(fs, opts('CPU')); b.delegate = 'CPU'; }
  }
  // envia un fotograma (canvas) al detector; en modo hilo principal procesa de inmediato
  b.detect = (src, info) => {
    if (b.worker) {
      if (b.busy) return;
      b.busy = true;
      createImageBitmap(src).then(bmp => {
        if (!b.worker) { bmp.close(); b.busy = false; return; }
        b.info = info; b.worker.postMessage({type: 'frame', bmp, ts: performance.now()}, [bmp]);
      }).catch(() => { b.busy = false; });
    } else onResult(b.landmarker.detectForVideo(src, performance.now()).landmarks || [], info, 0);
  };
  b.close = () => {
    if (b.worker) { try { b.worker.postMessage({type: 'close'}); b.worker.terminate(); } catch (e) {} b.worker = null; }
    if (b.landmarker) { try { b.landmarker.close(); } catch (e) {} b.landmarker = null; }
  };
  return b;
}

export function createQuality(cv, ctx, W, H, pauseBtn) {
  const QS = [1, 0.8, 0.6, 0.5], QGAP = [0, 0, 40, 70], QGRAB = [480, 384, 320, 256], NAMES = ['Alta', 'Media', 'Baja', 'Mínima'];
  let mode = localStorage.getItem('camq') || 'auto';
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 4) <= 2;
  let Q = mode === 'auto' ? (lowEnd ? 2 : 0) : +mode, rs = 1, acc = 0, n = 0, toast = 0, lastDet = 0;
  const label = () => 'Calidad: ' + (mode === 'auto' ? 'Auto (' + NAMES[Q] + ')' : NAMES[Q]);
  const apply = () => {
    rs = QS[Q];
    const w = Math.round(W * rs), h = Math.round(H * rs);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = Q >= 2 ? 'low' : 'high';
    if (pauseBtn) pauseBtn.textContent = label();
  };
  apply();
  if (pauseBtn) pauseBtn.onclick = () => {
    const order = ['auto', '0', '1', '2', '3'];
    mode = order[(order.indexOf(mode) + 1) % order.length];
    localStorage.setItem('camq', mode); Q = mode === 'auto' ? (lowEnd ? 2 : 0) : +mode; acc = 0; n = 0; apply();
  };
  return {
    get q() { return Q; },
    get grabW() { return QGRAB[Q]; },
    // true si toca saltarse esta deteccion (hueco minimo entre detecciones en calidad baja)
    skipDetect() { const t = performance.now(); if (t - lastDet < QGAP[Q]) return true; lastDet = t; return false; },
    // llamar al inicio de cada fotograma
    begin(rawDt, playing) {
      ctx.setTransform(rs, 0, 0, rs, 0, 0);
      if (playing && mode === 'auto' && Q < 3 && document.visibilityState === 'visible' && rawDt < 0.25) {
        acc += rawDt; n++;
        if (acc >= 2.5) { if (acc / n * 1000 > 30) { Q++; apply(); toast = 2.5; } acc = 0; n = 0; }
      } else { acc = 0; n = 0; }
    },
    // llamar al final del fotograma
    end(dt) {
      if (toast <= 0) return;
      toast -= dt;
      ctx.save(); ctx.globalAlpha = Math.min(1, toast); ctx.font = '700 14px system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000a'; ctx.fillRect(W / 2 - 150, H - 40, 300, 28); ctx.fillStyle = '#ffd43b';
      ctx.fillText('Rendimiento: calidad ' + NAMES[Q].toLowerCase(), W / 2, H - 21); ctx.restore();
    },
  };
}
