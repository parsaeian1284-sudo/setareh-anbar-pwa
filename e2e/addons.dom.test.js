/* ============================================================
   تست انتها-به-انتها مسیرهای addons.js با اسکریپت‌های واقعی صفحه
   (jsdom فایل‌های index.html را مثل مرورگر اجرا می‌کند، więc app.js
   و addons.js در همان scope مشترک واقعی کار می‌کنند.)
   اجرا: node --test e2e/
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const ROOT = path.join(__dirname, '..');

const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' };

// فقط فایل‌های محلی را می‌خواند؛ هر منبع بیرونی (CDN) خالی برمی‌گردد تا تست به شبکه وابسته نباشد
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

async function bootPage(seedState) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));

  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
    runScripts: 'dangerously',
    resources: localResources,
    pretendToBeVisual: false,
    url: 'http://localhost/',
    virtualConsole: vc,
    beforeParse(window) {
      // jsdom does not provide browser viewport scrolling.
      window.scrollTo = () => {};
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
      window.localStorage.setItem('setareh_v5', JSON.stringify(seedState));
    }
  });

  await new Promise(resolve => {
    if (dom.window.document.readyState === 'complete') return resolve();
    dom.window.addEventListener('load', () => resolve());
    setTimeout(resolve, 3000);
  });
  return { window: dom.window, errors };
}

function readState(window) {
  return JSON.parse(window.localStorage.getItem('setareh_v5'));
}

function seedWithIncoming(itemStock) {
  return {
    items: [{ id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: itemStock, m2PerCarton: 1.44 }],
    waybills: [],
    incomings: [{
      id: 'ink1', no: 'IN-1', date: '2026-11-01', supplier: 'کارخانه',
      items: [{ itemId: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', cartons: 55.56, m2: 80 }],
      createdAt: '2026-11-01T08:00:00Z'
    }],
    stockMovements: [],
    settings: { preparer: 'test', address: 'تست', minStock: {} }
  };
}

test('صفحه واقعی: app.js و addons.js با هم بالا می‌آیند', async () => {
  const { window, errors } = await bootPage(seedWithIncoming(20));
  assert.strictEqual(typeof window.incEdit, 'function', 'incEdit تعریف نشد (addons.js بالا نیامد)');
  assert.strictEqual(typeof window.saveIncoming, 'function', 'saveIncoming تعریف نشد');
  assert.strictEqual(readState(window).items[0].stockM2, 20, 'state اولیه درست بارگذاری نشد');
  window.close();
});

test('v6.9.45: منظومه نه‌ستاره با حوالهٔ ورودی فعال است؛ تنظیمات گروه‌بندی شده‌اند', async () => {
  const { window, errors } = await bootPage(seedWithIncoming(20));
  const logo = window.document.querySelector('#appHeader .logo-area img');
  assert.ok(logo, 'لوگوی سربرگ پیدا نشد');
  assert.strictEqual(logo.getAttribute('src'), './setareh-logo-full.png');
  assert.ok(fs.existsSync(path.join(ROOT, 'setareh-logo-full.png')), 'فایل لوگوی کامل در بسته نیست');
  assert.ok(window.document.querySelector('#appFooter .ft-line'), 'فوتر نسخهٔ جدید ساخته نشده');
  const cards = [...window.document.querySelectorAll('nav.nh .nh-grid > *')];
  assert.strictEqual(cards.length, 9, 'منظومه باید پنج ستاره اصلی، سه کوچک‌تر و ستاره منو داشته باشد');
  assert.strictEqual(window.document.querySelectorAll('nav.nh .orbit-main').length, 5);
  assert.strictEqual(window.document.querySelectorAll('nav.nh .orbit-small:not(.orbit-menu)').length, 3);
  assert.ok(window.document.querySelector('nav.nh .orbit-menu .nh-t')?.textContent.includes('منو'), 'ستاره منو در مدار نیست');
  assert.ok(window.document.querySelector('nav.nh .nh-grid .nh-tile .nh-t'), 'کارت‌های داشبورد عنوان ندارند');
  assert.ok(window.document.querySelector('nav.nh .nh-grid [data-home-key="in"]'), 'کارت حوالهٔ ورودی در داشبورد نیست');
  assert.ok(window.document.querySelector('#tab-incoming'), 'تب مستقل حوالهٔ ورودی در صفحه نیست');
  assert.ok(window.document.querySelector('[data-home-key="daily"] .nh-t')?.textContent.includes('گزارش روزانه'), 'ستاره گزارش روزانه در مدار نیست');
  const addons = fs.readFileSync(path.join(ROOT, 'addons.js'), 'utf8');
  // عمداً includes به‌جای assert.match روی کل فایل: اگر assert.match شکست بخورد،
  // پیام خطای Node کل متن ورودی (۲۱۱ کیلوبایت منبع) را در پیام می‌گذارد و
  // رانر تست هنگام گزارش‌دادن آن هنگ می‌کند. بررسی «v6.9.10» هم حذف شد؛ آن
  // کامنت نسخه‌ای دیگر در addons.js نیست و رفتار داشبورد همین بالا با DOM سنجیده می‌شود.
  assert.ok(addons.includes('homePulse'), 'homePulse در addons.js نیست');
  assert.ok(addons.includes('homeFab'), 'homeFab در addons.js نیست');
  assert.ok(fs.readFileSync(path.join(ROOT, 'design.css'), 'utf8').includes('.is-front'), '.is-front در design.css نیست');
  window.switchTab('settings');
  // گروه‌بندی با setTimeout انجام می‌شود؛ زیر بار موازی CI ممکن است دیرتر از
  // ۱۰۰ میلی‌ثانیه برسد، پس تا ساخته شدن تیترها صبر می‌کنیم (سقف ۲ ثانیه).
  let groups = [];
  for (let i = 0; i < 40; i++) {
    await new Promise(resolve => setTimeout(resolve, 50));
    groups = [...window.document.querySelectorAll('#tab-settings > .settings-group-title')]
      .map(el => el.textContent.trim());
    if (groups.length) break;
  }
  assert.ok(groups.includes('🔔 صداها و پیام‌ها'), 'گروه صداها در تنظیمات نیست: ' + groups.join(' | '));
  assert.ok(groups.includes('🎨 ظاهر و تم'), 'گروه ظاهر در تنظیمات نیست: ' + groups.join(' | '));
  assert.strictEqual(errors.length, 0, 'خطای runtime در گروه‌بندی تنظیمات: ' + errors.join('; '));
  window.close();
});

test('ویرایش رسید ورودی: کاهشی که موجودی را منفی می‌کند پذیرفته نمی‌شود', async () => {
  const { window, errors } = await bootPage(seedWithIncoming(20));

  window.incEdit('ink1');
  const row = window.document.querySelector('#inItems .item-row');
  assert.ok(row, 'فرم ویرایش پر نشد');
  assert.strictEqual(row.querySelector('.in-cartons').value, '55.56', 'مقدار اولیه اشتباه است');

  row.querySelector('.in-cartons').value = '10';   // ۱۴.۴ متر به‌جای ۸۰ متر
  window.saveIncoming();

  const st = readState(window);
  assert.strictEqual(st.items[0].stockM2, 20, 'موجودی نباید تغییر کند (۲۰)؛ ۸۰ متر رسید با ۲۰ متر موجودی نمی‌خواند');
  assert.strictEqual(st.incomings.length, 1, 'رسید باید حفظ شود');
  assert.strictEqual(st.incomings[0].items[0].cartons, 55.56, 'رسید نباید تغییر کند');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('ویرایش رسید ورودی: کاهش مجاز درست اعمال می‌شود', async () => {
  const { window } = await bootPage(seedWithIncoming(100));

  window.incEdit('ink1');
  const row = window.document.querySelector('#inItems .item-row');
  row.querySelector('.in-cartons').value = '34.72';   // 34.72 × 1.44 = ۴۹.۹۹۶۸ متر
  window.saveIncoming();

  const st = readState(window);
  assert.strictEqual(st.incomings.length, 1, 'نباید رسید تکراری ساخته شود');
  assert.strictEqual(st.incomings[0].items[0].cartons, 34.72, 'مقدار جدید ذخیره نشد');
  const expected = +(100 - 80 + 34.72 * 1.44).toFixed(4);
  assert.strictEqual(st.items[0].stockM2, expected, '۱۰۰ − ۸۰ + ۴۹.۹۹۶۸ = ۶۹.۹۹۶۸');
  window.close();
});

function seedWaybillRateChanged() {
  return {
    // نرخ کالا بعد از ثبت حواله از ۱.۴۴ به ۱.۶ عوض شده است
    items: [{ id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', stockM2: 7.12, m2PerCarton: 1.6 }],
    waybills: [{
      id: 'wb1', no: 'WB-1', kind: 'sale', customer: 'آقای تست', date: '2026-11-01',
      items: [{ itemId: 'i1', cartons: 2, loaded: 0, m2PerCarton: 1.44 }], pickups: [], signatures: {}
    }],
    incomings: [], stockMovements: [], returns: [],
    settings: { preparer: 'test', address: 'تست', minStock: {} }
  };
}

test('حذف کامل حواله (addons): با نرخ زمان ثبت برمی‌گرداند، نه نرخ فعلی کالا', async () => {
  const { window, errors } = await bootPage(seedWaybillRateChanged());
  assert.strictEqual(typeof window.removeWaybillCompletely, 'function', 'تابع حذف کامل تعریف نشد');

  window.removeWaybillCompletely('wb1');

  const st = readState(window);
  assert.strictEqual(st.waybills.length, 0, 'حواله حذف نشد');
  assert.strictEqual(st.items[0].stockM2, 10, 'مقدار واقعی: ' + st.items[0].stockM2);
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('کارتکس همکار: متراژ با نرخ زمان فروش حساب می‌شود، نه نرخ فعلی کالا', async () => {
  const st = seedWaybillRateChanged();
  st.waybills[0].colleague = 'علی محمدی';
  st.waybills.push({
    id: 'wb2', no: 'WB-2', kind: 'sale', colleague: 'علی محمدی', customer: 'آقای دوم', date: '2026-11-05',
    items: [{ itemId: 'i1', cartons: 1, loaded: 0, m2PerCarton: 1.2 }], pickups: [], signatures: {}
  });
  const { window, errors } = await bootPage(st);

  const rows = window.buildKardexRows_('علی محمدی', '');
  assert.strictEqual(rows.length, 2, 'تعداد ردیف کارتکس');
  assert.strictEqual(rows[0].m2, 2.88, 'ردیف با نرخ ۱.۴۴ باید ۲.۸۸ متر باشد نه ۳.۲');
  assert.strictEqual(rows[1].m2, 1.2, 'ردیف با نرخ ۱.۲ باید ۱.۲ متر باشد نه ۱.۶');
  const total = rows.reduce((s, r) => s + r.m2, 0);
  assert.strictEqual(+total.toFixed(4), 4.08, 'جمع کارتکس باید ۴.۰۸ باشد');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('رسید چاپی: متراژ با نرخ زمان فروش، نه نرخ فعلی کالا', async () => {
  const st = seedWaybillRateChanged();
  st.waybills[0].items[0].value = 2.88 * 1000;   // ارزش ثبت‌شده در زمان فروش
  const { window, errors } = await bootPage(st);

  const html = window.buildReceiptHtml(st.waybills[0], false);
  assert.ok(html && html.length > 100, 'رسید ساخته نشد');
  // ارقام فارسی و جداکننده‌ی اعشار فارسی را به لاتین برمی‌گردانیم
  const norm = html
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/٬/g, '');
  assert.ok(norm.indexOf('2.88') !== -1,
    'متراژ ۲.۸۸ در رسید نیست (با نرخ فعلی ۱.۶، عدد ۳.۲ چاپ می‌شد)');
  assert.ok(norm.indexOf('3.2') === -1, 'عدد غلط ۳.۲ در رسید هست');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

test('رسید: کادر «برآورد ارزش برای بیمه» با عدد درست', async () => {
  const st = seedWaybillRateChanged();
  st.items[0].weightPerCarton = 20;
  st.waybills[0].items[0].value = 2.88 * 1000;     // ۲۸۸۰ تومان برای ۲ کارتن
  const { window, errors } = await bootPage(st);

  const html = window.buildReceiptHtml(st.waybills[0], false);
  const norm = html
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.').replace(/٬/g, '').replace(/,/g, '');

  assert.ok(html.indexOf('برآورد ارزش') !== -1, 'کادر بیمه روی رسید نیست');
  assert.ok(norm.indexOf('2.88') !== -1, 'متراژ ۲.۸۸ در رسید نیست');
  assert.ok(norm.indexOf('40') !== -1, 'وزن ۴۰ کیلو در رسید نیست');
  assert.ok(norm.indexOf('2880') !== -1, 'ارزش تقریبی ۲۸۸۰ در کادر بیمه نیست');
  assert.strictEqual(errors.length, 0, 'خطای اجرایی: ' + errors.join('; '));
  window.close();
});

// jsdom هندل‌های باز نگه می‌دارد
test.after(() => setTimeout(() => process.exit(0), 50));
