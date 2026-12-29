/* ============================================================
   تست «لوگوی آغازین بدون کادر»
   قاعده: تصویر خوش‌آمد (اسپلش) باید همان نشان شفافِ سرصفحه باشد و
   هیچ زمینه/قاب/گردی دور آن نباشد.
   اجرا: node --test e2e/logo.dom.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' };

const localResources = {
  interceptors: [
    requestInterceptor(request => {
      try {
        const u = new URL(request.url);
        if (u.origin === 'http://localhost') {
          const p = path.join(ROOT, decodeURIComponent(u.pathname));
          if (fs.existsSync(p) && fs.statSync(p).isFile()) {
            const type = MIME[path.extname(p)] || 'application/octet-stream';
            return new Response(fs.readFileSync(p), { headers: { 'Content-Type': type } });
          }
        }
      } catch (e) {}
      return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
    })
  ]
};

async function bootPage() {
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
    runScripts: 'dangerously',
    resources: localResources,
    pretendToBeVisual: false,
    url: 'http://localhost/',
    virtualConsole: vc,
    beforeParse(window) {
      window.HTMLCanvasElement.prototype.getContext = () => ({
        clearRect(){}, fillRect(){}, drawImage(){}, beginPath(){}, moveTo(){}, lineTo(){},
        stroke(){}, fill(){}, measureText(){ return { width: 10 }; }, fillText(){},
        save(){}, restore(){}, translate(){}, rotate(){}, scale(){}, setTransform(){}
      });
      window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
      window.requestIdleCallback = fn => { try { fn({ timeRemaining: () => 5 }); } catch (e) {} return 0; };
      window.matchMedia = () => ({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} });
      window.confirm = () => true;
      window.console.error = () => {};
      window.console.log = () => {};
      window.setInterval = () => 0;
      window.clearInterval = () => {};
      window.requestAnimationFrame = () => 0;
    }
  });
  await new Promise(resolve => {
    if (dom.window.document.readyState === 'complete') return resolve();
    dom.window.addEventListener('load', () => resolve());
    setTimeout(resolve, 3000);
  });
  return dom.window;
}

// نوع رنگ در هدر PNG: 6 = RGBA (شفاف‌پذیر)، 2 = RGB (مات)
function pngColorType(file) {
  const buf = fs.readFileSync(path.join(ROOT, file));
  assert.ok(buf.slice(1, 4).toString() === 'PNG', file + ' فایل PNG نیست');
  return buf[25];
}


// خواندن پیکسل‌های PNG (۸ بیت RGB یا RGBA) برای سنجش رنگ گوشه‌ها
function pngPixels(file) {
  const zlib = require('node:zlib');
  const buf = fs.readFileSync(path.join(ROOT, file));
  let pos = 8, idat = [], w = 0, h = 0, colorType = 6;
  while (pos < buf.length) {
    const ln = buf.readUInt32BE(pos);
    const typ = buf.slice(pos + 4, pos + 8).toString();
    const chunk = buf.slice(pos + 8, pos + 8 + ln);
    if (typ === 'IHDR') { w = chunk.readUInt32BE(0); h = chunk.readUInt32BE(4); colorType = chunk[9]; }
    if (typ === 'IDAT') idat.push(chunk);
    pos += 12 + ln;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = colorType === 2 ? 3 : 4, stride = w * bpp;
  const rows = [];
  let prev = Buffer.alloc(stride), i = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[i++];
    const row = Buffer.from(raw.slice(i, i + stride)); i += stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? row[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      if (f === 1) row[x] = (row[x] + a) & 255;
      else if (f === 2) row[x] = (row[x] + b) & 255;
      else if (f === 3) row[x] = (row[x] + ((a + b) >> 1)) & 255;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        row[x] = (row[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
    }
    rows.push(row); prev = row;
  }
  return {
    w, h,
    at(x, y) { const r = rows[y]; return [r[x * bpp], r[x * bpp + 1], r[x * bpp + 2], bpp === 4 ? r[x * bpp + 3] : 255]; }
  };
}

test.after(() => setTimeout(() => process.exit(0), 50));

test('نسخهٔ ۶.۷.۷: اسپلش و فوتر از هویت برند جدید استفاده می‌کنند', async () => {
  const window = await bootPage();
  const splash = window.document.getElementById('brandSplash');
  assert.ok(splash, 'تصویر خوش‌آمد ساخته نشد');
  const splashImg = splash.querySelector('.bs-logo img');
  assert.ok(splashImg, 'لوگوی خوش‌آمد پیدا نشد');
  assert.strictEqual(splashImg.getAttribute('src'), 'setareh-emblem-clear-512.png', 'اسپلش باید لوگوی شفاف ستاره را به‌کار ببرد');
  assert.strictEqual(pngColorType('setareh-emblem-clear-512.png'), 6, 'لوگوی ستاره باید کانال شفافیت داشته باشد');
  assert.ok(window.document.querySelector('.app-footer .fbrand'), 'نام برند در فوتر نیست');
  assert.match(window.document.querySelector('.app-footer .fbrand').textContent, /امپارس/);
  const headerImg = window.document.querySelector('.logo-area img').getAttribute('src');
  assert.strictEqual(headerImg, './setareh-logo-full.png', 'سربرگ باید از لوگوی کامل استفاده کند');
});

test('نشانِ استفاده‌شده در خوش‌آمد واقعاً شفاف است (کادر ندارد)', async () => {
  assert.strictEqual(pngColorType('setareh-emblem-clear-512.png'), 6, 'نشان شفاف نیست');
});

test('آیکن PWA: زمینه‌ی تیره زیر نشان، بدون قاب دور آن', async () => {
  // آیکن دیگر مربع عنابی روشن نیست؛ گوشه‌ها تیره‌اند. فایل icon-512.png
  // اکنون RGB (نوع ۲، بدون کانال آلفا) است؛ پس کانال آلفا چک نمی‌شود و
  // فقط تیره‌بودن گوشه‌ها سنجیده می‌شود (همان قصد اصلی این تست).
  assert.ok([2, 6].includes(pngColorType('icon-512.png')), 'آیکن باید RGB یا RGBA باشد');
  const px = pngPixels('icon-512.png');
  // گوشه‌ها باید همان زمینهٔ فعلی manifest (#2A0C12 = rgb(42,12,18)) باشند؛
  // شرط قدیمی «سیاه مطلق <12» با پالت لوکس جاری نمی‌خواند.
  [0, px.w - 1].forEach(x => [0, px.h - 1].forEach(y => {
    const [r, g, b] = px.at(x, y);
    assert.ok(Math.abs(r - 42) <= 2 && Math.abs(g - 12) <= 2 && Math.abs(b - 18) <= 2,
      'گوشه‌ی آیکن باید #2A0C12 باشد (' + x + ',' + y + '): rgb(' + [r, g, b] + ')');
  }));
});

test('قاعده‌ی CSS لوگوی خوش‌آمد را بدون زمینه و قاب می‌کند', async () => {
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  const m = css.match(/\/\* v5\.8\.3[^]*$/);
  assert.ok(m, 'بلوک اصلاح v5.8.3 در styles.css نیست');
  const block = m[0];
  ['.brand-splash .bs-logo', '.brand-splash .bs-logo img'].forEach(sel => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.ok(new RegExp(esc + '[^{]*\\{[^}]*background:\\s*transparent\\s*!important').test(block),
      'برای ' + sel + ' زمینه شفاف اجباری نشده');
    assert.ok(new RegExp(esc + '[^{]*\\{[^}]*border:\\s*0\\s*!important').test(block),
      'برای ' + sel + ' حذف قاب اجباری نشده');
  });
});
