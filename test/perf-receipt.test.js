/* سرعت MOBO/باز شدن + رسید حواله سفید در هر دو تم (v6.9.55)
   رگرسیون‌ها:
   - باز کردن MOBO آنلاین موتور آفلاین ۱٫۳۵MB را پیش‌بارگذاری می‌کرد.
   - هر باز شدن، xlsx+html2pdf+supabase از CDN و JS/CSS نسخه‌دار شبکه‌اول بود.
   - رسید حواله در تم شب سیاه می‌شد و امضای راننده/انبار دیده نمی‌شد. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('MOBO آنلاین موتور آفلاین را پیش‌بارگذاری نمی‌کند؛ آفلاین می‌کند', () => {
  const mobo = read('mobo.js');
  assert.match(mobo, /navigator\.onLine === false\) \{\s*\n\s*setTimeout\(function \(\) \{ try \{ loadOfflineTts/);
  assert.match(mobo, /addEventListener\('offline'/);
  assert.match(mobo, /window\.loadCloudLib/);
  assert.doesNotMatch(mobo, /await window\.loadHeavyLibs\(\)/);
});

test('کتابخانه‌های سنگین جدا و تنبل‌اند؛ فونت رندر را نگه نمی‌دارد', () => {
  const html = read('index.html');
  assert.match(html, /window\.loadCloudLib/);
  assert.match(html, /window\.loadExportLibs/);
  assert.match(html, /requestIdleCallback\(function \(\) \{ window\.loadCloudLib\(\); window\.loadLogoLib\(\); \}/);
  assert.doesNotMatch(html, /requestIdleCallback\(function \(\) \{ window\.loadHeavyLibs/);
  assert.match(html, /fonts\/vazirmatn\.css\?v=6\.9\.57/); assert.doesNotMatch(html, /Vazirmatn-font-face\.css/);
  assert.doesNotMatch(html, /<script src="\.\/logo\.js[^>]*defer/);
});

test('سرویس‌ورکر دارایی ثابت را کش‌اول و ناوبری را شبکه‌اول می‌دهد', () => {
  const sw = read('sw.js');
  assert.match(sw, /queryVersion === version/);
  assert.match(sw, /cache\.match\(e\.request, \{ ignoreSearch: true \}\)/);
  assert.doesNotMatch(sw, /'\.\/html5-qrcode\.min\.js',/);
});

test('رسید حواله رنگ ثابت سفید/مشکی و هر سه امضا را دارد', () => {
  const app = read('app.js');
  const seg = app.slice(app.indexOf('function tripsPrintHtml_'), app.indexOf('function buildIncomingHtml'));
  assert.doesNotMatch(seg, /var\(--/, 'رسید حواله نباید به متغیر تم وابسته باشد');
  assert.match(seg, /background:#ffffff;color:#111111/);
  assert.match(seg, /sigBlock\('راننده \/ تحویل‌گیرنده بار', driverSig, driverSigName\)/);
  assert.match(seg, /wb\.signatures\.warehouse/);
  assert.match(app, /paperWhite: true/);
  const addons = read('addons.js');
  const loading = addons.slice(addons.indexOf('window.loadingReceiptHtml_'), addons.indexOf('بلوک بارگیری‌ها در نمایش حواله'));
  assert.doesNotMatch(loading, /var\(--/, 'برگه بارگیری نباید به متغیر تم وابسته باشد');
  assert.match(loading, /alt="امضای راننده"[^>]*background:#ffffff;color:#111111;filter:none/);
});

test('تایم‌اوت‌های سرور MOBO کوتاه و بدون تکرار مدل بعد از تایم‌اوت‌اند', () => {
  const api = read('api/mobo-chat.js');
  assert.doesNotMatch(api, /\}, 20000\);/);
  assert.match(api, /verifyCache/);
  assert.match(api, /break; \/\/ تایم‌اوت\/شبکه/);
});

test('موجودی تکه‌تکه و با کش رندر می‌شود؛ ظاهر جدول دست نخورده', () => {
  const app = read('app.js');
  assert.match(app, /const INV_CHUNK_ = 64;/);
  assert.match(app, /_invHayCache_/);
  assert.match(app, /_invRowCache_/);
  assert.match(app, /inv-more-sentinel/);
  assert.match(app, /IntersectionObserver/);
  const addons = read('addons.js');
  assert.match(addons, /new Map\(\(state\.items \|\| \[\]\)\.map/);
  assert.doesNotMatch(addons, /items\.find\(i => String\(i\.code\) === code\)/);
});

test('خط وسط لوزی نیست و وزیرمتن محلی چهار وزن دارد', () => {
  const theme = read('theme.css');
  assert.match(theme, /nh-tile::after \{\s*\n\s*border-top:none !important;/);
  // فونت‌ها بایت‌به‌بایت داخل fonts/vazirmatn.css هستند (مسیر انتشار متنی
  // است و فایل باینری جدا نمی‌رود)؛ هر چهار وزن باید داده‌ی واقعی woff2 داشته باشد.
  const fontCss = read('fonts/vazirmatn.css');
  const faces = [...fontCss.matchAll(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g)];
  assert.equal(faces.length, 4);
  for (const [, b64] of faces) {
    const buf = Buffer.from(b64, 'base64');
    assert.equal(buf.subarray(0, 4).toString('latin1'), 'wOF2');
    assert.ok(buf.length > 40000);
  }
  for (const w of ['Regular', 'Medium', 'Bold', 'ExtraBold']) assert.match(fontCss, new RegExp('Vazirmatn-' + w + '\\.woff2'));
  assert.match(read('sw.js'), /fonts\/vazirmatn\.css/);
});
