// Detector en un Web Worker (pose, manos o cara): el juego sigue dibujando fluido mientras MediaPipe trabaja aparte.
self.exports = {};
importScripts('vendor/mediapipe/vision_bundle_cjs.js');
const {FilesetResolver, PoseLandmarker, GestureRecognizer, FaceLandmarker} = self.exports;
let lm = null, task = 'pose';
const CLS = () => task === 'hands' ? GestureRecognizer : task === 'face' ? FaceLandmarker : PoseLandmarker;
self.onmessage = async e => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      task = m.task || 'pose';
      const fs = await FilesetResolver.forVisionTasks(m.wasm);
      const opts = d => {
        const o = {baseOptions: {modelAssetPath: m.model, delegate: d}, runningMode: 'VIDEO'};
        if (task === 'pose') o.numPoses = m.n;
        else if (task === 'hands') o.numHands = m.n;
        else { o.numFaces = m.n; o.outputFaceBlendshapes = true; }
        return o;
      };
      let delegate = 'GPU';
      try { lm = await CLS().createFromOptions(fs, opts('GPU')); }
      catch (err) { lm = await CLS().createFromOptions(fs, opts('CPU')); delegate = 'CPU'; }
      postMessage({type: 'ready', delegate});
    } catch (err) { postMessage({type: 'error', msg: String((err && err.message) || err)}); }
  } else if (m.type === 'frame') {
    const t0 = performance.now(); let out = [], res = null;
    try {
      if (task === 'pose') out = lm.detectForVideo(m.bmp, m.ts).landmarks || [];
      else if (task === 'hands') {
        const r = lm.recognizeForVideo(m.bmp, m.ts);
        res = {hands: (r.landmarks || []).map((l, i) => ({
          lm: l.map(p => ({x: p.x, y: p.y})),
          side: r.handedness && r.handedness[i] && r.handedness[i][0] ? r.handedness[i][0].categoryName : '',
          gesture: r.gestures && r.gestures[i] && r.gestures[i][0] ? r.gestures[i][0].categoryName : 'None',
          score: r.gestures && r.gestures[i] && r.gestures[i][0] ? r.gestures[i][0].score : 0}))};
      } else {
        const r = lm.detectForVideo(m.bmp, m.ts);
        res = {faces: (r.faceLandmarks || []).map((l, i) => {
          const bs = {}; const cats = r.faceBlendshapes && r.faceBlendshapes[i] ? r.faceBlendshapes[i].categories : [];
          for (const c of cats) bs[c.categoryName] = c.score;
          return {lm: l.map(p => ({x: p.x, y: p.y})), bs};
        })};
      }
    } catch (err) {}
    try { m.bmp.close(); } catch (err) {}
    postMessage({type: 'result', lm: out, res, ms: performance.now() - t0});
  } else if (m.type === 'close') { try { lm && lm.close(); } catch (err) {} }
};
