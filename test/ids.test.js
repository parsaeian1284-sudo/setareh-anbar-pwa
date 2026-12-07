/* ============================================================
   تست شناسه‌های اصلی صفحه
   اجرا: node --test test/ids.test.js

   چرا: شناسه‌ها در طول پنج نسخه روی هم انبار شده‌اند و اگر کسی
   یکی از بخش‌های اصلی را جابه‌جا/تغییر نام دهد، فقط در مرورگر
   لو می‌رفت. این تست آن‌ها را قفل می‌کند.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function hasId(id) {
  return new RegExp('id="' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').test(html);
}

test('بخش‌های اصلی صفحه شناسه دارند', () => {
  ['appHeader', 'appHeaderInner', 'appHeaderTitle', 'appNav', 'main', 'uniSearchCard', 'appFooter']
    .forEach(id => assert.ok(hasId(id), 'شناسه پیدا نشد: ' + id));
});

test('هفت تب اصلی همه وجود دارند', () => {
  ['tab-inventory', 'tab-newwaybill', 'tab-loading', 'tab-waybills', 'tab-daily', 'tab-more', 'tab-settings']
    .forEach(id => assert.ok(hasId(id), 'تب پیدا نشد: ' + id));
});

test('شناسه‌ها یگانه‌اند (شناسهٔ تکراری باعث رفتار عجیب مرورگر می‌شود)', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const seen = new Map();
  ids.forEach(id => seen.set(id, (seen.get(id) || 0) + 1));
  const dups = [...seen.entries()].filter(([, n]) => n > 1);
  assert.deepStrictEqual(dups, [], 'شناسهٔ تکراری: ' + JSON.stringify(dups));
});

test('شناسه‌ها فاصله یا نویسهٔ نامعتبر ندارند', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const bad = ids.filter(id => /\s/.test(id));
  assert.deepStrictEqual(bad, [], 'شناسهٔ دارای فاصله: ' + JSON.stringify(bad));
});

test('هیچ onclick به تابع ناموجود اشاره نمی‌کند', () => {
  // توابع سراسری که در app.js/addons.js تعریف می‌شوند
  const js = ['app.js', 'addons.js', 'scanner.js']
    .map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const calls = [...html.matchAll(/on(?:click|input|change|submit)="([a-zA-Z_$][\w$]*)\(/g)]
    .map(m => m[1]);
  const unique = [...new Set(calls)];
  const missing = unique.filter(fn => {
    // تعریف با function fn( یا window.fn = یا const fn =
    const patterns = [
      new RegExp('function\\s+' + fn + '\\s*\\('),
      new RegExp('window\\.' + fn + '\\s*='),
      new RegExp('(?:const|let|var)\\s+' + fn + '\\s*=')
    ];
    return !patterns.some(p => p.test(js));
  });
  assert.deepStrictEqual(missing, [], 'توابع ناموجود: ' + JSON.stringify(missing));
});

// کنترل منفی: اگر تابعی بسازیم که وجود ندارد، بررسی بالا باید بگیرد
test('کنترل منفی: تابع ناموجود باید شناسایی شود', () => {
  const js = 'function realOne() {}';
  const fn = 'doesNotExist_xyz';
  const patterns = [
    new RegExp('function\\s+' + fn + '\\s*\\('),
    new RegExp('window\\.' + fn + '\\s*='),
    new RegExp('(?:const|let|var)\\s+' + fn + '\\s*=')
  ];
  assert.strictEqual(patterns.some(p => p.test(js)), false, 'بررسی باید تابع ناموجود را رد کند');
});
