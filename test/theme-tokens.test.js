/* v6.9.50 — تست نگهبان رنگ: رنگ خام فقط در theme.css (و متای theme-color
   و manifest که مرورگر مقدار خام می‌خواهد). هر رنگ پراکنده‌ی تازه خطاست. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = ['styles.css', 'design.css', 'mobo.css', 'index.html', 'share.html',
  'viewer.html', 'app.js', 'addons.js', 'mobo.js', 'scanner.js', 'lib/wh-map-core.js'];
const RAW = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g;

test('هیچ رنگ خام پراکنده‌ای بیرون از theme.css نیست', () => {
  const bad = [];
  for (const f of FILES) {
    fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
      if (line.includes('name="theme-color"')) return; // متا مقدار خام می‌خواهد
      // رسید حواله کاغذ سفید/مشکی ثابت است و در رندر PDF متغیر CSS ندارد؛
      // فقط خاکستری‌های کاغذ مجازند، رنگ تم پراکنده همچنان خطاست.
      const PAPER = ['#ffffff', '#111111', '#eeeeee', '#999999', '#666666', '#333333', '#cccccc', '#f5f5f5'];
      const hits = (line.match(RAW) || []).filter(h => !PAPER.includes(h.toLowerCase()));
      if (hits.length) bad.push(f + ':' + (i + 1) + ' ' + hits.join(','));
    });
  }
  assert.deepStrictEqual(bad, [], 'رنگ پراکنده پیدا شد:\n' + bad.slice(0, 20).join('\n'));
});

test('theme.css پالت ۴ و چاپ سفید/مشکی را دارد و در صفحه و کش هست', () => {
  const theme = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  assert.match(theme, /--bg:#000000/);
  assert.match(theme, /--bg:#FBF7EE/);
  assert.match(theme, /@media print \{[\s\S]*?--bg:#FFFFFF/);
  assert.match(theme, /@media print \{[\s\S]*?color:#000000 !important/);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.indexOf('theme.css') > html.indexOf('mobo.css'), 'theme.css باید آخر بیاید');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'./theme.css'"), 'theme.css در پیش‌کش نیست');
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.strictEqual(m.theme_color, '#000000');
  assert.strictEqual(m.background_color, '#FBF7EE');
});
