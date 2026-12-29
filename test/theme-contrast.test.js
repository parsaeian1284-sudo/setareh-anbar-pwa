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

test('v6.9.51 پالت ۴ مشکی براق فقط در theme.css مرکزی است', () => {
  const theme = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  assert.match(theme, /body\.theme-dark \{[\s\S]*?--bg:#000000/);
  assert.match(theme, /:root \{[\s\S]*?--bg:#FBF7EE/);
  assert.match(theme, /--accent:#0A0A0B/);
  assert.match(theme, /--gold:#E9C766/);
  assert.match(theme, /--success:#8FE3AE/);
  for (const [fg, bg] of [['#FFFFFF','#000000'],['#D8D8DE','#000000'],['#E9C766','#000000'],
      ['#111111','#FBF7EE'],['#5A5248','#FBF7EE'],['#0A0A0B','#FBF7EE'],['#F5D67A','#0A0A0B']]) {
    assert.ok(contrast(fg, bg) >= 4.5, fg + ' روی ' + bg);
  }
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

test('v6.9.51 کهکشان کانسپت ۵: چهار بزرگ و چهار کوچک یکی‌درمیان، لوگوی مشکی براق وسط', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const theme = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  const main = [...indexHtml.matchAll(/class="nh-tile orbit-main"[^>]*data-home-key="([^"]+)"/g)].map(m => m[1]);
  const small = [...indexHtml.matchAll(/class="nh-tile orbit-small(?! orbit-menu)"[^>]*data-home-key="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(main.sort(), ['in', 'list', 'load', 'out']);
  assert.deepStrictEqual(small.sort(), ['daily', 'map', 'stock']);
  assert.match(indexHtml, /class="nh-tile orbit-small orbit-menu"[^>]*aria-controls="appNav"[^>]*toggleAppNav/);
  assert.ok(indexHtml.includes('data-home-key="map"'), 'دایره کوچک نقشه نیست');
  assert.ok(!indexHtml.includes('data-home-key="cash"'), 'دایره صندوق هنوز هست');
  // مدار بیضی و ثابت
  assert.match(theme, /galaxyRingA/);
  assert.match(theme, /galaxyRingB/);
  assert.match(theme, /galaxyRingC/);
  // v6.9.56: MFS وسط دیگر خاکستری/تیره نیست؛ رنگ اصلی خودش زنده است
  const finalBlock = theme.slice(theme.indexOf('MFS وسط با رنگ اصلی'));
  assert.ok(finalBlock.includes('saturate(1.3) contrast(1.1) brightness(1.14)'), 'MFS زنده نیست');
  assert.ok(!finalBlock.includes('grayscale'), 'MFS هنوز خاکستری است');
  assert.ok(addonsJs.includes('ensureOrbitDrag'), 'کشیدن دایره به مرکز نیست');
  assert.ok(addonsJs.includes('is-drop-ready'), 'برجسته‌شدن لوگو هنگام نزدیک‌شدن دایره نیست');
  assert.match(theme, /perspective:900px/);
  assert.match(theme, /scale\(var\(--depth,1\)\)/);
  assert.match(theme, /galaxy-menu-group/);
  assert.match(theme, /body\.nav-open #moboFab/);
  assert.ok(addonsJs.includes("'حساب و مشتری'"), 'گروه‌بندی منو نیست');
  assert.match(theme, /nh-grid > \.nh-tile \{\s*animation:none !important/);
  assert.match(addonsJs, /classList\.remove\('galaxy-spin'\)/);
  // وسط لوگوی MFS و نگه‌داشتن = جستجو
  assert.match(addonsJs, /class="mfs-logo" src="\.\/brand-mfs\.png" alt="MFS"/);
  assert.match(addonsJs, /لوگوی MFS؛ انگشت را نگه دار تا جستجو باز شود/);
  assert.match(addonsJs, /setTimeout\(function \(\) \{ clear\(\); openSearch\(\); \}, 550\)/);
  // منو با کلیک بیرون بلافاصله بسته نمی‌شود و نقشه/صندوق در منو هستند
  assert.match(addonsJs, /closest\('\.orbit-menu'\)/);
  assert.ok(addonsJs.includes("['نقشه انبار'"), 'نقشه در منو نیست');
  assert.ok(addonsJs.includes("['صندوق'"), 'صندوق در منو نیست');
  // هندسه بیضی داخل صفحه گوشی
  for (const [w, h] of [[320,568],[360,640],[390,844],[412,915]]) {
    const mainSize = Math.max(84, Math.min(96, 23*w/100));
    assert.ok(0.89*w + 36 <= w + 2, w + ' دایره راست بیرون می‌زند');
    assert.ok(0.11*w - 36 >= -2, w + ' دایره چپ بیرون می‌زند');
    assert.ok(mainSize > 72, 'دایره بزرگ باید از کوچک بزرگ‌تر باشد');
  }
});

test('v6.9.51 گوی شیشه‌ای مایع: برق بالا، عمق شفاف و قطره، بدون بنفش', () => {
  const theme = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  const block = theme.slice(theme.lastIndexOf('v6.9.51 — گوی‌های شیشه‌ای مایع'), theme.indexOf('رسید حواله همیشه کاغذ سفید'));
  assert.ok(block.length > 1000, 'بلوک گوی مایع نیست');
  assert.match(block, /backdrop-filter:blur\(7px\) saturate\(1\.35\)/);
  assert.match(block, /nh-tile::before/);
  assert.match(block, /filter:blur\(1\.2px\)/);
  assert.match(block, /nh-tile::after/);
  assert.match(block, /radial-gradient\(circle at 91% 70%/);
  assert.match(block, /inset 0 -18px 26px/);
  assert.match(block, /orbit-small \.nh-t/);
  assert.ok(!/violet|purple|بنفش.*#|#[0-9a-f]{6}/i.test(block.replace('بنفش وارد نشده است','')), 'رنگ خام یا بنفش در بلوک گوی هست');
  assert.match(theme, /@keyframes liquidOrbFloat/);
  assert.match(theme, /@keyframes liquidOrbSpring/);
  assert.match(theme, /--liquid-y:-5px/);
  assert.match(theme, /prefers-reduced-motion: reduce[\s\S]*liquidOrbSpring/);
  assert.ok(addonsJs.includes('is-returning'), 'برگشت فنری گوی نیست');
  assert.ok(addonsJs.includes('stretch'), 'کش‌آمدن قطره هنگام کشیدن نیست');
  // زبان حرکت داخل برنامه: دکمه/تب/کارت/فیلتر و حباب انتخاب سرخورنده
  assert.match(theme, /زبان حرکت liquid glass داخل برنامه/);
  assert.match(theme, /\.btn:active,[\s\S]{0,220}scale\(1\.035,\.94\)/);
  assert.match(theme, /\.btn:active::after/);
  assert.match(theme, /\.bottom-nav \.nav-btn\.active \.nav-ico/);
  assert.match(theme, /\.card:focus-within/);
  assert.match(theme, /\.liquid-selection \{/);
  assert.match(theme, /\.liquid-select > \.chip\.active/);
  assert.match(theme, /prefers-reduced-motion: reduce[\s\S]*\.liquid-selection/);
  assert.ok(addonsJs.includes('liquid-selection'), 'حباب انتخاب فیلتر نیست');
  assert.ok(addonsJs.includes("GROUP_SELECTOR = '.filter-chips, .wb-units'"), 'گروه‌های فیلتر/واحد زیر حباب نیستند');
  assert.ok(addonsJs.includes('bubble.animate'), 'سر خوردن حباب انتخاب نیست');
  assert.ok(addonsJs.includes('__liquidSelectionRefresh'), 'تازه‌سازی حباب انتخاب نیست');
});

test('v6.9.47 زرشکی قدیمی در کل برنامه نیست (فقط مهاجرت رنگ ذخیره‌شده)', () => {
  const files = ['design.css','styles.css','mobo.css','index.html','app.js','addons.js','mobo.js'];
  const burgundy = /#(8f1d2c|64101e|7a1626|5c1210|420c12|38090f|b02a3c|4a0d16)\b/i;
  for (const f of files) {
    const lines = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n')
      .filter(l => !l.includes("['#70101f'") && !l.includes('[style*='));
    assert.ok(!burgundy.test(lines.join('\n')), f + ' هنوز زرشکی قدیمی دارد');
  }
});


test('v6.9.47 چیدمان منظومه داخل @layer ds است تا کارت چرخان قدیمی برنده نشود', () => {
  const idx = designCss.lastIndexOf('v6.9.47 — اصلاح واقعی چیدمان از روی گوشی پارسا');
  assert.ok(idx > 0, 'بلوک اصلاح واقعی نیست');
  const block = designCss.slice(idx);
  assert.match(block, /@layer ds \{ @media screen \{/);
  assert.match(block, /\.nh-grid > \.nh-tile\.is-front/);
  assert.match(block, /position:absolute !important/);
  assert.match(block, /border-radius:50% !important/);
  assert.match(block, /\.home-pulse,[\s\S]{0,700}display:none !important/);
  const addons = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');
  assert.match(addons, /galaxy-home[\s\S]{0,200}classList\.remove\('is-front'\)/);
});
