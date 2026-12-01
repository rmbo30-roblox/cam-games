// Detector de pose en un Web Worker: el juego sigue dibujando fluido mientras MediaPipe trabaja aparte.
self.exports = {};
importScripts('vendor/mediapipe/vision_bundle_cjs.js');
const {FilesetResolver, PoseLandmarker} = self.exports;
let lm = null;
self.onmessage = async e => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const fs = await FilesetResolver.forVisionTasks(m.wasm);
      const opts = d => ({baseOptions: {modelAssetPath: m.model, delegate: d}, runningMode: 'VIDEO', numPoses: m.n});
      let delegate = 'GPU';
      try { lm = await PoseLandmarker.createFromOptions(fs, opts('GPU')); }
      catch (err) { lm = await PoseLandmarker.createFromOptions(fs, opts('CPU')); delegate = 'CPU'; }
      postMessage({type: 'ready', delegate});
    } catch (err) { postMessage({type: 'error', msg: String((err && err.message) || err)}); }
  } else if (m.type === 'frame') {
    const t0 = performance.now(); let out = [];
    try { out = lm.detectForVideo(m.bmp, m.ts).landmarks || []; } catch (err) {}
    try { m.bmp.close(); } catch (err) {}
    postMessage({type: 'result', lm: out, ms: performance.now() - t0});
  } else if (m.type === 'close') { try { lm && lm.close(); } catch (err) {} }
};
