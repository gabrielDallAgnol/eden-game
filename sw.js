/* Eden's service worker: once the game has been opened online, it also opens with no network (the app on a phone's home screen).
 *
 * NETWORK FIRST, for everything on this site. Every GET goes to the network, and when the network answers, that answer is
 * what the page gets (a copy is kept on the side). A kept copy is used only when the network cannot be reached at all.
 * So online, the newest code always loads, as if this file did not exist; offline, the last copy that loaded is used.
 * Requests go out with cache: 'no-cache', so the browser's own HTTP cache checks with the server instead of handing back
 * a copy it was allowed to keep for a few minutes: a fresh page never runs with an old script.
 *
 * index.html registers it only over https on a real host (never on localhost, so work served by serve.py is never
 * cached), or with ?sw=1 in the address, to test it locally. ?sw=0 removes it and its cache (a later load without it
 * registers it again).
 * Bump VERSION only when the logic in this file changes; new game code needs nothing here.
 */
const VERSION = 'eden-v1';
const SCOPE = self.registration.scope;                 /* the folder the game is served from */
const CACHE = VERSION + ' ' + SCOPE;                   /* one cache per copy of the game, even when several share a host */
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'src/lang.js', 'src/sim.js', 'src/art.js', 'src/sprites.js', 'src/view.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

const keepable = res => res && res.status === 200 && res.type === 'basic';

/* On install, keep a copy of the game itself and of every sprite sheet assets/sprites/manifest.json names (the list
   src/sprites.js loads from), so one visit is enough to play offline. Best effort: whatever is missed now is kept the
   next time the page loads it. */
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const keep = async path => {
      try { const url = new URL(path, SCOPE).href, res = await fetch(url, { cache: 'no-cache' }); if (keepable(res)) await c.put(url, res.clone()); return res; } catch (err) { return null; }
    };
    const [list] = await Promise.all([keep('assets/sprites/manifest.json'), ...CORE.map(keep)]);
    try { const meta = await list.json(); await Promise.all(Object.values(meta).map(m => keep('assets/sprites/' + m.file))); } catch (err) { /* no list: the sprites are kept as they load */ }
  })());
});

/* On activate, drop the caches of older versions of this worker for this copy of the game, and take over open pages. */
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('eden-') && k.endsWith(' ' + SCOPE) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return;   /* left to the browser */
  /* pages are kept by address without the query, so index.html?seed=7 opens offline from the kept index.html */
  const nav = req.mode === 'navigate', key = nav ? url.origin + url.pathname : req;
  e.respondWith((async () => {
    let ask = req;
    try { ask = new Request(req, { cache: 'no-cache' }); } catch (err) { /* an older browser: send it as it came */ }
    let res;
    try { res = await fetch(ask); } catch (err) {
      /* no network: the last copy that loaded, if there is one. Nothing else ever reaches the kept copies: an answer from
         the server, even an error page, is passed on as it is. */
      const c = await caches.open(CACHE);
      let hit = await c.match(key);
      if (!hit && nav && (key === SCOPE || key === SCOPE + 'index.html')) hit = await c.match(key === SCOPE ? SCOPE + 'index.html' : SCOPE);
      if (hit) return hit;
      throw err;
    }
    if (keepable(res)) { const copy = res.clone(), kept = caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}); try { e.waitUntil(kept); } catch (err) { /* kept anyway */ } }
    return res;
  })());
});
