/* ============================================================
   تست ریاضیات ویرایش/کارتن/متراژ — بدون وابستگی خارجی
   اجرا: node --test test/edit-math.test.js
   هدف: قفل کردن محاسباتی که در فرم ویرایش کالا و حواله استفاده می‌شود.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Calc = require(path.join(__dirname, '..', 'lib', 'calc.js'));

test('متراژ یک برگ برای سایزهای رایج انبار', () => {
  const cases = [
    ['60×60', 0.36],
    ['80×80', 0.64],
    ['30×60', 0.18],
    ['50×50', 0.25],
    ['60*60', 0.36],   // جداکننده‌ی ستاره
    ['60x60', 0.36],   // جداکننده‌ی لاتین
    ['۶۰×۶۰', 0.36]    // ارقام فارسی
  ];
  cases.forEach(([size, expected]) => {
    assert.strictEqual(Calc.sheetM2(size), expected, 'سایز ' + size);
  });
});

test('سایز نامعتبر متراژ صفر می‌دهد و برنامه را نمی‌شکند', () => {
  ['', '60', '×', '0×60', 'abc×def', null, undefined].forEach(s => {
    assert.strictEqual(Calc.sheetM2(s), 0, 'ورودی: ' + String(s));
  });
});

test('کارتن × متراژ هر کارتن، با اعشار و ارقام فارسی', () => {
  assert.strictEqual(Calc.m2ForCartons(1, 1.44), 1.44);
  assert.strictEqual(Calc.m2ForCartons(4, 1.44), 5.76);
  assert.strictEqual(Calc.m2ForCartons(2.5, 1.44), 3.6);
  assert.strictEqual(Calc.m2ForCartons(0, 1.44), 0);
  assert.strictEqual(Calc.m2ForCartons(-1, 1.44), 0);
  assert.strictEqual(Calc.m2ForCartons(3, 0), 0);
  assert.strictEqual(Calc.m2ForCartons('۳', 1.44), 4.32, 'ارقام فارسی');
});

test('تبدیل متراژ به کارتن، گرد به نزدیک‌ترین کارتن', () => {
  assert.strictEqual(Calc.calcCartons(5.76, 1.44), 4);
  assert.strictEqual(Calc.calcCartons(7.2, 1.44), 5);
  assert.strictEqual(Calc.calcCartons(0, 1.44), 0);
  assert.strictEqual(Calc.calcCartons(5.76, 0), 0);
});

test('یک سطر حواله از نرخ ذخیره‌شده‌ی خود استفاده می‌کند (نه نرخ فعلی کالا)', () => {
  const line = { cartons: 3, m2PerCarton: 1.44 };
  const item = { m2PerCarton: 1.6 };            // نرخ کالا بعداً عوض شده
  assert.strictEqual(Calc.lineTotalM2(line, item), 4.32, 'باید با نرخ زمان ثبت حساب شود');
});

test('سطر قدیمی که نرخ ندارد، به نرخ فعلی کالا برمی‌گردد', () => {
  const line = { cartons: 2 };
  assert.strictEqual(Calc.lineTotalM2(line, { m2PerCarton: 1.44 }), 2.88);
});

test('جمع چند سطر از یک کالا درست تجمیع می‌شود', () => {
  const lines = [
    { itemId: 'a', cartons: 2, m2PerCarton: 1.44 },
    { itemId: 'a', cartons: 3, m2PerCarton: 1.44 },
    { itemId: 'b', cartons: 1, m2PerCarton: 0.64 }
  ];
  const itemsById = { a: { m2PerCarton: 1.6 }, b: { m2PerCarton: 0.64 } }; // نرخ فعلی متفاوت است
  const sum = Calc.sumByItem(lines, id => itemsById[id]);
  assert.strictEqual(sum.get('a'), 7.2, 'باید با نرخ ذخیره‌شده‌ی هر سطر (۱.۴۴) حساب شود');
  assert.strictEqual(sum.get('b'), 0.64);
});

test('منفی‌شدن موجودی تشخیص داده می‌شود ولی خطای گرد کردن نه', () => {
  assert.strictEqual(Calc.isOverStock(7.2000001, 7.2), false, 'خطای ممیز شناور نباید مانع ثبت شود');
  assert.strictEqual(Calc.isOverStock(7.21, 7.2), true);
  assert.strictEqual(Calc.isOverStock(0.01, 0), true);
});

test('۳۰۰ بار کسر و برگشت، موجودی را دقیقاً به عدد اول برمی‌گرداند', () => {
  // همان الگویی که app.js استفاده می‌کند: toFixed(4) در هر گام
  let stock = 1000;
  const m2 = 1.44;
  for (let i = 0; i < 300; i++) {
    stock = +((Number(stock) || 0) - 3 * m2).toFixed(4);
    stock = +((Number(stock) || 0) + 3 * m2).toFixed(4);
  }
  assert.strictEqual(stock, 1000, 'بدون toFixed(4) عدد به ۱۰۰۰.۰۰۰۰۰۰۰۰۱ می‌رسید');
});

test('همان آزمون بدون گرد کردن، خطای ممیز شناور را نشان می‌دهد (توجیه وجود toFixed)', () => {
  let stock = 0;
  for (let i = 0; i < 10; i++) stock += 0.1;
  assert.notStrictEqual(stock, 1, 'این همان دلیلی است که app.js همه‌جا toFixed(4) دارد');
});

test('بازسازی «کارتن + برگ» در فرم ویرایش، برای موجودی‌های واقعی بی‌خطاست', () => {
  // همان فرمولی که editItem برای پر کردن اولیه‌ی کادرها استفاده می‌کند
  const cases = [
    { size: '60×60', m2PerCarton: 1.44, stock: 7.2 },
    { size: '60×60', m2PerCarton: 1.44, stock: 21.6 },
    { size: '80×80', m2PerCarton: 1.92, stock: 5.76 },
    { size: '30×60', m2PerCarton: 1.44, stock: 3.6 }
  ];
  cases.forEach(c => {
    const area = Calc.sheetM2(c.size);
    const c0 = Math.floor(c.stock / c.m2PerCarton + 1e-9);
    const rem = c.stock - c0 * c.m2PerCarton;
    const s0 = area > 0 ? Math.round(rem / area) : 0;
    const rebuilt = +(c0 * c.m2PerCarton + s0 * area).toFixed(4);
    assert.strictEqual(rebuilt, c.stock, c.size + ' با موجودی ' + c.stock);
  });
});

test('تشخیص منفی‌شدن موجودی (جایگزین بریدن بی‌صدای Math.max)', () => {
  // حذف ورودی ۸۰ متر وقتی فقط ۲۰ متر مانده → باید تشخیص داده شود
  const bad = Calc.overdrawing([{ id: 'i1', stock: 20, minus: 80 }]);
  assert.strictEqual(bad.length, 1);
  assert.strictEqual(bad[0].after, -60);

  // حذف ورودی ۸۰ متر وقتی ۸۰ متر مانده → مجاز
  assert.strictEqual(Calc.overdrawing([{ id: 'i1', stock: 80, minus: 80 }]).length, 0);

  // ویرایش رسید: کسر ۱۰۰ و افزودن ۶۰ با موجودی ۲۰ → منفی
  const edit = Calc.overdrawing([{ id: 'i1', stock: 20, minus: 100, plus: 60 }]);
  assert.strictEqual(edit.length, 1);
  assert.strictEqual(edit[0].after, -20);

  // ویرایش رسید: کسر ۱۰۰ و افزودن ۹۰ با موجودی ۲۰ → منفی ۱۰
  assert.strictEqual(Calc.overdrawing([{ id: 'i1', stock: 20, minus: 100, plus: 90 }]).length, 0);
});

test('خطای ممیز شناور باعث رد نادرست نمی‌شود', () => {
  // ۷.۱۲ − ۷.۱۲ باید صفر باشد، نه منفی
  assert.strictEqual(Calc.overdrawing([{ id: 'i1', stock: 7.12, minus: 7.12 }]).length, 0);
  assert.strictEqual(Calc.overdrawing([{ id: 'i1', stock: 0.3, minus: 0.1 - 0.2 + 0.3 }]).length, 0);
  assert.strictEqual(Calc.overdrawing([{ id: 'i1', stock: 0, minus: 0.01 }]).length, 1);
});

test('چند کالا در یک رسید: فقط کالای مشکل‌دار گزارش می‌شود', () => {
  const bad = Calc.overdrawing([
    { id: 'ok', stock: 100, minus: 50 },
    { id: 'short', stock: 10, minus: 30 }
  ]);
  assert.strictEqual(bad.length, 1);
  assert.strictEqual(bad[0].entry.id, 'short');
});
