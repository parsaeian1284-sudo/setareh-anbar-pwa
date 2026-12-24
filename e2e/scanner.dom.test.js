/* ============================================================
   تست‌های scanner.js — اسکن کد کالا با دوربین
   مسیرهای واقعی: BarcodeDetector بومی، fallback ‏html5-qrcode،
   تطبیق کد/نام/حواله و مسیرهای خطای دوربین.
   اجرا: node --test e2e/scanner.dom.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html' };

const localResources = {
  interceptors: [
    requestInterceptor(request => {
      try {
        const u = new URL(request.url);
        if (u.origin === 'http://localhost') {
          const p = path.join(ROOT, decodeURIComponent(u.pathname));
          if (fs.existsSync(p) && fs.statSync(p).isFile()) {
            return new Response(fs.readFileSync(p), { headers: { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' } });
          }
        }
      } catch (e) {}
      return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
    })
  ]
};

async function bootScanner(t, opts) {
  opts = opts || {};
  const calls = { toast: [], goItem: [], switchTab: [], uniSearch: 0 };
  const track = {
    stopped: false,
    applyConstraintsCalls: [],
    stop() { this.stopped = true; },
    getCapabilities() { return opts.torch ? { torch: true } : {}; },
    applyConstraints(c) { this.applyConstraintsCalls.push(c); return Promise.resolve(); }
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const queue = (opts.detections || []).slice();

  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(
    '<!DOCTYPE html><html><head></head><body><input id="uniSearch"><script src="./scanner.js"><\/script></body></html>',
    {
      runScripts: 'dangerously',
      resources: localResources,
      pretendToBeVisual: false,
      url: 'http://localhost/',
      virtualConsole: vc,
      beforeParse(window) {
        window.scrollTo = () => {};
        window.__calls = calls;
        window.__track = track;
        window.toast = m => calls.toast.push(String(m));
        window.goItem = c => calls.goItem.push(String(c));
        window.switchTab = t => calls.switchTab.push(String(t));
        window.runUniSearch = () => { calls.uniSearch++; };
        window.faNum = v => String(v);
        window.state = opts.state || { items: [], waybills: [] };
        if (!opts.noMedia) {
          Object.defineProperty(window.navigator, 'mediaDevices', {
            configurable: true,
            value: { getUserMedia: opts.getUserMedia || (async () => stream) }
          });
        }
        if (opts.detections) {
          window.BarcodeDetector = class {
            static async getSupportedFormats() { return ['qr_code', 'code_128']; }
            async detect() { const v = queue.shift(); return v == null ? [] : [{ rawValue: v }]; }
          };
        }
        if (opts.fakeHx) {
          window.Html5Qrcode = class {
            async start(camera, cfg, ok) { window.__hxOk = ok; }
            async stop() {}
            clear() {}
          };
        }
      }
    }
  );
  const { window } = dom;
  await new Promise(resolve => {
    if (window.document.readyState === 'complete') return resolve();
    window.addEventListener('load', () => resolve());
    setTimeout(resolve, 2000);
  });
  assert.strictEqual(typeof window.openScanner, 'function', 'اسکنر بارگیری نشد');
  if (t && t.after) t.after(() => { try { window.close(); } catch (e) {} });
  return { window, calls, track };
}

async function waitFor(fn, timeoutMs) {
  const end = Date.now() + (timeoutMs || 3000);
  while (Date.now() < end) {
    if (fn()) return true;
    await new Promise(r => setTimeout(r, 10));
  }
  return !!fn();
}

const ITEM = { id: 'i1', code: 'ST1', name: 'آبادیس', stockM2: 50 };

test('اسکنر: کد دقیق (بدون حساسیت به بزرگی حروف) کالا را باز می‌کند و دوربین را می‌بندد', async (t) => {
  const { window, calls, track } = await bootScanner(t, {
    state: { items: [ITEM], waybills: [] },
    detections: ['st1']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.goItem.length === 1), 'goItem باید صدا زده شود: ' + JSON.stringify(calls));
  assert.strictEqual(calls.goItem[0], 'ST1');
  assert.ok(calls.toast[0].indexOf('ST1') !== -1, 'پیام موفقیت باید کد را داشته باشد: ' + calls.toast[0]);
  assert.strictEqual(track.stopped, true, 'بعد از اسکن موفق ترک دوربین باید متوقف شود');
  window.close();
});

test('اسکنر: ارقام فارسی کد به لاتین تبدیل و تطبیق داده می‌شود', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: { items: [{ id: 'i2', code: '123', name: 'طرح عددی', stockM2: 10 }], waybills: [] },
    detections: ['۱۲۳']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.goItem.length === 1), 'کالای 123 باید پیدا شود: ' + JSON.stringify(calls));
  assert.strictEqual(calls.goItem[0], '123');
  window.close();
});

test('اسکنر: نام شامل کد فقط وقتی یک کالا جور می‌شود انتخاب می‌شود', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: { items: [{ id: 'i3', code: 'ST2', name: 'آبادیس سفید مات', stockM2: 10 }], waybills: [] },
    detections: ['آبادیس']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.goItem.length === 1), 'تطبیق یکتا باید کالا را باز کند: ' + JSON.stringify(calls));
  assert.strictEqual(calls.goItem[0], 'ST2');
  window.close();
});

test('اسکنر: تطبیق مبهم روی نام، کالای اشتباه را باز نمی‌کند و هشدار می‌دهد', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: {
      items: [
        { id: 'a', code: 'A1', name: 'آبادیس سفید', stockM2: 10 },
        { id: 'b', code: 'B2', name: 'آبادیس مشکی', stockM2: 10 }
      ],
      waybills: []
    },
    detections: ['آبادیس']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.toast.some(m => m.indexOf('چند کالا') !== -1)), 'هشدار ابهام باید بیاید: ' + JSON.stringify(calls.toast));
  assert.strictEqual(calls.goItem.length, 0, 'در ابهام نباید کالایی باز شود');
  window.close();
});

test('اسکنر: شماره حواله دقیق پیش از تطبیق سست نام کالا، حواله را باز می‌کند', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: {
      items: [{ id: 'x', code: 'ST9', name: 'نمونه WB-9 آزمایشی', stockM2: 10 }],
      waybills: [{ no: 'WB-9', customer: 'رضایی' }]
    },
    detections: ['WB-9']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.switchTab.length === 1), 'باید به زبانه حواله‌ها برود: ' + JSON.stringify(calls));
  assert.strictEqual(calls.goItem.length, 0, 'نباید کالا باز شود');
  assert.strictEqual(window.document.getElementById('uniSearch').value, 'WB-9');
  assert.strictEqual(calls.uniSearch, 1);
  assert.ok(calls.toast.some(m => m.indexOf('حواله WB-9') !== -1));
  window.close();
});

test('اسکنر: کد ناشناخته پیام «پیدا نشد» می‌دهد', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: { items: [ITEM], waybills: [] },
    detections: ['ZZ9']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.toast.some(m => m.indexOf('پیدا نشد') !== -1)), 'پیام ناموفق باید بیاید: ' + JSON.stringify(calls.toast));
  assert.strictEqual(calls.goItem.length, 0);
  window.close();
});

test('اسکنر: تشخیص دوبار پشت سر هم فقط یک‌بار ناوبری می‌کند', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: { items: [ITEM], waybills: [] },
    detections: ['ST1', 'ST1']
  });
  window.openScanner();
  assert.ok(await waitFor(() => calls.goItem.length === 1));
  await new Promise(r => setTimeout(r, 450));
  assert.strictEqual(calls.goItem.length, 1, 'ناوبری نباید دوبار انجام شود');
  window.close();
});

test('اسکنر: رد اجازه دوربین پیام راهنما نشان می‌دهد', async (t) => {
  const denied = Object.assign(new Error('denied'), { name: 'NotAllowedError' });
  const { window } = await bootScanner(t, {
    state: { items: [], waybills: [] },
    detections: [],
    getUserMedia: async () => { throw denied; }
  });
  window.openScanner();
  assert.ok(await waitFor(() => (window.document.getElementById('scanStatus') || {}).textContent?.indexOf('اجازه‌ی دوربین داده نشد') !== -1),
    'پیام رد اجازه باید نمایش داده شود: ' + window.document.getElementById('scanStatus')?.textContent);
  window.close();
});

test('اسکنر: نبود mediaDevices پیام عدم پشتیبانی می‌دهد', async (t) => {
  const { window } = await bootScanner(t, { state: { items: [], waybills: [] }, detections: [], noMedia: true });
  window.openScanner();
  assert.ok(await waitFor(() => (window.document.getElementById('scanStatus') || {}).textContent?.indexOf('پشتیبانی نمی‌کند') !== -1),
    'پیام عدم پشتیبانی باید بیاید: ' + window.document.getElementById('scanStatus')?.textContent);
  window.close();
});

test('اسکنر: بدون BarcodeDetector از fallback ‏html5-qrcode استفاده می‌شود', async (t) => {
  const { window, calls } = await bootScanner(t, {
    state: { items: [ITEM], waybills: [] },
    fakeHx: true
  });
  window.openScanner();
  assert.ok(await waitFor(() => typeof window.__hxOk === 'function'), 'Html5Qrcode باید start شود');
  window.__hxOk('ST1');
  assert.ok(await waitFor(() => calls.goItem.length === 1), 'نتیجه fallback باید کالا را باز کند: ' + JSON.stringify(calls));
  assert.strictEqual(calls.goItem[0], 'ST1');
  window.close();
});

test('اسکنر: Escape اسکنر را می‌بندد و ترک دوربین را متوقف می‌کند', async (t) => {
  const { window, track } = await bootScanner(t, {
    state: { items: [ITEM], waybills: [] },
    detections: []
  });
  window.openScanner();
  const overlay = window.document.getElementById('scanOverlay');
  assert.ok(await waitFor(() => overlay.classList.contains('show')), 'اورلی اسکنر باید باز شود');
  window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(await waitFor(() => !overlay.classList.contains('show')), 'Escape باید اورلی را ببندد');
  assert.ok(await waitFor(() => track.stopped), 'ترک دوربین باید متوقف شود');
  window.close();
});

test('اسکنر: چراغ‌قوه روی ترک سازگار فعال می‌شود', async (t) => {
  const { window, track } = await bootScanner(t, {
    state: { items: [ITEM], waybills: [] },
    detections: [],
    torch: true
  });
  window.openScanner();
  const btn = window.document.getElementById('scanTorch');
  assert.ok(await waitFor(() => btn.style.display === 'inline-block'), 'دکمه چراغ باید روی ترک سازگار دیده شود');
  btn.click();
  assert.ok(await waitFor(() => track.applyConstraintsCalls.length === 1), 'applyConstraints باید صدا زده شود');
  assert.strictEqual(JSON.stringify(track.applyConstraintsCalls[0]), JSON.stringify({ advanced: [{ torch: true }] }));
  window.close();
});
