// هنگام هر انتشار این رشته را عوض کنید؛ نسخه‌ی کش باید با نسخه‌ی برنامه یکی باشد
const CACHE = 'setareh-anbar-v6.9.57';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './design.css',
  './mobo.css',
  './theme.css',
  './mobo-face.svg',
  './setareh-logo-full.png',
  './brand-mfs.png',
  './app.js',
  './addons.js',
  './lib/calc.js',
  './lib/backup.js',
  './lib/health.js',
  './lib/errors.js',
  './lib/waybill-lines.js',
  './lib/mobo-core.js',
  './lib/waybill-ocr.js',
  './lib/mobo-drag.js',
  // فقط کد کوچک tiny-ava پیش‌کش می‌شود؛ دانلود ۵۷ مگابایتی مدل هرگز اینجا
  // نیست و فقط با دکمه دانلود در پنل MOBO در کش جدا می‌نشیند.
  './lib/tiny-ava-core.js',
  './lib/tiny-ava-worker.js',
  './lib/wh-map-core.js',
  './mobo.js',
  './scanner.js',
  // html5-qrcode (۳۷۵KB) پیش‌کش نمی‌شود: اسکنر اول BarcodeDetector بومی را
  // می‌خواهد و این پشتیبان فقط هنگام نیاز لود و همان‌جا کش می‌شود.
  './logo.js',
  './cloud-config.js',
  './manifest.json',
  './fonts/vazirmatn.css',
  './viewer.html',
  './share.html',
  './icon-192.png',
  './icon-512.png',
  // آیکن‌هایی که index.html و CSS واقعاً استفاده می‌کنند (قبلاً کش نمی‌شدند و آفلاین لود نمی‌شدند)
  './setareh-emblem-192.png',
  './setareh-emblem-512.png',
  './setareh-emblem-clear-192.png',
  './setareh-emblem-clear-512.png',
  // صدای فارسی آفلاین MOBO (eSpeak NG / WASM) — تنبل بارگذاری می‌شود ولی
  // برای حرف زدن بدون اینترنت باید از اول پیش‌کش شده باشد.
  './vendor/spellophone/dist/browser.js',
  './vendor/spellophone/dist/core-w4y-vCu9.js',
  './vendor/spellophone/wasm/espeak-ng.js',
  './vendor/spellophone/wasm/espeak-ng.wasm.b64.txt',
  './vendor/spellophone/espeak-ng-data/manifest.json',
  './vendor/spellophone/espeak-ng-data/core.bin.gz.b64.txt',
  './vendor/spellophone/espeak-ng-data/fa_dict.gz.b64.txt',
  './vendor/spellophone/espeak-ng-data/en_dict.gz.b64.txt'
];

self.addEventListener('install', (e) => {
  // بدون skipWaiting اجباری: نسخه‌ی جدید فقط وقتی فعال می‌شود که کاربر
  // دکمه‌ی «بروزرسانی» را بزند. وگرنه نیمه‌کاره‌بودن کش/نسخه‌ها باعث
  // ناسازگاری app.js و addons.js می‌شد.
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await Promise.all(FILES.map((url) =>
        cache.add(url).catch((err) => {
          // خطای هر فایل جدا لاگ می‌شود؛ قبلاً بی‌صدا رد می‌شد و کش ناقص می‌ماند
          console.warn('[sw] cache add failed:', url, err && err.message ? err.message : err);
        })
      ));
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // کش صدای آفلاین tiny-ava (دانلود اختیاری حدود ۵۷ مگابایتی کاربر)
      // با به‌روزرسانی برنامه پاک نمی‌شود.
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'setareh-tiny-ava-v1').map((k) => caches.delete(k).catch((err) => {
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

// پاسخ آفلاین بر اساس نوع درخواست:
//   * ناوبری (باز کردن صفحه) → خودِ صفحه؛ اگر نبود index.html
//   * بقیه (JS/CSS/JSON) → قبلاً در همه‌ی حالت‌ها index.html برمی‌گشت؛ یعنی
//     یک HTML به‌جای JSON تحویل می‌شد و کد با خطای پارس شکست می‌خورد به‌جای
//     این‌که مسیر آفلاین خودش را برود. v5.9.4 برای این حالت‌ها reject می‌کرد
//     و باید همان رفتار بماند.
function offlineResponse(request) {
  const navigational = request.mode === 'navigate';
  // ignoreSearch: درخواست‌های نسخه‌دار (مثل ./app.js?v=6.8.4) باید به
  // نسخه‌ی کش‌شده‌ی بدون کوئری (./app.js) برسند؛ وگرنه آفلاین هیچ
  // JS/CSSای پیدا نمی‌شود و برنامه سفید لود می‌شود.
  return caches.match(request, { ignoreSearch: true }).then((cached) => {
    if (cached) return cached;
    if (!navigational) return Promise.reject(new Error('offline'));
    return caches.match('./index.html', { ignoreSearch: true }).then((shell) => shell || Promise.reject(new Error('offline')));
  });
}

self.addEventListener('fetch', (e) => {
  // فقط GET و same-origin؛ درخواست‌های Supabase/CDN دست‌نخورده رد می‌شوند
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  const version = CACHE.replace(/^.*-v/, '');
  const isNavigation = e.request.mode === 'navigate';
  const isStatic = /\.(?:js|css|png|jpg|jpeg|svg|json|txt|woff2?)$/.test(url.pathname);
  const queryVersion = url.searchParams.get('v');
  // دارایی ثابتِ همین نسخه کش‌اول است: قبلاً همه‌چیز شبکه‌اول بود و هر بار
  // باز شدن آنلاین، حدود ۱٫۹MB JS/CSS نسخه‌دار دوباره از شبکه می‌آمد؛
  // روی اینترنت کند همین «کندی MOBO و برنامه» بود. جستجو فقط داخل کش
  // همین نسخه انجام می‌شود تا نسخه‌ی قدیمی اشتباهی تحویل نشود و درخواست
  // نسخه‌ی دیگر (?v= قدیمی) شبکه‌اول می‌ماند.
  if (isStatic && (!url.search || queryVersion === version)) {
    e.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(e.request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          return fetch(e.request).then((res) => {
            if (res && res.ok && res.type === 'basic') {
              const copy = res.clone();
              // کلید بدون query ذخیره می‌شود تا با پیش‌کش یکی باشد
              cache.put(url.origin + url.pathname, copy).catch((err) => {
                console.warn('[sw] cache put failed:', url.pathname, err && err.message ? err.message : err);
              });
            }
            return res;
          });
        })
      ).catch(() => offlineResponse(e.request))
    );
    return;
  }

  // ناوبری و بقیه شبکه‌اول: نسخه‌ی تازه و لینک اشتراک باید دیده شوند؛
  // آفلاین، پوسته‌ی کش‌شده جواب می‌دهد. درخواست دارای query در کش ذخیره
  // نمی‌شود تا هر نسخه یک کلید جدا نسازد.
  e.respondWith(
    fetch(e.request).then((res) => {
      if (!url.search && res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch((err) => {
          console.warn('[sw] cache put failed:', e.request.url, err && err.message ? err.message : err);
        });
      }
      return res;
    }).catch(() => offlineResponse(e.request))
  );
});
