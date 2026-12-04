// Contador de visitas (GoatCounter): sin cookies, sin datos personales. Solo en la web publicada.
// Para cambiar de cuenta, edita CODE (el subdominio de https://CODE.goatcounter.com).
(() => {
  const CODE = 'cam-games';
  window.CAM_STATS = {code: CODE, dashboard: 'https://' + CODE + '.goatcounter.com/'};
  if (!CODE) return;
  const h = location.hostname;
  if (!/^https?:$/.test(location.protocol)) return;                     // file://, capacitor://
  if (window.Capacitor) return;                                          // la app Android no cuenta
  if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.endsWith('.local')) return; // desarrollo
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return; // respeta "No rastrear"
  try { if (localStorage.getItem('skipgc') === 't') return; } catch (e) {} // mi dispositivo excluido (ver visitas.html)
  const s = document.createElement('script');
  s.async = true;
  s.dataset.goatcounter = 'https://' + CODE + '.goatcounter.com/count';
  s.src = 'https://gc.zgo.at/count.js';
  document.head.appendChild(s);
})();
