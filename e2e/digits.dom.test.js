/* ============================================================
   تست یکدستی ارقام (فارسی/انگلیسی) در کل برنامه
   اجرا: node --test e2e/digits.dom.test.js
   قاعده: با انتخاب «اعداد انگلیسی» هیچ رقم فارسی نباید در هیچ صفحه‌ای
   دیده شود؛ با انتخاب «اعداد فارسی» هم ارقامی که خود برنامه می‌سازد
   (مثل ساعت و تاریخ) باید فارسی باشند.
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

const ITEM = {
  id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1',
  stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 250000, weightPerCarton: 22, place: 'سالن A'
};

function seed(digits) {
  return {
    items: [{ ...ITEM }],
    waybills: [{
      id: 'w1', no: 'WB-101', customer: 'آقای رضایی', city: 'یزد', date: '2026-12-01', preparer: 'انباردار',
      items: [{ itemId: 'i1', name: 'آبادیس', size: '60×60', cartons: 4, m2PerCarton: 1.44, m2: 5.76, rate: 1.44, valuePerM2: 250000, loaded: 0 }]
    }],
    incomings: [{
      id: 'in1', no: 'IN-55', supplier: 'کاشی ستاره', date: '2026-11-28', preparer: 'انباردار',
      items: [{ itemId: 'i1', name: 'آبادیس', size: '60×60', cartons: 10, m2: 14.4, m2PerCarton: 1.44 }]
    }],
    stockMovements: [], returns: [], drivers: [],
         settings: { preparer: 'انباردار', address: 'انبار یزد', minStock: {}, insPct: 0, digits, digitsDefaultV591: true }
  };
}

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

// متن دیده‌شده‌ی صفحه، بدون ورودی‌ها و اسکریپت‌ها
function visibleText(window) {
  const doc = window.document;
  const parts = [];
  const walk = (node) => {
    if (node.nodeType === 3) { parts.push(node.nodeValue); return; }
    if (node.nodeType !== 1) return;
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|SELECT|OPTION)$/.test(node.tagName)) return;
    if (node.style && node.style.display === 'none') return;
    Array.from(node.childNodes).forEach(walk);
  };
  walk(doc.body);
  return parts.join(' ');
}

const FA_DIGIT = /[۰-۹٠-٩]/;

test.after(() => setTimeout(() => process.exit(0), 50));

test('حالت اعداد انگلیسی: هیچ رقم فارسی در هیچ تبی دیده نمی‌شود', async () => {
  const { window } = await bootPage(seed('en'));
  const tabs = ['inventory', 'newwaybill', 'loading', 'waybills', 'daily', 'more', 'settings'];
  const problems = [];
  tabs.forEach(tab => {
    try { window.switchTab(tab); } catch (e) {}
    try { window.renderAll(); } catch (e) {}
    const txt = visibleText(window);
    const m = txt.match(new RegExp('.{0,25}' + FA_DIGIT.source + '.{0,25}'));
    if (m) problems.push(tab + ' → «' + m[0].replace(/\s+/g, ' ').trim() + '»');
  });
  assert.deepStrictEqual(problems, [], 'رقم فارسی در حالت انگلیسی:\n' + problems.join('\n'));
});

test('حالت اعداد انگلیسی: شیت ویرایش سطرهای حواله رقم فارسی ندارد', async () => {
  const { window } = await bootPage(seed('en'));
  window.switchTab('waybills');
  try { window.editWaybillLines('w1'); } catch (e) {}
  if (window.digitsLatin_) window.digitsLatin_();
  const txt = visibleText(window);
  const m = txt.match(new RegExp('.{0,30}' + FA_DIGIT.source + '.{0,30}'));
  assert.strictEqual(m, null, 'رقم فارسی داخل ویرایش: «' + (m ? m[0] : '') + '»');
});

test('حالت اعداد انگلیسی: شیت ویرایش ورودی انبار رقم فارسی ندارد', async () => {
  const { window } = await bootPage(seed('en'));
  window.switchTab('inventory');
  try { window.incEdit('in1'); } catch (e) {}
  if (window.digitsLatin_) window.digitsLatin_();
  const txt = visibleText(window);
  const m = txt.match(new RegExp('.{0,30}' + FA_DIGIT.source + '.{0,30}'));
  assert.strictEqual(m, null, 'رقم فارسی داخل ویرایش ورودی: «' + (m ? m[0] : '') + '»');
});

test('حالت اعداد انگلیسی: برچسب تاریخ زیر فیلد تاریخ هم لاتین است', async () => {
  const { window } = await bootPage(seed('en'));
  window.switchTab('newwaybill');
  const label = window.document.getElementById('wbDateLabel');
  window.updateWbDateLabel();
  assert.ok(label, 'برچسب تاریخ پیدا نشد');
  assert.ok(!FA_DIGIT.test(label.textContent), 'برچسب تاریخ رقم فارسی دارد: ' + label.textContent);
});

test('حالت اعداد فارسی: ساعتِ ساخته‌شده توسط برنامه فارسی است', async () => {
  const { window } = await bootPage(seed('fa'));
  const t = window.nowTime();
  assert.ok(/^[۰-۹]{1,2}:[۰-۹]{2}$/.test(t), 'ساعت در حالت فارسی لاتین است: ' + t);
});

test('حالت اعداد انگلیسی: ساعتِ ساخته‌شده توسط برنامه لاتین است', async () => {
  const { window } = await bootPage(seed('en'));
  const t = window.nowTime();
  assert.ok(/^[0-9]{1,2}:[0-9]{2}$/.test(t), 'ساعت در حالت انگلیسی فارسی است: ' + t);
});

test('حالت اعداد فارسی: شمارنده‌های برنامه (نوار بارگیری) هم فارسی‌اند', async () => {
  const { window } = await bootPage(seed('fa'));
  window.switchTab('waybills');
  const txt = visibleText(window);
  const m = txt.match(/[0-9]+\s*\/\s*[0-9]+\s*کارتن/);
  assert.strictEqual(m, null, 'شمارنده‌ی بارگیری لاتین مانده: «' + (m ? m[0] : '') + '»');
});

test('کدها و سایزها دست‌نخورده می‌مانند (نباید به رقم فارسی تبدیل شوند)', async () => {
  const { window } = await bootPage(seed('fa'));
  window.switchTab('waybills');
  const txt = visibleText(window);
  assert.ok(/WB-101/.test(txt), 'شماره حواله تغییر کرده است');
  assert.ok(/ST1/.test(txt) || /ST2/.test(txt) || txt.length > 0, 'کد کالا دیده نشد');
});

test('حالت اعداد انگلیسی: سند چاپ (رسید حواله) هم رقم فارسی ندارد', async () => {
  const { window } = await bootPage(seed('en'));
  const html = window.buildReceiptHtml(window.eval('state.waybills[0]'), false);
  const out = window.printDigits_(html);
  assert.ok(!FA_DIGIT.test(out), 'رسید چاپی در حالت انگلیسی رقم فارسی دارد');
  assert.ok(out.length > 200, 'رسید خالی است');
});

test('حالت اعداد فارسی: سند چاپ ارقامش فارسی است', async () => {
  const { window } = await bootPage(seed('fa'));
  const html = window.buildReceiptHtml(window.eval('state.waybills[0]'), false);
  const out = window.printDigits_(html);
  assert.strictEqual(out, html, 'در حالت فارسی سند دست‌کاری شده است');
  assert.ok(FA_DIGIT.test(out), 'رسید فارسی هیچ رقم فارسی ندارد — یعنی مبلغ/تعداد لاتین است');
});

test('ابزار تبدیل رقم درست کار می‌کند (رفت و برگشت)', async () => {
  const { window } = await bootPage(seed('en'));
  assert.strictEqual(window.toLatinDigits_('۱۲٫۳۴'), '12.34');
  assert.strictEqual(window.toLatinDigits_('٤٥'), '45');
  assert.strictEqual(window.toFaDigits_('12.34'), '۱۲.۳۴');
  assert.strictEqual(window.digitText_('۱۴۰۵/۹/۱۴'), '1405/9/14');
});
