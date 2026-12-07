/* ============================================================
   تست منطق فهرست پشتیبان‌های خودکار محلی

   این تست خودِ تابع موجود در app.js را نمی‌گیرد (آن داخل یک اسکریپت
   مرورگری است)، بلکه الگوریتم را روی آرایه‌ای از کلیدها می‌سنجد و
   ثابت می‌کند که:
     ۱) تشخیص می‌دهد کدام کلید پشتیبان خودکار است،
     ۲) برچسب درست (قبل از دریافت / قبل از بازیابی) می‌دهد،
     ۳) بر اساس تاریخِ داخل نام کلید، تازه‌ترین را اول می‌آورد،
     ۴) کلیدهای بی‌ربط را نادیده می‌گیرد.
   هوک واقعی در e2e هم آزموده می‌شود.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');

// همان الگوریتمی که در app.js.listSafetyBackups_ است
const PREFIX = 'setareh_backup_before_';
const LABELS = {
  'setareh_backup_before_pull_': 'قبل از دریافت از سرور',
  'setareh_backup_before_restore': 'قبل از بازیابی ابری'
};
const STAMP = /(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})/;

function listSafety(keys) {
  const out = [];
  keys.forEach(key => {
    if (typeof key !== 'string' || key.indexOf(PREFIX) !== 0) return;
    let when = null;
    const m = key.match(STAMP);
    if (m) {
      try {
        when = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
        if (isNaN(when.getTime())) when = null;
      } catch (e) { when = null; }
    }
    let label = 'پشتیبان خودکار';
    Object.keys(LABELS).some(p => {
      if (key.indexOf(p) === 0) { label = LABELS[p]; return true; }
      return false;
    });
    out.push({ key, label, when });
  });
  out.sort((a, b) => (b.when ? b.when.getTime() : 0) - (a.when ? a.when.getTime() : 0));
  return out;
}

test('کلیدهای بی‌ربط نادیده گرفته می‌شوند', () => {
  const out = listSafety([
    'kashichin_state',
    'setareh_errors_v1',
    'lastBackupAt',
    'setareh_backup_before_pull_2026-12-07T10-00-00'
  ]);
  assert.strictEqual(out.length, 1, JSON.stringify(out.map(r => r.key)));
});

test('برچسب «قبل از دریافت» درست تشخیص داده می‌شود', () => {
  const out = listSafety(['setareh_backup_before_pull_2026-12-07T10-00-00']);
  assert.strictEqual(out[0].label, 'قبل از دریافت از سرور');
});

test('برچسب «قبل از بازیابی» درست تشخیص داده می‌شود', () => {
  const out = listSafety(['setareh_backup_before_restore_2026-12-07T10-00-00']);
  assert.strictEqual(out[0].label, 'قبل از بازیابی ابری');
});

test('تازه‌ترین پشتیبان اول می‌آید', () => {
  const out = listSafety([
    'setareh_backup_before_pull_2026-12-01T08-00-00',
    'setareh_backup_before_pull_2026-12-07T19-30-00',
    'setareh_backup_before_restore_2026-12-03T12-00-00'
  ]);
  assert.strictEqual(out.length, 3);
  assert.ok(out[0].key.indexOf('2026-12-07') !== -1, 'اولی باید جدیدترین باشد: ' + out[0].key);
  assert.ok(out[2].key.indexOf('2026-12-01') !== -1, 'آخری باید قدیمی‌ترین باشد: ' + out[2].key);
});

test('کلید بدون تاریخ هم نمایش داده می‌شود، ولی آخر', () => {
  const out = listSafety([
    'setareh_backup_before_pull_',
    'setareh_backup_before_pull_2026-12-07T10-00-00'
  ]);
  assert.strictEqual(out.length, 2);
  assert.ok(out[0].when, 'کلید دارای تاریخ باید اول باشد');
  assert.strictEqual(out[1].when, null, 'کلید بدون تاریخ باید when=null داشته باشد');
});

test('تاریخ موجود در نام کلید درست پارس می‌شود', () => {
  const out = listSafety(['setareh_backup_before_pull_2026-12-07T19-30-45']);
  const d = out[0].when;
  assert.strictEqual(d.getUTCFullYear(), 2026);
  assert.strictEqual(d.getUTCMonth(), 11, 'دسامبر = ماه ۱۱ (صفر-پایه)');
  assert.strictEqual(d.getUTCDate(), 7);
  assert.strictEqual(d.getUTCHours(), 19);
  assert.strictEqual(d.getUTCMinutes(), 30);
  assert.strictEqual(d.getUTCSeconds(), 45);
});

// کنترل منفی: اگر پیشوند اشتباه باشد، هیچ‌چیز پیدا نمی‌شود
test('کنترل منفی: پیشوند نادرست هیچ نتیجه‌ای نمی‌دهد', () => {
  const out = listSafety([
    'setareh_backup_2026-12-07T10-00-00',
    'backup_before_pull_2026-12-07T10-00-00'
  ]);
  assert.deepStrictEqual(out, []);
});

test('ورودی غیرآرایه یا خراب برنامه را نمی‌شکند', () => {
  assert.deepStrictEqual(listSafety([]), []);
  assert.doesNotThrow(() => listSafety([null, undefined, 42, {}]));
});
