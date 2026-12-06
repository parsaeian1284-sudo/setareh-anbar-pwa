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

test.after(() => setTimeout(() => process.exit(0), 50));

test('تصویر خوش‌آمد همان نشان شفاف سرصفحه است، نه آیکن مربعی', async () => {
  const window = await bootPage();
  const splash = window.document.getElementById('brandSplash');
  assert.ok(splash, 'تصویر خوش‌آمد ساخته نشد');
  const img = splash.querySelector('.bs-logo img');
  assert.ok(img, 'لوگوی خوش‌آمد پیدا نشد');
  const src = img.getAttribute('src') || '';
  assert.ok(/setareh-emblem-clear-512\.png$/.test(src), 'لوگوی خوش‌آمد آیکن مربعی است: ' + src);
  const headerImg = window.document.querySelector('.logo-area img').getAttribute('src');
  assert.ok(/setareh-emblem-clear-512\.png$/.test(headerImg), 'سرصفحه از نشان شفاف استفاده نمی‌کند');
});

test('نشانِ استفاده‌شده در خوش‌آمد واقعاً شفاف است (کادر ندارد)', async () => {
  assert.strictEqual(pngColorType('setareh-emblem-clear-512.png'), 6, 'نشان شفاف نیست');
});

test('آیکن PWA مات است — دلیل کادر دار شدن لوگو در نسخه‌ی قبل', async () => {
  assert.strictEqual(pngColorType('icon-512.png'), 2, 'آیکن مات نیست؛ فرض تست عوض شده');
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
