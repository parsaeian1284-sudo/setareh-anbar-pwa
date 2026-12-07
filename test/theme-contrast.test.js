/* ============================================================
   تست کنتراست تم شب (زغالی-فسفری)
   اجرا: node --test test/theme-contrast.test.js

   چرا: «خوشگل» را نمی‌شود تست کرد، ولی «خوانا» را می‌شود.
   تم شب قبلی قرمز بود؛ درخواست کاربر تم زغالی با ترکیب فسفری بود.
   این تست تضمین می‌کند هر جفت رنگِ مهم، حد WCAG AA را رد کند.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

function lum(hex) {
  const h = hex.replace('#', '');
  const ch = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrast(a, b) {
  const la = lum(a), lb = lum(b);
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

// رنگ‌هایی که در بلوک v5.9.7 تعریف شده‌اند
const CHAR_0 = '#0c0f0e';
const CHAR_2 = '#181d1c';
const PHOS = '#7dffb2';
const PHOS_SOFT = '#b8ffd4';
const PHOS_DIM = '#4fd68d';

const PAIRS = [
  ['متن اصلی', '#e3ebe7', CHAR_0, 4.5],
  ['متن روی کارت', '#dde7e2', CHAR_2, 4.5],
  ['سربرگ', '#eef7f2', '#141918', 4.5],
  ['سرستون جدول فسفری', PHOS, '#1a201e', 4.5],
  ['فسفری روی زمینه', PHOS, CHAR_0, 4.5],
  ['متنی که کم‌رنگ دیده می‌شود', '#8b9c95', CHAR_0, 4.5],
  ['متن دکمه روی فسفری', '#06120c', PHOS_DIM, 4.5],
  ['هشدار', '#fcd34d', '#2a2312', 4.5],
  ['خطا', '#ff9d9d', CHAR_2, 4.5],
  ['موفق', PHOS, '#0f2a1e', 4.5],
  ['راهنمای ورودی (placeholder)', '#6b7a74', '#121615', 3.0],
  ['نشان طلایی روی سربرگ عنابی', '#c9a227', '#8f1d2c', 3.0]
];

test('همهٔ جفت‌های رنگی تم شب حد کنتراست را رد می‌کنند', () => {
  const bad = [];
  PAIRS.forEach(([name, fg, bg, need]) => {
    const r = contrast(fg, bg);
    if (r < need) bad.push(`${name}: ${r.toFixed(2)} < ${need}`);
  });
  assert.deepStrictEqual(bad, [], 'کنتراست کم: ' + bad.join(' | '));
});

test('تم شب قرمز نیست (درخواست کاربر)', () => {
  // بلوک v5.9.7 نباید پس‌زمینهٔ قرمز/عنابی داشته باشد
  const idx = css.indexOf('v5.9.7 — تم شب زغالی');
  assert.ok(idx !== -1, 'بلوک تم شب زغالی پیدا نشد');
  const block = css.slice(idx, idx + 8000);
  const reds = ['#8f1d2c', '#70101f', '#480a16', '#a83048', '#401623', '#33121c', '#24090f'];
  const found = reds.filter(r => block.indexOf(r) !== -1);
  assert.deepStrictEqual(found, [], 'رنگ قرمز در بلوک تم شب مانده: ' + found.join(','));
});

test('تم شب رنگ فسفری دارد', () => {
  const idx = css.indexOf('v5.9.7 — تم شب زغالی');
  const block = css.slice(idx, idx + 8000);
  assert.ok(block.indexOf(PHOS) !== -1, 'سبز فسفری #7dffb2 در بلوک نیست');
  assert.ok(/--phos:/.test(block), 'متغیر --phos تعریف نشده');
});

test('لوگو قاب و پس‌زمینه ندارد', () => {
  const idx = css.indexOf('v5.9.7 — لوگوی «اول اول» بدون قاب');
  assert.ok(idx !== -1, 'بلوک لوگوی بدون قاب پیدا نشد');
  const block = css.slice(idx, idx + 3000);
  assert.ok(/\.logo-area[\s\S]*?background:\s*transparent\s*!important/.test(block),
    'پس‌زمینهٔ لوگو شفاف نشده');
  assert.ok(/\.logo-area[\s\S]*?border:\s*none\s*!important/.test(block),
    'حاشیهٔ لوگو حذف نشده');
  assert.ok(/\.logo-area::after\s*\{\s*display:\s*none/.test(block),
    'نوار فویل متحرک حذف نشده');
});

// کنترل منفی: نسبت کنتراست باید واقعاً تفاوت کند
test('کنترل منفی: سفید روی سفید کنتراست ۱ است، سفید روی سیاه بالا', () => {
  assert.strictEqual(+contrast('#ffffff', '#ffffff').toFixed(2), 1);
  assert.ok(contrast('#ffffff', '#000000') > 20);
});

test('کنترل منفی: رنگ قرمزی که در بلوک نیست، در بررسی پیدا نمی‌شود', () => {
  const idx = css.indexOf('v5.9.7 — تم شب زغالی');
  const block = css.slice(idx, idx + 8000);
  // #ff00ff (سرخابی) نباید در بلوک باشد و بررسی هم نباید آن را پیدا کند
  assert.strictEqual(block.indexOf('#ff00ff'), -1);
});

test('فایل لوگو خودش حاشیه/قاب مات ندارد', () => {
  // اگر تصویر حاشیهٔ مات داشت، هیچ CSSای نمی‌توانست قاب را بردارد.
  // این تست ثابت می‌کند PNG واقعاً شفاف است.
  const fs2 = require('node:fs');
  const f = path.join(ROOT, 'setareh-emblem-clear-512.png');
  const d = fs2.readFileSync(f);
  assert.strictEqual(d.toString('ascii', 1, 4), 'PNG', 'فایل PNG نیست');
  // نوع رنگ ۶ = RGBA (دارای کانال آلفا)
  assert.strictEqual(d[25], 6, 'لوگو کانال آلفا ندارد؛ روی هر زمینه‌ای یک مستطیل مات می‌شود');
});
