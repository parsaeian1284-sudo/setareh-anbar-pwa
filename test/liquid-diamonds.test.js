/* v6.9.52 — لوزی‌های مایع صفحه اول: تمیز و یکدست، چرخش ملایم و نشستن سر جا */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const theme = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
const addons = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');
const block = theme.slice(theme.lastIndexOf('v6.9.52 — لوزی‌های مایع'), theme.indexOf('رسید حواله همیشه کاغذ سفید'));

test('v6.9.52 صفحه اول یکدست و تمیز است؛ فقط صفحه اول', () => {
  assert.ok(block.includes('.px-layer'), 'لایه‌های پارالاکس صفحه اول پنهان‌اند');
  assert.ok(block.includes('background:var(--bg) !important; background-image:none !important;'),
    'پس‌زمینه صفحه اول یکدست است');
  assert.ok(block.includes('background:var(--black-gloss) !important; background-image:none !important;'),
    'بدنه لوزی رنگ یکدست مشکی براق است');
  assert.ok(block.includes('filter:none !important;'), 'سایه/هاله سنگین لوزی حذف است');
  assert.ok(block.includes('حلقه‌های کهکشان کامل حذف‌اند'), 'حلقه‌های صفحه اول حذف‌اند');
  assert.ok(block.includes('nav.nh::before,\n  html body.galaxy-home:not(.not-home):not(.inv-open) nav.nh::after,\n  html body.galaxy-home:not(.not-home):not(.inv-open) nav.nh .nh-grid::before {\n    display:none !important; content:none !important; animation:none !important;'),
    'هر سه حلقه متقاطع پنهان و بی‌حرکت‌اند');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), 'رنگ خام تازه‌ای بیرون از توکن‌ها نیست');
});

test('v6.9.52 مجموعه یک چرخش ملایم می‌کند و دقیق سر جایش می‌ایستد', () => {
  assert.ok(block.includes('@keyframes orbitSettle'));
  assert.ok(block.includes('0%   { --orbit-angle:-20deg; }'));
  assert.ok(block.includes('100% { --orbit-angle:0deg; }'), 'پایان چرخش دقیقاً جای اول است');
  assert.ok(block.includes('orbitSettle 2.9s'), 'چرخش یک‌باره و ملایم است، نه دائمی');
  assert.ok(block.includes('rotate(45deg)'), 'لوزی ۴۵ درجه چرخیده است');
  assert.ok(block.includes('rotate(-45deg) translateY(15px)'), 'نوشته همیشه راست و خواناست');
});

test('v6.9.52 داخل هر لوزی مایع موج‌دار تکان می‌خورد و آرام می‌شود', () => {
  assert.ok(block.includes('@keyframes liquidSloshSettle'));
  assert.ok(block.includes('@keyframes liquidWave'));
  assert.ok(block.includes('@keyframes liquidSloshSpring'));
  assert.ok(block.includes('--liquid-tilt:-6deg'), 'با لمس، مایع موج برمی‌دارد');
  assert.ok(addons.includes("tile.style.setProperty('--liquid-tilt'"), 'با کشیدن، مایع در جهت کشیدن تکان می‌خورد');
  assert.ok(addons.includes("rotate(45deg)', 'important')"), 'کشیدن روی لوگو لوزی را از شکل نمی‌اندازد');
  assert.ok(addons.includes('لوزی‌های کهکشان ستاره'), 'تنظیمات از لوزی‌ها می‌گوید');
  assert.ok(block.includes('prefers-reduced-motion: reduce'), 'حرکت کمتر سیستم محترم است');
});

test('v6.9.56 لوزی نزدیک‌تر، شیشه‌ای مثل امین و حرکت سبک روی compositor', () => {
  const final = theme.slice(theme.lastIndexOf('v6.9.56 — لوزی نزدیک‌تر'));
  assert.ok(final.length > 1000, 'بلوک v6.9.56 نیست');
  // نزدیک‌تر به مرکز
  assert.ok(final.includes('[data-home-key="map"]   { left:83.5%'), 'لوزی نقشه نزدیک‌تر نشده');
  assert.ok(final.includes('[data-home-key="stock"] { left:16.5%'), 'لوزی موجودی نزدیک‌تر نشده');
  assert.ok(final.includes('[data-home-key="daily"] { left:50% !important; top:13%'), 'لوزی گزارش نزدیک‌تر نشده');
  // عمق شیشه‌ای مثل امین، بدون backdrop-filter سنگین
  assert.ok(final.includes('radial-gradient(ellipse 62% 34% at 30% 8%'), 'برق شیشه‌ای امین نیست');
  assert.ok(final.includes('inset 0 -14px 22px'), 'عمق داخلی لوزی نیست');
  assert.ok(!/backdrop-filter\s*:/.test(final), 'backdrop-filter سنگین برگشته است');
  // حرکت سبک: translate/scale به‌جای متغیر سفارشی و border-radius
  assert.ok(final.includes('@keyframes liquidFloatGlass'));
  assert.ok(final.includes('translate:0 -5px; scale:1.004 .996'));
  assert.ok(final.includes('@keyframes liquidWaveGlass'));
  assert.ok(!/@keyframes liquidWaveGlass \{[^}]*border-radius/.test(final), 'موج هنوز border-radius را تکان می‌دهد');
  assert.ok(final.includes('animation:liquidFloatGlass'), 'شناور سبک فعال نیست');
  // اسپلش ستاره روی مشکی و MFS زنده
  assert.ok(final.includes('.brand-splash'), 'اسپلش مشکی نیست');
  assert.ok(final.includes('background:var(--overlay)'), 'زمینه اسپلش مشکی خالص نیست');
  assert.ok(addons.includes("const logo = 'setareh-emblem-clear-512.png'"), 'لوگوی اسپلش ستاره نیست');
  assert.ok(final.includes('saturate(1.3)'), 'MFS زنده نیست');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(final), 'رنگ خام تازه‌ای بیرون از توکن‌ها نیست');
});
