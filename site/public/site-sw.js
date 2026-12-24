// Public site service worker. Pages: network first (4 s), the saved copy when offline or very slow, so a page
// never points at CSS/JS from an older deploy. Hashed files (/_astro/, /pagefind/), fonts and pictures: cache first.
// Never touches /app/ or /api/ (the app and the API manage their own caching).
const V = 'site-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));
const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms));
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/app') || u.pathname.startsWith('/api/')) return;
  const page = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  e.respondWith((async () => {
    const c = await caches.open(V);
    if (page) {
      const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
      try { return await Promise.race([net, timeout(4000)]); }
      catch { return (await c.match(req)) || net; }
    }
    const hit = await c.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok && r.type === 'basic') c.put(req, r.clone());
    return r;
  })());
});
