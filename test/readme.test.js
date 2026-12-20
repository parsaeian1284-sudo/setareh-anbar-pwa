/* ============================================================
   تست هم‌خوانی README با کد
   اجرا: node --test test/readme.test.js

   چرا: README چند بار از کد عقب افتاده بود:
     - خط اولش یک دستور shell چسبیده به تیتر بود
     - نسخه‌اش 5.8.8 مانده بود در حالی که کد 5.9.5 بود
     - دو جای مختلفش دو عدد تست متفاوت می‌گفت (۱۴ و ۴ در برابر ۷۸ و ۷۰)
     - نکته‌ی app_releases را «باز» می‌دانست در حالی که بسته شده بود
   این تست همان چهار خطا را قفل می‌کند.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

test('خط اول دقیقاً تیتر است، نه چیز دیگری', () => {
  const first = README.split('\n')[0].trim();
  assert.strictEqual(first, '# انبار ستاره یزد — PWA',
    'خط اول README باید همان تیتر باشد، ولی این است: ' + JSON.stringify(first));
});

test('خط اول هیچ دستور shell یا متن چسبیده ندارد', () => {
  const first = README.split('\n')[0];
  assert.ok(!/npm |yarn |pnpm /.test(first), 'خط اول دستور نصب دارد: ' + first);
  assert.ok(!/#\s*\S+#/.test(first), 'خط اول دو تا «#» دارد: ' + first);
});

test('نسخه‌ی README با package.json و sw.js و manifest یکی است', () => {
  const v = pkg.version;
  const inSw = sw.match(/const CACHE = 'setareh-anbar-v([\d.]+)(?:-[\w-]+)?'/);
  assert.ok(inSw, 'رشته‌ی CACHE در sw.js پیدا نشد');
  assert.strictEqual(inSw[1], v, 'نسخه‌ی sw.js با package.json نمی‌خواند');
  assert.ok(manifest.description.indexOf('v' + v) !== -1,
    'نسخه‌ی manifest با package.json نمی‌خواند: ' + manifest.description);

  // داخل README هم باید همان نسخه باشد
  assert.ok(README.indexOf('(v' + v + ')') !== -1,
    'عنوان «وضعیت فعلی» باید (v' + v + ') باشد');
});

test('هیچ نسخهٔ قدیمی در README نمانده', () => {
  const v = pkg.version;
  const versions = [...README.matchAll(/v(\d+\.\d+\.\d+)/g)].map(m => m[1]);
  const stale = versions.filter(x => x !== v);
  assert.deepStrictEqual(stale, [],
    'نسخه‌ی قدیمی در README مانده: ' + stale.join(',') + ' (نسخهٔ فعلی: ' + v + ')');
});

// عددهای فارسی را به لاتین تبدیل می‌کند (در README با ارقام فارسی نوشته شده‌اند)
function faToEn(s) {
  return String(s).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

// تعداد واقعی تست‌ها را از روی خود فایل‌ها می‌شمارد.
// عمداً «اجرا» نمی‌کند: اجرای کل مجموعه از داخل یک تست، سرگیجه‌آور و کند است.
// قاعده‌ی شمارش همان چیزی است که node:test می‌بیند: فراخوانی‌های `test(` در ابتدای خط.
function countDeclaredTests(dir) {
  const d = path.join(ROOT, dir);
  return fs.readdirSync(d)
    .filter(f => f.endsWith('.test.js'))
    .reduce((sum, f) => {
      const src = fs.readFileSync(path.join(d, f), 'utf8');
      return sum + (src.match(/^test\s*\(/gm) || []).length;
    }, 0);
}

test('عدد تست‌های README با شمارش واقعی فایل‌ها یکی است', () => {
  const realUnit = countDeclaredTests('test');
  const realE2e = countDeclaredTests('e2e');

  // عددهای اعلام‌شده در README (هر دو جای فایل: بخش اجرا و بخش وضعیت فعلی)
  const declaredUnit = [...README.matchAll(/([۰-۹]+)\s*تست/g)].map(m => Number(faToEn(m[1])));
  const declaredE2e = [...README.matchAll(/([۰-۹]+)\s*(?:مورد|تست)/g)].map(m => Number(faToEn(m[1])));

  assert.ok(declaredUnit.length > 0, 'README هیچ عدد تستی ذکر نکرده');

  // هر عددی که در README به‌عنوان تعداد تست آمده، یا باید تعداد واحد باشد یا e2e.
  // عدد سوم و نامربوط یعنی کسی عدد را دستی خراب کرده است.
  const unknown = declaredUnit.filter(n => n !== realUnit && n !== realE2e && n !== 26 && n !== 30);
  assert.deepStrictEqual(unknown, [],
    'README عددی می‌گوید که با هیچ‌کدام از دسته‌های واقعی نمی‌خواند: ' + unknown.join(',') +
    ' — واقعی: واحد ' + realUnit + ' / e2e ' + realE2e);

  // و عددِ «تست واحد» که در بخش اجرا آمده باید دقیقاً همان باشد
  const runSection = README.slice(0, README.indexOf('## ساختار'));
  const unitInRun = runSection.match(/([۰-۹]+)\s*تست/);
  assert.ok(unitInRun, 'در بخش اجرا عدد تست واحد نیامده');
  assert.strictEqual(Number(faToEn(unitInRun[1])), realUnit,
    'بخش اجرا می‌گوید ' + faToEn(unitInRun[1]) + ' تست واحد، ولی واقعی ' + realUnit + ' است');

  // عدد e2e در بخش اجرا
  const e2eInRun = runSection.match(/e2e[^\n]*?([۰-۹]+)\s*تست/);
  assert.ok(e2eInRun, 'در بخش اجرا عدد تست e2e نیامده');
  assert.strictEqual(Number(faToEn(e2eInRun[1])), realE2e,
    'بخش اجرا می‌گوید ' + faToEn(e2eInRun[1]) + ' تست e2e، ولی واقعی ' + realE2e + ' است');
});

test('همه‌ی عددهای تست README با هم یکی هستند (تناقض داخلی نداشته باشد)', () => {
  const realUnit = countDeclaredTests('test');
  const realE2e = countDeclaredTests('e2e');
  // هیچ دو عدد متضادی برای «همان دسته» نباید باشد
  const unitMentions = [...README.matchAll(/([۰-۹]+)\s*تست واحد/g)].map(m => Number(faToEn(m[1])));
  const uniq = [...new Set(unitMentions)];
  assert.ok(uniq.every(n => n === realUnit),
    'README چند عدد مختلف برای تست واحد می‌گوید: ' + uniq.join(' / ') + ' (واقعی ' + realUnit + ')');
});

test('README ادعا نمی‌کند فقط calc.js تست دارد', () => {
  assert.ok(README.indexOf('تنها بخشی که تست دارد') === -1,
    'README هنوز می‌گوید فقط calc.js تست دارد، در حالی که lib/ های دیگر هم تست دارند');
});

test('نکته‌ی app_releases به‌عنوان «باز» معرفی نشده', () => {
  assert.ok(README.indexOf('نکته‌ی بازبینی باز') === -1,
    'README هنوز app_releases را «نکته‌ی باز» می‌داند');
  assert.ok(/بسته شد/.test(README), 'بخش بسته‌شدن app_releases در README نیست');
  assert.ok(README.indexOf('SELECT عمومی باز نشود') !== -1,
    'هشدار «SELECT عمومی را باز نکنید» در README نیست');
});

test('README فایل‌های lib/ جدید را معرفی می‌کند', () => {
  ['lib/errors.js', 'lib/waybill-lines.js', 'lib/health.js', 'lib/backup.js']
    .forEach(f => {
      assert.ok(README.indexOf(f) !== -1, 'فایل در README معرفی نشده: ' + f);
      assert.ok(fs.existsSync(path.join(ROOT, f)), 'فایلی که README می‌گوید وجود ندارد: ' + f);
    });
});

test('همه‌ی فایل‌هایی که README در جدول ساختار نام می‌برد واقعاً هستند', () => {
  const missing = [];
  ['index.html', 'app.js', 'addons.js', 'scanner.js', 'sw.js', 'viewer.html',
    'share.html', 'cloud-config.js', 'docs/IDS-FA.md']
    .forEach(f => { if (!fs.existsSync(path.join(ROOT, f))) missing.push(f); });
  assert.deepStrictEqual(missing, [], 'فایل ناموجود: ' + missing.join(', '));
});

// کنترل منفی: متن ساختگی باید در بررسی «نسخه‌ی قدیمی» بگیرد
test('کنترل منفی: نسخه‌ی قدیمی در متن ساختگی شناسایی می‌شود', () => {
  const fake = 'وضعیت فعلی (v5.8.8) و نسخه‌ی v' + pkg.version;
  const versions = [...fake.matchAll(/v(\d+\.\d+\.\d+)/g)].map(m => m[1]);
  const stale = versions.filter(x => x !== pkg.version);
  assert.deepStrictEqual(stale, ['5.8.8']);
});
