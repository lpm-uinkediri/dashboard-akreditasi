/**
 * Service worker - Sistem Informasi Akreditasi
 * - index.html: network-first (selalu ambil versi terbaru, luring pakai cache)
 * - aset & CDN: stale-while-revalidate
 * - API Apps Script & login Google: tidak pernah di-cache di sini
 *   (data terakhir disimpan aplikasi di localStorage)
 * Naikkan VERSION setiap kali mengubah file aset agar cache diperbarui.
 */
const VERSION = 'akreditasi-v2.0.0';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/style.css',
  './assets/js/config.js',
  './assets/js/api.js',
  './assets/js/app.js',
  './assets/js/admin.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function bolehCache(url) {
  return !/script\.google(usercontent)?\.com|accounts\.google\.com|googleapis\.com\/oauth|drive\.google\.com\/file/.test(url);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !bolehCache(req.url)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
