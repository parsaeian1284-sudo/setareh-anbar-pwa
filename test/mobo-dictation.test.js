const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Mobo = require('../lib/mobo-core.js');

const ROOT = path.join(__dirname, '..');
const moboJs = fs.readFileSync(path.join(ROOT, 'mobo.js'), 'utf8');
const moboCss = fs.readFileSync(path.join(ROOT, 'mobo.css'), 'utf8');

const state = {
  items: [
    { id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1', brand: 'ستاره', stockM2: 144, m2PerCarton: 1.44, location: 'A1' },
    { id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2', brand: 'حافظ', stockM2: 96, m2PerCarton: 1.92, location: 'B2' }
  ],
  waybills: [],
  incomings: []
};

function dictate(utterances, st) {
  let session = null;
  const results = [];
  for (const text of utterances) {
    const result = Mobo.applyDictationUtterance(st || state, session, text);
    session = result.session;
    results.push(result);
  }
  return { session, results, last: results[results.length - 1] };
}

test('دیکته قدم‌به‌قدم خروجی: هر گفته همان قسمت فرم را پر می‌کند', () => {
  const { session, results, last } = dictate([
    'حواله خروجی جدید بیار',
    'شماره حواله ۱۲۳',
    'مشتری آقای احمدی',
    'شهر یزد',
    'ده کارتن آفتاب',
    'پنج کارتن مهتاب',
    'راننده محمدی',
    'تمام شد'
  ]);
  assert.strictEqual(results[0].action, 'open');
  assert.deepStrictEqual(results.slice(1, 7).map((r) => r.action),
    ['fill', 'fill', 'fill', 'fill', 'fill', 'fill']);
  assert.strictEqual(last.action, 'finish');
  assert.strictEqual(session.fields.no, '123');
  assert.strictEqual(session.fields.customer, 'آقای احمدی');
  assert.strictEqual(session.fields.city, 'یزد');
  assert.strictEqual(session.fields.driverName, 'محمدی');
  assert.deepStrictEqual(session.lines.map((l) => [l.item.id, l.cartons]),
    [['1', 10], ['2', 5]]);
  assert.match(last.summary, /ثبتش نکردم/);
  assert.match(last.summary, /خودت دکمه ثبت را بزن/);
  assert.doesNotMatch(last.summary, /؟/); // سؤال اضافه ندارد
});

test('دیکته بی‌برچسب به ترتیب قدم‌ها: شماره، مشتری، شهر، کالا، تعداد', () => {
  const { session } = dictate([
    'حواله خروجی جدید بیار', '۱۲۴', 'احمدی', 'یزد', 'آفتاب', 'ده', 'تمام شد'
  ]);
  assert.strictEqual(session.fields.no, '124');
  assert.strictEqual(session.fields.customer, 'احمدی');
  assert.strictEqual(session.fields.city, 'یزد');
  assert.deepStrictEqual(session.lines.map((l) => [l.item.id, l.cartons]), [['1', 10]]);
});

test('دیکته ورودی: رسید، شرکت و ردیف کالا قدم‌به‌قدم', () => {
  const { session, last } = dictate([
    'حواله ورودی جدید بیار',
    'شماره رسید ۴۵',
    'شرکت کاشی ستاره',
    'بیست کارتن مهتاب',
    'راننده محمدی پلاک ۱۲ب۳۴۵',
    'تمام شد'
  ]);
  assert.strictEqual(session.type, 'incoming');
  assert.strictEqual(session.fields.no, '45');
  assert.strictEqual(session.fields.supplier, 'کاشی ستاره');
  assert.strictEqual(session.fields.driverName, 'محمدی');
  assert.strictEqual(session.fields.plate, '12ب345');
  assert.deepStrictEqual(session.lines.map((l) => [l.item.id, l.cartons]), [['2', 20]]);
  assert.match(last.summary, /حواله ورودی/);
});

test('باز کردن و پر کردن و تمام شد در یک گفته هم کار می‌کند', () => {
  const { session, last } = dictate([
    'حواله خروجی جدید بیار شماره ۹ برای احمدی شهر یزد ده کارتن آفتاب تمام شد'
  ]);
  assert.strictEqual(last.action, 'finish');
  assert.strictEqual(session.fields.no, '9');
  assert.strictEqual(session.fields.customer, 'احمدی');
  assert.deepStrictEqual(session.lines.map((l) => [l.item.id, l.cartons]), [['1', 10]]);
});

test('ابهام کالا: سؤال نمی‌پرسد، بهترین حدس می‌نشیند و در خلاصه اعلام می‌شود', () => {
  const dup = {
    items: [
      { id: 'a1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', stockM2: 100, m2PerCarton: 1.44 },
      { id: 'a2', code: 'A-102', name: 'طرح آفتاب', size: '80×80', stockM2: 100, m2PerCarton: 1.92 }
    ]
  };
  const { session, last } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'تمام شد'
  ], dup);
  assert.strictEqual(session.lines[0].item.id, 'a1'); // بهترین حدس، خالی نماند
  assert.strictEqual(session.lines[0].ambiguous, true);
  assert.match(last.summary, /بهترین حدس/);
  assert.match(last.spokenSummary, /بهترین حدس/);
  assert.doesNotMatch(last.summary, /؟/);
});

test('کالای ناموجود و فیلد کم در خلاصه پایانی اعلام می‌شود، وسط کار نه', () => {
  const { session, results, last } = dictate([
    'حواله خروجی جدید بیار', 'ده کارتن طرح ناموجود', 'تمام شد'
  ]);
  assert.strictEqual(session.lines[0].item, null);
  assert.strictEqual(session.lines[0].query, 'ناموجود');
  assert.match(last.summary, /پیدا نشد/);
  assert.match(last.summary, /کم است: شماره حواله، نام مشتری، شهر مقصد/);
  assert.doesNotMatch(results[1].status, /کم است/);
});

test('اصلاح وسط دیکته جایگزین می‌کند و همان کالا دوباره جمع می‌شود', () => {
  const { session } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'پنج کارتن آفتاب',
    'اصلاح تعداد آفتاب رو بکن سه کارتن',
    'مشتری رو بکن رضایی',
    'تمام شد'
  ]);
  assert.strictEqual(session.fields.customer, 'رضایی');
  assert.strictEqual(session.lines.length, 1);
  assert.strictEqual(session.lines[0].cartons, 3);
});

test('کد کالا و تعداد جدا جدا، تلفن رقم‌رقم، شماره واژه‌ای، تاریخ و ساعت', () => {
  const { session } = dictate([
    'حواله خروجی جدید بیار',
    'شماره حواله صد و بیست و سه',
    'مشتری احمدی تلفن صفر نه یک دو سه چهار پنج شش هفت هشت نه',
    'شهر یزد',
    'کد کالا A-101',
    'تعداد ده',
    'تاریخ ۱۴۰۵/۱۰/۵ ساعت چهارده و نیم',
    'تمام شد'
  ]);
  assert.strictEqual(session.fields.no, '123');
  assert.strictEqual(session.fields.phone, '09123456789');
  assert.strictEqual(session.fields.date, '2026-12-26');
  assert.strictEqual(session.fields.time, '14:30');
  assert.deepStrictEqual(session.lines.map((l) => [l.item.id, l.cartons]), [['1', 10]]);
});

test('توقف صوتی و گفته بیرون دیکته به مسیر خودش می‌رود', () => {
  assert.strictEqual(
    Mobo.applyDictationUtterance(state, null, 'بارگیری آقای احمدی رو بیار پنج کارتن بار کن').action,
    'none');
  assert.strictEqual(
    Mobo.applyDictationUtterance(state, null, 'موجودی آفتاب چقدره').action, 'none');
  const { session } = dictate(['حواله خروجی جدید بیار', 'شماره 1']);
  const stopped = Mobo.applyDictationUtterance(state, session, 'میکروفن رو ببند');
  assert.strictEqual(stopped.action, 'stop');
  assert.strictEqual(session.finished, false);
});

test('جمله بلند نامربوط وسط دیکته ردیف کالا نمی‌شود و در خلاصه می‌آید', () => {
  const { session, last } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'این یک جمله بلند نامربوط است که نباید کالا شود', 'تمام شد'
  ]);
  assert.strictEqual(session.lines.length, 1);
  assert.match(last.summary, /جایی ننشست/);
});

test('میکروفن پیوسته: باز کردن MOBO شروع می‌کند، continuous و بازگشایی خودکار دارد', () => {
  assert.match(moboJs, /rec\.continuous = true;/);
  assert.match(moboJs, /rec\.interimResults = true;/);
  assert.match(moboJs, /rec\.lang = 'fa-IR';/);
  // ضربه باز کردن پنل همان لحظه شنیدن را شروع می‌کند و سلام/سؤال ندارد.
  assert.match(moboJs, /function openPanel\(\) \{[\s\S]*?startVoiceSession\(\);/);
  assert.doesNotMatch(moboJs, /GREETING|کدوم قسمت بریم/);
  // onend و onerror (جز اجازه/میکروفون) بازگشایی با backoff دارند.
  assert.match(moboJs, /rec\.onend = function \(\) \{[\s\S]*?if \(voiceWanted\) scheduleVoiceRestart\(\);/);
  assert.match(moboJs, /code === 'not-allowed'[\s\S]*?voiceWanted = false;/);
  assert.match(moboJs, /restartDelay = Math\.min\(restartDelay \* 2, 4000\);/);
  // دکمه توقف واضح در نوار دیکته و روی دکمه میکروفن.
  assert.match(moboJs, /⏹ توقف میکروفن/);
  assert.match(moboJs, /voiceWanted \? '⏹ توقف' : '🎤'/);
});

test('پنل هنگام دیکته جمع می‌شود و MOBO هرگز خودش ثبت نمی‌کند', () => {
  assert.match(moboJs, /setDictationMini\(true\)/);
  assert.match(moboCss, /#moboPanel\.open\.mini/);
  assert.match(moboCss, /body\.mobo-dictating #moboFab \{ display: none; \}/);
  assert.match(moboCss, /\.mobo-filled-flash/);
  assert.doesNotMatch(moboJs, /saveWaybill\s*\(|saveIncoming\s*\(|confirmLoading\s*\(/);
  // فقط تأیید پایانی خوانده می‌شود؛ پیام‌های وسط دیکته ساکت‌اند.
  assert.match(moboJs, /addMessage\(summary, 'bot', false, \{ silent: true \}\);\s*\n[\s\S]*?speak\(spoken\);/);
});
