/* ============================================================
   تست اصلاح‌های بازبینی — بدون وابستگی خارجی
   اجرا: node --test test/health-review.test.js

   هر تست این فایل یک باگ مشخص را می‌بندد. مهم‌تر از خودِ تست‌ها این است
   که هر کدام روی کد قبلی شکست می‌خورد — وگرنه تزئینی است.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Health = require(path.join(__dirname, '..', 'lib', 'health.js'));

function base(over) {
  return Object.assign({ items: [], waybills: [], incomings: [], returns: [] }, over || {});
}
const codes = issues => issues.map(i => i.code);

// ------------------------------------------------------------
// ۱) مبنای متراژ: health باید مثل app.js اول m2 ذخیره‌شده را ببیند
// ------------------------------------------------------------

test('lineM2: نرخ snapshot بر همه چیز مقدم است', () => {
  // ردیف نرخ خودش را دارد، m2 هم دارد ولی متفاوت — نرخ snapshot باید برنده شود
  assert.strictEqual(Health.lineM2({ cartons: 2, m2PerCarton: 1.44, m2: 99 }, 0.5), 2.88);
});

test('lineM2: بدون snapshot، m2 ذخیره‌شده بر نرخ فعلی کالا مقدم است', () => {
  // این همان باگی بود که هشدار الکی می‌داد: app.js موجودی را با m2 کم می‌کند
  assert.strictEqual(Health.lineM2({ cartons: 12, m2: 9.6 }, 0.6), 9.6);
});

test('lineM2: بدون snapshot و بدون m2، نرخ فعلی کالا استفاده می‌شود', () => {
  assert.strictEqual(Health.lineM2({ cartons: 12 }, 0.6), 7.2);
});

test('lineM2: هیچ ورودی معتبری نیست → صفر، نه NaN', () => {
  assert.strictEqual(Health.lineM2({}, 0), 0);
  assert.strictEqual(Health.lineM2(null, 0), 0);
});

test('برگشتی مجاز وقتی نرخ فعلی کالا پایین آمده، هشدار الکی نمی‌گیرد', () => {
  // فروش واقعی ۹٫۶ متر (m2 ذخیره‌شده). نرخ فعلی کالا بعداً ۰٫۶ شده بود،
  // پس محاسبه‌ی «۱۲ × ۰٫۶ = ۷٫۲» فروش را کمتر از واقع نشان می‌داد.
  const issues = Health.checkState(base({
    items: [{ id: 'A', name: 'کاشی', stockM2: 100, m2PerCarton: 0.6 }],
    waybills: [{ no: 'WB-1', date: '2026-01-01', kind: 'sale', items: [{ itemId: 'A', cartons: 12, m2: 9.6 }] }],
    returns: [{ refNo: 'WB-1', itemId: 'A', m2: 9.0 }]
  }));
  assert.strictEqual(codes(issues).includes('OVER_RETURN'), false, JSON.stringify(issues));
});

test('برگشتی بیشتر از فروش، وقتی نرخ فعلی کالا بالا رفته، گرفته می‌شود', () => {
  // جهت عکس: نرخ فعلی ۱٫۲ فروش را ۱۴٫۴ نشان می‌داد و برگشتی ۱۰ را مجاز.
  const issues = Health.checkState(base({
    items: [{ id: 'A', name: 'کاشی', stockM2: 100, m2PerCarton: 1.2 }],
    waybills: [{ no: 'WB-1', date: '2026-01-01', kind: 'sale', items: [{ itemId: 'A', cartons: 12, m2: 9.6 }] }],
    returns: [{ refNo: 'WB-1', itemId: 'A', m2: 10 }]
  }));
  assert.strictEqual(codes(issues).includes('OVER_RETURN'), true, JSON.stringify(issues));
});

// ------------------------------------------------------------
// ۲) کالای بی‌شناسه نباید بی‌صدا رد شود
// ------------------------------------------------------------

test('کالای بدون id گزارش می‌شود، حتی اگر موجودی‌اش هم خراب باشد', () => {
  const issues = Health.checkState(base({ items: [{ name: 'بی‌شناسه', stockM2: 'abc' }] }));
  assert.strictEqual(codes(issues).includes('MISSING_ITEM_ID'), true, JSON.stringify(issues));
});

test('کالای سالم بدون id هم گزارش می‌شود', () => {
  const issues = Health.checkState(base({ items: [{ name: 'بی‌شناسه', stockM2: 10, m2PerCarton: 1.44 }] }));
  assert.strictEqual(codes(issues).includes('MISSING_ITEM_ID'), true);
});

// ------------------------------------------------------------
// ۳) برگشتی یتیم
// ------------------------------------------------------------

test('برگشتی که به هیچ حواله‌ای وصل نیست گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    items: [{ id: 'A', name: 'کاشی', stockM2: 100, m2PerCarton: 0.36 }],
    returns: [{ refNo: '999', itemId: 'A', m2: 3 }]
  }));
  assert.strictEqual(codes(issues).includes('ORPHAN_RETURN'), true, JSON.stringify(issues));
});

test('برگشتی وصل‌شده یتیم گزارش نمی‌شود (کنترل منفی)', () => {
  const issues = Health.checkState(base({
    items: [{ id: 'A', name: 'کاشی', stockM2: 100, m2PerCarton: 0.36 }],
    waybills: [{ no: 'WB-1', date: '2026-01-01', kind: 'sale', items: [{ itemId: 'A', cartons: 10, m2PerCarton: 0.36 }] }],
    returns: [{ refNo: 'WB-1', itemId: 'A', m2: 3 }]
  }));
  assert.strictEqual(codes(issues).includes('ORPHAN_RETURN'), false, JSON.stringify(issues));
});

test('برگشتی کامل (waybill kind=return) با شماره‌ی ناموجود هم گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    items: [{ id: 'A', name: 'کاشی', stockM2: 100, m2PerCarton: 0.36 }],
    waybills: [{ no: 'WB-55-R1', date: '2026-01-02', kind: 'return', items: [{ itemId: 'A', cartons: 2, m2PerCarton: 0.36 }] }]
  }));
  assert.strictEqual(codes(issues).includes('ORPHAN_RETURN'), true, JSON.stringify(issues));
});

// ------------------------------------------------------------
// ۴) شناسه‌های هم‌نام با Object.prototype
// ------------------------------------------------------------

test('شناسه‌ی "constructor" به‌اشتباه تکراری دیده نمی‌شود', () => {
  const issues = Health.checkState(base({
    items: [
      { id: 'constructor', name: 'الف', stockM2: 10, m2PerCarton: 1 },
      { id: 'x', name: 'ب', stockM2: 10, m2PerCarton: 1 }
    ]
  }));
  assert.strictEqual(codes(issues).includes('DUP_ITEM_ID'), false, JSON.stringify(issues));
});

test('شناسه‌ی "toString" هم تکراری نیست', () => {
  const issues = Health.checkState(base({ items: [{ id: 'toString', name: 'الف', stockM2: 10, m2PerCarton: 1 }] }));
  assert.strictEqual(codes(issues).includes('DUP_ITEM_ID'), false, JSON.stringify(issues));
});

test('شناسه‌ی واقعاً تکراری هنوز گرفته می‌شود (کنترل منفی)', () => {
  const issues = Health.checkState(base({
    items: [
      { id: 'same', name: 'الف', stockM2: 10, m2PerCarton: 1 },
      { id: 'same', name: 'ب', stockM2: 10, m2PerCarton: 1 }
    ]
  }));
  assert.strictEqual(codes(issues).includes('DUP_ITEM_ID'), true);
});

// ------------------------------------------------------------
// ۵) داده‌ی سالم نباید هیچ چیزی بدهد
// ------------------------------------------------------------

test('داده‌ی کامل و سالم صفر ایراد دارد', () => {
  const issues = Health.checkState(base({
    items: [{ id: 'A', code: 'ST1', name: 'کاشی', stockM2: 100, m2PerCarton: 1.44 }],
    waybills: [{ no: 'WB-1', date: '2026-01-01', kind: 'sale', items: [{ itemId: 'A', cartons: 2, m2PerCarton: 1.44 }] }],
    returns: [{ refNo: 'WB-1', itemId: 'A', m2: 1.44 }]
  }));
  assert.deepStrictEqual(issues, []);
});
