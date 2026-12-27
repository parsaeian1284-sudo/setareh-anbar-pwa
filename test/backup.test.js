const test = require('node:test');
const assert = require('node:assert');
const Backup = require('../lib/backup.js');

function sampleState() {
  return {
    items: [
      { id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', stockM2: 21.6 },
      { id: 'i2', code: 'ST2', name: 'حافظ', size: '80×80', stockM2: 10 }
    ],
    waybills: [
      {
        id: 'w1', no: 'WB-1', customer: 'آقای تست', createdAt: '2026-12-01T10:00:00Z',
        items: [{ itemId: 'i1', cartons: 10 }],
        photo: 'data:image/jpeg;base64,AAAA',
        signatures: { customer: 'data:image/png;base64,BBBB', warehouse: 'data:image/png;base64,CCCC' }
      }
    ],
    settings: { preparer: 'Parsaeian', logoData: 'data:image/png;base64,DDDD', prepSig: 'data:image/png;base64,EEEE' },
    stockMovements: []
  };
}

test('stripForBackup: عکس و امضا حذف می‌شوند', () => {
  const { snapshot, omitted } = Backup.stripForBackup(sampleState());
  assert.strictEqual(snapshot.waybills[0].photo, undefined);
  assert.strictEqual(snapshot.waybills[0].signatures, undefined);
  assert.strictEqual(omitted.photos, 1);
  assert.strictEqual(omitted.signatures, 1);
});

test('stripForBackup: لوگو و امضای آماده از تنظیمات حذف می‌شوند', () => {
  const { snapshot, omitted } = Backup.stripForBackup(sampleState());
  assert.strictEqual(snapshot.settings.logoData, undefined);
  assert.strictEqual(snapshot.settings.prepSig, undefined);
  assert.strictEqual(snapshot.settings.preparer, 'Parsaeian');   // بقیه‌ی تنظیمات می‌مند
  assert.strictEqual(omitted.settingsBlobs, 2);
});

test('stripForBackup: داده‌ی اصلی تغییر نمی‌کند (immutable)', () => {
  const original = sampleState();
  Backup.stripForBackup(original);
  assert.ok(original.waybills[0].photo, 'state اصلی نباید دست‌کاری شود');
  assert.ok(original.settings.logoData);
});

test('stripForBackup: حجم پشتیبان به‌مراتب کمتر از حجم با عکس‌هاست', () => {
  const big = sampleState();
  big.waybills[0].photo = 'data:image/jpeg;base64,' + 'A'.repeat(50000);
  big.waybills[0].signatures.customer = 'data:image/png;base64,' + 'B'.repeat(50000);
  const before = JSON.stringify(big).length;
  const after = JSON.stringify(Backup.stripForBackup(big).snapshot).length;
  assert.ok(after < before / 10, `حجم پشتیبان باید خیلی کمتر باشد: ${after} vs ${before}`);
});

test('counts: شمارش کالا و حواله', () => {
  const { snapshot } = Backup.stripForBackup(sampleState());
  assert.deepStrictEqual(Backup.counts(snapshot), { itemCount: 2, waybillCount: 1 });
  assert.deepStrictEqual(Backup.counts({}), { itemCount: 0, waybillCount: 0 });
  assert.deepStrictEqual(Backup.counts(null), { itemCount: 0, waybillCount: 0 });
});

test('signatureOf: با تغییر موجودی عوض می‌شود', () => {
  const a = sampleState();
  const sigA = Backup.signatureOf(a);
  a.items[0].stockM2 = 7.2;
  assert.notStrictEqual(Backup.signatureOf(a), sigA);
});

test('signatureOf: با تغییر فقط عکس/امضا عوض نمی‌شود (چون در پشتیبان نیستند)', () => {
  const a = sampleState();
  const sigA = Backup.signatureOf(a);
  a.waybills[0].photo = 'data:image/jpeg;base64,ZZZZ';
  a.settings.logoData = 'data:image/png;base64,YYYY';
  assert.strictEqual(Backup.signatureOf(a), sigA);
});

test('signatureOf: با اضافه‌شدن حواله عوض می‌شود', () => {
  const a = sampleState();
  const sigA = Backup.signatureOf(a);
  a.waybills.push({ id: 'w2', no: 'WB-2', createdAt: '2026-12-02T10:00:00Z', items: [] });
  assert.notStrictEqual(Backup.signatureOf(a), sigA);
});

test('signatureOf: پایدار و تکرارپذیر است', () => {
  const a = sampleState();
  assert.strictEqual(Backup.signatureOf(a), Backup.signatureOf(sampleState()));
});

test('signatureOf: تغییر حواله، ورودی، راننده، تنظیمات و صندوق امضا را عوض می‌کند', () => {
  const base = sampleState();
  base.incomings = [{ id: 'in1', no: 'IN-1', items: [{ itemId: 'i1', cartons: 5 }] }];
  base.drivers = [{ id: 'd1', name: 'رضا راننده', plate: '12ب345-67' }];
  base.cash = [];
  base.shifts = [];
  base.dayNotes = {};
  const sig = Backup.signatureOf(base);
  const mutations = [
    s => { s.waybills[0].customer = 'مشتری دیگر'; },
    s => { s.waybills[0].note = 'یادداشت تازه'; },
    s => { s.waybills[0].items[0].loaded = 3; },
    s => { s.incomings[0].items[0].cartons = 9; },
    s => { s.drivers[0].plate = '98ج765-43'; },
    s => { s.settings.minStock = { ST1: 5 }; },
    s => { s.settings.webhookUrl = 'https://example.invalid/hook'; },
    s => { s.cash.push({ amount: 1000 }); },
    s => { s.dayNotes['2026-12-01'] = 'یادداشت روز'; },
    s => { s.items[0].name = 'نام دیگر'; }
  ];
  mutations.forEach((mut, i) => {
    const s = JSON.parse(JSON.stringify(base));
    mut(s);
    assert.notStrictEqual(Backup.signatureOf(s), sig, 'مورد ' + i + ' باید امضا را عوض کند');
  });
  // ترتیب کلیدهای آبجکت نباید امضا را عوض کند
  const reordered = {
    settings: base.settings, stockMovements: base.stockMovements, dayNotes: base.dayNotes,
    shifts: base.shifts, cash: base.cash, drivers: base.drivers, incomings: base.incomings,
    waybills: base.waybills, items: base.items
  };
  assert.strictEqual(Backup.signatureOf(reordered), sig);
});

test('shouldAutoBackup: از داده‌ی خالی پشتیبان نمی‌گیرد (محافظ اصلی)', () => {
  const r = Backup.shouldAutoBackup({ itemCount: 0, waybillCount: 0, signature: 'x', lastSignature: 'y' });
  assert.strictEqual(r.take, false);
  assert.strictEqual(r.reason, 'empty');
});

test('shouldAutoBackup: اگر چیزی تغییر نکرده، پشتیبان نمی‌گیرد', () => {
  const r = Backup.shouldAutoBackup({ itemCount: 2, waybillCount: 1, signature: 'same', lastSignature: 'same', now: 1000, lastAt: 0 });
  assert.strictEqual(r.take, false);
  assert.strictEqual(r.reason, 'unchanged');
});

test('shouldAutoBackup: فاصله‌ی زمانی رعایت می‌شود', () => {
  const base = { itemCount: 2, waybillCount: 1, signature: 'new', lastSignature: 'old', minIntervalMs: 600000 };
  assert.strictEqual(Backup.shouldAutoBackup({ ...base, now: 5000, lastAt: 4000 }).reason, 'too-soon');
  assert.strictEqual(Backup.shouldAutoBackup({ ...base, now: 700000, lastAt: 4000 }).take, true);
  // اولین پشتیبان (lastAt = 0) نباید به خاطر فاصله رد شود
  assert.strictEqual(Backup.shouldAutoBackup({ ...base, now: 5000, lastAt: 0 }).take, true);
});

test('shouldAutoBackup: داده‌ی تغییرکرده و زمان درست → پشتیبان بگیر', () => {
  const r = Backup.shouldAutoBackup({ itemCount: 2, waybillCount: 1, signature: 'new', lastSignature: 'old', now: 1e12, lastAt: 0, minIntervalMs: 60000 });
  assert.strictEqual(r.take, true);
  assert.strictEqual(r.reason, 'changed');
});

test('mergeLocalBlobs: لوگو و امضای آماده‌ی دستگاه حفظ می‌شود', () => {
  const current = sampleState();
  const restored = { items: [], waybills: [], settings: { preparer: 'X' } };
  const merged = Backup.mergeLocalBlobs(restored, current);
  assert.strictEqual(merged.settings.logoData, current.settings.logoData);
  assert.strictEqual(merged.settings.prepSig, current.settings.prepSig);
  assert.strictEqual(merged.settings.preparer, 'X');   // مقدار snapshot اولویت دارد
});

test('mergeLocalBlobs: اگر snapshot خودش لوگو داشت، آن برنده است', () => {
  const merged = Backup.mergeLocalBlobs({ settings: { logoData: 'from-snapshot' } }, sampleState());
  assert.strictEqual(merged.settings.logoData, 'from-snapshot');
});

test('describeOmitted: متن قابل‌نمایش', () => {
  assert.strictEqual(Backup.describeOmitted({ photos: 2, signatures: 3 }), 'بدون 2 عکس و 3 امضا (فقط در فایل پشتیبان دستی هستند)');
  assert.strictEqual(Backup.describeOmitted({}), '');
  assert.strictEqual(Backup.describeOmitted(null), '');
});

// ---------- حذف کامل قابلیت عکس ----------

test('purgeLegacyPhotos: عکس‌های حواله و کالا پاک می‌شوند', () => {
  const state = {
    items: [{ id: 'i1', photo: 'data:image/jpeg;base64,AAAA' }, { id: 'i2' }],
    waybills: [
      { id: 'w1', photo: 'data:image/jpeg;base64,BBBB', photoData: 'x' },
      { id: 'w2' }
    ]
  };
  const r = Backup.purgeLegacyPhotos(state);
  assert.strictEqual(r.changed, true);
  assert.strictEqual(r.removed, 3);
  assert.strictEqual('photo' in state.items[0], false);
  assert.strictEqual('photo' in state.waybills[0], false);
  assert.strictEqual('photoData' in state.waybills[0], false);
});

test('purgeLegacyPhotos: امضاها دست نمی‌خورند (مهم‌ترین قید)', () => {
  const sig = 'data:image/png;base64,SIGNATURE';
  const state = {
    items: [],
    waybills: [{ id: 'w1', photo: 'x', signatures: { customer: sig, warehouse: sig }, signCustomer: sig }],
    settings: { logoData: 'data:image/png;base64,LOGO', prepSig: sig }
  };
  Backup.purgeLegacyPhotos(state);
  assert.deepStrictEqual(state.waybills[0].signatures, { customer: sig, warehouse: sig });
  assert.strictEqual(state.waybills[0].signCustomer, sig);
  assert.strictEqual(state.settings.logoData, 'data:image/png;base64,LOGO');
  assert.strictEqual(state.settings.prepSig, sig);
});

test('purgeLegacyPhotos: اگر عکسی نباشد چیزی تغییر نمی‌کند', () => {
  const state = { items: [{ id: 'i1' }], waybills: [{ id: 'w1' }] };
  const r = Backup.purgeLegacyPhotos(state);
  assert.strictEqual(r.changed, false);
  assert.strictEqual(r.removed, 0);
});

test('purgeLegacyPhotos: ورودی خالی/نامعتبر کرش نمی‌کند', () => {
  assert.deepStrictEqual(Backup.purgeLegacyPhotos(null), { removed: 0, changed: false });
  assert.deepStrictEqual(Backup.purgeLegacyPhotos({}), { removed: 0, changed: false });
  assert.deepStrictEqual(Backup.purgeLegacyPhotos({ items: [{}], waybills: [null] }).changed, false);
});

// ---------- رگرسیون‌های v5.8.8 ----------

test('mergeLocalBlobs: امضای حواله‌ی موجود روی دستگاه بعد از بازیابی حفظ می‌شود', () => {
  const current = {
    items: [], settings: {},
    waybills: [{ id: 'w1', no: 'WB-1', signatures: { customer: 'C', warehouse: 'W' }, signCustomer: 'LEGACY' }]
  };
  const { snapshot } = Backup.stripForBackup(current);
  assert.strictEqual(snapshot.waybills[0].signatures, undefined, 'پیش‌فرض: پشتیبان امضا ندارد');
  const merged = Backup.mergeLocalBlobs(snapshot, current);
  assert.deepStrictEqual(merged.waybills[0].signatures, { customer: 'C', warehouse: 'W' });
  assert.strictEqual(merged.waybills[0].signCustomer, 'LEGACY');
});

test('mergeLocalBlobs: حواله‌ای که روی دستگاه نیست امضا نمی‌گیرد و امضای snapshot دست‌نخورده است', () => {
  const current = { items: [], settings: {}, waybills: [{ id: 'other', signatures: { customer: 'X' } }] };
  const restored = { items: [], settings: {}, waybills: [
    { id: 'w1', no: 'WB-1' },
    { id: 'w2', signatures: { customer: 'FROM-SNAP' } }
  ] };
  const merged = Backup.mergeLocalBlobs(restored, current);
  assert.strictEqual(merged.waybills[0].signatures, undefined);
  assert.deepStrictEqual(merged.waybills[1].signatures, { customer: 'FROM-SNAP' });
});

test('mergeLocalBlobs: ورودی restored تغییر نمی‌کند (immutable)', () => {
  const current = { items: [], settings: {}, waybills: [{ id: 'w1', signatures: { customer: 'C' } }] };
  const restored = { items: [], settings: {}, waybills: [{ id: 'w1' }] };
  Backup.mergeLocalBlobs(restored, current);
  assert.strictEqual(restored.waybills[0].signatures, undefined);
});

test('shouldAutoBackup: force حتی بدون تغییر پشتیبان می‌گیرد (دکمه‌ی دستی بی‌اثر نماند)', () => {
  const r = Backup.shouldAutoBackup({ itemCount: 2, waybillCount: 1, signature: 'same', lastSignature: 'same', now: 5000, lastAt: 4000, minIntervalMs: 60000, force: true });
  assert.strictEqual(r.take, true);
});

test('shouldAutoBackup: force هرگز از داده‌ی خالی پشتیبان نمی‌گیرد', () => {
  const r = Backup.shouldAutoBackup({ itemCount: 0, waybillCount: 0, force: true });
  assert.strictEqual(r.take, false);
  assert.strictEqual(r.reason, 'empty');
});

test('shouldAutoBackup: too-soon زمان باقی‌مانده را برمی‌گرداند تا بعداً دوباره بررسی شود', () => {
  const r = Backup.shouldAutoBackup({ itemCount: 2, waybillCount: 1, signature: 'new', lastSignature: 'old', now: 5000, lastAt: 4000, minIntervalMs: 60000 });
  assert.strictEqual(r.reason, 'too-soon');
  assert.strictEqual(r.waitMs, 59000);
});

test('pushGuard v6.9.53: دستگاه خالی هرگز ارسال نمی‌کند', () => {
  assert.deepStrictEqual(Backup.pushGuard({itemCount:0,waybillCount:0},{itemCount:225,waybillCount:40}),{allowed:false,reason:'empty'});
  assert.strictEqual(Backup.pushGuard({itemCount:0,waybillCount:0},null).allowed,false);
});
test('pushGuard v6.9.53: داده خیلی کمتر از سرور بسته، داده هم‌اندازه آزاد', () => {
  assert.deepStrictEqual(Backup.pushGuard({itemCount:3,waybillCount:1},{itemCount:225,waybillCount:40}),{allowed:false,reason:'much-smaller'});
  assert.strictEqual(Backup.pushGuard({itemCount:225,waybillCount:41},{itemCount:225,waybillCount:40}).allowed,true);
  assert.strictEqual(Backup.pushGuard({itemCount:2,waybillCount:1},null).allowed,true);
  assert.strictEqual(Backup.pushGuard({itemCount:2,waybillCount:1},{itemCount:3,waybillCount:1}).allowed,true);
});
