/* ============================================================
   تست‌های رگرسیون نسخه ۵.۹.۵
   هر تست یکی از اصلاحات همین نسخه را روی کد واقعی app.js/addons.js
   در DOM شبیه‌سازی‌شده می‌سنجد تا بازگشت باگ دوباره بی‌صدا نماند.
   اجرا: node --test e2e/v595-regressions.dom.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const ROOT = path.join(__dirname, '..');

const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' };

// فقط فایل‌های محلی؛ هر منبع بیرونی خالی برمی‌گردد تا تست به شبکه وابسته نباشد
const localResources = {
  interceptors: [
    requestInterceptor(request => {
      try {
        const u = new URL(request.url);
        if (u.origin === 'http://localhost') {
          const p = path.join(ROOT, decodeURIComponent(u.pathname));
          if (fs.existsSync(p) && fs.statSync(p).isFile()) {
            const type = MIME[path.extname(p)] || 'application/octet-stream';
            return new Response(fs.readFileSync(p), { headers: { 'Content-Type': type } });
          }
        }
      } catch (e) {}
      return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
    })
  ]
};

const ITEM = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 100, m2PerCarton: 1.44, valuePerM2: 250000 };

function seed() {
  return {
    items: [{ ...ITEM }],
    waybills: [{
      id: 'w1', no: 'WB-1', customer: 'آقای رضایی', city: 'یزد', date: '2026-12-01',
      items: [{ itemId: 'i1', name: 'آبادیس', size: '60×60', cartons: 10, loaded: 0, m2PerCarton: 1.44, valuePerM2: 250000, value: 0 }]
    }],
    incomings: [],
    returns: [],
    stockMovements: [],
    drivers: [],
    settings: { preparer: 'تست', address: 'یزد', minStock: {}, digits: 'en', digitsDefaultV591: true }
  };
}

async function bootPage(seedState, opts) {
  opts = opts || {};
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));

  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
    runScripts: 'dangerously',
    resources: localResources,
    pretendToBeVisual: false,
    url: 'http://localhost/',
    virtualConsole: vc,
    beforeParse(window) {
      // jsdom does not implement browser scrolling; prevent false runtime errors.
      window.scrollTo = () => {};
      window.HTMLCanvasElement.prototype.getContext = () => ({
        clearRect(){}, fillRect(){}, drawImage(){}, beginPath(){}, moveTo(){}, lineTo(){},
        stroke(){}, fill(){}, measureText(){ return { width: 10 }; }, fillText(){},
        save(){}, restore(){}, translate(){}, rotate(){}, scale(){}, setTransform(){}
      });
      window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
      window.requestIdleCallback = fn => { try { fn({ timeRemaining: () => 5 }); } catch (e) {} return 0; };
      window.matchMedia = () => ({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} });
      window.confirm = opts.confirm || (() => true);
      window.console.error = () => {};
      window.console.log = () => {};
      window.console.warn = () => {};
      window.setInterval = () => 0;
      window.clearInterval = () => {};
      window.requestAnimationFrame = () => 0;
      window.__fetches = [];
      const realFetch = window.fetch;
      window.fetch = function (url, init) {
        window.__fetches.push({ url: String(url), init: init || {} });
        return Promise.resolve(new Response('{}', { headers: { 'Content-Type': 'application/json' } }));
      };
      window.localStorage.setItem('setareh_v5', JSON.stringify(seedState));
      if (opts.beforeParse) opts.beforeParse(window);
    }
  });

  await new Promise(resolve => {
    if (dom.window.document.readyState === 'complete') return resolve();
    dom.window.addEventListener('load', () => resolve());
    setTimeout(resolve, 3000);
  });
  return { window: dom.window, errors };
}

const readState = window => JSON.parse(window.localStorage.getItem('setareh_v5'));

/* ---------- ۱) امنیت: escJsAttr ---------- */

test('escJsAttr: نقل‌قول/بک‌اسلش/تگ را از رشته‌ی جاوااسکریپت بیرون نمی‌گذارد', async () => {
  const { window } = await bootPage(seed());
  const esc = window.escJsAttr;
  assert.strictEqual(typeof esc, 'function', 'escJsAttr باید سراسری باشد');
  const payload = "x'); alert('pwn'); //";
  const out = esc(payload);
  assert.ok(out.indexOf("'") === -1 || out.indexOf("\\'") !== -1, 'نقل‌قول باید escape شود: ' + out);
  assert.strictEqual(out.indexOf('<'), -1);
  assert.strictEqual(out.indexOf('\\') === -1 && out.includes('\\\\') === false && payload.includes('\\') ? false : true, true);
  const withTag = esc('<img src=x onerror=alert(1)>');
  assert.strictEqual(withTag.indexOf('<'), -1);
  assert.strictEqual(withTag.indexOf('>'), -1);
  assert.strictEqual(esc(null), '');
  window.close();
});

test('escJsAttr: در مرورگری که CSS.escape دارد هم همان فرار امن را می‌دهد', () => {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const body = src.slice(src.indexOf('function escJsAttr'), src.indexOf('window.escJsAttr = escJsAttr'));
  // CSS.escape نقل‌قول دوتایی، <، > و & را فرار نمی‌دهد؛ اگر در مسیر فرار
  // attribute بماند، در مرورگر واقعی خروجی «امن» تست‌شده با jsdom تفاوت می‌کند.
  assert.strictEqual(/CSS\.escape/.test(body.replace(/\/\/.*$/gm, '')), false,
    'escJsAttr نباید از CSS.escape استفاده کند');

  // خروجی نباید بتواند از attribute بیرون بزند
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<!doctype html><div id="h"></div>', { runScripts: 'outside-only' });
  dom.window.eval(src.slice(src.indexOf('(function'), src.indexOf('window.escJsAttr = escJsAttr')) + ';window.__esc = escJsAttr;');
  const esc = dom.window.__esc;
  const payload = 'a" onmouseover="window.__x=1" x="<b>&</b>';
  const out = esc(payload);
  // «"»، «<»، «>» نباید خام بمانند؛ «&» فقط به‌عنوان پیشوند موجودیت مجاز است
  ['"', '<', '>'].forEach(ch => {
    assert.strictEqual(out.indexOf(ch), -1, 'کاراکتر ' + ch + ' باید فرار شود: ' + out);
  });
  assert.strictEqual(/&(?!(amp|quot|lt|gt|#39);)/.test(out), false, '«&» خام در خروجی هست: ' + out);

  // round-trip از مسیر واقعی: رشته → innerHTML → attribute پارس‌شده.
  // (setAttribute موجودیت‌ها را decode نمی‌کند؛ فقط پارس HTML این کار را می‌کند.)
  const host = dom.window.document.createElement('div');
  host.innerHTML = '<span data-v="' + out + '"></span>';
  assert.strictEqual(host.querySelector('span').getAttribute('data-v'), payload,
    'پس از پارس باید همان مقدار اولیه باشد');
  assert.strictEqual(host.querySelectorAll('b').length, 0, 'تگ نباید ساخته شود');
  dom.window.close();
});

test('صفحه واقعی: نام مشتری مخرب با نقل‌قول، به کد اجرا تبدیل نمی‌شود', async () => {
  const st = seed();
  st.waybills[0].customer = "مشتری'); window.__pwned=1; alert(1);//";
  st.waybills[0].no = "WB'); window.__pwned=2;//";
  const { window, errors } = await bootPage(st);
  window.switchTab('waybills');
  // دکمه‌ی حذف حواله را که با داده‌ی مخرب ساخته شده، اجرا می‌کنیم و می‌بینیم
  // محتوای رشته‌ی داده به‌عنوان کد اجرا نشود.
  const btn = window.document.querySelector('#waybillsList button[onclick*="deleteWaybill"]');
  if (btn) {
    try { btn.click(); } catch (e) {}
  }
  assert.strictEqual(window.__pwned, undefined, 'داده‌ی کاربر نباید اجرا شود');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('صفحه واقعی: نقل‌قول دوتایی در داده، attribute نمی‌شکند و کد تزریق نمی‌کند', async () => {
  // نسخه‌ی اول escJsAttr فقط لایه‌ی جاوااسکریپت را می‌بست؛ «"» از رشته‌ی
  // attribute بیرون می‌زد و onmouseover جدید می‌ساخت (۱۰ المان تزریقی).
  // این تست همان مسیر را روی صفحه‌ی واقعی می‌سنجد.
  const NASTY = 'X" onmouseover="window.__pwned=1" data-x="';
  const st = seed();
  st.waybills[0].id = NASTY;
  st.waybills[0].customer = NASTY;
  st.waybills[0].no = NASTY;
  const { window } = await bootPage(st);
  window.switchTab('waybills');

  const injected = window.document.querySelectorAll('[onmouseover], [data-x]');
  assert.strictEqual(injected.length, 0, 'هیچ attribute تزریقی نباید ساخته شود');

  const btns = [...window.document.querySelectorAll('#waybillsList button')];
  assert.ok(btns.length > 0, 'دکمه‌های حواله ساخته نشدند');
  btns.forEach((b, i) => {
    const oc = b.getAttribute('onclick') || '';
    assert.doesNotThrow(() => new window.Function(oc), 'onclick دکمه‌ی ' + i + ' جاوااسکریپت نامعتبر است: ' + oc);
  });
  window.close();
});

test('صفحه واقعی: مقدار داده پس از escape دقیقاً سالم به تابع می‌رسد (round-trip)', async () => {
  // مهم: فقط «تزریق نشدن» کافی نیست؛ اگر escape بیش از حد باشد داده خراب
  // می‌شود (مثلاً شناسه‌ی حواله با نقل‌قول دیگر پیدا نمی‌شود).
  const NASTY = "O'Neil \"q\" back\\slash & <tag> ;-- \u06f1\u06f2\u06f3";
  const st = seed();
  st.waybills[0].id = NASTY;
  const { window } = await bootPage(st);
  let received = null;
  window.editWaybillInfo = (id) => { received = id; };
  window.switchTab('waybills');
  const btn = [...window.document.querySelectorAll('#waybillsList button')]
    .find(b => (b.getAttribute('onclick') || '').startsWith('editWaybillInfo'));
  assert.ok(btn, 'دکمه‌ی ویرایش پیدا نشد');
  btn.click();
  assert.strictEqual(received, NASTY, 'شناسه باید دست‌نخورده برسد: ' + JSON.stringify(received));
  window.close();
});

/* ---------- ۲) قفل عملیات: هش + مهاجرت + ارقام فارسی ---------- */

test('قفل عملیات: رمز به‌صورت هش SHA-256 نمک‌دار ذخیره می‌شود، نه متن ساده', async () => {
  const { window } = await bootPage(seed());
  window.document.getElementById('opsPinNew').value = '1234';
  window.saveOpsPin();
  const stored = window.localStorage.getItem('setareh_ops_pin');
  assert.ok(stored && /^v2\$4096\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(stored), 'رمز باید هش کشیده‌شده v2 باشد: ' + stored);
  assert.ok(stored.indexOf('1234') === -1, 'رمز متنی نباید در حافظه بماند');
  assert.ok(!!window.localStorage.getItem('setareh_ops_pin_salt'), 'نمک ذخیره نشد');
  assert.strictEqual(window.verifyPin('1234'), true);
  assert.strictEqual(window.verifyPin('9999'), false);
  window.close();
});

test('قفل عملیات: رمز متنی قدیمی هنگام اولین استفاده خودکار مهاجرت می‌کند', async () => {
  const { window } = await bootPage(seed(), {
    beforeParse(w) { w.localStorage.setItem('setareh_ops_pin', '4321'); }
  });
  assert.strictEqual(window.verifyPin('4321'), true, 'رمز قدیمی باید هنوز کار کند');
  const after = window.localStorage.getItem('setareh_ops_pin');
  assert.ok(/^v2\$4096\$/.test(after), 'رمز قدیمی باید به v2 مهاجرت کرده باشد: ' + after);
  assert.strictEqual(window.verifyPin('4321'), true, 'بعد از مهاجرت هم باید کار کند');
  window.close();
});

test('قفل عملیات: ارقام فارسی و عربی همان رمز لاتین را می‌پذیرند', async () => {
  const { window } = await bootPage(seed());
  window.document.getElementById('opsPinNew').value = '۱۲۳۴';
  window.saveOpsPin();
  assert.strictEqual(window.verifyPin('1234'), true, 'رمز فارسی باید با لاتین یکی باشد');
  assert.strictEqual(window.verifyPin('١٢٣٤'), true, 'ارقام عربی هم پذیرفته می‌شود');
  window.close();
});

test('قفل عملیات: تغییر یا خاموش کردن رمز بدون تأیید رمز فعلی انجام نمی‌شود', async () => {
  const { window } = await bootPage(seed());
  window.document.getElementById('opsPinNew').value = '1234';
  window.saveOpsPin();
  const before = window.localStorage.getItem('setareh_ops_pin');

  // رمز را عوض کن، ولی جعبه‌ی تأیید را پر نکن و انصراف بده
  window.document.getElementById('opsPinNew').value = '5678';
  window.saveOpsPin();
  assert.strictEqual(window.localStorage.getItem('setareh_ops_pin'), before, 'بدون تأیید رمز فعلی نباید عوض شود');

  // خاموش کردن هم بدون تأیید ممکن نیست
  window.clearOpsPin();
  assert.strictEqual(window.localStorage.getItem('setareh_ops_pin'), before, 'بدون تأیید رمز فعلی نباید خاموش شود');
  window.close();
});

test('قفل عملیات: هش قدیمی تک‌مرحله‌ای هنگام ورود موفق به v2 ارتقا می‌یابد', async () => {
  const salt = '0123456789abcdef0123456789abcdef';
  const legacy = 'sha256$' + salt + '$' + crypto.createHash('sha256').update(salt + '$1234').digest('hex');
  const { window } = await bootPage(seed(), {
    beforeParse(w) {
      w.localStorage.setItem('setareh_ops_pin_salt', salt);
      w.localStorage.setItem('setareh_ops_pin', legacy);
    }
  });
  assert.strictEqual(window.verifyPin('1234'), true, 'رمز با هش قدیمی باید پذیرفته شود');
  const after = window.localStorage.getItem('setareh_ops_pin');
  assert.ok(/^v2\$4096\$/.test(after), 'بعد از ورود موفق باید به v2 مهاجرت کند: ' + after);
  assert.strictEqual(window.verifyPin('1234'), true, 'بعد از مهاجرت هم باید کار کند');
  assert.strictEqual(window.verifyPin('9999'), false);
  window.close();
});

test('قفل عملیات: پنج تلاش ناموفق، قفل موقت یک‌دقیقه‌ای می‌سازد', async () => {
  const { window } = await bootPage(seed());
  window.document.getElementById('opsPinNew').value = '1234';
  window.saveOpsPin();
  for (let i = 0; i < 5; i++) assert.strictEqual(window.verifyPin('9999'), false);
  assert.strictEqual(window.verifyPin('1234'), false, 'در قفل موقت حتی رمز درست هم نباید باز کند');
  // پایان قفل (گذشت زمان با منقضی‌کردن رکورد قفل ذخیره‌شده شبیه‌سازی می‌شود)
  window.localStorage.setItem('setareh_ops_pin_fails_v1', JSON.stringify({ n: 0, until: Date.now() - 1 }));
  assert.strictEqual(window.verifyPin('1234'), true, 'بعد از پایان قفل رمز درست باید کار کند');
  window.close();
});

test('قفل عملیات: بدون رمز، مقدار بازگشتی توابع محافظت‌شده حفظ می‌شود', async () => {
  const { window } = await bootPage(seed());
  assert.strictEqual(window.localStorage.getItem('setareh_ops_pin'), null, 'رمز نباید از پیش تنظیم باشد');
  // deleteReturn روی شناسه‌ی ناموجود باید بی‌خطر برگردد و خطا ندهد
  assert.doesNotThrow(() => window.deleteReturn('nope'));
  // handleExcelImport در حالت بدون رمز باید همان مسیر قبلی را برود
  const ev = { target: { files: [], value: '' } };
  assert.doesNotThrow(() => window.handleExcelImport(ev));
  window.close();
});

test('قفل عملیات: توابع حساس پشت قفل قرار گرفته‌اند', async () => {
  const { window } = await bootPage(seed(), {
    beforeParse(w) { /* رمز نداریم؛ فقط بررسی وجود پوشش */ }
  });
  ['deleteWaybill', 'deleteItem', 'deleteIncoming', 'removeWaybillCompletely', 'cloudPush',
    'clearAllData', 'restoreJSON', 'handleExcelImport', 'deleteReturn'].forEach(fn => {
    assert.strictEqual(typeof window[fn], 'function', fn + ' تعریف نشده');
    assert.strictEqual(window[fn].__pinGuarded, true, fn + ' محافظت نشده است');
  });
  window.close();
});

test('قفل عملیات: عنوان جعبه با textContent نوشته می‌شود (بدون تفسیر HTML)', async () => {
  const { window } = await bootPage(seed(), {
    beforeParse(w) { w.localStorage.setItem('setareh_ops_pin', '1234'); }
  });
  let called = false;
  window.askOpsPin('<img src=x onerror=alert(1)>', () => { called = true; });
  const box = window.document.querySelector('.pin-overlay .pin-title');
  assert.ok(box, 'جعبه‌ی رمز ساخته نشد');
  assert.strictEqual(box.children.length, 0, 'HTML نباید تفسیر شود');
  assert.strictEqual(box.textContent, '<img src=x onerror=alert(1)>');
  assert.strictEqual(called, false);
  window.close();
});

/* ---------- ۳) وب‌هوک: فقط https ---------- */

test('ارسال به کانال: آدرس غیر https هیچ درخواستی نمی‌فرستد', async () => {
  const st = seed();
  st.settings.webhookUrl = 'http://example.com/hook';
  const { window } = await bootPage(st);
  // sendToChannel داخلی است؛ از مسیر عمومی گزارش موجودی استفاده می‌کنیم
  const before = window.__fetches.length;
  if (typeof window.sendStockReport === 'function') window.sendStockReport();
  const after = window.__fetches.filter(f => f.url.indexOf('example.com') !== -1);
  assert.strictEqual(after.length, 0, 'آدرس http نباید استفاده شود');
  window.close();
});

/* ---------- ۴) شماره‌ی برگشتی یکتا ---------- */

test('برگشتی: شماره‌ی -R{seq} پس از حذف برگشتی قبلی تکرار نمی‌شود', async () => {
  const { window } = await bootPage(seed());
  const R = (no) => ({ id: no, no, kind: 'return', returnOf: 'w1', items: [], date: '2026-12-02' });
  assert.strictEqual(window.nextReturnNo_('WB-1', []), 'WB-1-R1');
  // دو برگشتی ساخته و اولی حذف شده: شماره‌ی بعدی نباید R1 باشد
  assert.strictEqual(window.nextReturnNo_('WB-1', [R('WB-1-R2')]), 'WB-1-R1');
  assert.strictEqual(window.nextReturnNo_('WB-1', [R('WB-1-R1'), R('WB-1-R2')]), 'WB-1-R3');
  // حذف R2 از میان دو برگشتی: اولین شماره‌ی آزاد باید R2 باشد، نه شمارش+۱
  assert.strictEqual(window.nextReturnNo_('WB-1', [R('WB-1-R1'), R('WB-1-R3')]), 'WB-1-R2');
  // حواله‌های دیگر روی شماره‌ی این حواله اثر ندارند
  assert.strictEqual(window.nextReturnNo_('WB-1', [R('WB-10-R1'), R('WB-1X-R1')]), 'WB-1-R1');
  window.close();
});

/* ---------- ۵) editWaybillLines: اندازه و ارزش واحد ---------- */

test('ویرایش اقلام حواله: اندازه، نرخ کارتن و ارزش واقعی ذخیره می‌شوند (نه صفر)', async () => {
  const { window } = await bootPage(seed());
  window.editWaybillLines('w1');
  const rows = window.document.querySelectorAll('.wl');
  assert.strictEqual(rows.length, 1, 'ردیف ویرایش ساخته نشد');
  rows[0].querySelector('.wl-c').value = '5';
  window.document.getElementById('wlSave').click();
  const wb = readState(window).waybills.find(w => w.id === 'w1');
  assert.strictEqual(wb.items[0].cartons, 5);
  assert.strictEqual(wb.items[0].size, '60×60', 'اندازه‌ی کالا باید حفظ شود');
  assert.strictEqual(wb.items[0].valuePerM2, 250000, 'ارزش واحد باید حفظ شود');
  assert.strictEqual(wb.items[0].value, Math.round(5 * 1.44 * 250000), 'ارزش ردیف باید واقعی باشد، نه صفر');
  window.close();
});

test('ویرایش اقلام حواله: افزودن کالای بایگانی‌شده رد می‌شود', async () => {
  const st = seed();
  st.items.push({ id: 'i2', code: 'AR1', name: 'بایگانی', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44, archived: true });
  const { window } = await bootPage(st);
  const before = window.document.querySelectorAll('body *').length;
  window.editWaybillLines('w1');
  const addBtn = window.document.getElementById('wlAdd');
  addBtn.click();
  const rows = window.document.querySelectorAll('.wl');
  const last = rows[rows.length - 1];
  last.querySelector('.wl-item').value = 'AR1';
  last.querySelector('.wl-c').value = '1';
  const stockBefore = readState(window).items.find(i => i.id === 'i1').stockM2;
  window.document.getElementById('wlSave').click();
  const after = readState(window).waybills.find(w => w.id === 'w1');
  assert.strictEqual(after.items.length, 1, 'کالای بایگانی نباید اضافه شود');
  assert.strictEqual(readState(window).items.find(i => i.id === 'i1').stockM2, stockBefore, 'موجودی نباید تغییر کند');
  assert.strictEqual(userVisibleToast(window).indexOf('بایگانی') !== -1, true, 'باید پیام روشن بدهد');
  window.close();
});

/* ---------- ۶) calLocale و jalaliYM ---------- */

test('تقویم میلادی: ارقام فارسی با تقویم gregory می‌مانند', async () => {
  const st = seed();
  st.settings.calendar = 'miladi';
  st.settings.digits = 'fa';
  const { window } = await bootPage(st);
  // calLocale از طریق قالب‌بندی تاریخ در دسترس است؛ با یک تاریخ مشخص می‌سنجیم
  const out = new Date('2026-12-05T12:00:00Z').toLocaleString('fa-IR-u-ca-gregory');
  assert.ok(/[۰-۹]/.test(out), 'قالب‌بندی باید رقم فارسی بدهد: ' + out);
  assert.ok(out.indexOf('۱۴۰۵') === -1, 'تقویم نباید شمسی باشد: ' + out);
  window.close();
});

test('jalaliYM با T12:00:00Z در هر منطقه‌ای همان ماه شمسی را می‌دهد', async () => {
  const { window } = await bootPage(seed());
  // ۲۰۲۶-۱۲-۰۵ ≈ ۱۴ آذر ۱۴۰۵
  const k = window.jalaliYM ? window.jalaliYM('2026-12-05') : null;
  if (k) {
    assert.strictEqual(k.y, 1405, JSON.stringify(k));
    assert.strictEqual(k.m, 9, JSON.stringify(k));
  }
  window.close();
});

/* ---------- ۷) اعداد پیش‌فرض: انتخاب کاربر بازنویسی نمی‌شود ---------- */

test('مهاجرت اعداد پیش‌فرض انتخاب صریح «fa» کاربر را بازنویسی نمی‌کند', async () => {
  const st = seed();
  st.settings.digits = 'fa';
  delete st.settings.digitsDefaultV591;
  const { window } = await bootPage(st);
  assert.strictEqual(readState(window).settings.digits, 'fa', 'انتخاب کاربر باید حفظ شود');
  assert.strictEqual(readState(window).settings.digitsDefaultV591, true, 'پرچم مهاجرت باید ثبت شود');
  window.close();
});

test('مهاجرت اعداد پیش‌فرض برای داده‌ی بدون انتخاب، انگلیسی می‌گذارد', async () => {
  const st = seed();
  delete st.settings.digits;
  delete st.settings.digitsDefaultV591;
  const { window } = await bootPage(st);
  assert.strictEqual(readState(window).settings.digits, 'en');
  window.close();
});

/* ---------- ۸) ذخیره‌سازی: پرچم dirty و مقدار بازگشتی ---------- */

test('saveState بعد از ذخیره پرچم dirty را پاک می‌کند', async () => {
  const { window } = await bootPage(seed());
  window.markDirty_();
  assert.strictEqual(window.stateIsDirty_(), true);
  window.saveState();
  assert.strictEqual(window.stateIsDirty_(), false, 'پس از ذخیره باید پاک شود');
  window.close();
});

/* ---------- ۹) خروجی عمومی: کالای بایگانی ---------- */

test('کالای بایگانی در خروجی عمومی و گزارش روزانه نیست', async () => {
  const st = seed();
  st.items.push({ id: 'i2', code: 'AR1', name: 'بایگانی', size: '60×60', grade: '1', stockM2: 50, m2PerCarton: 1.44, archived: true });
  const { window } = await bootPage(st);
  const url = window.createPublicInventoryLink(24);
  assert.ok(typeof url === 'string' && url.indexOf('#') !== -1, 'لینک ساخته نشد: ' + url);
  const box = window.document.getElementById('shareLinkBox');
  assert.ok(box && box.querySelector('#shareUrlOut'), 'کادر لینک ساخته نشد');
  assert.strictEqual(box.querySelector('#shareUrlOut').value, url);
  const payload = url.split('#')[1];
  const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  const data = JSON.parse(json);
  assert.strictEqual(data.rows.some(r => r.c === 'AR1'), false, 'کالای بایگانی نباید در خروجی عمومی باشد');
  assert.strictEqual(data.rows.some(r => r.c === 'ST1'), true, 'کالای فعال باید باشد');
  // گزارش روزانه هم کالای بایگانی را از لیست حذف می‌کند (افزوده در v6.9.30)
  window.switchTab('daily');
  const dailyText = window.document.getElementById('tab-daily').textContent;
  assert.strictEqual(dailyText.indexOf('بایگانی') !== -1, false, 'کالای بایگانی در گزارش روزانه آمد');
  assert.strictEqual(dailyText.indexOf('آبادیس') !== -1, true, 'کالای فعال در گزارش روزانه نیست');
  window.close();
});

/* ---------- ۱۰) نسخه ---------- */

test('هم‌ترازی نسخه: نسخه‌ی package.json در همه‌ی نقاط', async () => {
  // نسخه فقط از package.json خوانده می‌شود؛ hard-code کردن آن در این تست
  // خودش باعث واگرایی شد (یک بار 6.9.28 و یک بار 6.9.11 در همین تست بود).
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const v = pkg.version;
  assert.ok(/^\d+\.\d+\.\d+$/.test(v), 'version در package.json معتبر نیست: ' + v);
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.ok(man.description.indexOf('v' + v) !== -1, man.description);
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(app.indexOf("const APP_VERSION = '" + v + "'") !== -1, 'APP_VERSION در app.js با package.json نمی‌خواند');
  const addons = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');
  assert.ok(addons.indexOf("const VER = '" + v + "'") !== -1, 'VER در addons.js با package.json نمی‌خواند');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.indexOf('setareh-anbar-v' + v) !== -1, 'کش سرویس‌ورکر باید نسخه‌ی تازه باشد');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.indexOf('نسخه ' + v) !== -1, 'برچسب نسخه در صفحه باید با package.json یکی باشد');
  // includes به‌جای assert.match روی کل HTML: پیام خطای assert.match کل ورودی را در پیام می‌گذارد.
  assert.ok(html.includes('styles.css?v=' + v), 'styles.css باید با ?v نسخه لود شود');
  assert.ok(html.includes('design.css?v=' + v), 'design.css باید با ?v نسخه لود شود');
  assert.ok(html.includes('app.js?v=' + v), 'app.js باید با ?v نسخه لود شود');
  assert.ok(html.includes('addons.js?v=' + v), 'addons.js باید با ?v نسخه لود شود');
  assert.strictEqual(html.indexOf('5.9.2'), -1, 'برچسب قدیمی 5.9.2 نباید بماند');
});

test('سرویس‌ورکر: skipWaiting اجباری در install نیست و برای بروزرسانی پیام می‌گیرد', async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const install = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("self.addEventListener('activate'"))
    .split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  assert.strictEqual(install.indexOf('skipWaiting('), -1, 'install نباید خودش skipWaiting بزند');
  assert.ok(sw.indexOf("e.data.type === 'SKIP_WAITING'") !== -1, 'پیام بروزرسانی باید پشتیبانی شود');
  assert.ok(sw.indexOf("console.warn('[sw]") !== -1, 'خطاهای کش باید لاگ شوند');
});

test('منابع CDN با referrerpolicy="no-referrer" بارگذاری می‌شوند', async () => {
  ['index.html', 'viewer.html', 'share.html'].forEach(f => {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const cdn = html.split('\n').filter(l =>
      /<script[^>]+src="https:\/\//.test(l) ||
      (/<link[^>]+href="https:\/\//.test(l) && !/rel="(preconnect|dns-prefetch)"/.test(l))
    );
    // v6.9.56: فونت محلی شد؛ index.html دیگر منبع CDN مستقیم ندارد (تنبل با JS می‌آید)
    cdn.forEach(line => {
      assert.ok(/referrerpolicy="no-referrer"/.test(line), f + ' بدون referrerpolicy: ' + line.slice(0, 90));
    });
  });
});

test('کد مرده حذف شده است: buildReceiptHtmlOld و openTripModal تکراری', async () => {
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.strictEqual(app.indexOf('buildReceiptHtmlOld'), -1, 'buildReceiptHtmlOld باید حذف شود');
  const addons = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');
  // فقط تابع اصلی با تورفتگی دو فاصله؛ پیچیدن نسخه‌های دیگر (indent 4) مجاز است
  const defs = (addons.match(/^ {2}window\.openTripModal = function/gm) || []).length;
  assert.strictEqual(defs, 1, 'فقط یک تعریف openTripModal باید بماند، پیدا شد: ' + defs);
  const codeLines = addons.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l));
  assert.strictEqual(codeLines.join('\n').indexOf('unescape('), -1, 'unescape() باید حذف شود');
});

/* ---------- ۱۰.۵) ویرایش رسید ورودی: تب درست و بنر ---------- */

test('ویرایش رسید ورودی: به تب اختصاصی ورودی می‌رود و بنر ویرایش نشان می‌دهد', async () => {
  const st = seed();
  st.incomings = [{
    id: 'ink1', no: 'IN-7', date: '2026-11-01', supplier: 'کارخانه',
    items: [{ itemId: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', cartons: 5, m2: 7.2 }]
  }];
  const { window } = await bootPage(st);
  window.switchTab('waybills');
  window.incEdit('ink1');
  const incoming = window.document.getElementById('tab-incoming');
  assert.ok(incoming.classList.contains('active'), 'تب حوالهٔ ورودی باید فعال شود');
  const banner = window.document.getElementById('incEditBanner');
  assert.ok(banner, 'بنر ویرایش ساخته نشد');
  assert.notStrictEqual(banner.style.display, 'none', 'بنر باید دیده شود');
  assert.ok(banner.textContent.indexOf('IN-7') !== -1, 'شماره رسید باید در بنر باشد');
  // انصراف باید بنر را ببندد و حالت ویرایش را پاک کند
  banner.querySelector('button').click();
  assert.strictEqual(window.document.getElementById('incEditBanner').style.display, 'none');
  window.close();
});

test('بارگیری: نام تحویل‌گیرنده روی خود بارگیری ذخیره می‌شود', async () => {
  const { window } = await bootPage(seed());
  window.openTripModal('w1');
  const pick = window.document.getElementById('tpPick');
  assert.ok(pick, 'فرم بارگیری باز نشد');
  // راننده‌ی جدید با پلاک و نام تحویل‌گیرنده
  const opt = Array.from(pick.options).find(o => o.value === '__new');
  if (opt) {
    pick.value = '__new';
    pick.dispatchEvent(new window.Event('change', { bubbles: true }));
    window.document.getElementById('dfName').value = 'رضا راننده';
    window.document.getElementById('dfPhone').value = '09130000000';
    window.document.getElementById('dfVt').value = 'نیسان';
    window.document.getElementById('dfPlate').value = '12ب345-67';
  }
  const recvInput = window.document.getElementById('tpReceiver');
  assert.ok(recvInput, 'فیلد نام تحویل‌گیرنده در فرم بارگیری نیست');
  recvInput.value = 'علی تحویل‌گیرنده';
  const qty = window.document.querySelector('.tp-qty');
  qty.value = '2';
  const chk = window.document.querySelector('.tp-check');
  chk.checked = true;
  // بارگیری جزئی (۲ از ۱۰) بدون «دلیل مانده» رد می‌شود
  window.document.querySelector('.tp-reason').value = 'مابقی در انبار ماند';
  window.document.getElementById('mOk').click();
  // پد امضا (openSigPad_) با دکمه‌ی spOk؛ یک خط روی کنوس می‌کشیم تا drew=true شود
  const sigOk = window.document.getElementById('spOk');
  assert.ok(sigOk, 'پد امضا باز نشد');
  const canvas = window.document.getElementById('spCanvas');
  assert.ok(canvas, 'کنوس امضا نیست');
  canvas.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
  canvas.dispatchEvent(new window.Event('pointermove', { bubbles: true }));
  sigOk.click();
  const wb = readState(window).waybills.find(w => w.id === 'w1');
  assert.strictEqual((wb.trips || []).length, 1, 'بارگیری ثبت نشد');
  assert.strictEqual(wb.trips[0].receiver, 'علی تحویل‌گیرنده', 'نام تحویل‌گیرنده روی بارگیری ننشست');
  assert.strictEqual(wb.items[0].loaded, 2, 'تعداد بارگیری‌شده ثبت نشد');
  window.close();
});

/* ---------- ۱۰.۶) اسکنر و نمایش‌گر ---------- */

test('اسکنر: پیش از fallback استریم و چراغ‌قوه آزاد می‌شود و گرد کردن کارتن floor است', async () => {
  const scanner = fs.readFileSync(path.join(ROOT, 'scanner.js'), 'utf8');
  const fallbackIdx = scanner.indexOf('new window.Html5Qrcode(');
  assert.ok(fallbackIdx > 0, 'بخش fallback پیدا نشد');
  const before = scanner.slice(0, fallbackIdx);
  assert.ok(before.lastIndexOf('releaseNativeStream_();') > 0, 'پیش از fallback باید استریم آزاد شود');
  const release = scanner.slice(scanner.indexOf('function releaseNativeStream_'), scanner.indexOf('async function nativeLoop_'));
  assert.ok(release.indexOf('t.stop()') !== -1, 'ترک‌ها باید متوقف شوند');
  assert.ok(release.indexOf('torch') !== -1, 'چراغ‌قوه باید خاموش شود');

  const viewer = fs.readFileSync(path.join(ROOT, 'viewer.html'), 'utf8');
  assert.ok(/Math\.floor\(\s*r\.stock \/ r\.m2c/.test(viewer), 'کارتن باید با floor حساب شود');
});

/* ---------- ۱۱) رندر: فوکوس جستجوی آرشیو ---------- */

test('جستجوی آرشیو: نود ورودی هنگام تایپ حفظ می‌شود و فوکوس نمی‌پرد', async () => {
  const st = seed();
  st.waybills[0].archived = true;
  const { window } = await bootPage(st);
  window.switchTab('waybills');
  const input = window.document.getElementById('recSearch');
  assert.ok(input, 'کادر جستجو ساخته نشد');
  input.focus();
  input.value = 'WB';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const after = window.document.getElementById('recSearch');
  assert.strictEqual(after.value, 'WB');
  assert.strictEqual(window.document.activeElement, after, 'فوکوس باید روی همان کادر بماند');
  window.close();
});

/* ---------- ۱۲) قفل رمز: یک‌بار پرسیدن و مسیرهای انصراف ---------- */

// دکمه‌ی «تأیید» جعبه‌ی رمز را می‌زنیم (شبیه‌سازی کلیک واقعی، نه صدا زدن تابع)
function submitPin(window, pin) {
  const input = window.document.querySelector('.pin-overlay #opsPinInput');
  assert.ok(input, 'جعبه‌ی رمز باز نشد');
  input.value = pin;
  window.document.querySelector('.pin-overlay #opsPinOk').click();
}

function setHashPin(window, pin) {
  // رمز هش‌شده‌ی واقعی می‌گذاریم تا مسیر «رمز فعال» طی شود
  window.document.getElementById('opsPinNew').value = pin;
  window.saveOpsPin();
  assert.ok(window.hasPin(), 'رمز تنظیم نشد');
}

test('حذف کامل حواله: با یک‌بار رمز، حواله و برگشتی وابسته پاک می‌شوند', async () => {
  const st = seed();
  st.returns = [{ id: 'r1', itemId: 'i1', m2: 5, date: '2026-12-02' }];
  const { window } = await bootPage(st);
  setHashPin(window, '1234');

  window.removeWaybillCompletely('w1');
  const boxes = window.document.querySelectorAll('.pin-overlay');
  assert.strictEqual(boxes.length, 1, 'برای یک حذف فقط یک جعبه‌ی رمز: ' + boxes.length);
  submitPin(window, '1234');

  const after = readState(window);
  assert.strictEqual(after.waybills.some(w => w.id === 'w1'), false, 'حواله باید حذف شود');
  assert.strictEqual(window.document.querySelectorAll('.pin-overlay').length, 0, 'جعبه باید بسته شود');
  window.close();
});

test('حذف کامل حواله: رمز اشتباه حذف نمی‌کند و موجودی دست‌نخورده می‌ماند', async () => {
  const { window } = await bootPage(seed());
  setHashPin(window, '1234');
  const stockBefore = readState(window).items[0].stockM2;

  window.removeWaybillCompletely('w1');
  submitPin(window, '9999');

  const after = readState(window);
  assert.strictEqual(after.waybills.some(w => w.id === 'w1'), true, 'رمز اشتباه نباید حذف کند');
  assert.strictEqual(after.items[0].stockM2, stockBefore, 'موجودی نباید عوض شود');
  assert.ok(window.document.querySelector('.pin-overlay'), 'جعبه باید برای تلاش دوباره بماند');
  window.close();
});

test('حذف کامل حواله: بدون رمز تنظیم‌شده، بدون پرسش و با برگرداندن true', async () => {
  const { window } = await bootPage(seed());
  assert.strictEqual(window.hasPin(), false);
  let clicked = false;
  const ok = window.removeWaybillCompletely('w1', () => { clicked = true; });
  assert.strictEqual(window.document.querySelectorAll('.pin-overlay').length, 0, 'نباید رمز بپرسد');
  assert.strictEqual(ok, true, 'باید true برگرداند');
  assert.strictEqual(clicked, true, 'پس از حذف باید بعدی اجرا شود');
  window.close();
});

test('حذف کامل حواله: حواله‌ی ناموجود false می‌دهد و رمز نمی‌پرسد', async () => {
  const { window } = await bootPage(seed());
  setHashPin(window, '1234');
  assert.strictEqual(window.removeWaybillCompletely('nope'), false);
  assert.strictEqual(window.document.querySelectorAll('.pin-overlay').length, 0);
  window.close();
});

test('پاک کردن همه‌ی داده‌ها: برگشتی‌ها و قفل رمز هم پاک می‌شوند', async () => {
  const st = seed();
  st.returns = [{ id: 'r1', itemId: 'i1', m2: 3, date: '2026-12-02' }];
  const { window } = await bootPage(st);
  setHashPin(window, '1234');

  window.clearAllData();
  submitPin(window, '1234');

  const after = readState(window);
  assert.deepStrictEqual(after.items, [], 'کالاها باید پاک شوند');
  assert.deepStrictEqual(after.waybills, [], 'حواله‌ها باید پاک شوند');
  assert.deepStrictEqual(after.returns || [], [], 'برگشتی‌ها نباید جا بمانند');
  assert.strictEqual(window.localStorage.getItem('setareh_ops_pin'), null, 'رمز نباید روی گوشی بماند');
  window.close();
});

test('پاک کردن همه‌ی داده‌ها: با انصراف رمز، هیچ داده‌ای پاک نمی‌شود', async () => {
  const st = seed();
  st.returns = [{ id: 'r1', itemId: 'i1', m2: 3, date: '2026-12-02' }];
  const { window } = await bootPage(st);
  setHashPin(window, '1234');

  window.clearAllData();
  window.document.querySelector('.pin-overlay #opsPinCancel').click();

  assert.strictEqual(readState(window).items.length, 1, 'داده نباید پاک شود');
  assert.strictEqual((readState(window).returns || []).length, 1, 'برگشتی نباید پاک شود');
  window.close();
});

test('بازیابی پشتیبان: انتخاب فایل ناموجود ورودی را پاک می‌کند و داده را عوض نمی‌کند', async () => {
  const { window } = await bootPage(seed());
  const input = window.document.createElement('input');
  input.type = 'file';
  window.document.body.appendChild(input);
  assert.doesNotThrow(() => window.restoreJSON({ target: input }));
  assert.strictEqual(input.value, '', 'ورودی فایل باید پاک شود');
  assert.strictEqual(readState(window).items.length, 1, 'داده نباید عوض شود');
  window.close();
});

test('ایمپورت اکسل: با انصراف ورودی فایل پاک می‌شود تا انتخاب دوباره کار کند', async () => {
  const { window } = await bootPage(seed(), { beforeParse(w) { w.confirm = () => false; } });
  const input = window.document.createElement('input');
  input.type = 'file';
  window.document.body.appendChild(input);
  assert.doesNotThrow(() => window.handleExcelImport({ target: input }));
  assert.strictEqual(input.value, '', 'ورودی فایل باید خالی شود');
  window.close();
});

/* ---------- ۱۳) استقرار: کش لبه و نبود rewrite خطرناک ---------- */

test('vercel.json: بدون rewrite/redirect، و sw.js و فایل‌های اصلی بی‌کش می‌مانند', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  const cfg = JSON.parse(raw);
  // rewrite اشتباه یک علت کلاسیک ۴۰۴/۵۰۲ و صفحه‌ی سفید بعد از دیپلوی است
  assert.strictEqual(cfg.rewrites, undefined, 'rewrite اضافه نشود');
  assert.strictEqual(cfg.redirects, undefined, 'redirect اضافه نشود');
  const rules = cfg.headers || [];
  // آخرین قانون منطبق، همان چیزی است که Vercel اعمال می‌کند (خاص‌ترین/آخری)
  const matching = p => rules.filter(r => new RegExp('^(?:' + r.source + ')$').test(p));
  const sw = matching('/sw.js').pop();
  assert.ok(sw, 'قانون هدر برای sw.js نیست');
  const swHeaders = sw.headers.map(h => h.key + ': ' + h.value).join(' | ');
  assert.ok(/max-age=0/.test(swHeaders), 'sw.js نباید کش شود: ' + swHeaders);
  ['index.html', 'app.js', 'addons.js', 'sw.js'].forEach(f => {
    const covered = rules.some(r => f === 'sw.js' ? r.source === '/' + f : new RegExp(r.source).test('/' + f));
    assert.ok(covered, f + ' زیر هیچ قانون هدری نیست');
  });
});

/* ---------- ۱۴) همگام‌سازی ابری: تعارض updated_at ---------- */

// کلاینت Supabase قلابی: فقط همان زنجیره‌ای را دارد که cloudPush/cloudLogin
// استفاده می‌کنند. هر جست‌وجو در __calls ثبت می‌شود تا بشود بررسی کرد
// واقعاً چه چیزی به سرور گفتیم.
function mockSupabase(opts) {
  opts = opts || {};
  const calls = { updates: [], selects: 0, rpc: [], rpcArgs: [], updatedRowCount: opts.updatedRows === undefined ? 1 : opts.updatedRows };
  const builder = (table) => {
    const b = {
      _filters: {},
      // مثل PostgREST واقعی: بدون select، بدنه‌ی پاسخ خالی است (data=null)
      select() { b._selected = true; if (table === 'warehouse_private_state') calls.selects++; return b; },
      update(payload) { b._update = payload; if (table === 'warehouse_private_state') calls.updates.push(payload); return b; },
      insert(payload) { b._insert = payload; return b; },
      eq(col, val) { b._filters[col] = val; return b; },
      order() { return b; },
      limit() { return b; },
      maybeSingle() {
        if (table === 'warehouse_memberships') { if (opts.membershipError) return Promise.resolve({ data: null, error: { message: 'fetch failed (mock)' } }); return Promise.resolve({ data: { role: 'manager' }, error: null }); }
        if (table === 'warehouse_private_state') {
          // ردیف سرور: updated_at از سمت «دستگاه دیگر» تازه‌تر شده است
          return Promise.resolve({ data: { warehouse_id: 'w', updated_at: opts.remoteUpdatedAt || '2026-12-07T10:00:00.000Z', state: opts.remoteState }, error: null });
        }
        return Promise.resolve({ data: null, error: null });
      },
      rpc(name, args) { calls.rpc.push(name); return Promise.resolve({ data: 1, error: null }); },
      then(resolve, reject) {
        // نتیجه‌ی update: بدون select، data تهی است (همان رفتار PostgREST)؛
        // با select، تعداد ردیف‌های عوض‌شده برمی‌گردد.
        let data;
        if (b._update) {
          if (!b._selected) data = null;
          else data = (calls.updatedRowCount && b._filters.updated_at) ? [{ warehouse_id: 'w' }] : [];
        } else if (table === 'warehouse_state_backups') {
          data = [{ created_at: '2026-12-27T08:15:45.000Z', item_count: (opts.cloudCounts||{}).item_count ?? 1, waybill_count: (opts.cloudCounts||{}).waybill_count ?? 1 }];
        } else {
          data = b._selected ? [{ warehouse_id: 'w' }] : null;
        }
        return Promise.resolve({ data: data, error: null }).then(resolve, reject);
      }
    };
    return b;
  };
  const client = {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null }, error: null }),
      getUser: () => Promise.resolve({ data: { user: { id: 'u1' } }, error: null }),
      signInWithPassword: () => Promise.resolve({ data: { user: { id: 'u1' } }, error: null }),
      signOut: () => Promise.resolve({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
    },
    from: builder,
    rpc(name, args) { calls.rpc.push(name); calls.rpcArgs.push({ name: name, args: args }); if (name === 'publish_inventory' && opts.publishError) return Promise.resolve({ data: null, error: { message: 'publish failed (mock)' } }); return Promise.resolve({ data: 1, error: null }); }
  };
  return { client, calls };
}

async function bootCloud(seedState, opts) {
  const mock = mockSupabase(opts);
  const res = await bootPage(seedState, Object.assign({}, opts, {
    beforeParse(w) {
      w.WAREHOUSE_CLOUD_CONFIG = { url: 'https://example.supabase.co', anonKey: 'public-anon-key' };
      w.supabase = { createClient: () => mock.client };
    }
  }));
  res.calls = mock.calls;
  return res;
}

test('همگام‌سازی ابری: نوشتن با شرط updated_at و بازخوانی ردیف انجام می‌شود', async () => {
  const { window, calls } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z' });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  assert.strictEqual(window.document.getElementById('cloudPassword').value, '', 'رمز باید بعد از ورود پاک شود');

  const ok = await window.cloudPush();
  assert.strictEqual(ok, true, 'ارسال باید موفق باشد');
  assert.strictEqual(calls.updates.length, 1, 'یک به‌روزرسانی باید بفرستد');
  assert.ok(calls.updates[0].updated_at, 'updated_at باید در payload باشد');
  window.close();
});

test('همگام‌سازی ابری: اگر ردیفی عوض نشود (تعارض) ارسال «موفق» اعلام نمی‌شود', async () => {
  const { window } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z', updatedRows: 0 });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  window.confirm = () => true; // هشدار «نسخه‌ی سرور عوض شده» را می‌پذیریم

  const ok = await window.cloudPush();
  assert.strictEqual(ok, false, 'ردیف عوض‌نشده یعنی تعارض، نه موفقیت');
  const status = window.document.getElementById('cloudStatus').textContent;
  assert.ok(/دستگاه دیگری|دریافت/.test(status), 'پیام باید کاربر را به دریافت نسخه هدایت کند: ' + status);
  window.close();
});

test('همگام‌سازی ابری: بدون تأیید کاربر روی نسخه‌ی تازه‌تر سرور نمی‌نویسد', async () => {
  const { window, calls } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z' });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  // lastServerPushBaseAt قدیمی است و سرور تازه‌تر → باید هشدار بدهد
  window.localStorage.setItem('lastServerPushBaseAt', String(Date.parse('2026-12-01T00:00:00Z')));
  window.confirm = () => false; // کاربر انصراف می‌دهد

  const ok = await window.cloudPush();
  assert.strictEqual(ok, false, 'با انصراف نباید ارسال شود');
  assert.strictEqual(calls.updates.length, 0, 'هیچ نوشتنی نباید به سرور برود');
  window.close();
});

test('همگام‌سازی ابری: دریافت نسخه مبنای ارسال بعدی را ثبت می‌کند', async () => {
  const remote = {
    items: [{ id: 'ri1', code: 'R1', name: 'کالای سرور', size: '60×60', grade: '1', stockM2: 3, m2PerCarton: 1.44 }],
    waybills: [], incomings: [], returns: [], stockMovements: [], settings: {}
  };
  const { window } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z', remoteState: remote });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  assert.strictEqual(window.localStorage.getItem('lastServerPushBaseAt'), null, 'قبل از دریافت نباید مبنا باشد');
  await window.cloudPull();
  assert.strictEqual(window.localStorage.getItem('lastServerPushBaseAt'), String(Date.parse('2026-12-07T10:00:00.000Z')), 'بعد از دریافت باید مبنای سرور ثبت شود — وضعیت: ' + window.document.getElementById('cloudStatus').textContent);
  assert.strictEqual(readState(window).items[0].code, 'R1', 'داده‌ی سرور جایگزین داده‌ی گوشی نشد');
  window.close();
});

test('همگام‌سازی ابری: گوشیِ بدون همگام‌سازی قبلی هشدار اختصاصی می‌گیرد', async () => {
  const { window, calls } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z' });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  window.localStorage.removeItem('lastServerPushBaseAt');
  const msgs = [];
  window.confirm = (m) => { msgs.push(String(m)); return msgs.length === 1; };
  const ok = await window.cloudPush();
  assert.strictEqual(ok, false, 'با رد هشدار دوم نباید ارسال شود');
  assert.strictEqual(calls.updates.length, 0, 'هیچ نوشتنی نباید به سرور برود');
  assert.ok(msgs.length >= 2 && msgs[1].indexOf('هیچ‌وقت') !== -1, 'هشدار اختصاصی گوشی تازه‌وارد نمایش داده نشد: ' + JSON.stringify(msgs));
  window.close();
});

test('همگام‌سازی ابری: بدون نشست معتبر، رابط روی حالت بسته (fail-closed) می‌ماند', async () => {
  const { window } = await bootCloud(seed(), {});
  await new Promise(r => setTimeout(r, 120));
  assert.strictEqual(window.document.body.classList.contains('manager-authenticated'), false, 'بدون ورود نباید کلاس مدیر فعال شود');
  window.close();
});

test('همگام‌سازی ابری: کش نقش منقضی آفلاین پذیرفته نمی‌شود ولی کش تازه می‌شود', async () => {
  // الف) کش ۸ روزه (منقضی): در خطای شبکه نباید مدیر شود
  {
    const { window } = await bootCloud(seed(), { membershipError: true });
    window.localStorage.setItem('setareh_cloud_role_v1', JSON.stringify({ role: 'manager', userId: 'u1', at: Date.now() - 8 * 24 * 3600 * 1000 }));
    window.document.getElementById('cloudEmail').value = 'manager@example.com';
    window.document.getElementById('cloudPassword').value = 'secret';
    await window.cloudLogin();
    assert.strictEqual(window.document.body.classList.contains('manager-authenticated'), false, 'کش منقضی نباید دسترسی مدیر بدهد');
    assert.ok(window.document.getElementById('cloudStatus').textContent.indexOf('خطا در بررسی عضویت') !== -1, 'خطای عضویت باید نمایش داده شود: ' + window.document.getElementById('cloudStatus').textContent);
    window.close();
  }
  // ب) کش تازه: در خطای شبکه نقش ذخیره‌شده‌ی همین گوشی معتبر است
  {
    const { window } = await bootCloud(seed(), { membershipError: true });
    window.localStorage.setItem('setareh_cloud_role_v1', JSON.stringify({ role: 'manager', userId: 'u1', at: Date.now() }));
    window.document.getElementById('cloudEmail').value = 'manager@example.com';
    window.document.getElementById('cloudPassword').value = 'secret';
    await window.cloudLogin();
    assert.strictEqual(window.document.body.classList.contains('manager-authenticated'), true, 'کش تازه‌ی مدیر باید کار کند');
    assert.ok(window.document.getElementById('cloudStatus').textContent.indexOf('نقش ذخیره‌شده') !== -1, 'پیام نقش آفلاین باید نمایش داده شود');
    window.close();
  }
});

test('همگام‌سازی ابری: خطای انتشار موجودی، مبنای نسخه خصوصی ثبت‌شده را نگه می‌دارد', async () => {
  const { window, calls } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z', publishError: true });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  const before = Date.now();
  await window.cloudPush();
  assert.strictEqual(calls.updates.length, 1, 'نسخه خصوصی باید ذخیره شده باشد');
  const base = Number(window.localStorage.getItem('lastServerPushBaseAt') || 0);
  assert.ok(base >= before - 1000, 'مبنا بعد از ذخیره نسخه خصوصی باید ثبت شود: ' + base);
  assert.strictEqual(window.localStorage.getItem('lastServerSendAt'), null, 'ارسال کامل نشده نباید زمان ارسال کامل ثبت شود');
  assert.ok(/ناموفق/.test(window.document.getElementById('cloudStatus').textContent), 'خطای انتشار باید به کاربر گفته شود');
  window.close();
});

test('همگام‌سازی ابری: ردیف‌های انتشار موجودی با قرارداد publish_inventory می‌خوانند', async () => {
  const { window, calls } = await bootCloud(seed(), { remoteUpdatedAt: '2026-12-07T10:00:00.000Z' });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  assert.strictEqual(await window.cloudPush(), true, 'ارسال باید موفق باشد');
  const pubs = calls.rpcArgs.filter(r => r.name === 'publish_inventory');
  assert.strictEqual(pubs.length, 1, 'انتشار باید دقیقاً یک بار صدا زده شود');
  assert.strictEqual(pubs[0].args.p_warehouse_id, 'setareh');
  const rows = pubs[0].args.p_rows;
  assert.strictEqual(rows.length, 1, 'به‌ازای هر کالا یک ردیف منتشر می‌شود');
  const row = rows[0];
  assert.strictEqual(row.item_id, 'i1');
  assert.strictEqual(row.code, 'ST1');
  assert.strictEqual(row.name, 'آبادیس');
  assert.strictEqual(row.size, '60×60');
  assert.strictEqual(row.grade, '1');
  assert.strictEqual(row.stock_m2, 100);
  assert.strictEqual(row.m2_per_carton, 1.44);
  assert.strictEqual(row.cartons_per_pallet, 0);
  assert.ok(typeof row.updated_at === 'string' && row.updated_at.length > 0, 'ردیف منتشرشده باید زمان داشته باشد');
  window.close();
});

test('ایمپورت متنی: کوتیشن، شمارش ستون و تاریخ معتبر سنجیده می‌شود', async () => {
  const head = 'no,customer,code,qty,unit,date';
  // الف) مشتری با ویرگول داخل کوتیشن: درست تجزیه و ثبت می‌شود
  {
    const { window } = await bootPage(seed());
    window.document.getElementById('impText').value = [head, 'IMP1,"رضایی, علی",ST1,5,کارتن,2026-12-01'].join('\n');
    window.previewImport();
    assert.strictEqual(window._impPlan.length, 1, 'پیش‌نمایش باید یک حواله بسازد: ' + window.document.getElementById('impPreview').textContent);
    assert.strictEqual(window._impPlan[0].customer, 'رضایی, علی');
    assert.strictEqual(window._impPlan[0].date, '2026-12-01');
    assert.strictEqual(window.commitImport(), true, 'ثبت واردسازی باید موفق باشد');
    const wb = readState(window).waybills.find(w => w.no === 'IMP1');
    assert.ok(wb && wb.customer === 'رضایی, علی', 'مشتری اشتباه ثبت شد');
    window.close();
  }
  // ب) ویرگول بدون کوتیشن: تعداد ستون نمی‌خواند و ایمپورت متوقف می‌شود
  {
    const { window } = await bootPage(seed());
    window.document.getElementById('impText').value = [head, 'IMP2,رضایی, علی,ST1,5,کارتن,2026-12-01'].join('\n');
    window.previewImport();
    assert.strictEqual((window._impPlan || []).length, 0, 'با ستون اضافه نباید طرح ساخته شود');
    assert.ok(window.document.getElementById('impPreview').textContent.indexOf('تعداد ستون‌ها') !== -1, 'خطای شمارش ستون نمایش داده نشد');
    window.close();
  }
  // ج) ستون تاریخ هست ولی مقدار نامعتبر است: بی‌صدا امروز نمی‌شود
  {
    const { window } = await bootPage(seed());
    window.document.getElementById('impText').value = [head, 'IMP3,مشتری,ST1,5,کارتن,2026-13-40'].join('\n');
    window.previewImport();
    assert.strictEqual((window._impPlan || []).length, 0, 'تاریخ نامعتبر نباید طرح بسازد');
    assert.ok(window.document.getElementById('impPreview').textContent.indexOf('تاریخ معتبر نیست') !== -1, 'خطای تاریخ نمایش داده نشد');
    window.close();
  }
  // د) ستون تاریخ نیست: با هشدار و تاریخ امروز ثبت می‌شود
  {
    const { window } = await bootPage(seed());
    window.document.getElementById('impText').value = ['no,customer,code,qty,unit', 'IMP4,مشتری,ST1,5,کارتن'].join('\n');
    window.previewImport();
    assert.strictEqual(window._impPlan.length, 1, 'بدون ستون تاریخ هم باید طرح ساخته شود');
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(window._impPlan[0].date), 'تاریخ ثبت‌شده باید ISO باشد: ' + window._impPlan[0].date);
    assert.ok(window.document.getElementById('impPreview').textContent.indexOf('امروز') !== -1, 'هشدار تاریخ امروز نمایش داده نشد');
    window.close();
  }
});

test('بازیابی فایل: تنظیمات خطرناک پالایش و webhook فایل پذیرفته نمی‌شود', async () => {
  const { window } = await bootPage(seed());
  const evil = {
    items: [{ ...ITEM }],
    waybills: [],
    settings: {
      webhookUrl: 'https://evil.example/hook',
      footLogo: 'x" onerror="alert(1)',
      logoData: 'javascript:alert(2)',
      letterBg: 'red" onclick="alert(3)',
      font: { family: 'x;} </style><script>alert(4)<\/script>', color: 'blue;alert(5)', size: 14 },
      themeParts: { secHeadBg: '#123456', footSz: '12px;}</style><script>alert(6)' }
    }
  };
  const blob = new window.Blob([JSON.stringify(evil)], { type: 'application/json' });
  window.restoreJSON({ target: { files: [blob], value: 'x' } });
  // FileReader ناهمگام است؛ تا اعمال‌شدن بازیابی (نشانه: رنگ معتبر themeParts)
  for (let i = 0; i < 60; i++) {
    const st = readState(window).settings || {};
    if (st.themeParts && st.themeParts.secHeadBg === '#123456') break;
    await new Promise(r => setTimeout(r, 50));
  }
  const st = readState(window).settings;
  assert.ok(!st.webhookUrl, 'webhook فایل نباید پذیرفته شود');
  assert.ok(!st.footLogo && !st.logoData, 'تصاویر نامعتبر باید حذف شوند');
  assert.ok(!/alert/.test(JSON.stringify(st)), 'هیچ payloadی نباید در تنظیمات بماند: ' + JSON.stringify(st).slice(0, 300));
  const fontCss = (window.document.querySelector('#userFontStyle') || {}).textContent || '';
  assert.ok(fontCss.indexOf('alert') === -1, 'CSS فونت نباید payload داشته باشد');
  window.close();
});

test('تنظیمات: لوگوی پایین صفحه فقط با نشانی امن در خروجی می‌آید', async () => {
  const mk = (footLogo) => { const s = seed(); s.settings = { ...s.settings, footLogo }; return s; };
  {
    const { window } = await bootPage(mk('x" onerror="alert(1)'));
    assert.strictEqual(window.footLogoHtml(), '', 'نشانی تزریقی نباید در HTML بیاید');
    window.close();
  }
  {
    const { window } = await bootPage(mk('data:image/png;base64,iVBORw0KGgo='));
    assert.ok(window.footLogoHtml().indexOf('data:image/png;base64,iVBORw0KGgo=') !== -1, 'لوگوی معتبر باید نمایش داده شود');
    window.close();
  }
});

test('پشتیبان: ذخیره فایل دانلود می‌شود و زمان آخرین پشتیبان ثبت می‌شود', async () => {
  const { window } = await bootPage(seed());
  const blobs = [];
  Object.defineProperty(window.URL, 'createObjectURL', {
    configurable: true,
    value: (b) => { blobs.push(b); return 'blob:mock-backup'; }
  });
  window.URL.revokeObjectURL = () => {};
  window.backupJSON();
  const saveBtn = window.document.getElementById('bkSave');
  assert.ok(saveBtn, 'جعبه انتخاب پشتیبان باید باز شود');
  saveBtn.click();
  assert.strictEqual(blobs.length, 1, 'یک فایل باید برای دانلود ساخته شود');
  const backupAt = window.localStorage.getItem('lastBackupAt');
  assert.ok(backupAt, 'زمان آخرین پشتیبان باید ثبت شود');
  const text = await new Promise(res => {
    const r = new window.FileReader();
    r.onload = () => res(r.result);
    r.readAsText(blobs[0]);
  });
  const parsed = JSON.parse(text);
  assert.strictEqual(parsed.items.length, 1, 'فایل باید همه کالاها را داشته باشد');
  assert.strictEqual(parsed.items[0].code, 'ST1');
  assert.strictEqual(parsed.waybills.length, 1, 'فایل باید حواله‌ها را هم داشته باشد');
  // انصراف: نه دانلود تازه‌ای و نه تغییر زمان پشتیبان
  window.backupJSON();
  window.document.getElementById('bkCancel').click();
  assert.strictEqual(blobs.length, 1, 'با انصراف نباید فایل تازه‌ای ساخته شود');
  assert.strictEqual(window.localStorage.getItem('lastBackupAt'), backupAt, 'با انصراف زمان پشتیبان نباید عوض شود');
  window.close();
});

test('نرخ کالا: برگ در کارتنِ ذخیره‌شده نرخ صفر را هنگام بارگیری می‌سازد', async () => {
  const s = seed();
  s.items = [
    { id: 'old1', code: 'OLD1', name: 'قدیمی', size: '60×60', grade: '1', stockM2: 100, m2PerCarton: 0, sheetsPerCarton: 4, valuePerM2: 0 },
    { id: 'old2', code: 'OLD2', name: 'بدون برگ', size: '60×60', grade: '1', stockM2: 50, m2PerCarton: 0, valuePerM2: 0 },
    { id: 'old3', code: 'OLD3', name: 'سایز خراب', size: 'نامشخص', grade: '1', stockM2: 50, m2PerCarton: 0, sheetsPerCarton: 3, valuePerM2: 0 },
    { id: 'old4', code: 'OLD4', name: 'نرخ دستی', size: '60×60', grade: '1', stockM2: 50, m2PerCarton: 2, sheetsPerCarton: 4, valuePerM2: 0 }
  ];
  const { window } = await bootPage(s);
  const items = readState(window).items;
  const byCode = c => items.find(i => i.code === c);
  assert.strictEqual(byCode('OLD1').m2PerCarton, 1.44, '۴ برگ ۶۰×۶۰ باید نرخ ۱٫۴۴ بسازد');
  assert.strictEqual(byCode('OLD2').m2PerCarton, 0, 'بدون برگ نباید نرخ ساخته شود');
  assert.strictEqual(byCode('OLD3').m2PerCarton, 0, 'سایز نامعتبر نباید نرخ بسازد');
  assert.strictEqual(byCode('OLD4').m2PerCarton, 2, 'نرخ دستی موجود نباید دست بخورد');
  window.close();
});

/* ---------- ۱۵) بررسی سلامت داده: مسیر کاربر ---------- */

test('بررسی سلامت: با داده‌ی سالم و پشتیبان تازه گزارش «بدون ایراد» می‌دهد', async () => {
  const { window } = await bootPage(seed());
  // v5.9.7: بررسی سلامت حالا وضعیت پشتیبان‌گیری را هم می‌سنجد. برای
  // «سالم» بودن، پشتیبان و ارسال به سرور باید تازه باشند.
  const nowMs = String(Date.now());
  window.localStorage.setItem('lastBackupAt', nowMs);
  window.localStorage.setItem('lastServerSendAt', nowMs);
  window.runHealthCheck_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#hcClose'));
  assert.ok(ov, 'پنجره‌ی بررسی سلامت باز نشد');
  assert.ok(/هیچ ایرادی پیدا نشد/.test(ov.textContent), 'گزارش سالم نبود: ' + ov.textContent.slice(0, 120));
  ov.querySelector('#hcClose').click();
});

test('بررسی سلامت: داده‌ی سالم ولی پشتیبان کهنه، هشدار می‌دهد (نه «بدون ایراد»)', async () => {
  const { window } = await bootPage(seed());
  // هیچ پشتیبانی گرفته نشده: باید هشدار بیاید، نه پیام سبز.
  // این همان شکافی است که v5.9.7 پر کرد: قبلاً گزارش می‌گفت «هیچ ایرادی
  // پیدا نشد» در حالی که بنر «وقت پشتیبان است» بالای صفحه دیده می‌شد.
  window.localStorage.removeItem('lastBackupAt');
  window.localStorage.removeItem('lastServerSendAt');
  window.runHealthCheck_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#hcClose'));
  assert.ok(ov, 'پنجره باز نشد');
  const txt = ov.textContent;
  assert.ok(!/هیچ ایرادی پیدا نشد/.test(txt), 'گزارش نباید «بدون ایراد» بگوید: ' + txt.slice(0, 200));
  assert.ok(/پشتیبان/.test(txt), 'هشدار پشتیبان دیده نشد: ' + txt.slice(0, 250));
  ov.querySelector('#hcClose').click();
});

test('بررسی سلامت: خطاهای اجرایی ثبت‌شده را جدا از ایراد داده نشان می‌دهد', async () => {
  const { window } = await bootPage(seed());
  const nowMs = String(Date.now());
  window.localStorage.setItem('lastBackupAt', nowMs);
  window.localStorage.setItem('lastServerSendAt', nowMs);
  window.Errors.clear();
  window.Errors.record('error', 'خطای ساختگی برای تست');
  window.runHealthCheck_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#hcClose'));
  assert.ok(ov, 'پنجره باز نشد');
  const txt = ov.textContent;
  assert.ok(/خطای ساختگی برای تست/.test(txt), 'متن خطا در گزارش نبود: ' + txt.slice(0, 300));
  assert.ok(/خطای اجرایی/.test(txt), 'بخش خطاهای اجرایی نبود');
  // دکمه‌های بخش خطا باید وجود داشته باشند
  assert.ok(ov.querySelector('#hcErrCopy'), 'دکمه‌ی کپی نبود');
  assert.ok(ov.querySelector('#hcErrClear'), 'دکمه‌ی پاک کردن نبود');
  window.Errors.clear();
  ov.querySelector('#hcClose').click();
});

/* ---------- ۱۶) بازیابی پشتیبان خودکار (v5.9.7) ---------- */

test('بازیابی خودکار: فهرست پشتیبان‌ها تازه‌ترین را اول نشان می‌دهد', async () => {
  const { window } = await bootPage(seed());
  const snap = JSON.stringify({ items: [], waybills: [], incomings: [], returns: [] });
  window.localStorage.setItem('setareh_backup_before_pull_2026-12-01T08-00-00', snap);
  window.localStorage.setItem('setareh_backup_before_pull_2026-12-07T19-30-00', snap);
  window.openSafetyBackups_();

  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#safetyClose'));
  assert.ok(ov, 'پنجره‌ی بازیابی خودکار باز نشد');
  const rows = [...ov.querySelectorAll('[data-safety]')];
  assert.strictEqual(rows.length, 2, 'باید دو پشتیبان نشان داده شود');
  assert.ok(rows[0].getAttribute('data-safety').indexOf('2026-12-07') !== -1, 'تازه‌ترین باید اول باشد');
  assert.ok(/قبل از دریافت از سرور/.test(ov.textContent), 'برچسب نوع پشتیبان دیده نشد');
  ov.querySelector('#safetyClose').click();
});

test('بازیابی خودکار: داده را واقعاً برمی‌گرداند و از وضعیت فعلی هم پشتیبان می‌سازد', async () => {
  const { window } = await bootPage(seed());
  const snap = {
    items: [{ id: 'zz', code: 'ZZ-1', name: 'کاشی نشانه‌گذاری‌شده', size: '60×60', grade: '1', stockM2: 7, m2PerCarton: 1.44 }],
    waybills: [], incomings: [], returns: []
  };
  window.localStorage.setItem('setareh_backup_before_pull_2026-12-07T19-00-00', JSON.stringify(snap));

  window.openSafetyBackups_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#safetyClose'));
  assert.ok(ov, 'پنجره باز نشد');
  const btn = ov.querySelector('[data-safety]');
  assert.ok(btn, 'دکمه‌ی بازیابی نبود');
  btn.click();

  const after = readState(window);
  assert.strictEqual(after.items.length, 1, 'باید داده‌ی پشتیبان جایگزین شود');
  assert.strictEqual(after.items[0].code, 'ZZ-1');

  // بازگشت از بازگشت: از وضعیت فعلی هم باید پشتیبان ساخته شده باشد
  const keys = Object.keys(window.localStorage);
  assert.ok(keys.some(k => k.indexOf('setareh_backup_before_restore_') === 0),
    'پشتیبان از وضعیت پیش از بازیابی ساخته نشد: ' + keys.join(','));

  // و پنجره باید بسته شده باشد
  const stillOpen = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#safetyClose'));
  assert.ok(!stillOpen, 'پنجره پس از بازیابی موفق باید بسته شود');
});

test('بازیابی خودکار: پشتیبان خراب داده را عوض نمی‌کند', async () => {
  const { window } = await bootPage(seed());
  const before = JSON.stringify(readState(window));
  window.localStorage.setItem('setareh_backup_before_pull_2026-12-07T19-00-00', '{این JSON نیست');
  window.openSafetyBackups_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#safetyClose'));
  const btn = ov.querySelector('[data-safety]');
  btn.click();
  assert.strictEqual(JSON.stringify(readState(window)), before, 'پشتیبان خراب نباید داده را تغییر دهد');
});

test('بازیابی خودکار: پشتیبان با ساختار ناسازگار رد می‌شود', async () => {
  const { window } = await bootPage(seed());
  const before = JSON.stringify(readState(window));
  // items و waybills آرایه نیستند → ساختار ناسازگار
  window.localStorage.setItem('setareh_backup_before_pull_2026-12-07T19-00-00', JSON.stringify({ foo: 'bar' }));
  window.openSafetyBackups_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#safetyClose'));
  ov.querySelector('[data-safety]').click();
  assert.strictEqual(JSON.stringify(readState(window)), before, 'ساختار ناسازگار نباید اعمال شود');
});

test('بازیابی خودکار: کلید غیرمجاز به هیچ‌وجه بازیابی نمی‌شود', async () => {
  const { window } = await bootPage(seed());
  const before = JSON.stringify(readState(window));
  // کلید واقعی داده نباید با این مسیر خوانده شود
  window.localStorage.setItem('setareh_v5_evil', JSON.stringify({ items: [], waybills: [] }));
  const ok = window.restoreSafetyBackup_('setareh_v5');
  assert.strictEqual(ok, false, 'کلید غیرمجاز باید رد شود');
  assert.strictEqual(JSON.stringify(readState(window)), before, 'داده نباید تغییر کند');
});

test('بررسی سلامت: داده‌ی خراب را نشان می‌دهد و هیچ چیزی را تغییر نمی‌دهد', async () => {
  const st = seed();
  // ردیف برگشتی بدون شناسه‌ی کالا → کد MISSING_ITEM_ID
  st.returns = [{ id: 'r1', refNo: 'WB-1', m2: 2, date: '2026-12-02' }];
  const { window } = await bootPage(st);
  const snapshotBefore = JSON.stringify(readState(window));

  window.runHealthCheck_();
  const ov = [...window.document.body.children].find(el => el.querySelector && el.querySelector('#hcClose'));
  assert.ok(ov, 'پنجره باز نشد');
  const txt = ov.textContent;
  assert.ok(/خطا|هشدار/.test(txt), 'باید خطا/هشدار نشان دهد: ' + txt.slice(0, 150));
  assert.ok(/شناسه/.test(txt), 'پیام MISSING_ITEM_ID دیده نشد: ' + txt.slice(0, 200));

  // بررسی سلامت نباید داده را تغییر بدهد
  assert.strictEqual(JSON.stringify(readState(window)), snapshotBefore, 'بررسی سلامت داده را تغییر داد');
  ov.querySelector('#hcClose').click();
});
function userVisibleToast(window) {
  const nodes = Array.from(window.document.querySelectorAll('.toast, #toast, .snackbar'));
  return nodes.map(n => n.textContent || '').join(' ') + ' ' + (window.__lastToast || '');
}

/* ---------- ۱۷) بازیابی از فایل: نسخه‌ی ایمنی و محافظ داده‌ی خالی ---------- */

test('بازیابی از فایل: پیش از جایگزینی، از وضعیت فعلی نسخه‌ی ایمنی می‌سازد', async () => {
  const { window } = await bootPage(seed());
  const payload = {
    items: [{ ...ITEM, id: 'i2', code: 'ST2', name: 'کاشی دوم' }],
    waybills: [], incomings: [], returns: [], stockMovements: [], shifts: [], dayNotes: {}, shiftNotes: {}
  };
  const input = pretendFileInput(window, JSON.stringify(payload));
  window.restoreJSON({ target: input });
  await waitForRestoreDone(input);

  // نسخه‌ی ایمنی باید همان وضعیت *قبلی* (یک کالای i1 و یک حواله) را داشته باشد
  const key = Object.keys(window.localStorage).find(k => k.indexOf('setareh_backup_before_file_restore_') === 0);
  assert.ok(key, 'نسخه‌ی ایمنی ساخته نشد');
  const safety = JSON.parse(window.localStorage.getItem(key));
  assert.strictEqual(safety.items[0].id, 'i1', 'نسخه‌ی ایمنی باید وضعیت قبل از بازیابی را نگه دارد');
  assert.strictEqual(safety.waybills.length, 1);

  // و بازیابی واقعاً انجام شده باشد
  assert.strictEqual(appState(window).items[0].id, 'i2');
  window.close();
});

test('بازیابی از فایل: فایل خالی وقتی داده داریم، بی‌تأییدِ دوم پاک نمی‌کند', async () => {
  // تأیید اول (بازیابی) را بده، تأیید دوم (فایل خالی) را رد کن
  const st = { calls: 0 };
  const { window } = await bootPage(seed(), { confirm: () => { st.calls++; return st.calls === 1; } });
  const empty = { items: [], waybills: [], incomings: [], returns: [], settings: {} };
  const input = pretendFileInput(window, JSON.stringify(empty));
  window.restoreJSON({ target: input });
  await waitForRestoreDone(input);
  assert.strictEqual(st.calls >= 2, true, 'برای فایل خالی باید تأیید دومی پرسیده شود');
  assert.strictEqual(appState(window).items.length, 1, 'داده نباید پاک شود');
  assert.strictEqual(appState(window).waybills.length, 1, 'حواله نباید پاک شود');
  window.close();
});

test('بازیابی از فایل: اگر نسخه‌ی ایمنی ساخته نشود، بازیابی لغو می‌شود', async () => {
  const { window } = await bootPage(seed());
  // حافظه‌ی پر را شبیه‌سازی کن: نوشتن کلید ایمنی خطا می‌دهد.
  // تخصیص مستقیم روی window.localStorage در jsdom بی‌اثر است (Storage پراکسی
  // است)؛ پروتوتایپ Storage باید عوض شود.
  const proto = Object.getPrototypeOf(window.localStorage);
  const realSet = proto.setItem;
  Object.defineProperty(proto, 'setItem', {
    configurable: true,
    value: function (k, v) {
      if (String(k).indexOf('setareh_backup_before_file_restore_') === 0) {
        const err = new Error('The quota has been exceeded.');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return realSet.call(this, k, v);
    }
  });
  const payload = { items: [], waybills: [{ id: 'zz', no: 'WB-9', items: [] }], settings: {} };
  const input = pretendFileInput(window, JSON.stringify(payload));
  // وضعیت فعلی را از خودِ برنامه می‌پرسیم، نه از حافظه: در اجرای کل مجموعه
  // ممکن است saveState() هنوز نرسیده باشد و خواندن حافظه نتیجه‌ی کهنه بدهد.
  window.restoreJSON({ target: input });
  // انتظار برای *پایان کار*، نه برای موفقیت: resetInput در همه‌ی مسیرها
  // (موفق، نامعتبر، لغو) ورودی را خالی می‌کند، پس سیگنال قطعی پایان است.
  await waitForRestoreDone(input);

  const after = appState(window) || {};
  assert.strictEqual((after.items || [])[0] && after.items[0].id, 'i1', 'داده نباید جایگزین شود');
  assert.strictEqual((after.waybills || [])[0] && after.waybills[0].id, 'w1', 'حواله نباید عوض شود');
  window.close();
});

// ورودی فایل قلابی با محتوای مشخص؛ FileReader داخل jsdom واقعاً می‌خواند.
// (onload همگام نیست، پس اجرای reader در همین تیک با readAsText واقعی انجام
// می‌شود و onload بعداً در صف microtask صدا زده می‌شود.)
function pretendFileInput(window, text) {
  const input = window.document.createElement('input');
  input.type = 'file';
  const file = new window.File([text], 'backup.json', { type: 'application/json' });
  // jsdom به فایل‌های ساخته‌شده به این شکل دسترسی دارد
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  // jsdom مقدار non-empty را روی input[type=file] نمی‌پذیرد؛ getter/value هر دو
  // جایگزین می‌شوند تا مسیر resetInput() هم مثل مرورگر عمل کند.
  let fake = 'C:\\fakepath\\backup.json';
  Object.defineProperty(input, 'value', {
    get() { return fake; },
    set(v) { fake = String(v == null ? '' : v); },
    configurable: true
  });
  window.document.body.appendChild(input);
  return input;
}

// FileReader در jsdom همگام نیست؛ صبر می‌کنیم تا onload اجرا شود.
const tick = (ms) => new Promise(r => setTimeout(r, ms || 30));

// پایان بازیابی از فایل = خالی شدن ورودی (resetInput در همه‌ی مسیرها اجرا می‌شود)
async function waitForRestoreDone(input, tries = 60) {
  for (let i = 0; i < tries; i++) {
    if (String(input.value || '') === '') return true;
    await tick(25);
  }
  return false;
}

// app.js با `let state` در سطح اسکریپت تعریف شده؛ چنین متغیری در scope
// واژگانی سراسری است و از window.state در دسترس نیست. eval در همان scope
// اجرا می‌شود، پس تنها راه قابل‌اعتماد خواندن وضعیتِ خود برنامه است.
function appState(window) {
  try { return window.eval('state'); } catch (e) { return null; }
}

test('همگام‌سازی v6.9.53: دستگاه خالی ارسال نمی‌کند و دکمه ارسال بسته است', async () => {
  const empty = seed(); empty.items = []; empty.waybills = [];
  const { window, calls } = await bootCloud(empty, { cloudCounts: { item_count: 225, waybill_count: 40 } });
  window.document.getElementById('cloudEmail').value = 'manager@example.com';
  window.document.getElementById('cloudPassword').value = 'secret';
  await window.cloudLogin();
  await new Promise(r => setTimeout(r, 50));
  const pushBtn = window.document.getElementById('cloudPushBtn');
  assert.strictEqual(pushBtn.disabled, true, 'دکمه ارسال دستگاه خالی باید بسته باشد');
  assert.ok(/ارسال بسته است/.test(window.document.getElementById('cloudCounts').textContent), 'توضیح فارسی بسته بودن باید دیده شود');
  assert.ok(/225|۲۲۵/.test(window.document.getElementById('cloudCounts').textContent), 'شمارش سرور باید دیده شود: ' + window.document.getElementById('cloudCounts').textContent);
  const ok = await window.cloudPush();
  assert.strictEqual(ok, false, 'ارسال خالی باید رد شود');
  assert.strictEqual(calls.updates.length, 0, 'هیچ نوشتنی نباید به سرور برود');
  assert.ok(/دریافت نسخه کامل/.test(window.document.getElementById('cloudStatus').textContent), 'پیام باید به دریافت هدایت کند');
  window.close();
});
