/* ============================================================
   دیکته قدم‌به‌قدم MOBO روی DOM واقعی: یک ضربه میکروفن پیوسته را
   باز می‌کند، گفته‌های پی‌درپی بدون ضربه دوباره فرم را جلوی چشم
   پر می‌کنند، قطع شدن شنیدن خودکار وصل می‌شود و «تمام شد» فقط
   خلاصه می‌دهد؛ ثبت نهایی با کاربر است و چیزی ذخیره نمی‌شود.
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

  // میکروفن ساختگی با همان قرارداد SpeechRecognition مرورگر.
  const instances = [];
  class FakeRecognition {
    constructor() {
      this.started = false;
      this.aborted = false;
      instances.push(this);
    }
    start() {
      this.started = true;
      if (this.onstart) this.onstart();
    }
    stop() { this.started = false; if (this.onend) this.onend(); }
    abort() { this.aborted = true; this.started = false; if (this.onend) this.onend(); }
    emitFinal(text) {
      const result = [{ transcript: text }];
      result.isFinal = true;
      this.onresult({ resultIndex: 0, results: [result] });
    }
    emitInterim(text) {
      const result = [{ transcript: text }];
      result.isFinal = false;
      this.onresult({ resultIndex: 0, results: [result] });
    }
    emitError(code) {
      if (this.onerror) this.onerror({ error: code });
      if (this.onend) this.onend();
    }
    emitEnd() { this.started = false; if (this.onend) this.onend(); }
  }
  window.SpeechRecognition = FakeRecognition;

  const seedState = {
    items: [
      { id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1', brand: 'ستاره', stockM2: 144, m2PerCarton: 1.44, location: 'A1' },
      { id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2', brand: 'حافظ', stockM2: 96, m2PerCarton: 1.92, location: 'B2' }
    ],
    waybills: [],
    incomings: [],
    stockMovements: [],
    settings: { preparer: 'test', address: 'تست', minStock: {} }
  };
  window.localStorage.setItem('setareh_v5', JSON.stringify(seedState));
  window.localStorage.setItem('setareh_mobo_speak_v1', '0'); // صدا خاموش؛ متن خلاصه سنجیده می‌شود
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
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('یک ضربه روی MOBO میکروفن پیوسته را باز می‌کند و دیکته فرم خروجی را قدم‌به‌قدم پر می‌کند', async () => {
  const { window, errors, instances } = bootMobo();
  const doc = window.document;

  doc.getElementById('moboFab').click();
  await tick();
  assert.strictEqual(instances.length, 1, 'میکروفن باید با همان ضربه باز شود');
  const rec = instances[0];
  assert.strictEqual(rec.started, true);
  assert.strictEqual(rec.continuous, true);
  assert.strictEqual(rec.interimResults, true);
  assert.strictEqual(rec.lang, 'fa-IR');
  assert.strictEqual(window.MoboAssistant.isListening(), true);
  assert.doesNotMatch(doc.getElementById('moboMessages').textContent, /کدوم قسمت/);

  rec.emitFinal('حواله خروجی جدید بیار');
  await tick();
  assert.strictEqual(doc.getElementById('tab-newwaybill').classList.contains('active'), true,
    'کل صفحه فرم حواله خروجی باید جلو بیاید');
  const panel = doc.getElementById('moboPanel');
  assert.strictEqual(panel.classList.contains('mini'), true, 'پنل باید جمع شود تا فرم دیده شود');
  assert.strictEqual(doc.getElementById('moboDictation').hidden, false);
  assert.strictEqual(doc.getElementById('moboDictationStop').hidden, false,
    'دکمه توقف باید واضح دیده شود');
  assert.match(doc.getElementById('moboDictationText').textContent, /گوش می‌دم/);

  // گفته‌های پی‌درپی روی همان میکروفن، بدون هیچ ضربه دوباره.
  rec.emitInterim('شماره حواله');
  rec.emitFinal('شماره حواله ۱۲۳');
  await tick();
  assert.strictEqual(doc.getElementById('wbNo').value, '123');
  rec.emitFinal('مشتری آقای احمدی');
  await tick();
  assert.strictEqual(doc.getElementById('wbCustomer').value, 'آقای احمدی');
  rec.emitFinal('شهر یزد');
  await tick();
  assert.strictEqual(doc.getElementById('wbCity').value, 'یزد');
  rec.emitFinal('ده کارتن آفتاب');
  await tick();
  const row = doc.querySelector('#wbItems .item-row');
  assert.match(row.querySelector('.wb-item-select').value, /طرح آفتاب/);
  assert.strictEqual(row.querySelector('.wb-item-cartons').value, '10');
  assert.strictEqual(window.MoboAssistant.isListening(), true, 'شنیدن باید ادامه داشته باشد');
  assert.strictEqual(instances.length, 1, 'نباید برای هر قسمت میکروفن تازه لازم شود');

  // مرورگر گوشی شنیدن را قطع می‌کند؛ خودش با مکث کوتاه دوباره باز می‌شود.
  rec.emitEnd();
  await wait(600);
  assert.strictEqual(instances.length, 2, 'بعد از onend باید خودکار دوباره باز شود');
  const rec2 = instances[1];
  assert.strictEqual(rec2.started, true);
  assert.strictEqual(rec2.continuous, true);
  rec2.emitFinal('پنج کارتن مهتاب');
  await tick();
  const rows = doc.querySelectorAll('#wbItems .item-row');
  assert.strictEqual(rows.length, 2);
  assert.match(rows[1].querySelector('.wb-item-select').value, /طرح مهتاب/);
  assert.strictEqual(rows[1].querySelector('.wb-item-cartons').value, '5');

  rec2.emitFinal('تمام شد');
  await tick();
  assert.strictEqual(window.MoboAssistant.isListening(), false, 'با تمام شد میکروفن بسته می‌شود');
  const summary = doc.getElementById('moboDictationText').textContent;
  assert.match(summary, /تمام شد عزیزم/);
  assert.match(summary, /ثبتش نکردم/);
  assert.match(summary, /خودت دکمه ثبت را بزن/);
  const saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.waybills.length, 0, 'MOBO نباید خودش حواله ثبت کند');
  assert.strictEqual(doc.getElementById('wbNo').value, '123', 'فرم برای تأیید پارسا سر جایش است');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('دیکته ورودی قدم‌به‌قدم و توقف دستی با دکمه واضح', async () => {
  const { window, instances } = bootMobo();
  const doc = window.document;
  doc.getElementById('moboFab').click();
  await tick();
  const rec = instances[0];
  rec.emitFinal('حواله ورودی جدید بیار');
  await tick();
  assert.strictEqual(doc.getElementById('tab-incoming').classList.contains('active'), true);
  rec.emitFinal('شماره رسید ۴۵');
  await tick();
  assert.strictEqual(doc.getElementById('inNo').value, '45');
  rec.emitFinal('شرکت کاشی ستاره');
  await tick();
  assert.strictEqual(doc.getElementById('inSupplier').value, 'کاشی ستاره');
  rec.emitFinal('بیست کارتن مهتاب');
  await tick();
  const row = doc.querySelector('#inItems .item-row');
  assert.strictEqual(row.querySelector('.in-item-select').value, '2');
  assert.strictEqual(row.querySelector('.in-cartons').value, '20');

  doc.getElementById('moboDictationStop').click();
  await tick();
  assert.strictEqual(window.MoboAssistant.isListening(), false);
  assert.match(doc.getElementById('moboDictationText').textContent, /متوقف شد/);
  assert.strictEqual(doc.getElementById('moboDictationResume').hidden, false);
  const saved = JSON.parse(window.localStorage.getItem('setareh_v5'));
  assert.strictEqual(saved.incomings.length, 0, 'MOBO نباید خودش ورودی ثبت کند');
  window.close();
});

test('خطای اجازه میکروفون بازگشایی خودکار ندارد و پیام روشن می‌دهد', async () => {
  const { window, instances } = bootMobo();
  const doc = window.document;
  doc.getElementById('moboFab').click();
  await tick();
  assert.strictEqual(instances.length, 1);
  instances[0].emitError('not-allowed');
  await wait(600);
  assert.strictEqual(instances.length, 1, 'با خطای اجازه نباید حلقه بازگشایی ساخته شود');
  assert.strictEqual(window.MoboAssistant.isListening(), false);
  assert.match(doc.getElementById('moboVoiceStatus').textContent, /اجازه میکروفون/);
  window.close();
});
