/* ============================================================
   تست کنتراست تم شب (سیاه سیاه سیاه + طلایی + سفید + سبز فسفری)
   اجرا: node --test test/theme-contrast.test.js

   چرا: «خوشگل» را نمی‌شود تست کرد، ولی «خوانا» را می‌شود.
   کاربر در دور آخر گفت: «زغالی یعنی سیاه سیاه سیاه‌ها» و «با ترکیب
   طلایی و سفید و سبز فسفری» و «هیچ رنگ ناخوانایی تو قلم‌ها و متن‌ها».
   این تست همان سه چیز را می‌سنجد: پالت، خوانایی، و نبود عنابی.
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

// پالت نهایی v6.0.0 — سیاه سیاه سیاه + طلایی + سفید + سبز فسفری
const CHAR_0 = '#050505';
const CHAR_1 = '#0a0a0a';
const CHAR_2 = '#111111';
const GOLD = '#d8b25e';
const GOLD_SOFT = '#f3dfa6';
const GOLD_DIM = '#a5842f';
const OK = '#00e676';
const OK_SOFT = '#7dffb2';
const WHITE = '#ffffff';

const PAIRS = [
  ['متن اصلی روی سیاه', WHITE, CHAR_0, 4.5],
  ['متن کارت', '#e9edf2', CHAR_2, 4.5],
  ['متن روی سیاه براق', '#e9edf2', '#0b0b0b', 4.5],
  ['سربرگ سفید', WHITE, '#0d0d0d', 4.5],
  ['سرستون جدول طلایی', GOLD_SOFT, '#141414', 4.5],
  ['طلایی روی سیاه', GOLD, CHAR_0, 4.5],
  ['طلایی روی کارت', GOLD, CHAR_2, 4.5],
  ['متنی که کم‌رنگ دیده می‌شود', '#b9c3cf', CHAR_0, 4.5],
  ['متن دکمه روی طلایی', '#0a0a0a', GOLD_SOFT, 4.5],
  ['متن روی طلایی تیره', '#0a0a0a', GOLD, 4.5],
  ['هشدار روی کادر هشدار', '#ffd166', '#1a1500', 4.5],
  ['خطا روی کادر خطا', '#ffb3b3', '#3a0d0d', 4.5],
  ['خطا روی کارت', '#ff6b6b', CHAR_2, 4.5],
  ['سبز فسفری روی سیاه', OK_SOFT, CHAR_0, 4.5],
  ['سبز فسفری روی کارت', OK_SOFT, CHAR_2, 4.5],
  ['راهنمای ورودی (placeholder)', '#8f8f8f', '#0f0f0f', 4.5],
  ['تم روز: طلایی روی سفید', '#8a6410', WHITE, 4.5],
  ['تم روز: متن روی سفید', '#111111', WHITE, 4.5],
  ['تم روز: کم‌رنگ روی سفید', '#5a5a5a', WHITE, 4.5]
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

// عنابی: قرمز که سبز و آبی‌اش پایین است و در فام رنگ قرمز-بنفش می‌نشیند.
// عنبری/طلایی (#8a6410 در تم روز) عمداً مستثنی است — آن طلایی تیره است،
// نه عنابی؛ تفاوتش این است که آبی‌اش از سبز بیشتر نیست و فامش زیر ۳۰ است.
function isMaroonHex(h) {
  const s = h.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));
  if (Math.max(r, g, b) - Math.min(r, g, b) < 18) return false;
  if (!(r > g + 18 && r > b + 18)) return false;
  // عنابی: فام قرمز-بنفش، یعنی آبی‌اش از سبز بیشتر است.
  // قرمز خطا (#b3261e: b=30 < g=38) عنابی نیست و عمداً مستثنی است؛
  // عنبری/طلایی تیره هم آبی‌اش کمتر از سبز است.
  return b > g + 2;
}

test('هیچ رنگ عنابی در هیچ‌جای CSS نمانده (کل فایل، بدون کامنت‌ها)', () => {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');   // کامنت‌ها حذف
  const bad = [];
  (stripped.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).forEach(h => {
    if (isMaroonHex(h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h)) bad.push(h);
  });
  assert.deepStrictEqual([...new Set(bad)], [], 'رنگ عنابی در CSS مانده: ' + [...new Set(bad)].join(', '));
});

test('کنترل منفی: تشخیص عنابی، عنبری را عنابی نمی‌بیند', () => {
  assert.strictEqual(isMaroonHex('#8f1d2c'), true, '#8f1d2c باید عنابی باشد');
  assert.strictEqual(isMaroonHex('#560d1a'), true, '#560d1a باید عنابی باشد');
  assert.strictEqual(isMaroonHex('#8a6410'), false, 'طلایی تیره‌ی تم روز عنابی نیست');
  assert.strictEqual(isMaroonHex('#b3261e'), false, 'قرمز خطای خوانا نباید عنابی شمرده شود');
  assert.strictEqual(isMaroonHex('#7a1524'), true, '#7a1524 باید عنابی باشد');
  assert.strictEqual(isMaroonHex('#d8b25e'), false, 'طلایی روشن عنابی نیست');
  assert.strictEqual(isMaroonHex('#050505'), false, 'سیاه خنثی عنابی نیست');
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

test('سبز فسفری برگشته — اما فقط برای موفقیت، نه به‌عنوان رنگ تأکیدی', () => {
  // کاربر در دور آخر گفت «با ترکیب طلایی و سفید و سبز فسفری».
  // پس وجود سبز فسفری خطا نیست؛ خطا این است که سبز جای طلایی بنشیند.
  const idx = css.indexOf('v6.0.0 — تم شب نهایی');
  assert.ok(idx !== -1, 'بلوک نهایی v6.0.0 پیدا نشد');
  const block = css.slice(idx);
  assert.ok(/#7dffb2/i.test(block), 'سبز فسفری (رنگ موفق) در بلوک نهایی نیست');
  // دکمه‌ی اصلی و تب فعال باید طلایی باشند، نه سبز
  const primary = block.match(/\.btn-primary[^{]*\{[^}]*\}/);
  assert.ok(primary, 'قاعده‌ی دکمه‌ی اصلی پیدا نشد');
  assert.ok(/#f3dfa6|#d8b25e/i.test(primary[0]), 'دکمه‌ی اصلی طلایی نیست: ' + primary[0].slice(0, 80));
  assert.ok(!/#7dffb2|#00e676/i.test(primary[0]), 'دکمه‌ی اصلی سبز شده — سبز فقط برای موفقیت است');
});

test('رنگ تأکیدی نهایی طلایی است', () => {
  const idx = css.indexOf('v6.0.0 — تم شب نهایی');
  const block = css.slice(idx);
  assert.ok(/--gold-accent:\s*#d8b25e/i.test(block), 'متغیر طلایی در بلوک نهایی تعریف نشده');
  assert.ok(/--char-0:\s*#050505/i.test(block), 'سیاه سیاه سیاه تعریف نشده');
});

test('لوگو قاب و پس‌زمینه ندارد (در بلوک نهایی)', () => {
  const idx = css.indexOf('v6.0.0 — تم شب نهایی');
  assert.ok(idx !== -1, 'بلوک نهایی v6.0.0 پیدا نشد');
  const block = css.slice(idx, idx + 6000);
  assert.ok(/\.logo-area[\s\S]{0,120}?background:\s*transparent/.test(block),
    'پس‌زمینهٔ لوگو شفاف نشده');
  assert.ok(/\.logo-area[\s\S]{0,160}?border:\s*0 none transparent/.test(block),
    'حاشیهٔ لوگو حذف نشده');
});

// کنترل منفی: نسبت کنتراست باید واقعاً تفاوت کند
test('کنترل منفی: سفید روی سفید کنتراست ۱ است، سفید روی سیاه بالا', () => {
  assert.strictEqual(+contrast('#ffffff', '#ffffff').toFixed(2), 1);
  assert.ok(contrast('#ffffff', '#000000') > 20);
});

test('کنترل منفی: بررسی عنابی، سرخابی را عنابی نمی‌بیند', () => {
  // #ff00ff سرخابی است: آبی‌اش کم نیست، پس از فیلتر «رنگ سطح عنابی» رد می‌شود
  assert.strictEqual(isMaroonHex('#ff00ff'), false, 'سرخابی نباید عنابی تشخیص داده شود');
  assert.strictEqual(isMaroonHex('#ff00ff'.replace('ff00ff', 'a83048')), true);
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

/* v6.9.44 — منظومه ستاره و خوانایی تم شب/روز (design.css) */
const designCss = fs.readFileSync(path.join(ROOT, 'design.css'), 'utf8');
const addonsJs = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');

test('v6.9.44 کنتراست متن اصلی شب و روز حداقل 4.5 است (بدون مشکی روی قرمز)', () => {
  const pairs = [
    // شب: متن/کم‌رنگ/طلایی روی سطح زرشکی تیره، جدول، فرم، دکمه، ناوبری
    ['#FFF6E8', '#2E1219'], ['#EAD3B4', '#2E1219'], ['#F2C57D', '#2E1219'],
    ['#FFF3DC', '#5C1210'], ['#FFF6E8', '#1E0A10'], ['#E4CDB4', '#1E0A10'],
    ['#FFF7E6', '#A92336'], ['#FFB4A8', '#2E1219'], ['#FFD089', '#2E1219'],
    ['#7DFFB2', '#2E1219'], ['#2A0E12', '#F2C57D'], ['#D8BFA6', '#2E1219'],
    // روز: متن/کم‌رنگ/عنوان روی کرم، فرم
    ['#33201A', '#FFFDF8'], ['#5F4636', '#FFFDF8'], ['#7A1626', '#FFFDF8'],
    ['#241310', '#FFFFFF'], ['#6B4F3E', '#FFFFFF'], ['#7A1626', '#FAF3E7'],
    // ستاره‌ها: نام کرم روی روشن‌ترین سر گرادیان هر بخش
    ['#FFF7E6', '#8F1D2C'], ['#FFF7E6', '#8A5A14'], ['#FFF7E6', '#0B6B5C'],
    ['#FFF7E6', '#6E2748'], ['#FFF7E6', '#4C2F7A'],
    // مرکز: نام زرشکی روی خورشید طلایی؛ سبک‌های تنظیمات
    ['#64101E', '#F2C57D'], ['#64101E', '#D99A3D'], ['#64101E', '#FFE9B8'], ['#2A0E12', '#E3C88F'],
    ['#64101E', '#F7EBDD'], ['#FFF7E6', '#4A2C5A'],
  ];
  for (const [fg, bg] of pairs) {
    assert.ok(contrast(fg, bg) >= 4.5, fg + ' روی ' + bg + ' کنتراستش ' + contrast(fg, bg).toFixed(2) + ' است');
    assert.ok(designCss.toLowerCase().includes(fg.toLowerCase()), fg + ' در design.css نیست');
  }
});

test('v6.9.44 کارت‌ها ستاره پنج‌پرند، وسط خورشید با فقط نام ستاره، روی ستاره فقط نام قسمت', () => {
  // کارت هر بخش واقعاً شکل ستاره است (clip-path پنج‌پر)، نه دایره/سیاره/لوزی
  assert.match(designCss, /clip-path:polygon\(50% 0%, 61\.8% 34\.5%, 98% 35\.5%, 68\.5% 57\.5%, 79\.5% 91%/);
  assert.match(designCss, /nh-grid > \.nh-tile,[\s\S]{0,200}border-radius:0 !important;[\s\S]{0,200}clip-path:polygon/);
  // نام قسمت وسط ستاره، محدود و خوانا؛ لمس آسان (جعبه کارت بزرگ می‌ماند)
  assert.match(designCss, /nav\.nh \.nh-t \{[^}]*max-width:64% !important/);
  assert.match(designCss, /nh-grid > \.nh-tile,[\s\S]{0,120}width:130px !important; height:130px !important/);
  // وسط خورشید طلایی دایره‌ای با پرتو؛ فقط نام «ستاره»، بدون خلاصه/عدد/نشان اضافه
  assert.match(designCss, /galaxy-center \{[^}]*border-radius:50% !important;[\s\S]{0,300}radial-gradient\(circle at 38% 30%, #FFE9B8/);
  assert.match(designCss, /galaxy-center::before \{[\s\S]{0,400}repeating-conic-gradient/);
  assert.match(addonsJs, /gc-in"><span class="gc-t">ستاره<\/span><\/span>/);
  assert.doesNotMatch(addonsJs, /class="gc-n"|class="gc-s"|class="gc-star"/);
  // روی ستاره فقط نام قسمت: آیکون/زیرنویس/بج پنهان‌اند
  assert.match(designCss, /galaxy-home[^\n]*\.nh-sub,[\s\S]{0,300}display:none/);
  // تنظیمات عوض‌کردن ستاره‌ها: سبک/رنگ، اندازه، چرخش، ذخیره روی دستگاه
  assert.match(addonsJs, /⭐ ستاره‌های منظومه ستاره/);
  assert.match(addonsJs, /سبک و رنگ ستاره‌ها/);
  assert.match(addonsJs, /اندازه ستاره‌ها/);
  assert.match(designCss, /galaxy-style-gold/);
  assert.match(designCss, /galaxy-style-cream/);
  assert.match(designCss, /galaxy-style-night/);
  assert.match(designCss, /galaxy-size-s/);
  assert.match(designCss, /galaxy-size-l/);
  assert.match(designCss, /galaxy-spin/);
  assert.match(addonsJs, /galaxySettingsCard/);
  assert.match(addonsJs, /setareh_galaxy_prefs/);
  assert.match(designCss, /prefers-reduced-motion: reduce/);
});

test('v6.9.44 ماه گوشه بالا و آسمان مشکی براق پرستاره', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  // دکمه ماه/خورشید در سربرگ، لمس آسان، گوشه بالا و دور از MOBO/بروزرسانی (پایین صفحه)
  assert.match(indexHtml, /id="themeToggle"[^>]*onclick="toggleTheme\(\)"/);
  assert.match(indexHtml, /class="tt-moon"/);
  assert.match(indexHtml, /class="tt-sun"/);
  assert.match(designCss, /\.theme-toggle \{[^}]*position:fixed !important; top:calc\(10px[^}]*right:12px !important/);
  assert.match(designCss, /\.theme-toggle \{[^}]*width:56px !important; height:56px !important/);
  assert.match(designCss, /theme-dark \.theme-toggle \.tt-sun \{ display:none/);
  assert.match(designCss, /not\(\.theme-dark\) \.theme-toggle \.tt-moon \{ display:none/);
  // انتخاب ذخیره می‌شود و وضعیت دکمه با تم هماهنگ است
  assert.match(appJs, /localStorage\.setItem\('themeDark', on \? '1' : '0'\)/);
  assert.match(appJs, /syncThemeToggle_/);
  assert.match(appJs, /aria-pressed/);
  // زمینه شب کاملاً مشکی براق + ستاره‌های کوچک و بزرگ‌تر چشمک‌زن پشت محتوا
  assert.match(designCss, /body\.theme-dark:not\(\.lux-x\)[^{]*\{[^}]*background-color:#000000 !important/);
  assert.match(designCss, /body\.theme-dark::before,\s*\n\s*html body\.theme-dark::after \{[^}]*position:fixed !important;[^}]*z-index:-1 !important; pointer-events:none !important/);
  assert.match(designCss, /body\.theme-dark::before \{[^}]*radial-gradient\(circle, rgba\(255,247,230,\.95\) 0 1px/);
  assert.match(designCss, /body\.theme-dark::after \{[^}]*radial-gradient\(circle, #FFF7E6 0 1\.8px/);
  assert.match(designCss, /@keyframes setarehTwinkle/);
  // روز هم ستاره‌های ملایم طلایی/زرشکی پشت محتوا دارد و متن روز خوانا می‌ماند
  assert.match(designCss, /body:not\(\.theme-dark\)::before \{[^}]*radial-gradient\(circle, rgba\(201,166,94,\.55\) 0 1px/);
  assert.match(designCss, /body:not\(\.theme-dark\)::after \{[^}]*radial-gradient\(circle, rgba\(201,166,94,\.65\) 0 1\.6px/);
  assert.match(designCss, /body:not\(\.theme-dark\)::before,[\s\S]{0,200}position:fixed !important;[\s\S]{0,120}z-index:-1 !important; pointer-events:none !important/);
  assert.match(designCss, /prefers-reduced-motion: reduce\) \{\s*\n\s*html body\.theme-dark::before/);
  // کنتراست روی مشکی خالص و ماه طلایی/خورشید زرشکی حداقل 4.5
  for (const [fg, bg] of [['#FFF6E8', '#000000'], ['#EAD3B4', '#000000'], ['#F2C57D', '#000000'], ['#7A1626', '#F7EBDD'], ['#33201A', '#FAF3E7']]) {
    assert.ok(contrast(fg, bg) >= 4.5, fg + ' روی ' + bg + ' کنتراستش ' + contrast(fg, bg).toFixed(2) + ' است');
  }
});
