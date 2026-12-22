// PLAY ANTS! offline support.
// Every open runs one complete, matching set of files. We ask the network for the whole set first;
// if it all arrives within 2 seconds, that's what runs. If the signal is bad, the saved set runs right
// away, and the new one is saved for next time.
// Fonts: saved copy first, since they never change.
const CACHE = 'playants-v3', FONTS = 'playants-fonts', WAIT = 2000;
const SITE = ['index.html', 'levels.js', 'js/deals.js', 'js/levelgen.js', 'js/state.js', 'js/render.js', 'js/screens.js', 'js/input.js', 'manifest.webmanifest'];
const ICONS = ['icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png'];
const wait = ms => new Promise(r => setTimeout(r, ms));

// download the full set, bodies and all, before touching the saved copy
async function getSet() {
  return Promise.all(SITE.map(async f => {
    const res = await fetch(f, { cache: 'no-cache' });
    if (!res.ok) throw new Error(f + ' ' + res.status);
    return [f, new Response(await res.blob(), { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } })];
  }));
}
async function saveSet(set) { const c = await caches.open(CACHE); await Promise.all(set.map(([f, res]) => c.put(f, res))); }

self.addEventListener('install', e => {
  e.waitUntil((async () => { await saveSet(await getSet()); await (await caches.open(CACHE)).addAll(ICONS); await self.skipWaiting(); })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function openPage(e) {
  const c = await caches.open(CACHE);
  if (!await c.match('index.html')) return fetch(e.request);
  const job = getSet();
  const set = await Promise.race([job.catch(() => null), wait(WAIT).then(() => null)]);
  if (set) await saveSet(set);
  else e.waitUntil(job.then(async late => { await wait(12000); await saveSet(late); }).catch(() => { })); // not while this page is still loading its files
  return c.match('index.html');
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin || url.searchParams.has('check')) return; // the update check always asks the network
  if (req.mode === 'navigate') { e.respondWith(openPage(e)); return; }
  e.respondWith(caches.open(CACHE).then(async c => await c.match(url.origin + url.pathname) || fetch(req)));
});
