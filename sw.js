// Offline support: serve the game from cache, refresh the cache in the background.
const CACHE = 'kartoffel-v7';
const FILES = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icon.svg',
  ...['util', 'data', 'audio', 'announce', 'state', 'flow', 'intro', 'screens', 'combat', 'update', 'draw',
      'twists', 'kinds', 'modes', 'juice', 'online', 'desktop', 'options', 'content', 'steam', 'i18n-data', 'i18n', 'gfx3d', 'ragdoll', 'menu', 'touch', 'challenge', 'feedback', 'marketing', 'main'].map(n => `js/${n}.js`),
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => cached);
    return cached || fresh;
  }));
});
