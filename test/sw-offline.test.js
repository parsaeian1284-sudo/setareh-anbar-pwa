/* ============================================================
   تست رفتار آفلاین سرویس‌ورکر
   باگ واقعی که این فایل از بازگشتش جلوگیری می‌کند:
   در v5.9.5 مسیر fallback به‌صورت
       caches.match('./index.html')
   نوشته شد که برای «همه»ی درخواست‌های ناموفق اجرا می‌شد. نتیجه:
   یک درخواست JSON یا JS وقتی آفلاین بود، به‌جای رد شدن، «HTML صفحه»
   تحویل می‌گرفت؛ کد فراخوان با خطای پارس شکست می‌خورد و مسیر آفلاین
   خودش را نمی‌رفت. v5.9.4 این حالت‌ها را reject می‌کرد.

   تست، sw.js واقعی را در یک محیط قلابی اجرا می‌کند (بدون مرورگر).
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SW = path.join(__dirname, '..', 'sw.js');

// اجرای sw.js با fetch شکست‌خورده و یک کش که فقط «پوسته» را دارد
function runSW(opts) {
  opts = opts || {};
  return new Promise((resolve) => {
    const handlers = {};
    const SHELL = { __kind: 'shell-html' };
    const CACHED = { __kind: 'cached-asset' };
    const store = {
      'http://localhost/index.html': SHELL,
      'http://localhost/./index.html': SHELL
    };
    if (opts.cacheRequest) store[opts.cacheRequest] = CACHED;

    const self = {
      location: { origin: 'http://localhost' },
      addEventListener: (t, f) => { handlers[t] = f; },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve() }
    };
    const caches = {
      open: () => Promise.resolve({
        add: () => Promise.resolve(), put: () => Promise.resolve(),
        match: (req) => {
          const href = typeof req === 'string' ? new URL(req, 'http://localhost').href : req.url.split('?')[0];
          return Promise.resolve(store[href]);
        }
      }),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(),
      match: (req) => {
        const href = typeof req === 'string' ? new URL(req, 'http://localhost').href : req.url;
        return Promise.resolve(store[href]);
      }
    };
    const fetchImpl = () => Promise.reject(new Error('offline'));

    const fn = new Function('self', 'caches', 'fetch', 'URL', 'console', fs.readFileSync(SW, 'utf8'));
    fn(self, caches, fetchImpl, URL, { warn() {}, error() {}, log() {} });

    let responded;
    handlers.fetch({
      request: { method: opts.method || 'GET', url: opts.url, mode: opts.mode || 'cors', clone() {} },
      respondWith: (p) => { responded = p; }
    });
    Promise.resolve(responded)
      .then((r) => resolve({ kind: r && r.__kind, response: r }))
      .catch((e) => resolve({ rejected: true, error: e }));
  });
}

test('JSON آفلاین نباید HTML صفحه تحویل بگیرد (باید reject شود)', async () => {
  const r = await runSW({ url: 'http://localhost/data/state.json', mode: 'cors' });
  assert.notStrictEqual(r.kind, 'shell-html',
    'رگرسیون: HTML به‌جای JSON برگشت — این همان باگ v5.9.5 است');
  assert.ok(r.rejected, 'درخواست غیرناوبری آفلاین باید reject شود تا مسیر آفلاین اجرا شود');
});

test('JS/CSS آفلاین هم نباید به پوسته‌ی HTML fallback کند', async () => {
  for (const u of ['http://localhost/app.js', 'http://localhost/styles.css']) {
    const r = await runSW({ url: u, mode: 'no-cors' });
    assert.notStrictEqual(r.kind, 'shell-html', u + ' پوسته‌ی HTML گرفت');
    assert.ok(r.rejected, u + ' باید reject شود');
  }
});

test('ناوبری آفلاین باید پوسته را برگرداند (اپ باید باز شود)', async () => {
  const r = await runSW({ url: 'http://localhost/', mode: 'navigate' });
  assert.strictEqual(r.kind, 'shell-html', 'صفحه‌ی اصلی آفلاین باز نمی‌شود');
});

test('دارایی کش‌شده آفلاین باید از کش بیاید (نه پوسته)', async () => {
  const r = await runSW({
    url: 'http://localhost/styles.css',
    mode: 'no-cors',
    cacheRequest: 'http://localhost/styles.css'
  });
  assert.strictEqual(r.kind, 'cached-asset', 'دارایی کش‌شده نباید به پوسته تبدیل شود');
});

test('درخواست غیر GET و cross-origin اصلاً مدیریت نمی‌شود', async () => {
  // در این حالت‌ها respondWith صدا زده نمی‌شود؛ پس responded تهی می‌ماند.
  const post = await runSW({ url: 'http://localhost/x', method: 'POST' });
  assert.strictEqual(post.kind, undefined, 'POST نباید intercepted شود');
  const cross = await runSW({ url: 'https://cdn.example.com/lib.js', mode: 'no-cors' });
  assert.strictEqual(cross.kind, undefined, 'درخواست cross-origin نباید intercepted شود');
});

// ------------------------------------------------------------
// ۶) ناوبری آفلاین با query نباید صفحه‌ی سفید بدهد
// ------------------------------------------------------------
// لینک‌های «ببین/اشتراک» به شکل ./index.html?share=… باز می‌شوند. آفلاین،
// کش با کلیدِ بدون query جواب می‌دهد؛ ولی اگر مسیر fallback اشتباه باشد
// کاربر صفحه‌ی خطای مرورگر می‌بیند.
test('ناوبری آفلاین با query باید پوسته را برگرداند', async () => {
  const r = await runSW({
    url: 'http://localhost/index.html?share=abc123',
    mode: 'navigate'
  });
  assert.strictEqual(r.kind, 'shell-html', 'باید پوسته بیاید، نه رد شدن');
});

test('دارایی آفلاین با query پوسته تحویل نمی‌گیرد (کنترل منفی)', async () => {
  const r = await runSW({
    url: 'http://localhost/lib/calc.js?x=1',
    mode: 'no-cors'
  });
  assert.strictEqual(r.rejected, true, 'JS نباید HTML بگیرد');
});

// ------------------------------------------------------------
// ۷) کش نشدن درخواست‌های دارای query
// ------------------------------------------------------------
test('درخواست دارای query در کش ذخیره نمی‌شود (کش با هر نسخه پر نشود)', async () => {
  const puts = [];
  const r = await runSWWithPuts({ url: 'http://localhost/index.html?share=abc123' }, puts);
  assert.ok(r.response, 'پاسخ باید برگردد');
  assert.deepStrictEqual(puts, [], 'هیچ چیز نباید در کش نوشته شود؛ ولی شد: ' + JSON.stringify(puts));
});

test('درخواست بدون query همچنان در کش ذخیره می‌شود (کنترل منفی)', async () => {
  const puts = [];
  const r = await runSWWithPuts({ url: 'http://localhost/icon-192.png' }, puts);
  assert.ok(r.response, 'پاسخ باید برگردد');
  assert.strictEqual(puts.length, 1, 'دارایی عادی باید کش شود');
});

// اجرای sw.js با fetch موفق، تا ببینیم چه چیزی در کش نوشته می‌شود.
function runSWWithPuts(opts, puts) {
  return new Promise((resolve) => {
    const handlers = {};
    const self = {
      location: { origin: 'http://localhost' },
      addEventListener: (t, f) => { handlers[t] = f; },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve() }
    };
    const caches = {
      open: () => Promise.resolve({
        add: () => Promise.resolve(),
        match: () => Promise.resolve(undefined),
        put: (req) => { puts.push(String(req.url || req)); return Promise.resolve(); }
      }),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(),
      match: () => Promise.resolve(undefined)
    };
    const okResponse = { ok: true, type: 'basic', clone() { return this; } };
    const fetchImpl = () => Promise.resolve(okResponse);

    const fn = new Function('self', 'caches', 'fetch', 'URL', 'console', fs.readFileSync(SW, 'utf8'));
    fn(self, caches, fetchImpl, URL, { warn() {}, error() {}, log() {} });

    let responded;
    handlers.fetch({
      request: { method: 'GET', url: opts.url, mode: opts.mode || 'no-cors', clone() {} },
      respondWith: (p) => { responded = p; }
    });
    Promise.resolve(responded)
      .then((r) => resolve({ response: r }))
      .catch((e) => resolve({ rejected: true, error: e }));
  });
}

// ------------------------------------------------------------
// ۸) دارایی ثابت کش‌اول (سرعت): نسخه‌دارِ همین نسخه نباید هر بار از شبکه بیاید
// ------------------------------------------------------------
test('JS نسخه‌دار کش‌شده بدون شبکه از کش می‌آید', async () => {
  const version = fs.readFileSync(SW, 'utf8').match(/setareh-anbar-v([0-9.]+)/)[1];
  const r = await runSW({
    url: 'http://localhost/app.js?v=' + version,
    mode: 'no-cors',
    cacheRequest: 'http://localhost/app.js'
  });
  assert.strictEqual(r.kind, 'cached-asset', 'دارایی نسخه‌دار باید کش‌اول باشد، نه شبکه‌اول');
});
