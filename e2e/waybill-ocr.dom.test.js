/* خواندن حواله کاغذی از عکس روی DOM واقعی: دکمه عکس در هر دو فرم
   هست، نتیجه خوانده‌شده جلوی چشم در فرم می‌نشیند و قاب طلایی
   می‌گیرد، خلاصه برای بررسی پارسا دیده می‌شود و هیچ حواله‌ای
   خودکار ثبت نمی‌شود. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');

function bootMobo() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(e.message));
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
    runScripts: 'outside-only',
    pretendToBeVisual: false,
    url: 'http://localhost/',
    virtualConsole: vc
  });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => ({
    clearRect() {}, fillRect() {}, drawImage() {}, beginPath() {}, moveTo() {},
    lineTo() {}, stroke() {}, fill() {}, measureText() { return { width: 10 }; },
    fillText() {}, save() {}, restore() {}, translate() {}, rotate() {},
    scale() {}, setTransform() {}
  });
  window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
  window.requestIdleCallback = (fn) => { try { fn({ timeRemaining: () => 5 }); } catch (e) {} return 0; };
  window.confirm = () => true;
  window.console.error = () => {};
  window.console.log = () => {};
  window.setInterval = () => 0;
  window.clearInterval = () => {};
  window.requestAnimationFrame = () => 0;

  const seedState = {
    items: [
      { id: '1', code: '201', name: 'پرادو', size: '60×60', grade: '1', brand: 'ستاره', stockM2: 144, m2PerCarton: 1.44, location: 'A1', cellStock: { A1: 144 } },
      { id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2', brand: 'حافظ', stockM2: 96, m2PerCarton: 1.92, location: 'B2' }
    ],
    waybills: [],
    incomings: [],
    stockMovements: [],
    settings: { preparer: 'test', address: 'تست', minStock: {} }
  };
  window.localStorage.setItem('setareh_v5', JSON.stringify(seedState));
  window.localStorage.setItem('setareh_mobo_speak_v1', '0');
  ['lib/calc.js', 'lib/backup.js', 'lib/health.js', 'lib/errors.js',
   'lib/waybill-lines.js', 'lib/wh-map-core.js'].forEach((rel) => {
    const f = path.join(ROOT, rel);
    if (fs.existsSync(f)) window.eval(fs.readFileSync(f, 'utf8'));
  });
  window.eval(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(ROOT, 'lib/mobo-core.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(ROOT, 'lib/waybill-ocr.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(ROOT, 'lib/mobo-drag.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(ROOT, 'mobo.js'), 'utf8'));
  window.document.body.classList.add('manager-authenticated');
  return { window, errors, seedState };
}

test('دکمه عکس حواله کاغذی و سقف کلودفلر در هر دو فرم دیده می‌شود', () => {
  const { window } = bootMobo();
  const doc = window.document;
  assert.ok(doc.getElementById('wbOcrBtn'), 'دکمه عکس فرم خروجی نیست');
  assert.ok(doc.getElementById('inOcrBtn'), 'دکمه عکس فرم ورودی نیست');
  assert.strictEqual(doc.getElementById('wbOcrFile').getAttribute('capture'), 'environment');
  const cap = doc.querySelector('#tab-newwaybill .mobo-ocr-cap');
  assert.match(cap.textContent, /Gemini/);
  assert.match(cap.textContent, /سهمیه کاشی‌چین/);
  assert.ok(doc.getElementById('moboOcrQuick'), 'دکمه عکس در پنل MOBO نیست');
  const privacy = doc.querySelector('#tab-newwaybill .mobo-ocr-privacy');
  assert.match(privacy.textContent, /OpenRouter خاموش است/);
  assert.match(privacy.textContent, /محرمانه/);
});

test('نتیجه عکس فرم خروجی را پر و هایلایت می‌کند، خلاصه می‌دهد و ثبت نمی‌کند', () => {
  const { window, seedState } = bootMobo();
  const doc = window.document;
  const result = window.WaybillOcr.normalizeOcrResult({
    type: 'outgoing', waybill_no: '7335', customer: 'همکار دقیق گردفرامرز',
    destination: 'یزد', date: '1405/10/6',
    lines: [{ name: 'پرادو', code: '201', qty: 10, size: '60×60' }]
  }, 'outgoing');
  const summary = window.MoboAssistant.applyOcrResult(result);

  assert.strictEqual(doc.getElementById('tab-newwaybill').classList.contains('active'), true);
  assert.strictEqual(doc.getElementById('wbNo').value, '7335');
  assert.strictEqual(doc.getElementById('wbCustomer').value, 'همکار دقیق گردفرامرز');
  assert.strictEqual(doc.getElementById('wbCity').value, 'یزد');
  assert.strictEqual(doc.getElementById('wbDate').value, '2026-12-27');
  assert.ok(doc.getElementById('wbNo').classList.contains('mobo-ocr-filled'),
    'فیلد پرشده از عکس باید قاب طلایی داشته باشد');
  const rows = doc.querySelectorAll('#wbItems .item-row');
  const row = rows[rows.length - 1];
  assert.match(row.querySelector('.wb-item-select').value, /پرادو/);
  assert.strictEqual(row.querySelector('.wb-item-cartons').value, '10');
  assert.strictEqual(row.querySelector('.wb-item-location').value, 'A1',
    'یک جایگاه موجود خودش می‌نشیند');
  const box = doc.getElementById('wbOcrSummary');
  assert.strictEqual(box.hidden, false);
  assert.match(box.textContent, /هنوز هیچ‌چیز ثبت نشده/);
  assert.match(summary, /ثبت را بزن/);

  // هیچ ثبت خودکاری: نه در state ذخیره‌شده، نه حواله تازه‌ای.
  const stored = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.deepStrictEqual(stored.waybills, seedState.waybills);
  assert.strictEqual(stored.items[0].stockM2, 144, 'موجودی نباید کم شده باشد');
});

test('نتیجه عکس فرم ورودی را با کد و نام و تعداد پر می‌کند و ثبت نمی‌کند', () => {
  const { window } = bootMobo();
  const doc = window.document;
  const result = window.WaybillOcr.normalizeOcrResult({
    type: 'incoming', waybill_no: '88', supplier: 'کاشی ستاره',
    date: '1405/10/6',
    lines: [{ name: 'طرح مهتاب', code: 'B-202', qty: 25, size: '80×80' }]
  }, 'incoming');
  window.MoboAssistant.applyOcrResult(result);

  assert.strictEqual(doc.getElementById('tab-incoming').classList.contains('active'), true);
  assert.strictEqual(doc.getElementById('inNo').value, '88');
  assert.strictEqual(doc.getElementById('inSupplier').value, 'کاشی ستاره');
  assert.strictEqual(doc.getElementById('inDate').value, '2026-12-27');
  const rows = doc.querySelectorAll('#inItems .item-row');
  const row = rows[rows.length - 1];
  assert.strictEqual(row.querySelector('.in-item-select').value, '2');
  assert.strictEqual(row.querySelector('.in-new-code').value, 'B-202');
  assert.strictEqual(row.querySelector('.in-cartons').value, '25');
  assert.strictEqual(doc.getElementById('inOcrSummary').hidden, false);
  const stored = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.deepStrictEqual(stored.incomings, []);
});
