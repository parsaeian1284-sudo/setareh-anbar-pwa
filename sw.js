// هنگام هر انتشار این رشته را عوض کنید؛ نسخه‌ی کش باید با نسخه‌ی برنامه یکی باشد
const CACHE = 'setareh-anbar-v6.3.9';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './design.css',
  './setareh-logo-trim.png',
  './brand-mfs.png',
  './app.js',
  './addons.js',
  './lib/calc.js',
  './lib/backup.js',
  './lib/health.js',
  './lib/errors.js',
  './lib/waybill-lines.js',
  './scanner.js',
  './html5-qrcode.min.js',
  './logo.js',
  './cloud-config.js',
  './manifest.json',
  './viewer.html',
  './share.html',
  './icon-192.png',
  './icon-512.png',
  './setareh-emblem-192.png',
  './setareh-emblem-512.png',
  './setareh-emblem-clear-192.png',
  './setareh-emblem-clear-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await Promise.all(FILES.map((url) =>
        cache.add(url).catch((err) => {
          console.warn('[sw] cache add failed:', url, err && err.message ? err.message : err);
        })
      ));
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k).catch((err) => {
        console.warn('[sw] cache delete failed:', k, err && err.message ? err.message : err);
        return false;
      }))))
      .then(() => self.clients.claim())
      .catch((err) => console.warn('[sw] activate failed:', err && err.message ? err.message : err))
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting().catch((err) => console.warn('[sw] skipWaiting failed:', err && err.message ? err.message : err));
  }
});

function offlineResponse(request) {
  const navigational = request.mode === 'navigate';
  return caches.match(request, { ignoreSearch: true }).then((cached) => {
    if (cached) return cached;
    if (!navigational) return Promise.reject(new Error('offline'));
    return caches.match('./index.html', { ignoreSearch: true }).then((shell) => shell || Promise.reject(new Error('offline')));
  });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  if (url.search) {
    e.respondWith(fetch(e.request).catch(() => offlineResponse(e.request)));
    return;
  }

  e.respondWith(
    fetch(e.request).then((res) => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch((err) => {
          console.warn('[sw] cache put failed:', e.request.url, err && err.message ? err.message : err);
        });
      }
      return res;
    }).catch(() => offlineResponse(e.request))
  );
});
