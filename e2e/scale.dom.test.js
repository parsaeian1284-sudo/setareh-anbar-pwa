/* ============================================================
   تست‌های «داده‌ی حجیم» — انبار ستاره
   قاعده‌ها: ۱) رندر فقط برای تبِ دیده‌شده (کار تکراری نکن)،
   ۲) با پر شدن حافظه، اول پشتیبان قدیمی پاک و ذخیره دوباره تلاش شود،
   ۳) هشدار «ذخیره نشد» نشان داده شود و بعد از ذخیره‌ی موفق برداشته شود.
   اجرا: node --test e2e/scale.dom.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' };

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

function seed() {
  return {
    items: [{ id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 250000, place: 'سالن A' }],
    waybills: [{
      id: 'w1', no: 'WB-101', customer: 'آقای رضایی', city: 'یزد', date: '2026-12-01', preparer: 'انباردار',
      items: [{ itemId: 'i1', name: 'آبادیس', size: '60×60', cartons: 4, m2PerCarton: 1.44, m2: 5.76, rate: 1.44, valuePerM2: 250000 }]
    }],
    incomings: [], stockMovements: [], returns: [], drivers: [],
    settings: { preparer: 'انباردار', address: 'انبار ستاره', minStock: {}, insPct: 0 }
  };
}

async function bootPage(seedState) {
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
      window.confirm = () => true;
      window.console.error = () => {};
      window.console.log = () => {};
      window.setInterval = () => 0;
      window.clearInterval = () => {};
      window.requestAnimationFrame = () => 0;
      window.localStorage.setItem('setareh_v5', JSON.stringify(seedState));
    }
  });
  await new Promise(resolve => {
    if (dom.window.document.readyState === 'complete') return resolve();
    dom.window.addEventListener('load', () => resolve());
    setTimeout(resolve, 3000);
  });
  return { window: dom.window, errors };
}

test('renderAll فقط تب فعال را رندر می‌کند', async () => {
  const { window } = await bootPage(seed());
  window.switchTab('waybills');
  window.eval("state.items[0].name = 'نام-آزمایشی-حجیم';");
  window.eval('saveState(); renderAll();');
  const inv = window.document.getElementById('tab-inventory');
  assert.ok(!/نام-آزمایشی-حجیم/.test(inv.textContent), 'تبِ پنهانِ انبار بی‌دلیل رندر شد (کار تکراری)');
  window.switchTab('inventory');
  assert.ok(/نام-آزمایشی-حجیم/.test(window.document.getElementById('tab-inventory').textContent),
    'پس از باز شدن تب انبار، فهرست تازه نشد');
  window.close();
});

test('تب بارگیری و روزانه با باز شدن تازه می‌شوند', async () => {
  const { window } = await bootPage(seed());
  window.switchTab('inventory');
  window.eval("state.waybills[0].customer = 'مشتری-بارگیری'; saveState(); renderAll();");
  window.switchTab('loading');
  assert.ok(/مشتری-بارگیری/.test(window.document.getElementById('tab-loading').textContent),
    'تب بارگیری با باز شدن، فهرست تازه را نشان نداد');
  // گزارش روزانه، موجودی کالاها (به تفکیک برند) را نشان می‌دهد
  window.eval("state.items[0].name = 'کالای-روزانه'; saveState(); renderAll();");
  window.switchTab('daily');
  assert.ok(/کالای-روزانه/.test(window.document.getElementById('tab-daily').textContent),
    'تب روزانه با باز شدن، فهرست تازه را نشان نداد');
  window.close();
});

test('حافظه پر: پشتیبان کهنه پاک می‌شود و ذخیره دوباره تلاش می‌شود', async () => {
  const { window } = await bootPage(seed());
  const oldKey = 'setareh_backup_before_pull_2020-01-01T00-00-00-000Z';
  const midKey = 'setareh_backup_before_pull_2023-06-01T00-00-00-000Z';
  window.localStorage.setItem(oldKey, 'x'.repeat(200000));
  window.localStorage.setItem(midKey, 'x'.repeat(200000));
  const Storage = window.Storage.prototype;
  const realSet = Storage.setItem;
  let thrown = 0;
  Storage.setItem = function (k, v) {
    if (k === 'setareh_v5' && thrown === 0) {
      thrown++;
      const err = new window.Error('quota'); err.name = 'QuotaExceededError'; throw err;
    }
    return realSet.call(this, k, v);
  };
  window.eval("state.settings.preparer = 'انباردار-آزمایشی'; saveState();");
  Storage.setItem = realSet;
  assert.strictEqual(thrown, 1, 'شبیه‌سازی خطای حافظه اجرا نشد');
  assert.strictEqual(window.localStorage.getItem(oldKey), null, 'پشتیبان کهنه پاک نشد');
  assert.ok(window.localStorage.getItem(midKey), 'جدیدترین پشتیبان نباید پاک شود');
  const saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.settings.preparer, 'انباردار-آزمایشی', 'پس از تلاش دوباره ذخیره نشد');
  assert.strictEqual(window.localStorage.getItem('setareh_last_save_failed'), null, 'هشدار خطا بی‌دلیل ثبت شد');
  window.close();
});

test('حافظه‌ی کاملاً پر: هشدار «ذخیره نشد» می‌آید و با ذخیره‌ی موفق برداشته می‌شود', async () => {
  const { window } = await bootPage(seed());
  const Storage = window.Storage.prototype;
  const realSet = Storage.setItem;
  Storage.setItem = function (k, v) {
    if (k === 'setareh_v5') { const err = new window.Error('quota'); err.name = 'QuotaExceededError'; throw err; }
    return realSet.call(this, k, v);
  };
  window.eval("state.settings.preparer = 'پر'; saveState();");
  const banner = window.document.getElementById('unsavedBanner');
  assert.ok(banner, 'هشدار «ذخیره نشد» نشان داده نشد');
  assert.ok(/ذخیره نشد/.test(banner.textContent), 'متن هشدار درست نیست: ' + banner.textContent);
  assert.ok(window.localStorage.getItem('setareh_last_save_failed'), 'ردِ هشدار ذخیره نشد');
  Storage.setItem = realSet;
  window.eval("state.settings.preparer = 'آزاد'; saveState();");
  assert.strictEqual(window.document.getElementById('unsavedBanner').style.display, 'none', 'هشدار بعد از ذخیره‌ی موفق برداشته نشد');
  assert.strictEqual(window.localStorage.getItem('setareh_last_save_failed'), null, 'ردِ هشدار پاک نشد');
  window.close();
});

test('گزارش روزانه ترتیب فارسی/عدد طبیعی را رعایت می‌کند و انتخاب خاموش ذخیره می‌شود', async () => {
  const data = seed();
  const specs = [
    ['طرح ۱۰', 'N10'], ['ی', 'Y-B'], ['ي', 'Y-A'], ['ک', 'K-B'], ['ك', 'K-A'],
    ['گ', 'G'], ['ژ', 'ZH'], ['چ', 'CH'], ['پ', 'P'], ['طرح ۲', 'N2']
  ];
  data.items = specs.map(([name, code], i) => ({
    id: 'sort-' + i, code, name, size: '60×60', grade: '1', grade2: '1', brand: 'ستاره',
    stockM2: 10, m2PerCarton: 1.44, valuePerM2: 100
  }));
  const { window: w } = await bootPage(data);
  w.switchTab('daily');
  const norm = value => String(value).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const readNames = () => [...w.document.querySelectorAll('#dailyTableWrap tbody tr:not(.dsize)')]
    .map(row => {
      const text = norm(row.textContent);
      return specs.map(x => x[0]).find(name => text.includes(norm(name)));
    });
  assert.deepStrictEqual(readNames(), ['پ', 'چ', 'ژ', 'طرح ۲', 'طرح ۱۰', 'ك', 'ک', 'گ', 'ي', 'ی']);
  w.setDailyAlpha(false);
  assert.strictEqual(w.document.getElementById('dailyAlpha').checked, false);
  assert.deepStrictEqual(readNames(), specs.map(x => x[0]), 'با خاموش‌کردن گزینه، ترتیب اولیه باید حفظ شود');
  assert.strictEqual(JSON.parse(w.localStorage.getItem('setareh_v5')).settings.dailyAlpha, false);
  w.close();
});

test('صفحه‌بندی و جستجوی همه حواله‌های فعال بدون تغییر داده', async () => {
  const data = seed();
  data.waybills = Array.from({length: 123}, (_, i) => ({
    id: 'page' + i, no: 'N' + i, customer: 'مشتری ' + i, city: 'یزد', date: '2026-12-01',
    colleague: i % 2 ? 'الف' : 'ب', items: [{itemId:'i1', cartons:1, loaded:0}]
  }));
  data.waybills.push({ id:'archived-test', no:'ARCH-ONLY', customer:'بایگانی', date:'2026-12-01', archived:true, items:[] });
  const {window: w, errors} = await bootPage(data);
  w.switchTab('waybills');
  const box = w.document.getElementById('waybillsList');
  assert.equal(box.querySelectorAll('.card').length, 50);
  assert.match(box.textContent, /N0/);
  assert.doesNotMatch(box.textContent, /N122/);
  w.changeWaybillPage_(1);
  assert.equal(box.querySelectorAll('.card').length, 50);
  assert.match(box.textContent, /N50/);
  assert.ok(box.querySelector('[data-arch]'), 'عملیات آرشیو در صفحه بعد هم در دسترس است');
  w.changeWaybillPage_(1);
  assert.equal(box.querySelectorAll('.card').length, 23);
  assert.match(box.textContent, /N122/);
  const search = w.document.getElementById('wbSearch');
  search.value = 'N۱۲۲'; search.dispatchEvent(new w.Event('input', {bubbles:true}));
  assert.equal(box.querySelectorAll('.card').length, 1);
  assert.match(box.textContent, /N122/);
  search.value = 'ARCH-ONLY'; search.dispatchEvent(new w.Event('input', {bubbles:true}));
  assert.match(box.textContent, /پیدا نشد/);
  search.value = ''; search.dispatchEvent(new w.Event('input', {bubbles:true}));
  assert.match(box.textContent, /N0/);
  assert.equal(w.eval('state.waybills.length'), 124);
  assert.deepEqual(errors, []);
  w.close();
});
