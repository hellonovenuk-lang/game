// Offline support. __VERSION__ and the file list are filled in by vite.config.ts at build time.
const CACHE = 'gatecrash-__VERSION__', FILES = [/*FILES*/];
// Hosts add Vary headers that would make identical files miss; URLs are already content-hashed.
const ANY = { ignoreVary: true };
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gatecrash-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') { // Newest version when online, instant fallback when not.
    e.respondWith((async () => {
      const cached = await caches.match('/', ANY), ctl = new AbortController(), t = cached && setTimeout(() => ctl.abort(), 2500);
      try { const res = await fetch(r, { signal: ctl.signal }); return res.ok || !cached ? res : cached; } catch { return cached || Response.error(); } finally { clearTimeout(t); }
    })());
    return;
  }
  e.respondWith(caches.match(r, ANY).then(c => c || fetch(r)));
});
