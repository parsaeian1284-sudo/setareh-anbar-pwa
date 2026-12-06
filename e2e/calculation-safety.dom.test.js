/* ============================================================
   تست‌های «داده‌ی حجیم» — انبار ستاره
   قاعده‌ها: ۱) رندر فقط برای تبِ دیده‌شده (کار تکراری نکن)،
   ۲) با پر شدن حافظه، اول پشتیبان قدیمی پاک و ذخیره دوباره تلاش شود،
   ۳) هشدار «ذخیره نشد» نشان داده شود و بعد از ذخیره‌ی موفق برداشته شود.
   اجرا: node --test e2e/scale.dom.test.js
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
            return new Response(fs.readFileSync(p), { headers: { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' } });
          }
        }
      } catch (e) {}
      return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
    })
  ]
};

function seed() {
  return {
    items: [{ id: 'i1', code: 'ST1', name: 'آبادیس', size: '60×60', grade: '1', grade2: '1', stockM2: 21.6, m2PerCarton: 1.44, valuePerM2: 250000, place: 'سالن A' }],
    waybills: [{
      id: 'w1', no: 'WB-101', customer: 'آقای رضایی', city: 'یزد', date: '2026-12-01', preparer: 'انباردار',
      items: [{ itemId: 'i1', name: 'آبادیس', size: '60×60', cartons: 4, m2PerCarton: 1.44, m2: 5.76, rate: 1.44, valuePerM2: 250000 }]
    }],
    incomings: [], stockMovements: [], returns: [], drivers: [],
    settings: { preparer: 'انباردار', address: 'انبار ستاره', minStock: {}, insPct: 0 }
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


test('برگشتی بیش از فروش رد می‌شود و برگشتی معتبر ثبت می‌شود', async () => {
  const st=seed(); st.items[0].stockM2=0;
  const {window:w}=await bootPage(st);
  w.openReturn('w1'); const input=w.document.querySelector('#rtSave').parentElement.parentElement.querySelector('input[data-item-id]');
  input.value='10'; w.document.querySelector('#rtSave').click();
  assert.equal(w.eval('state.waybills.length'),1); assert.equal(w.eval('state.items[0].stockM2'),0);
  input.value='3'; w.document.querySelector('#rtSave').click();
  assert.equal(w.eval('state.waybills.length'),2); assert.equal(w.eval('state.items[0].stockM2'),4.32);
  w.openReturn('w1'); const next=w.document.querySelector('#rtSave').parentElement.parentElement.querySelector('input[data-item-id]');
  next.value='2'; w.document.querySelector('#rtSave').click();
  assert.equal(w.eval('state.waybills.length'),2); assert.equal(w.eval('state.items[0].stockM2'),4.32);w.close();
});

test('مسیر دستی و فرم حواله سقف برگشتی مشترک دارند', async()=>{
 const st=seed(); st.items[0].stockM2=0;const {window:w}=await bootPage(st);
 w.document.getElementById('retRef').value='WB-101'; w.document.getElementById('retCode').value='ST1'; w.document.getElementById('retQty').value='3';
 w.addReturn(); assert.equal(w.eval('state.returns.length'),1);assert.equal(w.eval('state.items[0].stockM2'),4.32);
 w.openReturn('w1');const input=w.document.querySelector('input[data-item-id]');input.value='2';w.document.querySelector('#rtSave').click();
 assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),4.32);w.close();
});

test('حذف یا ویرایش حواله وابسته و بارگیری‌شده رد می‌شود',async()=>{
 const st=seed();st.items[0].stockM2=5; st.returns=[{id:'r',refNo:'WB-101',itemId:'i1',cartons:1,m2:1.44}];
 const {window:w}=await bootPage(st);w.deleteWaybill('w1');w.editWaybillLines('w1');
 assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),5);assert.equal(w.document.querySelector('#wlSave'),null);
 w.eval('state.returns=[];state.waybills[0].items[0].loaded=1');w.deleteWaybill('w1');w.editWaybillLines('w1');
 assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.document.querySelector('#wlSave'),null);w.close();
});

test('حذف برگشتی چند سطری همان کالا جمعاً اعتبارسنجی می‌شود',async()=>{
 const st=seed();st.items[0].stockM2=2;st.waybills=[{id:'r',no:'R',kind:'return',items:[{itemId:'i1',cartons:1,m2PerCarton:1.44},{itemId:'i1',cartons:1,m2PerCarton:1.44}]}];
 const {window:w}=await bootPage(st);w.deleteWaybill('r');assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),2);w.close();
});

test('حواله با نرخ صفر ثبت نمی‌شود',async()=>{
 const st=seed();st.waybills=[];st.items[0].m2PerCarton=0;const {window:w}=await bootPage(st);
 w.document.getElementById('wbNo').value='NEW';w.document.getElementById('wbCustomer').value='مشتری';
 if(!w.document.querySelector('#wbItems .item-row'))w.addWaybillItemRow();const row=w.document.querySelector('#wbItems .item-row');
 row.querySelector('.wb-item-select').value=w.itemLabel(st.items[0]);row.querySelector('.wb-item-cartons').value='1';w.saveWaybill();
 assert.equal(w.eval('state.waybills.length'),0);assert.equal(w.eval('state.items[0].stockM2'),21.6);w.close();
});
test('سند قدیمی بی‌نرخ پیش از حذف هشدار دارد و انصراف تغییری نمی‌دهد',async()=>{
 const st=seed();delete st.waybills[0].items[0].m2PerCarton;const {window:w}=await bootPage(st);let message='';w.confirm=m=>{message=m;return false};
 w.deleteWaybill('w1');assert.match(message,/نرخ تاریخی/);assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),21.6);w.close();
});
