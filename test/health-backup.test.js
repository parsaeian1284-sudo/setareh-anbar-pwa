/* ============================================================
   تست بررسی وضعیت پشتیبان‌گیری — بدون وابستگی خارجی
   اجرا: node --test test/health-backup.test.js

   چرا این فایل جداست: checkState فقط «درستی داده» را می‌سنجد و دربارهٔ
   پشتیبان چیزی نمی‌داند. این تست‌ها ثابت می‌کنند که پرچم «هیچ ایرادی
   پیدا نشد» وقتی پشتیبان کهنه است، دیگر نمایش داده نمی‌شود.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Health = require(path.join(__dirname, '..', 'lib', 'health.js'));

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);   // زمان ثابت تا تست به ساعت واقعی وابسته نباشد

function daysAgo(n) { return String(NOW - n * DAY); }
const codes = issues => issues.map(i => i.code);

test('پشتیبان تازه و ارسال تازه هیچ ایرادی ندارد', () => {
  const issues = Health.checkBackup({
    lastBackupAt: daysAgo(1),
    lastServerSendAt: daysAgo(1),
    nowMs: NOW
  });
  assert.deepStrictEqual(issues, []);
  assert.strictEqual(Health.summarize(issues).ok, true);
});

test('هرگز پشتیبان نگرفتن هشدار است، نه خطا', () => {
  const issues = Health.checkBackup({ lastBackupAt: '0', lastServerSendAt: daysAgo(1), nowMs: NOW });
  const found = issues.filter(i => i.code === 'NO_BACKUP_EVER');
  assert.strictEqual(found.length, 1, JSON.stringify(issues));
  assert.strictEqual(found[0].level, 'warn');
});

test('فیلد پشتیبانِ خالی هم مثل «هرگز» رفتار می‌کند', () => {
  [undefined, null, '', 0, 'abc'].forEach(missing => {
    const issues = Health.checkBackup({ lastBackupAt: missing, lastServerSendAt: daysAgo(1), nowMs: NOW });
    assert.strictEqual(
      codes(issues).includes('NO_BACKUP_EVER'), true,
      'مقدار: ' + String(missing)
    );
  });
});

test('پشتیبان ۷ روزه کهنه حساب نمی‌شود، ۸ روزه می‌شود', () => {
  const seven = Health.checkBackup({ lastBackupAt: daysAgo(7), lastServerSendAt: daysAgo(1), nowMs: NOW });
  assert.strictEqual(codes(seven).includes('BACKUP_OLD'), false, 'مرز ۷ روز نباید هشدار بدهد');

  const eight = Health.checkBackup({ lastBackupAt: daysAgo(8), lastServerSendAt: daysAgo(1), nowMs: NOW });
  const found = eight.filter(i => i.code === 'BACKUP_OLD');
  assert.strictEqual(found.length, 1, JSON.stringify(eight));
  assert.ok(found[0].message.indexOf('۸') !== -1, 'تعداد روز باید فارسی باشد: ' + found[0].message);
});

test('ارسال کهنهٔ به سرور جدا از پشتیبان گزارش می‌شود', () => {
  const issues = Health.checkBackup({
    lastBackupAt: daysAgo(1),
    lastServerSendAt: daysAgo(30),
    nowMs: NOW
  });
  assert.strictEqual(codes(issues).includes('SERVER_SEND_OLD'), true);
  assert.strictEqual(codes(issues).includes('BACKUP_OLD'), false, 'پشتیبان تازه است و نباید هشدار بگیرد');
});

test('هرگز ارسال نکردن به سرور هشدار است', () => {
  const issues = Health.checkBackup({ lastBackupAt: daysAgo(1), lastServerSendAt: '0', nowMs: NOW });
  assert.strictEqual(codes(issues).includes('NO_SERVER_SEND_EVER'), true);
});

test('ذخیرهٔ ناموفق «خطا» است نه هشدار', () => {
  const issues = Health.checkBackup({
    lastBackupAt: daysAgo(1),
    lastServerSendAt: daysAgo(1),
    saveFailed: true,
    nowMs: NOW
  });
  const found = issues.filter(i => i.code === 'SAVE_FAILED');
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].level, 'error');
  assert.strictEqual(Health.summarize(issues).errors, 1);
});

test('ساعت گوشی عقب باشد، روز منفی گزارش نمی‌شود', () => {
  const issues = Health.checkBackup({
    lastBackupAt: String(NOW + 5 * DAY),   // در آینده
    lastServerSendAt: String(NOW + 5 * DAY),
    nowMs: NOW
  });
  assert.strictEqual(codes(issues).includes('BACKUP_OLD'), false);
  assert.strictEqual(codes(issues).includes('SERVER_SEND_OLD'), false);
});

test('ورودی خالی یا خراب برنامه را نمی‌شکند', () => {
  [null, undefined, {}, { lastBackupAt: {}, nowMs: NOW }].forEach(bad => {
    const issues = Health.checkBackup(bad);
    assert.ok(Array.isArray(issues), 'ورودی: ' + JSON.stringify(bad));
  });
});

// کنترل منفی: نشان می‌دهد یافته‌های بالا از خودِ تابع می‌آیند، نه از یک
// فهرست ثابت. اگر کسی checkBackup را با فهرست خالی جایگزین کند، این
// تست باید بگیرد.
test('کنترل منفی: تابع با ورودی متفاوت، خروجی متفاوت می‌دهد', () => {
  const clean = Health.checkBackup({ lastBackupAt: daysAgo(1), lastServerSendAt: daysAgo(1), nowMs: NOW });
  const dirty = Health.checkBackup({ lastBackupAt: '0', lastServerSendAt: '0', saveFailed: true, nowMs: NOW });
  assert.strictEqual(clean.length, 0);
  assert.strictEqual(dirty.length, 3, JSON.stringify(dirty));
  assert.notDeepStrictEqual(clean, dirty);
});

test('checkState دست‌نخورده مانده است (رگرسیون مورد ۳)', () => {
  // پشتیبان کهنه نباید روی checkState اثری بگذارد؛ این دو عمداً جدا هستند.
  const state = { items: [], waybills: [], incomings: [], returns: [] };
  assert.deepStrictEqual(Health.checkState(state), []);
});
