/* ============================================================
   تست ثبت خطاهای اجرایی — بدون وابستگی خارجی
   اجرا: node --test test/errors.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Errors = require(path.join(__dirname, '..', 'lib', 'errors.js'));

test('فهرست خطا در ابتدا خالی است', () => {
  Errors.clear();
  assert.deepStrictEqual(Errors.list(), []);
  assert.strictEqual(Errors.count(), 0);
});

test('یک خطا ثبت می‌شود و پیامش حفظ می‌شود', () => {
  Errors.clear();
  Errors.record('error', 'Cannot read property foo of undefined');
  const l = Errors.list();
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].kind, 'error');
  assert.strictEqual(l[0].message, 'Cannot read property foo of undefined');
  assert.strictEqual(l[0].count, 1);
});

test('خطای تکراری ادغام می‌شود و شمارنده بالا می‌رود', () => {
  Errors.clear();
  Errors.record('error', 'همان خطا');
  Errors.record('error', 'همان خطا');
  Errors.record('error', 'همان خطا');
  const l = Errors.list();
  assert.strictEqual(l.length, 1, 'باید یک ردیف بماند');
  assert.strictEqual(l[0].count, 3);
});

test('خطای متفاوت ردیف تازه می‌سازد', () => {
  Errors.clear();
  Errors.record('error', 'خطای الف');
  Errors.record('error', 'خطای ب');
  assert.strictEqual(Errors.list().length, 2);
});

test('سقف MAX رعایت می‌شود و تازه‌ترین‌ها می‌مانند', () => {
  Errors.clear();
  for (let i = 0; i < Errors.MAX + 15; i++) Errors.record('error', 'خطای شماره ' + i);
  const l = Errors.list();
  assert.strictEqual(l.length, Errors.MAX);
  assert.ok(l[0].message.indexOf(String(Errors.MAX + 14)) !== -1, 'تازه‌ترین خطا باید اول باشد: ' + l[0].message);
});

test('پیام خیلی بلند بریده می‌شود', () => {
  Errors.clear();
  Errors.record('error', 'x'.repeat(5000));
  const m = Errors.list()[0].message;
  assert.ok(m.length <= 301, 'طول: ' + m.length);
});

test('ورودی خراب برنامه را نمی‌شکند', () => {
  Errors.clear();
  [null, undefined, '', 0, {}, []].forEach(bad => {
    assert.doesNotThrow(() => Errors.record(bad, bad), 'ورودی: ' + String(bad));
  });
  assert.ok(Array.isArray(Errors.list()));
});

test('گزارش متنی فارسی ساخته می‌شود', () => {
  Errors.clear();
  assert.strictEqual(Errors.format(), 'هیچ خطایی ثبت نشده است.');
  Errors.record('error', 'خطای نمونه');
  const txt = Errors.format();
  assert.ok(txt.indexOf('خطای نمونه') !== -1, txt);
  assert.ok(txt.indexOf('1)') === 0, txt);
});

test('گزارش متنی تکرار را نشان می‌دهد', () => {
  Errors.clear();
  Errors.record('error', 'تکراری');
  Errors.record('error', 'تکراری');
  assert.ok(Errors.format().indexOf('×2') !== -1, Errors.format());
});

test('پاک کردن، فهرست را خالی می‌کند', () => {
  Errors.record('error', 'چیزی');
  assert.ok(Errors.count() > 0);
  Errors.clear();
  assert.strictEqual(Errors.count(), 0);
  assert.deepStrictEqual(Errors.list(), []);
});

test('list نسخه‌ی کپی می‌دهد، نه ارجاع به حافظه‌ی داخلی', () => {
  Errors.clear();
  Errors.record('error', 'اصلی');
  const a = Errors.list();
  a.push({ fake: true });
  assert.strictEqual(Errors.count(), 1, 'دست‌کاری خروجی نباید روی حافظه اثر بگذارد');
});

// ---- نصب شنونده‌ها با یک window قلابی ----
function fakeWin() {
  const listeners = {};
  return {
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    fire(type, ev) { (listeners[type] || []).forEach(fn => fn(ev)); },
    _has(type) { return !!(listeners[type] && listeners[type].length); }
  };
}

test('install شنونده‌ی error و unhandledrejection می‌گذارد', () => {
  Errors.clear();
  const w = fakeWin();
  const ok = Errors.install(w);
  assert.strictEqual(ok, true);
  assert.strictEqual(w._has('error'), true);
  assert.strictEqual(w._has('unhandledrejection'), true);
});

test('install دوباره روی همان پنجره، شنونده‌ی تکراری اضافه نمی‌کند', () => {
  const w = fakeWin();
  assert.strictEqual(Errors.install(w), true, 'نصب اول');
  assert.strictEqual(Errors.install(w), false, 'نصب دوم روی همان پنجره باید false برگرداند');
  // و یک خطا نباید دو بار ثبت شود
  Errors.clear();
  w.fire('error', { message: 'یک بار' });
  assert.strictEqual(Errors.count(), 1, 'خطا باید فقط یک بار ثبت شود');
});

test('install روی پنجره‌ی تازه کار می‌کند (iframe/محیط دوم)', () => {
  const w1 = fakeWin();
  const w2 = fakeWin();
  Errors.install(w1);
  assert.strictEqual(Errors.install(w2), true, 'پنجره‌ی تازه باید نصب شود');
  Errors.clear();
  w2.fire('error', { message: 'از پنجره دوم' });
  assert.strictEqual(Errors.count(), 1);
});

test('خطای واقعی مرورگر ثبت می‌شود', () => {
  Errors.clear();
  const w = fakeWin();
  Errors.install(w);
  w.fire('error', { message: 'خطای واقعی', filename: 'app.js', lineno: 42 });
  const l = Errors.list();
  assert.strictEqual(l.length, 1, JSON.stringify(l));
  assert.strictEqual(l[0].message, 'خطای واقعی');
  assert.ok(l[0].where.indexOf('42') !== -1, l[0].where);
});

test('قول رد‌شده ثبت می‌شود', () => {
  Errors.clear();
  const w = fakeWin();
  Errors.install(w);
  w.fire('unhandledrejection', { reason: new Error('شبکه قطع شد') });
  const l = Errors.list();
  assert.strictEqual(l.length, 1, JSON.stringify(l));
  assert.strictEqual(l[0].kind, 'promise');
  assert.ok(l[0].message.indexOf('شبکه قطع شد') !== -1, l[0].message);
});

test('خطای بارگذاری منبع (تصویر/اسکریپت) جدا ثبت می‌شود', () => {
  Errors.clear();
  const w = fakeWin();
  Errors.install(w);
  w.fire('error', { target: { tagName: 'IMG', src: 'logo.png' } });
  const l = Errors.list();
  assert.strictEqual(l.length, 1, JSON.stringify(l));
  assert.strictEqual(l[0].kind, 'resource');
  assert.ok(l[0].message.indexOf('logo.png') !== -1, l[0].message);
});

// کنترل منفی: اگر install کاری نکند، تست‌های بالا باید بگیرند.
test('کنترل منفی: بدون install هیچ خطایی ثبت نمی‌شود', () => {
  Errors.clear();
  const w = fakeWin();
  // عمداً install صدا زده نمی‌شود
  w.fire('error', { message: 'نباید ثبت شود' });
  assert.strictEqual(Errors.count(), 0);
});
