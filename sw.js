// Programın dosyalarını cihazda tutar, internet yokken de açılır. Dosya değişince SURUM artırılır.
const SURUM = 'defter-4';
const DOSYA = ['./', 'stil.css', 'ayar.js', 'defter.js', 'esit.js', 'app.js', 'manifest.webmanifest', 'ikon-192.png', 'ikon-180.png', ...['barlow-latin-400', 'barlow-latin-500', 'barlow-latin-600', 'barlow-latin-700', 'barlow-latin-ext-400', 'barlow-latin-ext-500', 'barlow-latin-ext-600', 'barlow-latin-ext-700', 'barlow-semi-condensed-latin-700', 'barlow-semi-condensed-latin-ext-700'].map(a => `yazi/${a}-normal.woff2`)];
addEventListener('install', e => e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYA.map(d => new Request(d, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('defter-') && k !== SURUM).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname) || u.pathname.endsWith('gizlilik.html')) return;
  e.respondWith(caches.open(SURUM).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
