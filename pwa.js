// PWA + movil: manifest, service worker, layout tactil horizontal, pantalla completa al primer toque.
(() => {
  const head = document.head;
  const add = (tag, attrs) => { const e = document.createElement(tag); Object.assign(e, attrs); head.appendChild(e); return e; };
  add('link', {rel: 'manifest', href: 'manifest.webmanifest'});
  add('link', {rel: 'apple-touch-icon', href: 'icons/icon-192.png'});
  add('meta', {name: 'theme-color', content: '#0a0d18'});
  add('meta', {name: 'mobile-web-app-capable', content: 'yes'});
  add('meta', {name: 'apple-mobile-web-app-capable', content: 'yes'});
  const vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.content = 'width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no';

  const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  const standalone = matchMedia('(display-mode:standalone)').matches || navigator.standalone || !!window.Capacitor;
  if (touch) document.documentElement.classList.add('touch');
  if (standalone) document.documentElement.classList.add('standalone');

  const st = add('style', {});
  st.textContent = `
html.touch,html.touch body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
html.touch canvas{touch-action:none}
html.touch #game{touch-action:none}
html.touch h1,html.touch .back,html.touch #panel,html.touch #btnFs{display:none!important}
html.touch body{min-height:100dvh;justify-content:center;background:#05070f}
html.touch #wrap{width:min(100vw,calc(100dvh*16/9));border-radius:0;box-shadow:none}
html.touch #menu{gap:6px;padding:8px;overflow-y:auto;justify-content:safe center}
html.touch #menu h2{font-size:clamp(20px,6vh,34px)}
html.touch #menu p{font-size:clamp(10px,2.8vh,13px);line-height:1.3;max-width:92%}
html.touch #menu h2{margin:0}
html.touch #menu button{padding:8px 14px;font-size:clamp(12px,3.4vh,16px)}
html.touch #testBar{position:fixed;top:max(6px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right));margin:0;gap:6px;z-index:40}
html.touch #testBar button{padding:6px 10px;font-size:12px;white-space:nowrap}
html.touch #btnPause{left:10px;bottom:10px;padding:8px 14px;font-size:13px}
@media (pointer:coarse){ html.touch .hub-kbd,html.touch .kbd-only{display:none!important} }
#rotate{display:none;position:fixed;inset:0;z-index:99999;background:#05070f;color:#fff;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;font:600 20px system-ui}
#rotate i{font-size:64px;font-style:normal;animation:rot 1.6s ease-in-out infinite}
@keyframes rot{0%,30%{transform:rotate(0)}70%,100%{transform:rotate(-90deg)}}
@media (orientation:portrait){ html.touch #rotate{display:flex} }
`;
  const r = document.createElement('div'); r.id = 'rotate'; r.innerHTML = '<i>📱</i><div>Gira el celular<br><small style="opacity:.7;font-weight:400">Estos juegos se juegan en horizontal</small></div>';
  addEventListener('DOMContentLoaded', () => document.body.appendChild(r));

  // primer toque: pantalla completa + bloqueo horizontal (si el navegador lo permite)
  if (touch && !window.Capacitor) {
    const go = async () => {
      removeEventListener('pointerdown', go, true);
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({navigationUI: 'hide'}); } catch (e) {}
      try { await screen.orientation.lock('landscape'); } catch (e) {}
    };
    if (!standalone) addEventListener('pointerdown', go, true);
    else try { screen.orientation.lock('landscape'); } catch (e) {}
  }


  // en el celular el enlace "Juegos" esta oculto: boton visible en el menu de cada juego
  addEventListener('DOMContentLoaded', () => {
    const m = document.getElementById('menu');
    if (!touch || !m || /(^|\/)(index\.html)?$/.test(location.pathname)) return;
    const b = document.createElement('button'); b.className = 'alt'; b.id = 'btnHub'; b.textContent = '← Juegos';
    b.style.cssText = 'position:absolute;top:8px;left:8px;padding:7px 14px;font-size:13px;z-index:30';
    b.onclick = () => { location.href = 'index.html'; };
    m.appendChild(b);
  });

  if (window.Capacitor) { const sc = document.createElement('script'); sc.src = 'ads.js?v=14'; head.appendChild(sc); }
  else { const sc = document.createElement('script'); sc.src = 'stats.js?v=1'; head.appendChild(sc); } // contador de visitas (solo web)

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.Capacitor)
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
