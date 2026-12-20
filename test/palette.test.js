const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const css = read('palette.css');

function luminance(hex) {
  const channels = hex.match(/../g).map(v => parseInt(v, 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test('پالت مشترک در هر دو تم کنتراست مناسبی دارد', () => {
  for (const [fg, bg] of [['f2f7f5', '0c1010'], ['39f3a5', '0c1010'],
    ['07130d', '39f3a5'], ['392a1b', 'fffdf6'], ['78500b', 'fffdf6'], ['ffffff', '78500b']]) {
    assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg}`);
  }
});

test('پالت در لایهٔ مقدم برای نمایشگر است و در کش آفلاین قرار می‌گیرد', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('@layer palette, ds;') < html.indexOf('./design.css'));
  assert.ok(html.includes('./palette.css?v=2'));
  assert.match(css, /@layer palette\s*\{\s*@media screen/);
  assert.match(read('sw.js'), /['"]\.\/palette\.css['"]/);
  assert.match(css, /body\.theme-dark #planetHome \.planet-card/);
  assert.match(css, /body:not\(\.theme-dark\) \.tab-content \.card/);
});

test('پیش‌فرض بخش‌های تم شب به رنگ عنابی قدیمی بازنمی‌گردد', () => {
  const app = read('app.js');
  const line = app.match(/const TP_DEFS_DARK = \{[^\n]+/)[0];
  assert.doesNotMatch(line, /#(?:481826|451622|2b0b14|33121c)/i);
  assert.match(line, /#0c1010/);
});


test('وضعیت‌های حواله و سربرگ گزارش با داده هم خوانا می‌مانند', () => {
  for (const [fg, bg] of [['06472d', 'd1fae5'], ['624000', 'fef3c7'], ['5a4007', 'fbf0d2'], ['071b10', '16a34a'], ['ffffff', 'dc2626'], ['3d2e00', 'f7c948']]) {
    assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg}`);
  }
  assert.match(css, /#waybillsList \.badge-pending/);
  assert.match(css, /#dailyTableWrap \.dband\[style\*=/);
  assert.match(css, /#incomingsList,#incEditList/);
});
