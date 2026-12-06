const test = require('node:test');
const assert = require('node:assert');
const Calc = require('../lib/calc.js');

test('sheetM2: سایز لاتین با ضربدر', () => {
  assert.strictEqual(Calc.sheetM2('60×60'), 0.36);
  assert.strictEqual(Calc.sheetM2('80×80'), 0.64);
});

test('sheetM2: جداکننده‌های مختلف * x X و «در»', () => {
  assert.strictEqual(Calc.sheetM2('60*60'), 0.36);
  assert.strictEqual(Calc.sheetM2('60x60'), 0.36);
  assert.strictEqual(Calc.sheetM2('60X60'), 0.36);
  assert.strictEqual(Calc.sheetM2('60 در 60'), 0.36);
});

test('sheetM2: ارقام فارسی و عربی', () => {
  assert.strictEqual(Calc.sheetM2('۶۰×۶۰'), 0.36);
  assert.strictEqual(Calc.sheetM2('٦٠×٦٠'), 0.36);
});

test('sheetM2: ورودی نامعتبر → صفر (نه NaN)', () => {
  assert.strictEqual(Calc.sheetM2(''), 0);
  assert.strictEqual(Calc.sheetM2(null), 0);
  assert.strictEqual(Calc.sheetM2(undefined), 0);
  assert.strictEqual(Calc.sheetM2('60'), 0);
  assert.strictEqual(Calc.sheetM2('60×60×60'), 0);
  assert.strictEqual(Calc.sheetM2('صفر×صفر'), 0);
  assert.strictEqual(Calc.sheetM2('0×60'), 0);
  assert.strictEqual(Number.isNaN(Calc.sheetM2('x')), false);
});

test('sheetM2: اعشار دقیق چهار رقم', () => {
  assert.strictEqual(Calc.sheetM2('90×90'), 0.81);
  assert.strictEqual(Calc.sheetM2('100×40'), 0.4);
});

test('toEnNum: ارقام و جداکننده‌ها', () => {
  assert.strictEqual(Calc.toEnNum('۱۲۳'), '123');
  assert.strictEqual(Calc.toEnNum('١٢٣'), '123');
  assert.strictEqual(Calc.toEnNum('۱۲٫۵'), '12.5');
  assert.strictEqual(Calc.toEnNum('۱٬۲۳۴'), '1234'); // جداکننده‌ی هزارگان حذف می‌شود
  assert.strictEqual(Calc.toEnNum(' 12 '), '12');
  assert.strictEqual(Calc.toEnNum(null), '');
});

test('m2ForCartons: تبدیل کارتن به متر', () => {
  assert.strictEqual(Calc.m2ForCartons(10, 1.44), 14.4);
  assert.strictEqual(Calc.m2ForCartons(0, 1.44), 0);
  assert.strictEqual(Calc.m2ForCartons(10, 0), 0);   // نرخ صفر نباید NaN بدهد
  assert.strictEqual(Calc.m2ForCartons(10, null), 0);
});

test('calcCartons: متر به کارتن', () => {
  assert.strictEqual(Calc.calcCartons(14.4, 1.44), 10);
  assert.strictEqual(Calc.calcCartons(10, 0), 0);
  assert.strictEqual(Calc.calcCartons(1, 3), 0);
});

test('lineM2: نرخ زمان ثبت بر نرخ فعلی اولویت دارد (باگ بازگشت موجودی)', () => {
  const lineAtIssue = { itemId: 'a', cartons: 10, m2PerCarton: 1.44 };
  const itemNow = { id: 'a', m2PerCarton: 1.60 };       // نرخ بعداً اصلاح شده
  assert.strictEqual(Calc.lineTotalM2(lineAtIssue, itemNow), 14.4);
  // بدون snapshot، رفتار قبلی: از نرخ فعلی استفاده می‌شد
  const legacyLine = { itemId: 'a', cartons: 10 };
  assert.strictEqual(Calc.lineTotalM2(legacyLine, itemNow), 16);
});

test('lineM2: snapshot صفر یا نامعتبر نادیده گرفته می‌شود', () => {
  assert.strictEqual(Calc.lineM2({ m2PerCarton: 0 }, { m2PerCarton: 2 }), 2);
  assert.strictEqual(Calc.lineM2({ m2PerCarton: null }, { m2PerCarton: 2 }), 2);
  assert.strictEqual(Calc.lineM2({}, {}), 0);
});

test('sumByItem: دو سطر از یک کالا تجمیع می‌شود (باگ بیش‌فروشی)', () => {
  const item = { id: 'a', m2PerCarton: 1.44 };
  const lines = [
    { itemId: 'a', cartons: 10 },
    { itemId: 'a', cartons: 10 }
  ];
  const sums = Calc.sumByItem(lines, id => (id === 'a' ? item : null));
  assert.strictEqual(sums.get('a'), 28.8);         // نه 14.4
});

test('isOverStock: مقایسه با تلورانس شناور', () => {
  assert.strictEqual(Calc.isOverStock(28.8, 15 * 1.44), true);   // ۲۸.۸ > ۲۱.۶
  assert.strictEqual(Calc.isOverStock(28.8, 20 * 1.44), false);  // ۲۸.۸ = ۲۸.۸
  assert.strictEqual(Calc.isOverStock(14.4000001, 14.4), false); // خطای شناور
  assert.strictEqual(Calc.isOverStock(0, 0), false);
});

test('سناریوی کامل: حواله‌ی دو‌خطی از یک کالا نباید بیش از موجودی ثبت شود', () => {
  const item = { id: 'a', m2PerCarton: 1.44, stockM2: 21.6 }; // ۱۵ کارتن
  const lines = [{ itemId: 'a', cartons: 10 }, { itemId: 'a', cartons: 10 }];
  const sums = Calc.sumByItem(lines, () => item);
  assert.strictEqual(Calc.isOverStock(sums.get('a'), item.stockM2), true);
});

test('سناریوی کامل: بازگشت موجودی بعد از تغییر نرخ کارتن', () => {
  const lineAtIssue = { itemId: 'a', cartons: 10, m2PerCarton: 1.44 };
  const item = { id: 'a', m2PerCarton: 1.44, stockM2: 100 };
  // کسر در زمان ثبت
  item.stockM2 = Calc.round4(item.stockM2 - Calc.lineTotalM2(lineAtIssue, item));
  assert.strictEqual(item.stockM2, 85.6);
  // مدیر بعداً نرخ را اصلاح می‌کند
  item.m2PerCarton = 1.6;
  // ابطال حواله باید دقیقاً همان ۱۴.۴ را برگرداند
  item.stockM2 = Calc.round4(item.stockM2 + Calc.lineTotalM2(lineAtIssue, item));
  assert.strictEqual(item.stockM2, 100);
});

// ---------- برگ در هر کارتن (v5.9.0) ----------
test('m2PerCartonFromSheets: کارتن ۲ برگ ۶۰×۶۰ = ۰٫۷۲ متر', () => {
  assert.strictEqual(Calc.m2PerCartonFromSheets(2, '60×60'), 0.72);
});

test('m2PerCartonFromSheets: کارتن ۱ برگ ۶۰×۶۰ = ۰٫۳۶ متر', () => {
  assert.strictEqual(Calc.m2PerCartonFromSheets(1, '60×60'), 0.36);
});

test('m2PerCartonFromSheets: ارقام فارسی و سایز با * هم کار می‌کند', () => {
  assert.strictEqual(Calc.m2PerCartonFromSheets('۲', '60*60'), 0.72);
});

test('m2PerCartonFromSheets: تعداد یا سایز نامعتبر صفر می‌دهد', () => {
  assert.strictEqual(Calc.m2PerCartonFromSheets(0, '60×60'), 0);
  assert.strictEqual(Calc.m2PerCartonFromSheets('', '60×60'), 0);
  assert.strictEqual(Calc.m2PerCartonFromSheets(2, ''), 0);
  assert.strictEqual(Calc.m2PerCartonFromSheets(2, 'abc'), 0);
});

// ---------- تفکیک موجودی و ویرایش کارتن/برگ (v5.9.1) ----------
test('splitStock: ۱۰٫۵ متر با کارتن ۱٫۴۴ و برگ ۰٫۳ → ۷ کارتن و ۱ برگ', () => {
  const r = Calc.splitStock(10.5, 1.44, 0.3);
  assert.strictEqual(r.cartons, 7);
  assert.strictEqual(r.cartonsM2, 10.08);
  assert.strictEqual(r.sheetsM2, 0.42);
  assert.strictEqual(r.sheets, 1);
});

test('splitStock: نرخ صفر یا سایز نامعتبر کرش نمی‌کند', () => {
  assert.deepStrictEqual(Calc.splitStock(10, 0, 0.3).cartons, 0);
  assert.strictEqual(Calc.splitStock(10, 1.44, 0).sheets, 0);
});

test('stockAfterEdit: فقط کارتن عوض شد؛ باقیماندهٔ دقیق برگ حفظ می‌شود (بدون drift)', () => {
  const sp = Calc.splitStock(10.5, 1.44, 0.3);
  const next = Calc.stockAfterEdit({ rate: 1.44, area: 0.3, cartonsIn: 8, cartonsChanged: true,
    sheetsChanged: false, keptCartonsM2: sp.cartonsM2, keptSheetsM2: sp.sheetsM2, typedStock: 10.5 });
  assert.strictEqual(next, 11.94, 'باید ۸×۱٫۴۴ + ۰٫۴۲ باشد نه با برگ گردشده');
});

test('stockAfterEdit: فقط برگ عوض شد؛ متراژ کارتن‌ها ثابت می‌ماند', () => {
  const sp = Calc.splitStock(10.5, 1.44, 0.3);
  const next = Calc.stockAfterEdit({ rate: 1.44, area: 0.3, sheetsIn: 3, sheetsChanged: true,
    cartonsChanged: false, keptCartonsM2: sp.cartonsM2, keptSheetsM2: sp.sheetsM2, typedStock: 10.5 });
  assert.strictEqual(next, 10.98);
});

test('stockAfterEdit: هیچ‌کدام عوض نشده → همان موجودی تایپ‌شده (تغییر نرخ، موجودی را جابه‌جا نمی‌کند)', () => {
  assert.strictEqual(Calc.stockAfterEdit({ rate: 2, area: 0.3, cartonsChanged: false, sheetsChanged: false, typedStock: 10.5 }), 10.5);
});

test('stockAfterEdit: کارتن و برگ هر دو عوض شد', () => {
  assert.strictEqual(Calc.stockAfterEdit({ rate: 1.44, area: 0.36, cartonsIn: 2, sheetsIn: 1,
    cartonsChanged: true, sheetsChanged: true }), 3.24);
});
