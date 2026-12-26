const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Mobo = require('../lib/mobo-core.js');

const ROOT = path.join(__dirname, '..');
const TODAY = '2026-12-26';
const state = {
  items: [{
    id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1',
    stockM2: 200, m2PerCarton: 1.44, cartonsPerPallet: 40,
    location: 'A3 + A4', cellStock: { A3: 80, A4: 120 }
  }],
  waybills: [
    {
      id: 'w1', no: '123', customer: 'احمدی', phone: '09120000000', city: 'یزد',
      date: TODAY, kind: 'sale',
      items: [{ itemId: '1', cartons: 10, loaded: 4, location: 'A4', m2PerCarton: 1.44 }]
    },
    {
      id: 'w2', no: '124-R1', customer: 'احمدی', date: TODAY, kind: 'return',
      reason: 'ترک', items: [{ itemId: '1', cartons: 2, loaded: 0, location: 'A4', m2PerCarton: 1.44 }]
    }
  ],
  incomings: [{
    id: 'i1', no: '45', supplier: 'کاشی ستاره', date: TODAY,
    items: [{ itemId: '1', cartons: 20, m2: 28.8 }]
  }],
  cash: [
    { date: '2026-12-20', type: 'in-barbari', amount: 500000, note: 'باربری' },
    { date: '2026-12-21', type: 'out-forklift', amount: 100000 }
  ],
  shifts: [{ date: TODAY, keeper: 'رضا', tin: '08:00', tout: '16:30', loads: 3 }],
  book: { customers: {}, drivers: { محمدی: { phone: '09130000000' } }, colleagues: {} },
  returns: []
};

test('MOBO به همه بخش‌های برنامه ناوبری دارد', () => {
  const cases = [
    ['موجودی رو باز کن', 'inventory', ''],
    ['حواله ورودی رو بیار', 'incoming', ''],
    ['بارگیری رو باز کن', 'loading', ''],
    ['فهرست حواله‌ها رو نشان بده', 'waybills', ''],
    ['گزارش روزانه رو بیار', 'daily', ''],
    ['گزارش ماهانه رو بیار', 'more', 'monthly'],
    ['نقشه انبار رو باز کن', 'more', 'whmap'],
    ['صندوق رو بیار', 'more', 'cash'],
    ['ساعت کار رو باز کن', 'more', 'shift'],
    ['دفترچه تلفن رو بیار', 'more', 'book'],
    ['برگشتی مشتری رو باز کن', 'more', 'returns'],
    ['مغایرت رو بیار', 'more', 'recon'],
    ['وارد کردن حواله رو باز کن', 'more', 'import'],
    ['طرح‌های انتخابی رو بیار', 'more', 'pick'],
    ['مشخصات سایزها رو باز کن', 'more', 'sizeref'],
    ['تنظیمات رو باز کن', 'settings', ''],
    ['منو رو بیار', 'more', '']
  ];
  for (const [query, tab, more] of cases) {
    const answer = Mobo.answerLocal(state, query, TODAY);
    assert.strictEqual(answer.handled, true, query);
    assert.strictEqual(answer.actionTab, tab, query);
    assert.strictEqual(answer.actionMore || '', more, query);
  }
  // دکمه‌های سریع پنل هم بخش‌های اصلی و زیربخش‌های مهم را دارند.
  const moboJs = fs.readFileSync(path.join(ROOT, 'mobo.js'), 'utf8');
  for (const section of ['inventory', 'incoming', 'newwaybill', 'loading', 'daily',
    'waybills', 'more:cash', 'more:whmap', 'more:monthly', 'more:returns',
    'more:book', 'more:shift', 'settings']) {
    assert.match(moboJs, new RegExp('data-mobo-section="' + section.replace(':', '\\:') + '"'), section);
  }
});

test('جواب محلی صندوق، ساعت کار، ماهانه، نقشه و برگشتی از داده واقعی', () => {
  const cash = Mobo.answerLocal(state, 'صندوق چقدره', TODAY);
  assert.match(cash.text, /موجودی صندوق: ۴۰۰٬۰۰۰ تومان/);
  assert.strictEqual(cash.actionMore, 'cash');

  const shift = Mobo.answerLocal(state, 'ساعت کار امروز', TODAY);
  assert.match(shift.text, /رضا · ورود 08:00 · خروج 16:30 · ۸٫۵ ساعت/);

  const monthly = Mobo.answerLocal(state, 'گزارش ماهانه', TODAY);
  assert.match(monthly.text, /خروجی فروش: ۱ حواله · ۱۰ کارتن · ۱۴٫۴ مترمربع/);
  assert.match(monthly.text, /ورودی: ۱ رسید · ۲۰ کارتن/);
  assert.match(monthly.text, /برگشتی: ۱ · ۲ کارتن/);

  const map = Mobo.answerLocal(state, 'جایگاه خالی کجاست', TODAY);
  assert.match(map.text, /جایگاه پر: ۲ از ۶۰ جایگاه/);
  assert.match(map.text, /A1/);
  const cell = Mobo.answerLocal(state, 'جایگاه A3 چی هست', TODAY);
  assert.match(cell.text, /طرح آفتاب/);
  assert.match(cell.text, /در این جایگاه: ۸۰ متر/);

  const returns = Mobo.answerLocal(state, 'برگشتی ها', TODAY);
  assert.match(returns.text, /برگشتی 124-R1 · احمدی · ۲ کارتن · ترک/);
});

test('جواب محلی دفترچه، حواله، ورودی، مانده بارگیری و سایزها', () => {
  const phone = Mobo.answerLocal(state, 'تلفن احمدی چنده', TODAY);
  assert.match(phone.text, /احمدی \(مشتری\) · 09120000000/);
  const driver = Mobo.answerLocal(state, 'تلفن محمدی چنده', TODAY);
  assert.match(driver.text, /محمدی \(راننده\) · 09130000000/);

  const waybill = Mobo.answerLocal(state, 'حواله 123 رو نشان بده', TODAY);
  assert.match(waybill.text, /مانده ۶/);
  assert.match(waybill.text, /از جایگاه A4/);
  assert.strictEqual(waybill.actionTab, 'waybills');

  const incoming = Mobo.answerLocal(state, 'رسیدهای ورودی', TODAY);
  assert.match(incoming.text, /رسید 45 · کاشی ستاره/);

  const pending = Mobo.answerLocal(state, 'مانده بارگیری', TODAY);
  assert.match(pending.text, /حواله 123 · احمدی · یزد · مانده ۶ کارتن/);

  const sizes = Mobo.answerLocal(state, 'مشخصات سایزها', TODAY);
  assert.match(sizes.text, /سایز 60×60 · ۱ طرح/);
  assert.match(sizes.text, /کارتن در پالت: 40/);
});

test('بخش‌های فایل‌محور و تنظیمات صادقانه راهنمایی می‌شوند و خودکار انجام نمی‌شوند', () => {
  const recon = Mobo.answerLocal(state, 'مغایرت رو بیار', TODAY);
  assert.match(recon.text, /فایل حسابداری را خودت آنجا انتخاب کن/);
  assert.match(recon.text, /چیزی را تغییر نمی‌دهم/);
  const imp = Mobo.answerLocal(state, 'وارد کردن حواله رو باز کن', TODAY);
  assert.match(imp.text, /خودکار حواله وارد نمی‌کنم/);
  const settings = Mobo.answerLocal(state, 'پشتیبان رو بیار', TODAY);
  assert.match(settings.text, /هیچ‌کدام را خودکار انجام نمی‌دهم/);
  assert.strictEqual(settings.actionTab, 'settings');
  const help = Mobo.answerLocal(state, 'راهنما', TODAY);
  assert.match(help.text, /به همه بخش‌ها هم مسلطم/);
});
