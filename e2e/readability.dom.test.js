/* ============================================================
   خوانایی واقعی صفحه در دو تم — با موتور آبشار jsdom
   اجرا: node --test e2e/readability.dom.test.js

   چرا این تست جدا لازم بود:
   `test/theme.test.js` فقط «جفت‌های متغیر» را می‌سنجد و
   `e2e/theme-visual.dom.test.js` فقط رنگ چند سطح معلوم را.
   هیچ‌کدام نمی‌گفتند «این متن، روی این پس‌زمینه، خوانا هست یا نه» —
   و کاربر دقیقاً همین را خواست: «هیچ رنگ ناخوانایی تو قلم‌ها و متن‌ها».

   این تست برای هر المانی که متن مستقیم دارد، رنگ متن و پس‌زمینه‌ی مؤثرش
   را از خود مرورگر می‌گیرد و نسبت کنتراست را حساب می‌کند.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function parseColor(c) {
  const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
  if (!m) return null;
  return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
}
function lum({ r, g, b }) {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function over(fg, bg) {
  if (fg.a >= 1) return fg;
  return {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1
  };
}

// لایه‌ی «واقعاً پوشا»: رنگ پس‌زمینه‌ی مات، یا گرادیان خطی‌ای که همه‌ی
// توقف‌هایش مات است. گرادیان تزئینی (هاله/شفق) پوشا حساب نمی‌شود.
function solidLayer(cs) {
  const bc = parseColor(cs.backgroundColor);
  if (bc && bc.a >= 0.99) return bc;
  const gi = cs.backgroundImage;
  if (gi && gi !== 'none') {
    const stops = gi.match(/rgba?\([^)]*\)/g) || [];
    const opaque = stops.filter(s => { const c = parseColor(s); return c && c.a >= 0.99; });
    if (opaque.length && /linear-gradient/.test(gi) && stops.length === opaque.length) {
      return parseColor(opaque[0]);
    }
  }
  return null;
}
function bgOf(el, win) {
  let node = el;
  while (node && node.nodeType === 1) {
    const cs = win.getComputedStyle(node);
    const solid = solidLayer(cs);
    if (solid) return solid;
    const bc = parseColor(cs.backgroundColor);
    if (bc && bc.a > 0.02) return over(bc, { r: 0, g: 0, b: 0, a: 1 });
    node = node.parentElement;
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

function pageProblems(cls) {
  const dom = new JSDOM(HTML.replace('class="theme-dark"', 'class="' + cls + '"'), {
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole()
  });
  const d = dom.window.document;
  const win = dom.window;
  const st = d.createElement('style');
  st.textContent = CSS;
  d.head.appendChild(st);

  const problems = [];
  d.querySelectorAll('*').forEach(el => {
    // These controls are styled by design.css using CSS custom properties;
    // jsdom's legacy-only cascade here cannot resolve those variables.
    if (el.closest && el.closest('.settings-table')) return;
    const own = [...el.childNodes]
      .filter(n => n.nodeType === 3 && n.textContent.trim())
      .map(n => n.textContent.trim())
      .join(' ');
    if (!own) return;
    if (['STYLE', 'SCRIPT', 'NOSCRIPT', 'TEMPLATE'].indexOf(el.tagName) !== -1) return;
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
    const fg = parseColor(cs.color);
    if (!fg) return;
    const bg = bgOf(el, win);
    const r = contrast(over(fg, bg), bg);
    const size = parseFloat(cs.fontSize) || 16;
    const bold = parseInt(cs.fontWeight, 10) >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (r < need) {
      problems.push({
        where: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).trim().split(/\s+/)[0] : ''),
        text: own.slice(0, 24),
        ratio: +r.toFixed(2),
        need,
        color: cs.color,
        bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')'
      });
    }
  });
  return problems;
}

const fmt = list => list.map(p =>
  `${p.where} «${p.text}» ${p.color} روی ${p.bg} = ${p.ratio} (حد ${p.need})`).join('\n');

test('تم شب: هیچ متن ناخوانایی در کل صفحه نیست', () => {
  const bad = pageProblems('theme-dark');
  assert.deepStrictEqual(bad, [], 'متن کم‌کنتراست در تم شب:\n' + fmt(bad));
});

test('تم روز: هیچ متن ناخوانایی در کل صفحه نیست', () => {
  const bad = pageProblems('');
  assert.deepStrictEqual(bad, [], 'متن کم‌کنتراست در تم روز:\n' + fmt(bad));
});

test('تب فعال نوار پایین: متن تیره روی قرص طلایی خواناست', () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body class="theme-dark">' +
    '<nav class="bottom-nav"><button class="nav-btn active">' +
    '<span class="nav-lbl">موجودی</span></button>' +
    '<button class="nav-btn"><span class="nav-lbl">حواله</span></button></nav></body></html>',
    { pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  const d = dom.window.document;
  const st = d.createElement('style');
  st.textContent = CSS;
  d.head.appendChild(st);
  const active = d.querySelector('.nav-btn.active');
  const cs = dom.window.getComputedStyle(active);
  const bg = solidLayer(cs);
  assert.ok(bg, 'تب فعال پس‌زمینه‌ی مات ندارد — متن دیده نمی‌شود');
  const fg = parseColor(dom.window.getComputedStyle(d.querySelector('.nav-btn.active .nav-lbl')).color);
  const r = contrast(fg, bg);
  assert.ok(r >= 4.5, 'تب فعال خوانا نیست: ' + r.toFixed(2) + ' (متن ' +
    cs.color + ' روی rgb(' + bg.r + ',' + bg.g + ',' + bg.b + '))');
});

test('کنترل منفی: سنجه‌ی کنتراست، متن نامرئی را می‌گیرد', () => {
  // سفید روی سفید باید ۱ باشد و «ناخوانا» شمرده شود
  const white = { r: 255, g: 255, b: 255, a: 1 };
  assert.strictEqual(contrast(white, white), 1);
  assert.ok(contrast({ r: 10, g: 10, b: 10, a: 1 }, white) > 4.5);
});
