// version: c215dfab4c
// Service worker: guarda todo el juego (incluido MediaPipe y el modelo) para jugar sin internet.
const BASE = 'camgames-';
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const meta = await (await fetch('precache.json', {cache: 'no-store'})).json();
    const c = await caches.open(BASE + meta.version);
    await c.addAll(meta.files.map(f => new Request(f, {cache: 'reload'})));      // solo el núcleo; modelos y wasm se guardan al usarlos por primera vez
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const meta = await (await fetch('precache.json', {cache: 'no-store'})).json();
    for (const k of await caches.keys()) if (k.startsWith(BASE) && k !== BASE + meta.version) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, {ignoreSearch: true});
    if (hit) return hit;
    try {
      const r = await fetch(e.request);
      if (r.ok && r.status === 200 && /\/(models\/|vendor\/mediapipe\/wasm\/)/.test(u.pathname)) { const c = await caches.open('camgamesrt'); c.put(e.request, r.clone()); }
      return r;
    } catch (err) { return new Response('Sin conexión', {status: 503}); }
  })());
});
