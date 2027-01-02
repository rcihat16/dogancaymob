// Doğançay Mobilya – service worker
// Sayfalar: önce ağ (güncel sürüm), ağ yoksa önbellek. Kütüphaneler ve görseller: önbellek.
// Firestore / Auth istekleri ASLA önbelleğe alınmaz; veriler her zaman sunucudan gelir.
const SURUM = 'dm-v25';
const TEMEL = ['./', './index.html', './panel.html', './dolap.html', './assets/js/kesim-hesap.js', './assets/js/v9-dolap-hesap.js', './assets/js/v9-dolap-3b.js', './assets/js/v9-dolap-ekran.js', './site-ayarlar.js', './manifest.webmanifest',
  './assets/js/v2-guvenlik.js', './assets/marka/logo-yatay.svg', './assets/marka/logo-yatay-beyaz.svg', './assets/marka/favicon.svg', './assets/icon-192.png'];
const CDN = ['www.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(TEMEL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const ayniKaynak = u.origin === self.location.origin;
  const cdn = CDN.includes(u.hostname);
  if (!ayniKaynak && !cdn) return; // firestore.googleapis.com, identitytoolkit vb. dokunulmaz
  if (ayniKaynak && (r.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('.js'))) {
    e.respondWith(fetch(r).then(y => { const k = y.clone(); if (y.ok) caches.open(SURUM).then(c => c.put(r, k)); return y; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('./panel.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(x => x || fetch(r).then(y => {
    if (y.ok || y.type === 'opaque') { const k = y.clone(); caches.open(SURUM).then(c => c.put(r, k)); }
    return y;
  })));
});
