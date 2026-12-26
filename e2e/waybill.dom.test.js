/* ============================================================
   تست انتها-به-انتها روی کد واقعی app.js در DOM شبیه‌سازی‌شده
   اجرا: npm run test:e2e   (نیازمند jsdom به‌عنوان devDependency)
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');

function bootApp(seedState) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));

  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
    runScripts: 'outside-only',
    pretendToBeVisual: false,
    url: 'http://localhost/',
    virtualConsole: vc
  });
  const { window } = dom;

  // polyfillهای حداقلی
  window.HTMLCanvasElement.prototype.getContext = () => ({
    clearRect(){}, fillRect(){}, drawImage(){}, beginPath(){}, moveTo(){}, lineTo(){},
    stroke(){}, fill(){}, measureText(){ return { width: 10 }; }, fillText(){},
    save(){}, restore(){}, translate(){}, rotate(){}, scale(){}, setTransform(){}
  });
  window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
  window.requestIdleCallback = fn => { try { fn({ timeRemaining: () => 5 }); } catch (e) {} return 0; };
  window.confirm = () => true;                 // تأیید خودکار برای حذف حواله
  window.console.error = () => {};
  window.console.log = () => {};
  // تایمرهای طولانی app.js (بررسی نسخه‌ی سرویس‌ورکر) نباید پروسه‌ی تست را زنده نگه دارند
  window.setInterval = () => 0;
  window.clearInterval = () => {};
  window.requestAnimationFrame = () => 0;

  window.localStorage.setItem('setareh_v5', JSON.stringify(seedState));
  ['lib/calc.js', 'lib/backup.js', 'lib/health.js', 'lib/errors.js', 'lib/waybill-lines.js'].forEach(function (rel) {
    const f = path.join(ROOT, rel);
    if (fs.existsSync(f)) window.eval(fs.readFileSync(f, 'utf8'));
  });
  window.eval(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'));

  return { window, errors };
}

function readState(window) {
  return JSON.parse(window.localStorage.getItem('setareh_v5'));
}

function seed(items) {
  return {
    items,
    waybills: [],
    incomings: [],
    stockMovements: [],
    settings: { preparer: 'test', address: 'تست', minStock: {} }
  };
}

// یک ردیف کالا در فرم حواله پر می‌کند
function fillRow(window, item, cartons) {
  if (!window.document.querySelector('#wbItems .item-row')) window.addWaybillItemRow();
  const row = window.document.querySelector('#wbItems .item-row');
  row.querySelector('.wb-item-select').value = window.itemLabel(item);
  row.querySelector('.wb-item-cartons').value = String(cartons);
  window.updateWbTotals();
}

function submitWaybill(window, no, customer) {
  window.document.getElementById('wbNo').value = no;
  window.document.getElementById('wbCustomer').value = customer;
  window.saveWaybill();
}

test('ثبت حواله: موجودی دقیقاً کم می‌شود و نرخ تبدیل در سطر ذخیره می‌شود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 1000, weightPerCarton: 20 };
  const { window, errors } = bootApp(seed([item]));

  fillRow(window, item, 10);          // ۱۰ کارتن = ۱۴.۴ متر
  submitWaybill(window, 'WB-1', 'آقای تست');

  const st = readState(window);
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  assert.strictEqual(st.waybills.length, 1);
  assert.strictEqual(st.items[0].stockM2, 7.2);              // ۲۱.۶ − ۱۴.۴
  assert.strictEqual(st.waybills[0].items[0].m2PerCarton, 1.44); // snapshot
});

test('حذف حواله بعد از تغییر نرخ کارتن: موجودی دقیقاً برمی‌گردد (باگ اصلی)', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 1000, weightPerCarton: 20 };

  // ---- روز اول: حواله صادر می‌شود ----
  const first = bootApp(seed([{ ...item }]));
  fillRow(first.window, item, 10);
  submitWaybill(first.window, 'WB-1', 'آقای تست');

  let st = readState(first.window);
  assert.strictEqual(st.items[0].stockM2, 7.2);
  const wbId = st.waybills[0].id;
  assert.strictEqual(st.waybills[0].items[0].m2PerCarton, 1.44, 'نرخ باید در سطر حواله snapshot شود');
  first.window.close();

  // ---- مدیر نرخ «متراژ هر کارتن» کالا را اصلاح می‌کند و دستگاه ری‌استارت می‌شود ----
  st.items[0].m2PerCarton = 1.6;
  const second = bootApp(st);

  // ---- روز دوم: حواله ابطال می‌شود ----
  second.window.deleteWaybill(wbId);

  const after = readState(second.window);
  assert.strictEqual(after.waybills.length, 0);
  // باید همان ۱۴.۴ برگردد، نه ۱۶ (باگ قبلی: ۲۳.۲ به‌جای ۲۱.۶)
  assert.strictEqual(after.items[0].stockM2, 21.6);
  second.window.close();
});

test('دو سطر از یک کالا نمی‌تواند از موجودی بیشتر شود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 1000, weightPerCarton: 20 };
  const { window } = bootApp(seed([item]));

  // دو ردیف، هر کدام ۱۰ کارتن؛ جمعاً ۲۰ کارتن = ۲۸.۸ متر > ۲۱.۶ موجود
  fillRow(window, item, 10);
  window.addWaybillItemRow();
  const rows = window.document.querySelectorAll('#wbItems .item-row');
  rows[1].querySelector('.wb-item-select').value = window.itemLabel(item);
  rows[1].querySelector('.wb-item-cartons').value = '10';
  window.updateWbTotals();

  submitWaybill(window, 'WB-2', 'آقای تست');

  const st = readState(window);
  assert.strictEqual(st.waybills.length, 0, 'حواله‌ی بیش از موجودی نباید ثبت شود');
  assert.strictEqual(st.items[0].stockM2, 21.6, 'موجودی نباید تغییر کند');
});

test('حواله‌ی مجاز با دو سطر از یک کالا در مجموع درست کسر می‌شود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 1000, weightPerCarton: 20 };
  const { window } = bootApp(seed([item]));

  fillRow(window, item, 5);
  window.addWaybillItemRow();
  const rows = window.document.querySelectorAll('#wbItems .item-row');
  rows[1].querySelector('.wb-item-select').value = window.itemLabel(item);
  rows[1].querySelector('.wb-item-cartons').value = '5';
  window.updateWbTotals();

  submitWaybill(window, 'WB-3', 'آقای تست');

  const st = readState(window);
  assert.strictEqual(st.waybills.length, 1);
  assert.strictEqual(st.items[0].stockM2, 7.2);   // ۲۱.۶ − (۱۰ × ۱.۴۴)
});

test('پشتیبان‌گیری خودکار بدون ورود مدیر: هیچ درخواست شبکه‌ای نمی‌فرستد و خطا نمی‌دهد', async () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 1000, weightPerCarton: 20 };
  const { window, errors } = bootApp(seed([item]));

  assert.strictEqual(typeof window.runAutoBackup_, 'function', 'تابع پشتیبان‌گیری باید در دسترس باشد');
  assert.strictEqual(typeof window.openBackupsModal_, 'function');
  assert.strictEqual(typeof window.restoreAutoBackup_, 'function');
  assert.strictEqual(typeof window.Backup, 'object', 'ماژول lib/backup.js باید بارگذاری شود');

  // بدون کلاینت ابری، پشتیبان‌گیری باید بی‌صدا رد شود
  const result = await window.runAutoBackup_(true);
  assert.strictEqual(result, false);
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));

  // ذخیره‌ی معمولی باید همچنان کار کند و تایمر پشتیبان چیزی را نشکند
  fillRow(window, item, 5);
  submitWaybill(window, 'WB-9', 'آقای تست');
  assert.strictEqual(readState(window).waybills.length, 1);
  window.close();
});

test('عکس حذف شده است: حواله‌ی قدیمی هنگام بارگذاری پاک‌سازی می‌شود و امضا می‌ماند', () => {
  const SIGN = 'data:image/png;base64,U0lHTkFUVVJF';
  const legacy = seed([
    { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44, photo: 'data:image/jpeg;base64,OLDPIC' }
  ]);
  legacy.waybills = [{
    id: 'w-old', no: 'WB-OLD', customer: 'مشتری قدیمی', date: '2026-11-01',
    items: [{ itemId: 'i1', cartons: 2, m2PerCarton: 1.44 }],
    photo: 'data:image/jpeg;base64,VECTOR',
    signatures: { customer: SIGN, warehouse: SIGN },
    createdAt: '2026-11-01T09:00:00Z'
  }];

  const { window, errors } = bootApp(legacy);
  const st = readState(window);

  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  assert.strictEqual('photo' in st.waybills[0], false, 'عکس حواله باید پاک شود');
  assert.strictEqual('photo' in st.items[0], false, 'عکس کالا باید پاک شود');
  assert.deepStrictEqual(st.waybills[0].signatures, { customer: SIGN, warehouse: SIGN }, 'امضا باید سالم بماند');
  window.close();
});

test('عکس حذف شده است: تابع قدیمی و کد مرده‌ای باقی نمانده', () => {
  const { window } = bootApp(seed([{ id: 'i1', code: 'C', name: 'ن', size: '60×60', stockM2: 1, m2PerCarton: 1.44 }]));
  assert.strictEqual(typeof window.attachPhoto, 'undefined', 'تابع attachPhoto نباید وجود داشته باشد');
  assert.strictEqual(window.document.querySelectorAll('.photo-thumb').length, 0);
  // امضا سرجایش هست
  assert.strictEqual(typeof window.openSigModal, 'function');
  window.close();
});

test('ویرایش حواله: کارتن بیشتر از موجودی باید رد شود و موجودی منفی نشود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44 };
  const { window, errors } = bootApp(seed([item]));

  // ۲ کارتن = ۲.۸۸ متر → موجودی ۷.۱۲
  fillRow(window, item, 2);
  submitWaybill(window, 'WB-EDIT', 'آقای تست');
  let st = readState(window);
  assert.strictEqual(st.waybills.length, 1, 'حواله ثبت نشد');
  assert.strictEqual(st.items[0].stockM2, 7.12, 'کسر اولیه اشتباه است');

  const wbId = st.waybills[0].id;
  window.editWaybillLines(wbId);

  // تلاش برای ۲۰ کارتن = ۲۸.۸ متر، در حالی که فقط ۱۰ متر کل موجودی است
  const input = window.document.querySelector('#wlSave');
  assert.ok(input, 'کادر ویرایش باز نشد');
  const cInput = window.document.querySelector('.wl-c');
  cInput.value = '20';
  window.document.querySelector('#wlSave').click();

  st = readState(window);
  assert.ok(st.items[0].stockM2 >= 0, 'موجودی منفی شد: ' + st.items[0].stockM2);
  assert.strictEqual(st.items[0].stockM2, 7.12, 'موجودی نباید تغییر کرده باشد، شد: ' + st.items[0].stockM2);
  assert.strictEqual(st.waybills[0].items[0].cartons, 2, 'حواله نباید تغییر کرده باشد');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('ویرایش حواله: کاهش کارتن موجودی را دقیقاً برمی‌گرداند', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44 };
  const { window } = bootApp(seed([item]));
  fillRow(window, item, 4);
  submitWaybill(window, 'WB-EDIT2', 'آقای تست');
  assert.strictEqual(readState(window).items[0].stockM2, 4.24, 'کسر ۴ کارتن اشتباه'); // 10 - 5.76

  window.editWaybillLines(readState(window).waybills[0].id);
  window.document.querySelector('.wl-c').value = '1';
  window.document.querySelector('#wlSave').click();

  const st = readState(window);
  assert.strictEqual(st.items[0].stockM2, 8.56, 'بازگشت به ۱ کارتن باید ۸.۵۶ بدهد، داد: ' + st.items[0].stockM2);
  assert.strictEqual(st.waybills[0].items[0].cartons, 1);
  window.close();
});

test('حذف حواله ورودی: اگر بخشی مصرف شده باشد، موجودی بی‌صدا صفر نمی‌شود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 20, m2PerCarton: 1.44 };
  const st = seed([item]);
  st.incomings = [{ id: 'inc1', no: 'IN-1', date: '2026-11-01', supplier: 'کارخانه',
    items: [{ itemId: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', cartons: 55.56, m2: 80 }],
    createdAt: '2026-11-01T08:00:00Z' }];

  const { window, errors } = bootApp(st);
  window.deleteIncoming('inc1');           // confirm در تست خودکار «بله» است

  const after = readState(window);
  assert.strictEqual(after.items[0].stockM2, 20, 'موجودی نباید تغییر کند؛ ۶۰ متر از این ورودی فروش رفته است');
  assert.strictEqual(after.incomings.length, 1, 'ورودی نباید حذف شود');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('حذف حواله ورودی: وقتی چیزی مصرف نشده باشد، درست کار می‌کند', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 80, m2PerCarton: 1.44 };
  const st = seed([item]);
  st.incomings = [{ id: 'inc1', no: 'IN-1', date: '2026-11-01', supplier: 'کارخانه',
    items: [{ itemId: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', cartons: 55.56, m2: 80 }],
    createdAt: '2026-11-01T08:00:00Z' }];

  const { window } = bootApp(st);
  window.deleteIncoming('inc1');

  const after = readState(window);
  assert.strictEqual(after.items[0].stockM2, 0, 'موجودی باید صفر شود');
  assert.strictEqual(after.incomings.length, 0, 'ورودی باید حذف شود');
  window.close();
});

test('بایگانی: اگر موجودی به کالای بایگانی‌شده برگردد، از دید انبار پنهان نمی‌ماند', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44 };
  const { window } = bootApp(seed([item]));

  fillRow(window, item, 2);                 // ۲.۸۸ متر
  submitWaybill(window, 'WB-ARC', 'آقای تست');
  let st = readState(window);
  assert.strictEqual(st.items[0].stockM2, 7.12);

  // کالا دستی بایگانی می‌شود (موجودی صفر و از فهرست خارج)
  window.deleteItem('i1');
  st = readState(window);
  assert.strictEqual(st.items[0].archived, true, 'کالا بایگانی نشد');
  assert.strictEqual(st.items[0].stockM2, 0);

  // حالا حواله حذف می‌شود → ۲.۸۸ متر باید برگردد
  window.deleteWaybill(st.waybills[0].id);
  st = readState(window);
  assert.strictEqual(st.items[0].stockM2, 2.88, 'موجودی برنگشت');
  assert.strictEqual(st.items[0].archived, false,
    'کالا در بایگانی ماند ولی ۲.۸۸ متر موجودی دارد → موجودی واقعی از فهرست انبار پنهان می‌شود');
  window.close();
});

test('بارگیری: تخصیص بار هیچ تغییری در موجودی نمی‌دهد (فقط «بارگیری‌شده» را زیاد می‌کند)', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44 };
  const { window } = bootApp(seed([item]));
  fillRow(window, item, 3);
  submitWaybill(window, 'WB-LOAD', 'آقای تست');

  const before = readState(window).items[0].stockM2;
  assert.strictEqual(before, 5.68);                    // ۱۰ − ۴.۳۲

  // بارگیری ۲ کارتن از ۳ کارتن
  const wbId = readState(window).waybills[0].id;
  const wb = readState(window).waybills[0];
  wb.items[0].loaded = 2;
  window.localStorage.setItem('setareh_v5', JSON.stringify(readState(window)));
  const st2 = readState(window);
  st2.waybills[0].items[0].loaded = 2;
  window.localStorage.setItem('setareh_v5', JSON.stringify(st2));

  assert.strictEqual(readState(window).items[0].stockM2, 5.68, 'بارگیری نباید موجودی را کم کند؛ کم شدن هنگام ثبت حواله انجام شده');
  window.close();
});

test('حذف حواله‌ی برگشتی: موجودی باید کم شود، نه دوباره زیاد', () => {
  // موجودی ۱۲.۸۸ یعنی برگشتی ۲ کارتن (۲.۸۸) قبلاً به موجودی اضافه شده است
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 12.88, m2PerCarton: 1.44 };
  const st = seed([item]);
  st.waybills = [{
    id: 'ret1', no: 'WB-1-R1', kind: 'return', returnOf: 'wb1', date: '2026-11-20',
    customer: 'آقای تست', items: [{ itemId: 'i1', cartons: 2, loaded: 0, m2PerCarton: 1.44, value: 0 }],
    pickups: [], signatures: {}, createdAt: '2026-11-20T09:00:00Z'
  }];

  const { window, errors } = bootApp(st);
  window.deleteWaybill('ret1');

  const after = readState(window);
  assert.strictEqual(after.waybills.length, 0, 'برگشتی حذف نشد');
  assert.strictEqual(after.items[0].stockM2, 10, 'حذف برگشتی باید موجودی را کم کند (۱۰)، نه بیشتر (۱۵.۷۶)');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('دو دفتر موجودی: جمع موجودی جایگاه‌ها همیشه با موجودی کل برابر می‌ماند', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1',
    stockM2: 10, m2PerCarton: 1.44, location: 'A1 + A2',
    cellStock: { A1: 5, A2: 5 }, _lastTotal: 10 };
  const { window, errors } = bootApp(seed([item]));

  fillRow(window, item, 2);                       // ۲.۸۸ متر
  // طرح در دو جایگاه موجود است؛ جایگاه ردیف باید مشخص شود (v6.9.49).
  window.document.querySelector('#wbItems .item-row .wb-item-location').value = 'A1';
  submitWaybill(window, 'WB-CELL', 'آقای تست');

  const it = readState(window).items[0];
  assert.strictEqual(it.stockM2, 7.12, 'موجودی کل اشتباه');
  assert.strictEqual(+it.cellStock.A1.toFixed(4), 2.12, 'فقط از جایگاه انتخابی A1 باید کم شود');
  assert.strictEqual(it.cellStock.A2, 5, 'جایگاه A2 نباید دست بخورد');
  const cellSum = Object.values(it.cellStock || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  assert.strictEqual(+cellSum.toFixed(4), 7.12,
    'جمع جایگاه‌ها (' + cellSum + ') با موجودی کل (' + it.stockM2 + ') نمی‌خواند');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

// ---- برگشتی انبار ----
function fillReturn(window, ref, code, qty, unit) {
  window.document.getElementById('retRef').value = ref;
  window.document.getElementById('retCode').value = code;
  window.document.getElementById('retQty').value = String(qty);
  window.document.getElementById('retUnit').value = unit;
  window.document.getElementById('retReason').value = 'تست';
  window.addReturn();
}

test('برگشتی انبار: کالای بدون نرخ تبدیل، موجودی را NaN نمی‌کند', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 0 };
  const st = seed([item]);
  st.waybills = [{ id: 'wb1', no: 'WB-1', kind: 'sale', customer: 'تست', date: '2026-11-01',
    items: [{ itemId: 'i1', cartons: 2, loaded: 0, m2PerCarton: 0 }], pickups: [] }];
  const { window } = bootApp(st);

  fillReturn(window, 'WB-1', 'ST1', 5, 'm2');

  const after = readState(window);
  assert.strictEqual(after.items[0].stockM2, 10, 'موجودی نباید تغییر کند یا NaN شود');
  assert.ok(Number.isFinite(after.items[0].stockM2), 'موجودی NaN شد');
  window.close();
});

test('برگشتی انبار: بیش از مقدار فروش رفته پذیرفته نمی‌شود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 7.12, m2PerCarton: 1.44 };
  const st = seed([item]);
  st.waybills = [{ id: 'wb1', no: 'WB-1', kind: 'sale', customer: 'تست', date: '2026-11-01',
    items: [{ itemId: 'i1', cartons: 2, loaded: 0, m2PerCarton: 1.44 }], pickups: [] }];   // فقط ۲ کارتن فروش رفته
  const { window } = bootApp(st);

  fillReturn(window, 'WB-1', 'ST1', 10, 'carton');   // ۱۰ کارتن برگشتی

  const after = readState(window);
  assert.strictEqual(after.items[0].stockM2, 7.12, 'برگشت بیش از فروش نباید موجودی را زیاد کند');
  assert.strictEqual((after.returns || []).length, 0, 'برگشتی نامعتبر نباید ثبت شود');
  window.close();
});

test('حذف برگشتی انبار: موجودی منفی نمی‌شود', () => {
  const item = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 1, m2PerCarton: 1.44 };
  const st = seed([item]);
  st.returns = [{ id: 'r1', date: '2026-11-01', refNo: 'WB-1', itemId: 'i1', code: 'ST1', name: 'آبادیس', cartons: 5, m2: 5, reason: 'تست' }];
  const { window } = bootApp(st);

  window.deleteReturn('r1');

  const after = readState(window);
  assert.ok(after.items[0].stockM2 >= 0, 'موجودی منفی شد: ' + after.items[0].stockM2);
  assert.strictEqual(after.items[0].stockM2, 1, 'موجودی نباید تغییر کند');
  assert.strictEqual((after.returns || []).length, 1, 'برگشتی نباید حذف شود');
  window.close();
});

test('بررسی سلامت داده: روی داده‌ی سالم چیزی پیدا نمی‌کند و روی داده‌ی خراب هشدار می‌دهد', () => {
  const good = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44 };
  const bad = { id: 'i2', code: 'ST2', name: 'خراب', size: '60×60', grade: '1', stockM2: -5, m2PerCarton: 1.44 };

  const a = bootApp(seed([good]));
  assert.strictEqual(typeof a.window.runHealthCheck_, 'function', 'دکمه‌ی بررسی در برنامه نیست');
  assert.strictEqual(a.window.Health.checkState(JSON.parse(a.window.localStorage.getItem('setareh_v5'))).length, 0);
  a.window.close();

  const b = bootApp(seed([good, bad]));
  const issues = b.window.Health.checkState(JSON.parse(b.window.localStorage.getItem('setareh_v5')));
  assert.ok(issues.some(i => i.code === 'NEGATIVE_STOCK'), 'موجودی منفی پیدا نشد');
  // دکمه اجرا شود و کادر گزارش باز شود
  b.window.runHealthCheck_();
  assert.ok(b.window.document.body.textContent.indexOf('بررسی سلامت داده') !== -1, 'کادر گزارش باز نشد');
  b.window.close();
});

/* ---------- v5.9.7: متراژ هر ردیف حواله ---------- */

test('حواله: هر ردیف متراژ خودش را نشان می‌دهد (نه فقط جمع)', () => {
  const a = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 100, m2PerCarton: 1.44 };
  const b = { id: 'i2', code: 'ST2', name: 'کوچک', size: '30×30', grade: '1', stockM2: 100, m2PerCarton: 0.36 };
  const { window } = bootApp(seed([a, b]));
  const doc = window.document;

  // ردیف اول
  window.addWaybillItemRow();
  let rows = doc.querySelectorAll('#wbItems .item-row');
  rows[0].querySelector('.wb-item-select').value = window.itemLabel(a);
  rows[0].querySelector('.wb-item-cartons').value = '5';
  window.updateWbTotals();

  // ردیف دوم — همین جاست که کاربر گم می‌شد
  window.addWaybillItemRow();
  rows = doc.querySelectorAll('#wbItems .item-row');
  assert.strictEqual(rows.length, 2, 'باید دو ردیف باشد');
  rows[1].querySelector('.wb-item-select').value = window.itemLabel(b);
  rows[1].querySelector('.wb-item-cartons').value = '3';
  window.updateWbTotals();

  const info1 = rows[0].querySelector('.wb-line-info').textContent;
  const info2 = rows[1].querySelector('.wb-line-info').textContent;

  // ۵ × ۱٫۴۴ = ۷٫۲   و   ۳ × ۰٫۳۶ = ۱٫۰۸
  assert.ok(/۷٫۲|7\.2/.test(info1), 'متراژ ردیف اول نباید ۷٫۲ باشد: ' + info1);
  assert.ok(/۱٫۰۸|1\.08/.test(info2), 'متراژ ردیف دوم نباید ۱٫۰۸ باشد: ' + info2);
  // و دو ردیف عدد یکسان نشان ندهند
  assert.notStrictEqual(info1, info2, 'متراژ دو ردیف یکسان نشان داده شد');

  window.close();
});

test('حواله: کالای بدون نرخ، هشدار می‌گیرد و جمع «ناقص» علامت می‌خورد', () => {
  const ok = { id: 'i1', code: 'ST1', name: 'سالم', size: '60×60', grade: '1', stockM2: 100, m2PerCarton: 1.44 };
  const noRate = { id: 'i2', code: 'ST2', name: 'بی‌نرخ', size: '60×60', grade: '1', stockM2: 100, m2PerCarton: 0 };
  const { window } = bootApp(seed([ok, noRate]));
  const doc = window.document;

  window.addWaybillItemRow();
  let rows = doc.querySelectorAll('#wbItems .item-row');
  rows[0].querySelector('.wb-item-select').value = window.itemLabel(ok);
  rows[0].querySelector('.wb-item-cartons').value = '5';

  window.addWaybillItemRow();
  rows = doc.querySelectorAll('#wbItems .item-row');
  rows[1].querySelector('.wb-item-select').value = window.itemLabel(noRate);
  rows[1].querySelector('.wb-item-cartons').value = '3';
  window.updateWbTotals();

  const warn = rows[1].querySelector('.wb-line-warn');
  assert.ok(warn, 'ردیف بی‌نرخ باید هشدار بدهد: ' + rows[1].textContent.slice(0, 200));
  assert.ok(/متراژ هر کارتن/.test(warn.textContent), 'متن هشدار گویا نیست: ' + warn.textContent);

  const totals = doc.getElementById('wbTotals').textContent;
  assert.ok(/ناقص/.test(totals), 'جمع باید «ناقص» علامت بخورد: ' + totals);
  assert.ok(/در جمع نیامد/.test(totals), 'باید بگوید چند ردیف در جمع نیامد: ' + totals);

  window.close();
});

test('حواله: واحد «متر مربع» هم متراژ همان ردیف را درست نشان می‌دهد', () => {
  const a = { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 100, m2PerCarton: 1.44 };
  const { window } = bootApp(seed([a]));
  const doc = window.document;
  window.addWaybillItemRow();
  const row = doc.querySelector('#wbItems .item-row');
  row.querySelector('.wb-item-select').value = window.itemLabel(a);
  row.querySelector('.wb-item-cartons').value = '7.2';
  const sel = row.querySelector('.wb-unit');
  sel.value = 'm2';
  window.updateWbTotals();

  const info = row.querySelector('.wb-line-info').textContent;
  // ۷٫۲ متر ÷ ۱٫۴۴ = ۵ کارتن
  assert.ok(/۵|5/.test(info), 'کارتن محاسبه‌شده نباید ۵ باشد: ' + info);
  assert.ok(/۷٫۲|7\.2/.test(info), 'متراژ باید ۷٫۲ باشد: ' + info);
  window.close();
});

// jsdom هندل‌های باز نگه می‌دارد؛ پس از پایان تست‌ها پروسه را تمیز می‌بندیم
test.after(() => setTimeout(() => process.exit(0), 50));
