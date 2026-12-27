/* EMERGENZA – service worker: funzionamento offline.
   La pagina viene cercata in rete per al massimo 3 secondi (così gli aggiornamenti arrivano da soli);
   se la rete manca o è lenta si apre subito la copia salvata sul dispositivo. */
const CACHE = 'emergenza-v5';
const WAIT = 3000;
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'fonts/open-sans-latin-400-normal.woff2', 'fonts/open-sans-latin-600-normal.woff2',
  'fonts/open-sans-latin-700-normal.woff2', 'fonts/open-sans-latin-800-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon-64.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
const page = req => new Promise(resolve => {
  let done = false;
  const fromCache = () => caches.match('index.html').then(r => r || caches.match('./'));
  const t = setTimeout(() => fromCache().then(r => { if (r && !done) { done = true; resolve(r); } }), WAIT);
  fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); }
    if (!done) { done = true; clearTimeout(t); resolve(res); }
  }).catch(() => fromCache().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || Response.error()); } }));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('version.txt')) return; /* sempre dalla rete */
  if (req.mode === 'navigate' || req.destination === 'document') { e.respondWith(page(req)); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
/* pulsante Aggiorna: scarica la nuova pagina senza limite di 3 secondi */
self.addEventListener('message', e => {
  if (e.data !== 'aggiorna') return;
  e.waitUntil(fetch('index.html', { cache: 'reload' }).then(r => { if (!r.ok) throw 0; return caches.open(CACHE).then(c => c.put('index.html', r)); })
    .then(() => e.ports[0].postMessage('ok'), () => e.ports[0].postMessage('no')));
});
