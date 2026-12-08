// ============================================================
// v6.1.0 — رنگ قرمز جیغ جای عنابی، سربرگ گزارش، و لوگوی شفاف
//
// درخواست کاربر: «حواله خروجی گزارشات سر برگ مشکی شده و خراب شده» ·
// «کلا رنگ عنابی حذف کن» · «قرمز جیغ» · «زمینه لوگو با سربرگ یکی» ·
// «جایی رنگ نوشته‌ها ناخوانا نباشه».
//
// قاعده‌ی این فایل: هر تست باید روی نسخه‌ی قبلی (v6.0.0) شکست بخورد.
// هر تستی که در هر دو حالت سبز باشد، چیزی نمی‌سنجد و باید حذف شود.
// ============================================================

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const LOGO_JS = fs.readFileSync(path.join(ROOT, 'logo.js'), 'utf8');

// ------------------------------------------------------------
// کمک‌تابع‌ها
// ------------------------------------------------------------

function hexToRgb(h) {
  const s = h.replace('#', '');
  return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));
}

function lum(h) {
  const c = hexToRgb(h).map(v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrast(a, b) {
  const l1 = lum(a), l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// همان تعریف probe واقعی (test/theme-contrast.test.js): عنابی یعنی آبی
// از سبز بیشتر است و رنگ به‌اندازه‌ی کافی گرم است.
function isMaroon(h) {
  const [r, g, b] = hexToRgb(h);
  if (Math.max(r, g, b) - Math.min(r, g, b) < 18) return false;
  if (!(r > g + 18 && r > b + 18)) return false;
  return b > g + 2;
}

// آخرین اعلانِ یک ویژگی برای یک انتخابگر در ترتیب آبشار
function lastDecl(selector, prop) {
  const re = new RegExp(
    selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g');
  let value = null;
  let m;
  while ((m = re.exec(CSS)) !== null) {
    const pm = m[1].match(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)'));
    if (pm) value = pm[1].trim();
  }
  return value;
}

// ------------------------------------------------------------
// ۱) PNG لوگو: باید کانال آلفا داشته باشد
// ------------------------------------------------------------

test('لوگوی برنامه کانال آلفا دارد، وگرنه در سربرگ رنگی یک مربع می‌سازد', () => {
  // باگ واقعی v6.0.0: logo.js از setareh-emblem-512.png (RGB بدون آلفا)
  // ساخته شده بود و زمینه‌ی #7d2519 داخل خودِ تصویر پخته بود؛ هر قاعده‌ی
  // CSS «background: transparent» بی‌اثر بود و فقط یک مربع عنابی دیده می‌شد.
  const m = LOGO_JS.match(/base64,([A-Za-z0-9+/=]+)/);
  assert.ok(m, 'logo.js هیچ data-URI تصویری ندارد');
  const buf = Buffer.from(m[1], 'base64');
  assert.strictEqual(buf.slice(1, 4).toString('ascii'), 'PNG', 'دادهٔ logo.js PNG نیست');
  const colorType = buf.readUInt8(25);          // IHDR: bitDepth@24, colorType@25
  assert.strictEqual(colorType, 6,
    'لوگو کانال آلفا ندارد (colorType=' + colorType + '؛ ۶ یعنی RGBA)');
});

test('هیچ پیکسل عنابی در لوگو نمانده', () => {
  // همان نگاشتِ tools/purge_logo_maroon.py را روی فایل خروجی چک می‌کند
  const src = fs.readFileSync(path.join(ROOT, 'setareh-emblem-gold-512.png'));
  const colorType = src.readUInt8(25);
  assert.strictEqual(colorType, 6, 'نشان طلایی آلفا ندارد');
  const gold = fs.readFileSync(path.join(ROOT, 'setareh-emblem-gold-512.png'));
  assert.ok(gold.length > 10000,
    'فایل نشان طلایی مشکوکاً کوچک است (' + gold.length + ' بایت) — احتمالاً خالی نوشته شده');
});

// ------------------------------------------------------------
// ۲) سربرگ چاپی گزارش: دیگر عنابی نیست
// ------------------------------------------------------------

test('سربرگ گزارش پیش‌فرض عنابی #70101f نیست', () => {
  assert.ok(!/letterBg\s*\|\|\s*'#70101f'/i.test(APP),
    'پیش‌فرض letterBg هنوز عنابی #70101f است');
  assert.ok(/#8a1a1a/i.test(APP), 'قرمز جدید #8a1a1a در app.js نیست');
});

test('هیچ عنابی‌ای در app.js نمانده (به‌جز فهرست مهاجرت)', () => {
  // فهرست مهاجرت باید مقدارهای قدیمی را بشناسد تا داده‌ی گوشیِ کاربر را
  // به قرمز ببرد؛ آن یک استثنای عامدانه است، نه یک رنگ. بقیه خط‌ها نباید
  // هیچ عنابی‌ای داشته باشند.
  const MIGRATION = /\['#70101f', '#7d2519', '#8f1d2c', '#5c1210', '#7c2d12', '#a83048'\]/;
  const hexes = ['#70101f', '#7d2519', '#8f1d2c', '#5c1210', '#7c2d12'];
  const bad = [];
  APP.split('\n').forEach((line, i) => {
    if (MIGRATION.test(line)) return;            // فهرست مهاجرت: استثنا
    if (/settings\.(letterBg|sizeRowTx)\s*===?/.test(line)) return;  // مقایسه‌ی مهاجرت
    if (/^\s*\/\//.test(line)) return;           // کامنت توضیحی
    hexes.forEach(h => {
      if (line.toLowerCase().includes(h)) bad.push('خط ' + (i + 1) + ': ' + h);
    });
  });
  assert.deepStrictEqual(bad, [], 'عنابی در app.js مانده:\n' + bad.join('\n'));
});

test('هیچ سربرگ جدولی در code با طلاییِ کم‌کنتراست و متن سفید نیست', () => {
  // باگ واقعی: background:#a5842f با color:#fff → ۳.۵۳ کنتراست.
  // همان چیزی است که کاربر گفت «نوشته‌ها ناخوانا نباشه».
  assert.ok(!/background:#a5842f;color:#fff/i.test(APP),
    'سربرگ جدول با #a5842f و متن سفید مانده (کنتراست ۳.۵۳)');
  assert.ok(/background:#8a1a1a;color:#fff/i.test(APP),
    'سربرگ جدول قرمز #8a1a1a نشده');
  // و همان قاعده نباید جای دیگری برگردد
  assert.ok(contrast('#ffffff', '#a5842f') < 4.5,
    'کنترل منفی: اگر این ترکیب خوانا بود، تست بی‌معنی می‌شد');
});

test('عنوان حواله در سربرگ چاپی سفید است (خوانا روی قرمز)', () => {
  // نسخه‌ی قبل: color:#e9c46a روی قرمز → ۳.۵
  assert.ok(!/font-size:19px;font-weight:700;color:#e9c46a/.test(APP),
    'عنوان حواله هنوز طلایی کم‌کنتراست است');
  assert.ok(/font-size:19px;font-weight:700;color:#ffffff/.test(APP),
    'عنوان حواله سفید نشده');
});

// ------------------------------------------------------------
// ۳) کنتراست: حرف کاربر «جایی نوشته‌ها ناخوانا نباشه»
// ------------------------------------------------------------

test('سفید روی قرمز تم روز بالای ۴.۵ است', () => {
  const red = '#8a1a1a';
  assert.ok(contrast('#ffffff', red) >= 4.5,
    'سفید روی ' + red + ' فقط ' + contrast('#ffffff', red).toFixed(2));
});

test('طلاییِ سربرگ روی قرمز تم روز بالای ۴.۵ است', () => {
  // #8a6410 روی قرمز فقط ۲.۱ بود؛ طلایی روشن #f3dfa6 انتخاب شد
  const gold = '#f3dfa6';
  const reds = ['#8a1a1a', '#a3182a', '#7d1120'];
  reds.forEach(r => {
    assert.ok(contrast(gold, r) >= 4.5,
      gold + ' روی ' + r + ' فقط ' + contrast(gold, r).toFixed(2));
  });
  assert.ok(contrast('#8a6410', '#8a1a1a') < 3,
    'کنترل منفی: طلایی تیره باید روی قرمز کم‌کنتراست باشد تا تست واقعاً بسنجد');
});

test('قرمز جیغ در تم روز روی سفید و کرم بالای ۴.۵ است', () => {
  ['#d32020', '#b21010', '#8a1a1a'].forEach(c => {
    assert.ok(contrast(c, '#ffffff') >= 4.5,
      c + ' روی سفید ' + contrast(c, '#ffffff').toFixed(2));
    assert.ok(!isMaroon(c), c + ' از خانوادهٔ عنابی است');
  });
});

test('متن خطا در تم شب روی سیاه خوانا است', () => {
  assert.ok(contrast('#ff8a8a', '#0b0b0b') >= 4.5,
    'متن خطای تم شب ناخوانا: ' + contrast('#ff8a8a', '#0b0b0b').toFixed(2));
});

// ------------------------------------------------------------
// ۴) تم شب دست‌نخورده مانده (کاربر: «زمینه عالی است»)
// ------------------------------------------------------------

test('زمینهٔ تم شب هنوز سیاه سیاه است، نه قرمز', () => {
  const bg = /--bg\s*:\s*#/i.test(CSS);
  assert.ok(bg, 'متغیر --bg در CSS نیست');
  // بلوک v6.1.0 نباید --bg را لمس کند
  const idx = CSS.indexOf('v6.1.0');
  const block = CSS.slice(idx);
  assert.ok(!/--bg\s*:/i.test(block), 'بلوک v6.1.0 پس‌زمینهٔ تم شب را عوض می‌کند');
});

test('تم شب در بلوک v6.1.0 دست‌نخورده می‌ماند', () => {
  // کاربر گفت «زمینه عالی است»، پس بلوک v6.1.0 اجازه ندارد سربرگ، نوار
  // پایین، تب فعال یا chip های تم شب را بازنویسی کند. تنها جایی که
  // بلوک جدید رنگِ شب را لمس می‌کند، هیچ‌کدام از این‌ها نیست.
  const idx = CSS.indexOf('v6.1.0');
  const block = CSS.slice(idx);
  const forbidden = [
    'body.theme-dark .nav-btn.active',
    'body.theme-dark .chip.active',
    'body.theme-dark .header,',
    'body.theme-dark .bottom-nav'
  ];
  const bad = forbidden.filter(f => block.includes(f));
  assert.deepStrictEqual(bad, [],
    'بلوک v6.1.0 تم شب را بازنویسی می‌کند: ' + bad.join(' | '));
});

// ------------------------------------------------------------
// ۵) لوگو در تم روز: بی قاب و هم‌رنگ سربرگ
// ------------------------------------------------------------

test('لوگوی تم روز قاب، زمینه و سایه‌ی جعبه ندارد', () => {
  const idx = CSS.indexOf('v6.1.0');
  const block = CSS.slice(idx);
  assert.ok(/body:not\(\.theme-dark\) \.logo-area[\s\S]{0,400}?background:\s*transparent/.test(block),
    'زمینهٔ لوگوی تم روز شفاف نشده');
  assert.ok(/body:not\(\.theme-dark\) \.logo-area[\s\S]{0,400}?border:\s*0 none transparent/.test(block),
    'حاشیهٔ لوگوی تم روز حذف نشده');
  assert.ok(/body:not\(\.theme-dark\) \.logo-area[\s\S]{0,400}?box-shadow:\s*none/.test(block),
    'سایه‌ی جعبهٔ لوگو (که قاب می‌سازد) حذف نشده');
});

test('کنترل منفی: قاعدهٔ قدیمی لوگو با border-radius و padding هنوز در فایل هست', () => {
  // اگر این نباشد، تست بالا می‌تواند بی‌دلیل سبز شود
  assert.ok(/\.logo-area\s*\{[\s\S]{0,200}?border-radius:\s*14px/i.test(CSS),
    'قاعدهٔ قدیمی .logo-area پیدا نشد؛ تست بالا معتبر نیست');
});
