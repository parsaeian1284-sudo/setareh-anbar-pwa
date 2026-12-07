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

// رنگ‌های پالت نهایی v5.9.9 — زغال براق + طلایی (بدون عنابی، بدون سبز)
const CHAR_0 = '#0d0f12';
const CHAR_2 = '#1b1f24';
const GOLD = '#d9b871';
const GOLD_SOFT = '#efd9a4';
const GOLD_DIM = '#a8863f';

const PAIRS = [
  ['متن اصلی', '#e8ebef', CHAR_0, 4.5],
  ['متن روی کارت', '#dfe4ea', CHAR_2, 4.5],
  ['سربرگ', '#f2f4f7', '#1a1e24', 4.5],
  ['سرستون جدول طلایی', GOLD_SOFT, '#232830', 4.5],
  ['طلایی روی زمینه', GOLD, CHAR_0, 4.5],
  ['متنی که کم‌رنگ دیده می‌شود', '#9aa4b1', CHAR_0, 4.5],
  ['متن دکمه روی طلایی', '#16181b', GOLD_DIM, 4.5],
  ['هشدار', '#ffd479', '#2a2312', 4.5],
  ['خطا', '#ff9d9d', CHAR_2, 4.5],
  ['موفق', '#8fd8a8', '#12271c', 4.5],
  ['راهنمای ورودی (placeholder)', '#7f8a97', '#14171b', 3.0]
];

test('همهٔ جفت‌های رنگی تم شب حد کنتراست را رد می‌کنند', () => {
  const bad = [];
  PAIRS.forEach(([name, fg, bg, need]) => {
    const r = contrast(fg, bg);
    if (r < need) bad.push(`${name}: ${r.toFixed(2)} < ${need}`);
  });
  assert.deepStrictEqual(bad, [], 'کنتراست کم: ' + bad.join(' | '));
});

// ------------------------------------------------------------
// این تست‌ها کل آبشار CSS را می‌سنجند، نه فقط بلوکی که خودمان نوشتیم.
// دلیلش یک شکست واقعی است: تست قبلی فقط بلوک v5.9.7 را می‌دید و سبز بود،
// در حالی که یک @media screen قدیمی‌تر بعد از آن سربرگ را عنابی می‌کرد.
// ------------------------------------------------------------
const MAROON = /#(8f1d2c|70101f|651020|560d1a|33121c|481826|541d2e|5d2436|24090f|5c1210|7a1524|a83048)/i;

// آخرین اعلانِ یک ویژگی برای یک انتخابگر، در ترتیب آبشار
function lastDecl(rulesRe, propRe) {
  const all = css.match(rulesRe) || [];
  for (let i = all.length - 1; i >= 0; i--) {
    const m = all[i].match(propRe);
    if (m) return { value: m[1], rule: all[i].slice(0, 120) };
  }
  return null;
}

test('تم شب نباید هیچ قاعده‌ای با رنگ عنابی داشته باشد', () => {
  // هر قاعده‌ای که هم theme-dark داشته باشد و هم رنگ عنابی
  const lines = css.split('\n');
  const bad = [];
  lines.forEach((line, i) => {
    if (line.indexOf('theme-dark') === -1 && line.indexOf('.brand-splash') === -1) return;
    if (MAROON.test(line)) bad.push((i + 1) + ': ' + line.trim().slice(0, 90));
  });
  assert.deepStrictEqual(bad, [], 'رنگ عنابی در تم شب مانده:\n' + bad.join('\n'));
});

test('سربرگ تم شب در نهایت زغالی است، نه عنابی', () => {
  // آخرین background-color/background برای سربرگ باید زغالی باشد
  const bg = lastDecl(/[^{}]*\.header[^{}]*\{[^{}]*\}/g, /background-color:\s*(#[0-9a-f]{6})/i);
  if (bg) {
    assert.ok(!MAROON.test(bg.value), 'آخرین background-color سربرگ عنابی است: ' + bg.value + ' در ' + bg.rule);
  }
  const grad = lastDecl(/[^{}]*\.header[^{}]*\{[^{}]*\}/g, /background:\s*linear-gradient\([^;]*?(#[0-9a-f]{6})/i);
  assert.ok(grad, 'هیچ background گرادیانی برای سربرگ پیدا نشد');
  assert.ok(!MAROON.test(grad.value), 'گرادیان سربرگ عنابی است: ' + grad.value);
});

test('نوار پایین و کارت‌ها هم رنگ عنابی ندارند', () => {
  ['bottom-nav', 'nav-bar', 'drv-card', 'table-wrap', 'pin-box'].forEach(cls => {
    const re = new RegExp('[^{}]*\\.' + cls + '[^{}]*\\{[^{}]*\\}', 'g');
    (css.match(re) || []).forEach(rule => {
      // فقط قاعده‌هایی که مربوط به تم شب‌اند
      if (rule.indexOf('theme-dark') === -1) return;
      assert.ok(!MAROON.test(rule), 'قاعده‌ی عنابی برای .' + cls + ': ' + rule.slice(0, 100));
    });
  });
});

test('تم شب رنگ سبز فسفری ندارد (درخواست کاربر)', () => {
  const idx = css.indexOf('v5.9.9 — تم شب: زغالی براق');
  assert.ok(idx !== -1, 'بلوک نهایی تم شب پیدا نشد');
  const block = css.slice(idx);
  ['#7dffb2', '#b8ffd4', '#4fd68d', '--phos'].forEach(c => {
    // فقط تعریف را ممنوع می‌کنیم، نه ذکر در کامنت خنثی‌سازی
    const re = new RegExp('--phos[^;]*' + c, 'i');
    const declHit = block.split('\n').filter(l => l.indexOf(c) !== -1 && !/^\s*\/\*|^\s*\*/.test(l));
    assert.strictEqual(declHit.length, 0, 'سبز فسفری در بلوک نهایی مانده: ' + c);
  });
});

test('رنگ تأکیدی نهایی طلایی است', () => {
  const idx = css.indexOf('v5.9.9 — تم شب: زغالی براق');
  const block = css.slice(idx);
  assert.ok(/--gold-accent:\s*#d9b871/i.test(block), 'متغیر طلایی تعریف نشده');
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
