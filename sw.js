// PLAY ANTS! offline support.
// Game files: network first (so updates land right away), falling back to the saved copy when offline.
// Fonts: saved copy first, since they never change.
const CACHE = 'playants-v2';
const CORE = ['./', 'index.html', 'levels.js', 'js/levelgen.js', 'js/state.js', 'js/render.js', 'js/screens.js', 'js/input.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      // keep the latest copy of each file, stored without the cache-busting ?v= / ?check= stamp
      if (res.ok) c.put(url.pathname, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(url.pathname) || await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await c.match('index.html'));
      if (hit) return hit;
      throw err;
    }
  })());
});
