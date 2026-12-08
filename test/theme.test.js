/* ============================================================
   تست خوانایی رنگ‌ها (کنتراست WCAG) در تم روز و شب
   اجرا: node --test test/theme.test.js
   چهار قاعده‌ای که در بازبینی واقعیِ مرورگر پیدا شد و اینجا قفل می‌شود:
     ۱) هر «جوهر» (ink) باید روی پس‌زمینه‌ی همان تم کنتراست ≥ ۴.۵ داشته باشد.
     ۲) در کد صفحه، متنِ تیره بدون پس‌زمینه‌ی خودش رها نشود (در تم شب ناخوانا می‌شود).
     ۳) در CSS، رنگ ثابتِ تیره بیرون از بلوک تم شب نماند — مگر روی پس‌زمینه‌ی روشن/طلایی.
     ۴) رنگِ متن هیچ‌جا با --brand-red (که رنگ سطح است) تعیین نشود؛ باید --brand-ink باشد.
     ۵) بخش چاپ (کاغذ سفید) از تم تأثیر نگیرد.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const MIN = 4.5;

/* ---------- رنگ ---------- */
function hexToRgb(h) {
  h = String(h).trim().replace(/^#/, '').toLowerCase();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/.test(h)) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
function lum(rgb) {
  const c = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const A = hexToRgb(a), B = hexToRgb(b);
  if (!A || !B) return null;
  const l1 = lum(A), l2 = lum(B);
  return +(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const appjs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const addonsjs = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

/* ---------- متغیرهای هر تم (آخرین تعریف برنده) ---------- */
function themeVars(source, kind) {
  const vars = {};
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = blockRe.exec(source))) {
    const sel = m[1], body = m[2];
    const isDark = /theme-dark/.test(sel) && !/not\([^)]*theme-dark/.test(sel);
    const isLight = /:root/.test(sel) || /body:not\(\.theme-dark\)/.test(sel);
    if (kind === 'dark' ? !isDark : !isLight) continue;
    const re = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})/g;
    let v;
    while ((v = re.exec(body))) vars[v[1]] = v[2].toLowerCase();
  }
  return vars;
}
const lightVars = themeVars(css, 'light');
const darkVars = themeVars(css, 'dark');

test('سنجه‌ی کنتراست درست حساب می‌کند', () => {
  assert.strictEqual(contrast('#000000', '#ffffff'), 21);
  assert.strictEqual(contrast('#ffffff', '#ffffff'), 1);
  assert.ok(contrast('#8f1d2c', '#ffffff') > 8);
  assert.strictEqual(contrast('zzz', '#ffffff'), null);
});

test('تم روز: هر جوهر روی کارت و پس‌زمینه خواناست', () => {
  const pairs = [
    ['--text', '--card'], ['--text', '--bg'],
    ['--muted', '--card'], ['--muted', '--bg'],
    ['--brand-ink', '--card'], ['--brand-ink', '--bg'],
    ['--ok-ink', '--card'], ['--danger-ink', '--card'],
    ['--warn-ink', '--card'], ['--gold-ink', '--card']
  ];
  pairs.forEach(([fg, bg]) => {
    const f = lightVars[fg], b = lightVars[bg];
    assert.ok(f, 'متغیر تعریف نشده در تم روز: ' + fg);
    assert.ok(b, 'متغیر تعریف نشده در تم روز: ' + bg);
    const r = contrast(f, b);
    assert.ok(r >= MIN, 'تم روز — ' + fg + ' (' + f + ') روی ' + bg + ' (' + b + ') = ' + r);
  });
});

test('تم شب: هر جوهر روی کارت و پس‌زمینه خواناست', () => {
  const pairs = [
    ['--text', '--card'], ['--text', '--bg'],
    ['--muted', '--card'], ['--muted', '--bg'],
    ['--brand-ink', '--card'], ['--brand-ink', '--bg'],
    ['--ok-ink', '--card'], ['--danger-ink', '--card'],
    ['--warn-ink', '--card'], ['--gold-ink', '--card'],
    ['--ink', '--surface'], ['--ink-2', '--surface'], ['--dark-text', '--dark-surface'],
    ['--dark-muted', '--dark-surface'], ['--brand-text', '--surface']
  ];
  pairs.forEach(([fg, bg]) => {
    const f = darkVars[fg], b = darkVars[bg];
    assert.ok(f, 'متغیر تعریف نشده در تم شب: ' + fg);
    assert.ok(b, 'متغیر تعریف نشده در تم شب: ' + bg);
    const r = contrast(f, b);
    assert.ok(r >= MIN, 'تم شب — ' + fg + ' (' + f + ') روی ' + bg + ' (' + b + ') = ' + r);
  });
});

/* ---------- کد صفحه: متن تیره بدون پس‌زمینه ---------- */
const PRINTY = /(print|receipt|kardex|breakage|IncomingHtml|sharePdf|htmlNow|letterhead|watermark|buildPdfFromJpeg)/i;

function printRanges(src) {
  const out = [];
  const re = /function\s+(\w+)\s*\(/g;
  let m;
  while ((m = re.exec(src))) {
    if (!PRINTY.test(m[1])) continue;
    const open = src.indexOf('{', m.index);
    if (open < 0) continue;
    let depth = 0;
    for (let j = open; j < src.length; j++) {
      if (src[j] === '{') depth++;
      else if (src[j] === '}') { depth--; if (!depth) { out.push([m.index, j]); break; } }
    }
  }
  return out;
}

function scanInline(file, src) {
  const ranges = printRanges(src);
  const inPrint = pos => ranges.some(([a, b]) => pos >= a && pos <= b);
  const problems = [];
  const re = /style=\\?"([^"\\]*(?:\\.[^"\\]*)*)\\?"|cssText\s*=\s*'([^']*)'/g;
  let m;
  while ((m = re.exec(src))) {
    if (inPrint(m.index)) continue;
    const chunk = m[1] || m[2] || '';
    const line = src.slice(0, m.index).split('\n').length;
    const bg = /background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})/.exec(chunk);
    const hasFg = /(?:^|[;\s])color\s*:/.test(chunk);
    const fg = /(?:^|[;\s])color\s*:\s*(#[0-9a-fA-F]{3,6})/.exec(chunk);
    if (hasFg && !bg) { /* رنگ تعیین شده (ثابت یا متغیر) */ }
    else if (fg && !bg) {
      const rgb = hexToRgb(fg[1]);
      if (!rgb) continue;
      const onDark = contrast(fg[1], '#481826');
      if (lum(rgb) < 0.3 && onDark !== null && onDark < MIN) {
        problems.push(file + ':' + line + ' متن ' + fg[1] + ' بدون پس‌زمینه (روی کارت شب ' + onDark + ')');
      }
    }
    if (bg && !hasFg) {
      const rgb = hexToRgb(bg[1]);
      if (!rgb) continue;
      if (lum(rgb) > 0.5) problems.push(file + ':' + line + ' پس‌زمینه‌ی روشن ' + bg[1] + ' بدون رنگ متن');
    }
  }
  return problems;
}

test('کد صفحه: متن تیره‌ی بی‌پشتوانه باقی نمانده', () => {
  const problems = [...scanInline('app.js', appjs), ...scanInline('addons.js', addonsjs)];
  assert.deepStrictEqual(problems, [], 'در تم شب ناخوانا می‌شوند:\n' + problems.join('\n'));
});

/* ---------- رنگ سطح به‌جای رنگ متن ---------- */
test('هیچ‌جا رنگ متن با --brand-red تعیین نشده (باید --brand-ink باشد)', () => {
  const bad = [];
  [['app.js', appjs], ['addons.js', addonsjs], ['index.html', html]].forEach(([f, src]) => {
    const re = /(^|[;\s"'])color\s*:\s*var\(--brand-red\)/g;
    let m;
    while ((m = re.exec(src))) bad.push(f + ':' + (src.slice(0, m.index).split('\n').length));
  });
  assert.deepStrictEqual(bad, [], 'رنگ متن با --brand-red (رنگ سطح) تعیین شده:\n' + bad.join('\n'));
});

/* ---------- CSS: رنگ ثابت تیره بیرون از تم شب ---------- */
test('CSS: هر جا بلوک خودش پس‌زمینه دارد، رنگ متنش خواناست', () => {
  const problems = [];
  const blocks = css.match(/[^{}]+\{[^{}]*\}/g) || [];
  blocks.forEach(block => {
    const br = block.indexOf('{');
    const sel = block.slice(0, br).trim();
    const body = block.slice(br);
    if (/@media\s+print/.test(sel)) return;                       // کاغذ جدا سنجیده می‌شود
    const bgm = /background(?:-color)?\s*:\s*(#[0-9a-fA-F]{6})/.exec(body);
    if (!bgm) return;                                              // پس‌زمینه از جای دیگری می‌آید
    if (/gradient/i.test(body)) return;                            // گرادیان: محاسبه‌ی قطعی ندارد
    const bg = bgm[1].toLowerCase();
    const re = /(^|[;{\s])color\s*:\s*(#[0-9a-fA-F]{3,6})/g;
    let m;
    while ((m = re.exec(body))) {
      const r = contrast(m[2], bg);
      if (r !== null && r < MIN) problems.push(sel.slice(0, 46) + ' → ' + m[2] + ' روی ' + bg + ' = ' + r);
    }
  });
  assert.deepStrictEqual(problems, [], 'رنگ‌های کم‌کنتراست در CSS:\n' + problems.join('\n'));
});

/* ---------- بخش چاپ ---------- */
test('چاپ: شکل‌دهی کاغذ سفید وجود دارد و رنگ‌های تم را خنثی می‌کند', () => {
  assert.ok(/function paperSafeDom_/.test(appjs), 'تابع paperSafeDom_ حذف شده');
  assert.ok(/paperSafeDom_\(el\.querySelector\('\.bw'\)/.test(appjs), 'paperSafeDom_ در مسیر چاپ صدا زده نمی‌شود');
  // v6.1.0: عنابی #8f1d2c با قرمز #8a1a1a عوض شد (درخواست «کلا عنابی حذف شود»).
  // سنجش همان است: چاپ باید متغیرهای تم را به جوهر تیرهٔ روی کاغذ سفید خنثی کند.
  assert.ok(/--brand-ink:#8a1a1a !important/.test(appjs), 'خنثی‌سازی متغیرهای تم در چاپ وجود ندارد');
  assert.ok(/#receipt, #receipt \.bw, #receipt \.bw > div \{ background:#ffffff !important/.test(appjs), 'کاغذ سفید اجباری نیست');
});

test('چاپ: رنگ‌های روشن تنظیمات روی کاغذ تیره می‌شوند', () => {
  assert.ok(/function printInk_/.test(appjs), 'printInk_ حذف شده');
  assert.ok(/printInk_\(state\.settings\.dailyColor/.test(appjs), 'رنگ تاریخ گزارش روی کاغذ اصلاح نمی‌شود');
});
