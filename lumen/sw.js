/* Lumen service worker — app shell cache, offline-first */
const CACHE = 'lumen-v12';
const ASSETS = [
  '/urlhosting/lumen/', '/urlhosting/lumen/db.js', '/urlhosting/lumen/common.js',
  '/urlhosting/lumen/style.css', '/urlhosting/lumen/scan.js', '/urlhosting/lumen/icon.svg',
  '/urlhosting/lumen/manifest.webmanifest',
  '/urlhosting/lumen/site/', '/urlhosting/lumen/back/',
  '/urlhosting/lumen/back/count/', '/urlhosting/lumen/back/crm/', '/urlhosting/lumen/back/pos/',
  '/urlhosting/lumen/back/labels/', '/urlhosting/lumen/back/barcodes/', '/urlhosting/lumen/site/account.html', '/urlhosting/lumen/pdf.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      if (res.ok && new URL(e.request.url).origin === location.origin) caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('/urlhosting/lumen/')))
  );
});
