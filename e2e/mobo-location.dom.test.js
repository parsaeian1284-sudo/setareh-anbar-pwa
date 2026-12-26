/* ============================================================
   جایگاه هر ردیف حواله خروجی روی DOM واقعی: طرح چندجایگاهی فقط
   بعد از «تمام شد» پرسیده می‌شود، انتخاب با دکمه در فرم می‌نشیند،
   MOBO ثبت نمی‌کند و ثبت پارسا فقط از همان جایگاه کم می‌کند.
   ============================================================ */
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

  const instances = [];
  class FakeRecognition {
    constructor() { this.started = false; instances.push(this); }
    start() { this.started = true; if (this.onstart) this.onstart(); }
    stop() { this.started = false; if (this.onend) this.onend(); }
    abort() { this.started = false; if (this.onend) this.onend(); }
    emitFinal(text) {
      const result = [{ transcript: text }];
      result.isFinal = true;
      this.onresult({ resultIndex: 0, results: [result] });
    }
  }
  window.SpeechRecognition = FakeRecognition;

  const seedState = {
    items: [
      {
        id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1',
        brand: 'ستاره', stockM2: 200, m2PerCarton: 1.44, sheetsPerCarton: 4,
        cartonsPerPallet: 40, location: 'A3 + A4', cellStock: { A3: 80, A4: 120 }
      },
      {
        id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2',
        stockM2: 96, m2PerCarton: 1.92, cartonsPerPallet: 30,
        location: 'D2', cellStock: { D2: 96 }
      }
    ],
    waybills: [],
    incomings: [],
    cash: [{ id: 'c1', date: '2026-12-20', type: 'in-barbari', amount: 500000 }],
    shifts: [],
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
  window.eval(fs.readFileSync(path.join(ROOT, 'lib/mobo-drag.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(ROOT, 'mobo.js'), 'utf8'));
  window.document.body.classList.add('manager-authenticated');
  return { window, errors, instances };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 30));

test('پرسش جایگاه فقط بعد از تمام شد، انتخاب با دکمه و ثبت پارسا از همان جایگاه کم می‌کند', async () => {
  const { window, errors, instances } = bootMobo();
  const doc = window.document;
  doc.getElementById('moboFab').click();
  await tick();
  const rec = instances[0];
  for (const utterance of [
    'حواله خروجی جدید بیار', 'شماره حواله ۱۲۳', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'پنج کارتن مهتاب'
  ]) {
    rec.emitFinal(utterance);
    await tick();
    assert.doesNotMatch(doc.getElementById('moboDictationText').textContent,
      /از کدام جایگاه/, 'وسط دیکته نباید پرسش جایگاه باشد');
  }
  const rows = doc.querySelectorAll('#wbItems .item-row');
  assert.strictEqual(rows.length, 2);
  // چند جایگاه: خالی مانده تا پارسا انتخاب کند؛ یک جایگاه: خودش نشسته.
  assert.strictEqual(rows[0].querySelector('.wb-item-location').value, '');
  assert.strictEqual(rows[1].querySelector('.wb-item-location').value, 'D2');
  assert.match(rows[0].querySelector('.wb-line-info').textContent, /سایز 60×60/);
  assert.match(rows[0].querySelector('.wb-line-info').textContent, /هر پالت 40 کارتن/);
  assert.match(rows[0].querySelector('.wb-line-info').textContent, /جایگاه را انتخاب کنید/);

  rec.emitFinal('تمام شد');
  await tick();
  const question = doc.getElementById('moboDictationText').textContent;
  assert.match(question, /از کدام جایگاه کم شود؟/);
  const choices = doc.querySelectorAll('#moboLocationChoices .mobo-location-choice');
  assert.strictEqual(choices.length, 2);
  assert.deepStrictEqual(
    [...choices].map((btn) => btn.getAttribute('data-location-code')), ['A3', 'A4']);
  let saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.waybills.length, 0, 'MOBO نباید خودش ثبت کند');

  choices[1].click(); // جایگاه A4
  await tick();
  const summary = doc.getElementById('moboDictationText').textContent;
  assert.match(summary, /جایگاه A4/);
  assert.match(summary, /جایگاه D2/);
  assert.match(summary, /جمع کل: 15 کارتن · 24 مترمربع/);
  assert.strictEqual(rows[0].querySelector('.wb-item-location').value, 'A4');
  saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.waybills.length, 0, 'بعد از انتخاب هم ثبت با پارسا است');

  // ثبت نهایی با خود پارسا: فقط از A4 و B2 کم می‌شود، A3 دست‌نخورده می‌ماند.
  window.saveWaybill();
  await tick();
  saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.waybills.length, 1);
  assert.deepStrictEqual(saved.waybills[0].items.map((line) => line.location), ['A4', 'D2']);
  const aftab = saved.items.find((item) => item.id === '1');
  assert.strictEqual(aftab.cellStock.A3, 80);
  assert.ok(Math.abs(aftab.cellStock.A4 - (120 - 14.4)) < 0.001);
  assert.ok(Math.abs(aftab.stockM2 - (200 - 14.4)) < 0.001);
  const mahtab = saved.items.find((item) => item.id === '2');
  assert.ok(Math.abs(mahtab.cellStock.D2 - (96 - 9.6)) < 0.001, JSON.stringify(saved.items));
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('ثبت دستی بدون انتخاب جایگاه چندگانه رد می‌شود و دکمه صندوق بخشش را باز می‌کند', async () => {
  const { window } = bootMobo();
  const doc = window.document;
  window.switchTab('newwaybill');
  if (!doc.querySelector('#wbItems .item-row')) window.addWaybillItemRow();
  const row = doc.querySelector('#wbItems .item-row');
  const state = JSON.parse(window.localStorage.getItem('setareh_v5'));
  row.querySelector('.wb-item-select').value = window.itemLabel(state.items[0]);
  row.querySelector('.wb-item-cartons').value = '10';
  doc.getElementById('wbNo').value = '200';
  doc.getElementById('wbCustomer').value = 'احمدی';
  window.updateWbTotals();
  assert.strictEqual(row.querySelector('.wb-item-location').value, '');
  window.saveWaybill();
  await tick();
  let saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.waybills.length, 0, 'بدون جایگاه نباید ثبت شود');

  row.querySelector('.wb-item-location').value = 'A3';
  window.saveWaybill();
  await tick();
  saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.waybills.length, 1);
  assert.strictEqual(saved.waybills[0].items[0].location, 'A3');
  assert.ok(Math.abs(saved.items[0].cellStock.A3 - (80 - 14.4)) < 0.001);
  assert.strictEqual(saved.items[0].cellStock.A4, 120);

  // پوشش بخش‌ها: دکمه سریع صندوق زیربخش صندوق را باز می‌کند.
  doc.getElementById('moboFab').click();
  await tick();
  doc.querySelector('[data-mobo-section="more:cash"]').click();
  await tick();
  assert.strictEqual(doc.getElementById('tab-more').classList.contains('active'), true);
  assert.strictEqual(doc.getElementById('more-cash').style.display, 'block');
  window.close();
});
