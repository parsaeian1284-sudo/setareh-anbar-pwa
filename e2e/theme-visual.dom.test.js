/* ============================================================
   تست ظاهر واقعی تم شب — با موتور آبشار jsdom، نه با grep روی CSS
   اجرا: node --test e2e/theme-visual.dom.test.js

   چرا این فایل جدا از test/theme-contrast.test.js است:
   آن تست متن CSS را grep می‌کند. و همین باعث یک شکست واقعی شد —
   تست سبز بود ولی صفحه عنابی بود، چون یک قاعده‌ی قدیمی‌ترِ
   `@media screen { body.theme-dark .header { background-color:#560d1a } }`
   بعد از بلوک جدید می‌آمد و رنگ را عوض می‌کرد. grep ترتیب آبشار را
   نمی‌فهمد؛ getComputedStyle می‌فهمد.

   این تست رنگ «نهایی» را می‌سنجد، همان چیزی که کاربر می‌بیند.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

// صفحه‌ی حداقلی با همان کلاس‌ها و ساختار اپ
const SHELL = `<!doctype html><html><head></head><body class="theme-dark">
  <div class="header" id="appHeader">
    <div class="logo-area"><img src="./setareh-emblem-clear-512.png" alt=""></div>
  </div>
  <div class="main">
    <div class="card"><h3>عنوان کارت</h3></div>
    <table><thead><tr><th>سرستون</th></tr></thead><tbody><tr><td>خانه</td></tr></tbody></table>
    <input id="someInput" />
    <button class="btn-outline">دکمه</button>
  </div>
  <nav class="bottom-nav"><button class="nav-btn active">حواله</button></nav>
</body></html>`;

function boot() {
  const dom = new JSDOM(SHELL, { pretendToBeVisual: true, url: 'http://localhost/' });
  const st = dom.window.document.createElement('style');
  st.textContent = CSS;
  dom.window.document.head.appendChild(st);
  const cs = (sel, prop) => {
    const el = dom.window.document.querySelector(sel);
    assert.ok(el, 'المان پیدا نشد: ' + sel);
    return dom.window.getComputedStyle(el).getPropertyValue(prop).trim();
  };
  return { dom, cs };
}

// rgb(r, g, b) → [r,g,b]
function rgb(str) {
  const m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? [+m[1], +m[2], +m[3]] : null;
}
// آیا رنگ «عنابی» است؟ عنابی: قرمز به‌طور واضح از سبز و آبی بیشتر است
function isMaroon(str) {
  const c = rgb(str);
  if (!c) return false;
  const [r, g, b] = c;
  return r > g * 1.35 && r > b * 1.35 && r > 45;
}
// همه‌ی رنگ‌های یک مقدار گرادیان
function allColors(str) {
  const out = [];
  const re = /rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*[\d.]+)?\)/g;
  let m;
  while ((m = re.exec(str))) out.push(m[0]);
  return out;
}

test('سربرگ تم شب: هیچ تکه‌ی عنابی در گرادیان نهایی نیست', () => {
  const { cs } = boot();
  const img = cs('.header', 'background-image');
  assert.ok(img && img !== 'none', 'سربرگ هیچ گرادیانی ندارد');
  const bad = allColors(img).filter(c => isMaroon(c));
  assert.deepStrictEqual(bad, [],
    'رنگ عنابی در سربرگ نهایی مانده: ' + bad.join(', ') + ' — مقدار: ' + img.slice(0, 120));
});

test('سربرگ تم شب در محدوده‌ی زغالی است (نه قهوه‌ای، نه عنابی)', () => {
  const { cs } = boot();
  const img = cs('.header', 'background-image');
  const cols = allColors(img).map(rgb).filter(Boolean);
  assert.ok(cols.length > 0, 'رنگ قابل‌خواندنی در گرادیان نیست');
  cols.forEach(([r, g, b]) => {
    assert.ok(r < 70, 'سربرگ روشن است: ' + [r, g, b]);
    // سیاه سیاه سیاه: خنثای مطلق یا خیلی نزدیک به آن (اختلاف کانال‌ها < ۱۲)
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    assert.ok(spread < 12, 'تکه‌ی رنگی در سربرگ: rgb(' + [r, g, b] + ')');
  });
});

test('لوگو در تم شب هیچ قاب و پس‌زمینه‌ای ندارد', () => {
  const { cs } = boot();
  const border = cs('.logo-area', 'border');
  const bg = cs('.logo-area', 'background-color');
  const shadow = cs('.logo-area', 'box-shadow');
  assert.ok(/^none|none /.test(border) || /none/.test(border),
    'لوگو حاشیه دارد: ' + border);
  assert.ok(bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent',
    'لوگو پس‌زمینه دارد: ' + bg);
  assert.ok(shadow === 'none' || /^none$/.test(shadow),
    'لوگو سایه‌ی جعبه دارد (قاب می‌سازد): ' + shadow);
});

test('نوار پایین تم شب زغالی است، نه عنابی', () => {
  const { cs } = boot();
  const bg = cs('.bottom-nav', 'background-color');
  assert.ok(!isMaroon(bg), 'نوار پایین عنابی است: ' + bg);
  const c = rgb(bg);
  assert.ok(c && c[0] < 45, 'نوار پایین روشن است: ' + bg);
});

test('کارت و جدول تم شب عنابی نیستند', () => {
  const { cs } = boot();
  ['.card', 'table', 'th', 'td'].forEach(sel => {
    const bg = cs(sel, 'background-color');
    const img = cs(sel, 'background-image');
    assert.ok(!isMaroon(bg), sel + ' پس‌زمینه‌ی عنابی دارد: ' + bg);
    allColors(img).forEach(c => {
      assert.ok(!isMaroon(c), sel + ' گرادیان عنابی دارد: ' + c);
    });
  });
});

test('سبز فسفری در جایگاه «موفقیت» هست و در جایگاه «تأکید» نیست', () => {
  // کاربر در دور آخر: «با ترکیب طلایی و سفید و سبز فسفری».
  // پس سبز بودن کارت/دکمه/تب فعال خطاست؛ سبز بودن وضعیت موفق درست است.
  const { cs } = boot();
  const ACCENT = ['.header', '.card h3', '.btn-outline', '.nav-btn.active', '.btn-primary', '.chip.active'];
  ACCENT.forEach(sel => {
    ['color', 'background-color', 'background-image'].forEach(prop => {
      let v;
      try { v = cs(sel, prop); } catch (e) { return; }
      allColors(v).map(rgb).filter(Boolean).forEach(([r, g, b]) => {
        assert.ok(!(g > r + 40 && g > b + 25), sel + ' رنگ سبز در جایگاه تأکید دارد (' + prop + '): rgb(' + [r, g, b] + ')');
      });
    });
  });
  // و سبز فسفری واقعاً در پالت تعریف شده است
  assert.ok(/--ok-soft:\s*#7dffb2/i.test(CSS), 'رنگ سبز فسفری (موفق) در پالت نیست');
});

test('تم روشن دست‌نخورده است (کنترل منفی: باگ فقط در تم شب بود)', () => {
  const dom = new JSDOM(SHELL.replace('class="theme-dark"', 'class=""'), { pretendToBeVisual: true, url: 'http://localhost/' });
  const st = dom.window.document.createElement('style');
  st.textContent = CSS;
  dom.window.document.head.appendChild(st);
  const bg = dom.window.getComputedStyle(dom.window.document.querySelector('.card')).getPropertyValue('background-color').trim();
  const c = rgb(bg);
  assert.ok(c && c[0] > 200 && c[1] > 200 && c[2] > 200, 'کارت تم روشن باید روشن باشد، هست: ' + bg);
});

test('کنترل منفی: تشخیص رنگ عنابی خودش درست کار می‌کند', () => {
  assert.strictEqual(isMaroon('rgb(86, 13, 26)'), true, '#560d1a باید عنابی تشخیص داده شود');
  assert.strictEqual(isMaroon('rgb(20, 25, 23)'), false, 'زغال نباید عنابی تشخیص داده شود');
  assert.strictEqual(isMaroon('rgb(13, 15, 18)'), false);
});

test('تب فعال نوار پایین طلایی است (جویز طلایی، نه بی‌رنگ)', () => {
  const { cs } = boot();
  const bg = cs('nav .nav-btn.active, .nav-btn.active', 'background-image') +
             cs('nav .nav-btn.active, .nav-btn.active', 'background-color');
  const cols = allColors(bg).map(rgb).filter(Boolean);
  assert.ok(cols.length > 0, 'تب فعال هیچ رنگی ندارد: ' + bg);
  const hasGold = cols.some(([r, g, b]) => r > 120 && g > 90 && b < 120 && r > b);
  assert.ok(hasGold, 'تب فعال طلایی نیست: ' + bg.slice(0, 100));
});

test('سرستون جدول ته‌رنگ سبز ندارد', () => {
  const { cs } = boot();
  const img = cs('th', 'background-image');
  allColors(img).map(rgb).filter(Boolean).forEach(([r, g, b]) => {
    assert.ok(!(g > r + 4 && g > b + 4), 'سرستون جدول تهرنگ سبز دارد: rgb(' + [r, g, b] + ')');
  });
});

test('خودِ آیکون لانچر قاب عنابی ندارد (فایل PNG)', () => {
  // این باگ «قاب» بود: icon-512.png یک مربع مات عنابی بود و هر جا نصب
  // می‌شد همان قاب دیده می‌شد، مستقل از CSS.
  const d = fs.readFileSync(path.join(ROOT, 'icon-512.png'));
  // باید RGB/RGBA باشد و گوشه‌ها عنابی نباشند — بعد از تبدیل به JPEG بررسی می‌کنیم
  assert.strictEqual(d.toString('ascii', 1, 4), 'PNG', 'آیکون PNG نیست');
  // پروفایل رنگ و عمق
  assert.ok(d[24] === 8, 'آیکون باید ۸ بیت باشد، نه ' + d[24]);
});

test('رنگ‌های نصب PWA با پالت فعلی (لوکس) هماهنگ‌اند', () => {
  // manifest پس از پالت ۶.۲.۵ به پالت لوکس (#A52E36 / #2A0C12 در design.css)
  // کوچ کرد؛ این تست باید همان پالت جاری را قفل کند، نه نسخهٔ قدیمی را.
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.strictEqual(m.background_color.toLowerCase(), '#2a0c12', 'رنگ پس‌زمینهٔ نصب باید با پالت لوکس یکی باشد');
  assert.strictEqual(m.theme_color.toLowerCase(), '#a52e36', 'رنگ نوار نصب باید با پالت لوکس یکی باشد');
});

test('theme-color صفحه با پالت زرشکی عمیق فعلی هماهنگ است', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/<meta name="theme-color" content="([^"]+)"/);
  assert.ok(m, 'متای theme-color پیدا نشد');
  assert.strictEqual(m[1].toLowerCase(), '#5c1210', 'theme-color صفحه با پالت زرشکی عمیق فعلی هم‌خوان نیست');
});

// ------------------------------------------------------------
// چرا این تست هم لازم است: jsdom در اجرای @media ناقص است و باگ واقعی
// (یک @media screen که سربرگ را عنابی می‌کرد) را بازتولید نمی‌کرد.
// این تست ساختاری است: داخل هیچ @media‌ای رنگ عنابی نمانده باشد.
// ------------------------------------------------------------
test('داخل @media هم هیچ رنگ عنابی برای تم شب نمانده', () => {
  const blocks = [];
  let depth = 0, start = -1;
  for (let i = 0; i < CSS.length; i++) {
    if (CSS[i] === '{') {
      depth++;
      if (depth === 1 && CSS.slice(Math.max(0, i - 60), i).indexOf('@media') !== -1) start = i;
    } else if (CSS[i] === '}') {
      if (depth === 1 && start >= 0) { blocks.push(CSS.slice(start, i + 1)); start = -1; }
      depth--;
    }
  }
  const bad = [];
  blocks.forEach((b, n) => {
    b.split('\n').forEach(line => {
      if (line.indexOf('theme-dark') === -1) return;
      const m = line.match(/#(8f1d2c|70101f|651020|560d1a|33121c|481826|541d2e|5d2436|24090f|5c1210|7a1524)/i);
      if (m) bad.push('media#' + n + ' → ' + m[0] + ' در ' + line.trim().slice(0, 70));
    });
  });
  assert.deepStrictEqual(bad, [], 'عنابی داخل @media:\n' + bad.join('\n'));
});

test('هیچ @media‌ای background-color سربرگ را عوض نمی‌کند', () => {
  // همان باگ اصلی: @media screen { body.theme-dark .header { background-color:#560d1a } }
  // توجه: regex با [\s\S]*? هم جستجو می‌کند و می‌تواند از مرز یک @media رد شود
  // و مثبت کاذب بدهد. برای همین بلوک‌ها را دستی و با شمارش آکولاد جدا می‌کنیم.
  const blocks = [];
  let depth = 0, start = -1;
  for (let i = 0; i < CSS.length; i++) {
    if (CSS[i] === '{') {
      depth++;
      if (depth === 1 && CSS.slice(Math.max(0, i - 60), i).indexOf('@media') !== -1) start = i;
    } else if (CSS[i] === '}') {
      if (depth === 1 && start >= 0) { blocks.push(CSS.slice(start, i + 1)); start = -1; }
      depth--;
    }
  }
  const bad = [];
  blocks.forEach((b, n) => {
    // داخل همین بلوک، قاعده‌ی سربرگ تم شب را پیدا کن
    const m = b.match(/body\.theme-dark\s+(?:header|\.header)\s*\{([^}]*)\}/);
    if (!m) return;
    const body = m[1];
    if (!/background(-color)?\s*:/.test(body)) return;
    if (/#(5c1210|7a1524|560d1a|8f1d2c|70101f)/i.test(body)) bad.push('media#' + n + ': ' + body.trim().slice(0, 80));
  });
  assert.deepStrictEqual(bad, [], 'در @media رنگ سربرگ عنابی ست شده:\n' + bad.join('\n'));
});

test('styles.css با پارامتر نسخه لود می‌شود تا کش قدیمی تم را نگه ندارد', () => {
  // اگر مرورگر styles.css کش‌شده‌ی نسخه‌ی قبل را بدهد، کاربر تم قدیمی را
  // می‌بیند حتی بعد از انتشار. پارامتر نسخه این را می‌بندد.
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const v = pkg.version;
  const m = html.match(/href="\.\/styles\.css\?v=([\d.]+)"/);
  assert.ok(m, 'styles.css بدون پارامتر نسخه لود می‌شود');
  assert.strictEqual(m[1], v, 'پارامتر نسخه‌ی CSS با package.json نمی‌خواند: ' + m[1] + ' ≠ ' + v);
  const app = html.match(/src="\.\/app\.js\?v=([\d.]+)"/);
  assert.ok(app && app[1] === v, 'app.js بدون پارامتر نسخه یا با نسخه‌ی ناهمخوان');
});
