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
