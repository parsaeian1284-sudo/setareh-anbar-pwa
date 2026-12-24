/* ============================================================
   تست بررسی سلامت داده — بدون وابستگی خارجی
   اجرا: node --test test/health.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Health = require(path.join(__dirname, '..', 'lib', 'health.js'));

function item(over) {
  return Object.assign({ id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 10, m2PerCarton: 1.44 }, over || {});
}
function base(over) {
  return Object.assign({ items: [item()], waybills: [], incomings: [], returns: [], settings: { minStock: {} } }, over || {});
}
const codes = issues => issues.map(i => i.code);

test('داده‌ی سالم هیچ ایرادی ندارد', () => {
  const issues = Health.checkState(base());
  assert.strictEqual(issues.length, 0, JSON.stringify(issues));
  assert.strictEqual(Health.summarize(issues).ok, true);
});

test('موجودی NaN یا Infinity به‌عنوان خطا گزارش می‌شود', () => {
  [NaN, Infinity, -Infinity, 'abc'].forEach(bad => {
    const issues = Health.checkState(base({ items: [item({ stockM2: bad })] }));
    const found = issues.filter(i => i.code === 'NAN_STOCK');
    assert.strictEqual(found.length, 1, 'مقدار: ' + String(bad));
    assert.strictEqual(found[0].level, 'error');
  });
});

test('کالای قدیمی بدون فیلد موجودی خرابی حساب نمی‌شود', () => {
  [null, undefined, ''].forEach(missing => {
    const issues = Health.checkState(base({ items: [item({ stockM2: missing })] }));
    assert.strictEqual(issues.filter(i => i.code === 'NAN_STOCK').length, 0, 'مقدار: ' + String(missing));
  });
});

test('موجودی منفی خطاست، ولی خطای کوچک ممیز شناور نه', () => {
  assert.strictEqual(codes(Health.checkState(base({ items: [item({ stockM2: -5 })] }))).includes('NEGATIVE_STOCK'), true);
  assert.strictEqual(codes(Health.checkState(base({ items: [item({ stockM2: -0.0005 })] }))).includes('NEGATIVE_STOCK'), false);
});

test('دو دفتر موجودی: اختلاف جایگاه‌ها با کل گزارش می‌شود', () => {
  const ok = Health.checkState(base({ items: [item({ stockM2: 10, cellStock: { A1: 5, A2: 5 } })] }));
  assert.strictEqual(ok.length, 0);

  const bad = Health.checkState(base({ items: [item({ stockM2: 10, cellStock: { A1: 5, A2: 2 } })] }));
  const found = bad.filter(i => i.code === 'CELL_MISMATCH');
  assert.strictEqual(found.length, 1);
  assert.ok(found[0].message.indexOf('10') !== -1 && found[0].message.indexOf('7') !== -1);
});

test('موجودی خراب یا منفی در یک جایگاه (BAD_CELL_STOCK) خطاست', () => {
  const bad = Health.checkState(base({ items: [item({ stockM2: 10, cellStock: { A1: 'abc', A2: 10 } })] }));
  const found = bad.filter(i => i.code === 'BAD_CELL_STOCK');
  assert.strictEqual(found.length, 1, JSON.stringify(bad));
  assert.strictEqual(found[0].level, 'error');

  const neg = Health.checkState(base({ items: [item({ stockM2: 10, cellStock: { A1: -4, A2: 14 } })] }));
  assert.strictEqual(codes(neg).includes('BAD_CELL_STOCK'), true);

  const ok = Health.checkState(base({ items: [item({ stockM2: 10, cellStock: { A1: 4, A2: 6 } })] }));
  assert.strictEqual(codes(ok).includes('BAD_CELL_STOCK'), false);
});

test('کالای بایگانی‌شده با موجودی گزارش می‌شود', () => {
  const issues = Health.checkState(base({ items: [item({ archived: true, stockM2: 2.88 })] }));
  assert.strictEqual(codes(issues).includes('ARCHIVED_WITH_STOCK'), true);
});

test('کالای بدون نرخ تبدیل ولی با موجودی خطا می‌گیرد', () => {
  const issues = Health.checkState(base({ items: [item({ m2PerCarton: 0, stockM2: 5 })] }));
  const found = issues.filter(i => i.code === 'NO_RATE');
  assert.strictEqual(found.length, 1, JSON.stringify(issues));
  assert.strictEqual(found[0].level, 'error');
  // بدون موجودی، نبود نرخ فعلاً ایراد نیست
  const noStock = Health.checkState(base({ items: [item({ m2PerCarton: 0, stockM2: 0 })] }));
  assert.strictEqual(codes(noStock).includes('NO_RATE'), false, JSON.stringify(noStock));
});

test('حواله‌ی اشاره‌کننده به کالای حذف‌شده گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    waybills: [{ id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'gone', cartons: 2, m2PerCarton: 1.44 }] }]
  }));
  assert.strictEqual(codes(issues).includes('MISSING_ITEM'), true);
});

test('شماره حواله‌ی تکراری گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    waybills: [
      { id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 1, m2PerCarton: 1.44 }] },
      { id: 'w2', no: 'WB-1', date: '2026-11-02', items: [{ itemId: 'i1', cartons: 1, m2PerCarton: 1.44 }] }
    ]
  }));
  assert.strictEqual(codes(issues).includes('DUP_WAYBILL_NO'), true);
});

test('بارگیری بیش از تعداد کارتن گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    waybills: [{ id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 2, loaded: 5, m2PerCarton: 1.44 }] }]
  }));
  assert.strictEqual(codes(issues).includes('OVER_LOADED'), true);
});

test('برگشتی بیشتر از فروش گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    waybills: [{ id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 2, m2PerCarton: 1.44 }] }],
    returns: [{ id: 'r1', refNo: 'WB-1', itemId: 'i1', cartons: 10, m2: 14.4 }]
  }));
  assert.strictEqual(codes(issues).includes('OVER_RETURN'), true);
});

test('برگشتی مجاز ایراد نمی‌گیرد', () => {
  const issues = Health.checkState(base({
    waybills: [{ id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 2, m2PerCarton: 1.44 }] }],
    returns: [{ id: 'r1', refNo: 'WB-1', itemId: 'i1', cartons: 1, m2: 1.44 }]
  }));
  assert.strictEqual(codes(issues).includes('OVER_RETURN'), false);
});

test('رسید ورودی که متراژش با کارتن × نرخ نمی‌خواند گزارش می‌شود', () => {
  const issues = Health.checkState(base({
    incomings: [{ id: 'in1', no: 'IN-1', items: [{ itemId: 'i1', cartons: 10, m2: 99 }] }]
  }));
  assert.strictEqual(codes(issues).includes('INCOMING_MISMATCH'), true);
});

test('رسید ورودی با نرخ تاریخی خودش (نه نرخ فعلی کالا) سنجیده می‌شود', () => {
  // کالا الان ۱٫۴۴ متر است، ولی رسید با نرخ تاریخی ۱٫۶ ثبت شده بود.
  const issues = Health.checkState(base({
    items: [item({ m2PerCarton: 1.44 })],
    incomings: [{ id: 'in1', no: 'IN-1', items: [{ itemId: 'i1', cartons: 10, m2: 16, m2PerCarton: 1.6 }] }]
  }));
  assert.strictEqual(codes(issues).includes('INCOMING_MISMATCH'), false, JSON.stringify(issues));
});

test('ردیف ورودی بدون نرخ تاریخی با نرخ فعلی کالا مقایسه می‌شود', () => {
  const issues = Health.checkState(base({
    items: [item({ m2PerCarton: 1.6 })],
    incomings: [{ id: 'in1', no: 'IN-1', items: [{ itemId: 'i1', cartons: 10, m2: 16 }] }]
  }));
  assert.strictEqual(codes(issues).includes('INCOMING_MISMATCH'), false, JSON.stringify(issues));
});

test('ردیف بدون شناسه‌ی کالا در حواله، رسید و برگشتی گزارش می‌شود', () => {
  const waybill = Health.checkState(base({
    waybills: [{ id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ cartons: 2, m2PerCarton: 1.44 }] }]
  }));
  assert.strictEqual(codes(waybill).includes('MISSING_ITEM_ID'), true);

  const incoming = Health.checkState(base({
    incomings: [{ id: 'in1', no: 'IN-1', items: [{ cartons: 2, m2: 2.88 }] }]
  }));
  assert.strictEqual(codes(incoming).includes('MISSING_ITEM_ID'), true);

  const ret = Health.checkState(base({
    returns: [{ id: 'r1', refNo: 'WB-1', m2: 1.44 }]
  }));
  assert.strictEqual(codes(ret).includes('MISSING_ITEM_ID'), true);
});

test('برگشتی کامل (حواله‌ی kind=return) بیش از فروش مبدأ گزارش می‌شود', () => {
  const over = Health.checkState(base({
    waybills: [
      { id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 2, m2PerCarton: 1.44 }] },
      { id: 'w2', no: 'WB-1-R1', date: '2026-11-05', kind: 'return', returnOf: 'w1', items: [{ itemId: 'i1', cartons: 5, m2PerCarton: 1.44, m2: 7.2 }] }
    ]
  }));
  assert.strictEqual(codes(over).includes('OVER_RETURN'), true);

  const ok = Health.checkState(base({
    waybills: [
      { id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 2, m2PerCarton: 1.44 }] },
      { id: 'w2', no: 'WB-1-R1', date: '2026-11-05', kind: 'return', returnOf: 'w1', items: [{ itemId: 'i1', cartons: 1, m2PerCarton: 1.44, m2: 1.44 }] }
    ]
  }));
  assert.strictEqual(codes(ok).includes('OVER_RETURN'), false, JSON.stringify(ok));
});

test('جمع برگشتی هر دو دفتر (جزئی + کامل) با هم سنجیده می‌شود', () => {
  const issues = Health.checkState(base({
    waybills: [
      { id: 'w1', no: 'WB-1', date: '2026-11-01', items: [{ itemId: 'i1', cartons: 2, m2PerCarton: 1.44 }] },
      { id: 'w2', no: 'WB-1-R1', date: '2026-11-05', kind: 'return', returnOf: 'w1', items: [{ itemId: 'i1', cartons: 1, m2PerCarton: 1.44, m2: 1.44 }] }
    ],
    returns: [{ id: 'r1', refNo: 'WB-1', itemId: 'i1', cartons: 2, m2: 2.88 }]
  }));
  assert.strictEqual(codes(issues).includes('OVER_RETURN'), true);
});

test('شماره‌ی حواله‌ی مبدأ برگشتی درست استخراج می‌شود', () => {
  assert.strictEqual(Health.saleNoOf({ no: 'WB-12-R3' }), 'WB-12');
  assert.strictEqual(Health.saleNoOf({ no: 'WB-12' }), 'WB-12');
  assert.strictEqual(Health.saleNoOf({}), '');
});

test('متراژ ردیف ورودی منفی خطاست', () => {
  const issues = Health.checkState(base({
    incomings: [{ id: 'in1', no: 'IN-1', items: [{ itemId: 'i1', cartons: 1, m2: -14.4, m2PerCarton: 1.44 }] }]
  }));
  const found = issues.filter(i => i.code === 'NEGATIVE_STOCK');
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].level, 'error');
});

test('شناسه‌ی تکراری کالا خطاست', () => {
  const issues = Health.checkState(base({ items: [item(), item({ code: 'ST2' })] }));
  assert.strictEqual(codes(issues).includes('DUP_ITEM_ID'), true);
});

test('کد تکراری کالا (با بی‌توجهی به بزرگی/کوچکی حروف) خطاست', () => {
  const issues = Health.checkState(base({ items: [item({ code: 'ST1' }), item({ id: 'i2', code: ' st1 ' })] }));
  const found = issues.filter(i => i.code === 'DUP_ITEM_CODE');
  assert.strictEqual(found.length, 1, JSON.stringify(issues));
  assert.strictEqual(found[0].level, 'error');
  // کد خالی/فقط فاصله تکراری حساب نمی‌شود
  const blanks = Health.checkState(base({ items: [item({ code: '' }), item({ id: 'i2', code: '  ' })] }));
  assert.strictEqual(codes(blanks).includes('DUP_ITEM_CODE'), false, JSON.stringify(blanks));
});

test('کلکشن با شکل خراب (آرایه‌نبودن) خطای BAD_SHAPE می‌دهد', () => {
  const badItems = Health.checkState(base({ items: 'oops' }));
  assert.strictEqual(codes(badItems).includes('BAD_SHAPE_ITEMS'), true, JSON.stringify(badItems));
  const badWb = Health.checkState({ items: [item()], waybills: { 0: {} } });
  assert.strictEqual(codes(badWb).includes('BAD_SHAPE_WAYBILLS'), true, JSON.stringify(badWb));
  // نبودن کلکشن یا null تمیز است (داده‌ی جزئی/قدیمی)؛ null هم همچنان تمیز
  assert.strictEqual(Health.checkState(null).length, 0);
  const partial = Health.checkState({ items: null, waybills: undefined });
  assert.strictEqual(partial.some(i => i.code.indexOf('BAD_SHAPE') === 0), false, JSON.stringify(partial));
});

test('ورودی خالی یا خراب برنامه را نمی‌شکند', () => {
  [null, undefined, {}, { items: null, waybills: 'x' }].forEach(bad => {
    const issues = Health.checkState(bad);
    assert.ok(Array.isArray(issues), 'ورودی: ' + JSON.stringify(bad));
  });
});

test('خلاصه‌ی نتیجه درست شمرده می‌شود', () => {
  const issues = [
    { level: 'error', code: 'A' },
    { level: 'warn', code: 'B' },
    { level: 'warn', code: 'C' }
  ];
  const s = Health.summarize(issues);
  assert.deepStrictEqual(s, { errors: 1, warns: 2, total: 3, ok: false });
});
