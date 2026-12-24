const test = require('node:test');
const assert = require('node:assert');
const Mobo = require('../lib/mobo-core.js');
const moboChat = require('../api/mobo-chat.js');

const state = {
  items: [
    { id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1', brand: 'ستاره', stockM2: 14.4, m2PerCarton: 1.44, location: 'A1, BR2', cellStock: { A1: 10, BR2: 4.4 } },
    { id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2', brand: 'حافظ', stockM2: 0, m2PerCarton: 1.92, location: '' },
    { id: '3', code: 'C-303', name: 'طرح بایگانی', size: '60×60', stockM2: 2, archived: true }
  ],
  waybills: [
    { id: 'w1', no: '10', date: '2026-12-24', kind: 'sale', customer: 'مشتری محرمانه', phone: '09120000000', items: [{ itemId: '1', cartons: 10, loaded: 4, m2PerCarton: 1.44 }], signatures: { customer: 'secret' } },
    { id: 'w2', no: '11', date: '2026-12-24', kind: 'return', items: [{ itemId: '1', cartons: 1, m2PerCarton: 1.44 }] },
    { id: 'w3', no: '12', date: '2026-12-23', kind: 'sale', items: [{ itemId: '1', cartons: 5, loaded: 5, m2PerCarton: 1.44 }] }
  ],
  incomings: [
    { id: 'i1', date: '2026-12-24', items: [{ itemId: '1', cartons: 20, m2: 28.8 }] }
  ],
  settings: { minStock: { '60×60': 20 } }
};

test('موبو کالا را با کد فارسی‌شده پیدا می‌کند و موجودی و جایگاه را می‌گوید', () => {
  const answer = Mobo.answerLocal(state, 'موجودی کد A-۱۰۱ کجاست؟', '2026-12-24');
  assert.strictEqual(answer.handled, true);
  assert.match(answer.text, /طرح آفتاب/);
  assert.match(answer.text, /۱۴٫۴ مترمربع/);
  assert.match(answer.text, /A1/);
  assert.strictEqual(answer.actionTab, 'inventory');
});

test('موبو موجودی کم را با حداقل تنظیم‌شده و صفر را نشان می‌دهد، بایگانی را نه', () => {
  const low = Mobo.lowStockItems(state, 10).map((row) => row.item.id);
  assert.deepStrictEqual(low, ['2', '1']);
  const answer = Mobo.answerLocal(state, 'موجودی کم‌ها', '2026-12-24');
  assert.match(answer.text, /طرح مهتاب/);
  assert.doesNotMatch(answer.text, /طرح بایگانی/);
});

test('خلاصه امروز موبو از حواله، ورودی و مانده بارگیری ساخته می‌شود', () => {
  const summary = Mobo.todaySummary(state, '2026-12-24');
  assert.strictEqual(summary.saleCount, 1);
  assert.strictEqual(summary.saleCartons, 10);
  assert.strictEqual(summary.saleM2, 14.4);
  assert.strictEqual(summary.incomingCount, 1);
  assert.strictEqual(summary.returnCount, 1);
  assert.strictEqual(summary.pendingLoadingCartons, 6);
});

test('موبو برای ناوبری بخش درست را برمی‌گرداند', () => {
  const answer = Mobo.answerLocal(state, 'برو به بارگیری', '2026-12-24');
  assert.strictEqual(answer.actionTab, 'loading');
});

test('context هوش مصنوعی نام مشتری، تلفن و امضا ندارد', () => {
  const context = Mobo.buildAiContext(state, 'طرح آفتاب', 'inventory', '2026-12-24');
  const text = JSON.stringify(context);
  assert.match(text, /طرح آفتاب/);
  assert.doesNotMatch(text, /مشتری محرمانه|09120000000|secret/);
});

test('endpoint موبو بدون env کامل فعال محسوب نمی‌شود و URL ناامن رد می‌شود', () => {
  const empty = moboChat._test.config({});
  assert.strictEqual(moboChat._test.isConfigured(empty), false);
  assert.strictEqual(moboChat._test.validHttpsUrl('https://api.example.com/v1'), true);
  assert.strictEqual(moboChat._test.validHttpsUrl('http://api.example.com/v1'), false);
  assert.strictEqual(moboChat._test.validHttpsUrl('https://user:pass@api.example.com/v1'), false);
});

test('endpoint موبو تاریخچه و context را محدود می‌کند', () => {
  const history = moboChat._test.sanitizeHistory(
    Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(1500) }))
  );
  assert.strictEqual(history.length, 6);
  assert.ok(history.every((item) => item.content.length === 1000));
  const context = moboChat._test.sanitizeContext({ currentTab: 'inventory', blob: 'x'.repeat(9000) });
  assert.ok(JSON.stringify(context).length < 1000);
});
