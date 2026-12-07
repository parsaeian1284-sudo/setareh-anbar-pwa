/* ============================================================
   تست متراژ هر ردیف حواله
   اجرا: node --test test/waybill-lines.test.js

   سناریوی اصلی همان چیزی است که کاربر گزارش کرد: در حواله دو کالا
   وارد می‌شود و فقط «جمع» دیده می‌شد، پس معلوم نبود متراژ کدام
   کارتن‌ها با نرخ کدام کالا حساب شده است.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const W = require(path.join(__dirname, '..', 'lib', 'waybill-lines.js'));

/* ---------- سایز ---------- */

test('سایز ۶۰×۶۰ یک برگ ۰٫۳۶ متر است', () => {
  assert.strictEqual(W.sheetM2('60×60'), 0.36);
  assert.strictEqual(W.sheetM2('60*60'), 0.36);
  assert.strictEqual(W.sheetM2('60x60'), 0.36);
});

test('سایز ۸۰×۸۰ و ۳۰×۹۰ درست حساب می‌شود', () => {
  assert.strictEqual(W.sheetM2('80×80'), 0.64);
  assert.strictEqual(W.sheetM2('30×90'), 0.27);
});

test('سایز با اعداد فارسی خوانده می‌شود', () => {
  assert.strictEqual(W.sheetM2('۶۰×۶۰'), 0.36);
});

test('سایز بی‌معنی صفر برمی‌گرداند، نه NaN', () => {
  ['', 'abc', null, undefined, '60', '0×0', [], {}].forEach(bad => {
    const r = W.sheetM2(bad);
    assert.strictEqual(r, 0, 'ورودی: ' + JSON.stringify(bad));
    assert.ok(!isNaN(r));
  });
});

/* ---------- ردیف ---------- */

test('واحد کارتن: متراژ = کارتن × نرخ', () => {
  const t = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 1.44 });
  assert.strictEqual(t.ok, true);
  assert.strictEqual(t.cartons, 5);
  assert.strictEqual(t.m2, 7.2);
});

test('واحد متر مربع: کارتن از متراژ به‌دست می‌آید', () => {
  const t = W.lineTotals({ cartons: 7.2, unit: 'm2', m2PerCarton: 1.44 });
  assert.strictEqual(t.cartons, 5);
  assert.strictEqual(t.m2, 7.2);
});

test('واحد برگ: برگ × متراژ برگ ÷ نرخ کارتن', () => {
  // ۱۰ برگ ۶۰×۶۰ = ۳٫۶ متر → با نرخ ۱٫۴۴ = ۲٫۵ کارتن
  const t = W.lineTotals({ cartons: 10, unit: 'sheet', m2PerCarton: 1.44, size: '60×60' });
  assert.strictEqual(t.ok, true);
  assert.strictEqual(t.cartons, 2.5);
  assert.strictEqual(t.m2, 3.6);
});

test('بدون نرخ کارتن، ردیف سالم نیست و ۰ می‌دهد', () => {
  const t = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 0 });
  assert.strictEqual(t.ok, false);
  assert.strictEqual(t.m2, 0);
  assert.strictEqual(t.reason, 'no-rate');
});

test('واحد برگ با سایز نامعتبر، ردیف سالم نیست', () => {
  const t = W.lineTotals({ cartons: 10, unit: 'sheet', m2PerCarton: 1.44, size: 'نامشخص' });
  assert.strictEqual(t.ok, false);
  assert.strictEqual(t.reason, 'no-size');
});

test('تعداد خالی یا صفر ردیف نیست، ایراد هم نیست', () => {
  [0, '', null, undefined].forEach(v => {
    const t = W.lineTotals({ cartons: v, unit: 'carton', m2PerCarton: 1.44 });
    assert.strictEqual(t.ok, false);
    assert.strictEqual(t.reason, 'empty', 'ورودی: ' + String(v));
  });
});

/* ---------- سناریوی اصلی کاربر ---------- */

test('سناریوی کاربر: دو کالای مختلف، هر کدام متراژ خودش را دارد', () => {
  // کالای اول: ۵ کارتن با نرخ ۱٫۴۴
  const a = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 1.44 });
  // کالای دوم: ۳ کارتن با نرخ ۰٫۹۶ (کاشی کوچک‌تر)
  const b = W.lineTotals({ cartons: 3, unit: 'carton', m2PerCarton: 0.96 });

  assert.strictEqual(a.m2, 7.2, 'متراژ کالای اول');
  assert.strictEqual(b.m2, 2.88, 'متراژ کالای دوم');

  const s = W.sumLines([a, b]);
  assert.strictEqual(s.cartons, 8);
  assert.strictEqual(s.m2, 10.08);
  assert.strictEqual(s.count, 2);
  assert.strictEqual(s.skipped, 0);
});

test('سناریوی کاربر: اگر نرخ یکی نباشد، جمع کامل نیست و کاربر می‌فهمد', () => {
  const a = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 1.44 });
  const b = W.lineTotals({ cartons: 3, unit: 'carton', m2PerCarton: 0 });   // بدون نرخ
  const s = W.sumLines([a, b]);
  assert.strictEqual(s.count, 1, 'فقط ردیف سالم شمرده می‌شود');
  assert.strictEqual(s.skipped, 1, 'یک ردیف نادیده گرفته شد و باید گزارش شود');
  assert.strictEqual(s.m2, 7.2, 'جمع نباید ردیف بی‌نرخ را صفر حساب کند و مغرور باشد');
});

test('برچسب هشدار برای ردیف بدون نرخ', () => {
  const t = W.lineTotals({ cartons: 2, unit: 'carton', m2PerCarton: 0 });
  assert.strictEqual(W.needsAttention(t), true);
  assert.ok(W.attentionText(t, 'آبادیس').indexOf('آبادیس') !== -1);
  assert.ok(W.attentionText(t, 'آبادیس').indexOf('متراژ') !== -1);
});

test('ردیف سالم هشدار نمی‌گیرد', () => {
  const t = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 1.44 });
  assert.strictEqual(W.needsAttention(t), false);
  assert.strictEqual(W.attentionText(t, 'x'), '');
});

test('ردیف خالی هشدار نمی‌گیرد (کاربر چیزی وارد نکرده)', () => {
  const t = W.lineTotals({ cartons: 0, unit: 'carton', m2PerCarton: 1.44 });
  assert.strictEqual(W.needsAttention(t), false);
});

/* ---------- پایداری ---------- */

test('ورودی خراب برنامه را نمی‌شکند', () => {
  [null, undefined, {}, { cartons: 'abc' }, { cartons: -5 }, { unit: 'نامعلوم', cartons: 5, m2PerCarton: 1.44 }]
    .forEach(bad => {
      const t = W.lineTotals(bad);
      assert.ok(typeof t.m2 === 'number' && !isNaN(t.m2), JSON.stringify(bad) + ' → ' + JSON.stringify(t));
    });
});

test('sumLines با فهرست خالی یا خراب صفر برمی‌گرداند', () => {
  [null, undefined, [], [null, undefined]].forEach(bad => {
    const s = W.sumLines(bad);
    assert.strictEqual(s.cartons, 0);
    assert.strictEqual(s.m2, 0);
  });
});

test('خطای ممیز شناور در جمع انباشته نمی‌شود', () => {
  // ۰٫۱ × ۳ در جاوااسکریپت ۰٫۳۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۴ می‌شود
  const lines = [1, 2, 3].map(() => W.lineTotals({ cartons: 1, unit: 'carton', m2PerCarton: 0.1 }));
  const s = W.sumLines(lines);
  assert.strictEqual(s.m2, 0.3, 'جمع باید ۰٫۳ باشد نه ۰٫۳۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۴');
});

// کنترل منفی: نرخ صفر نباید بی‌صدا مثل «کارتن» رفتار کند
test('کنترل منفی: نرخ صفر با نرخ نامشخص یکسان است، ولی با نرخ ۱ نه', () => {
  const zero = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 0 });
  const one = W.lineTotals({ cartons: 5, unit: 'carton', m2PerCarton: 1 });
  assert.strictEqual(zero.ok, false);
  assert.strictEqual(one.ok, true);
  assert.notStrictEqual(zero.m2, one.m2);
});
