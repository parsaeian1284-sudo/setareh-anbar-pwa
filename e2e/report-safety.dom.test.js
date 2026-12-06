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

test('گزارش ماهانه و کارتکس نرخ هر سطر را بعد از تغییر نرخ کالا حفظ می‌کنند',async()=>{
 const st=seed();st.items[0].m2PerCarton=1.6;st.settings.digits='en';
 st.waybills=[{id:'w1',no:'R1',kind:'sale',customer:'الف',colleague:'همکار',date:'2026-12-01',items:[{itemId:'i1',cartons:10,loaded:0,m2PerCarton:1.44,value:100}]},
 {id:'w2',no:'R2',kind:'sale',customer:'ب',colleague:'همکار',date:'2026-12-01',items:[{itemId:'i1',cartons:2,loaded:0,m2PerCarton:1.6,value:100}]}];
 st.returns=[{id:'ret',refNo:'R1',itemId:'i1',date:'2026-12-01',cartons:1,m2:1.44}];
 const {window:w}=await bootPage(st);const o=w.eval("(()=>{let k=jalaliYM('2026-12-01'); return monthlyOutgoing_(k.y,k.m)})()");
 assert.ok(Math.abs(o.m2-17.6)<1e-8);assert.ok(Math.abs(o.retM2-1.44)<1e-8);assert.equal(o.ret,1);
 const select=w.document.getElementById('kardexColleague');select.innerHTML='<option value="همکار">همکار</option>';select.value='همکار';w.renderKardex();
 const text=w.document.getElementById('kardexTable').textContent;assert.match(text,/17[.,٫]6/);
 const html=w.eval('buildReceiptHtml(state.waybills[0])'); assert.match(html,/14[.,٫]4/);
 const trip={lines:[{idx:0,itemId:'i1',cartons:5}],date:'2026-12-01'};const bill=w.eval('state.waybills[0]');bill.trips=[trip];
 assert.match(w.loadingReceiptHtml_(bill,trip),/7[.,٫]2/);w.close();
});

test('حذف از پنجره و آرشیو نیز مسیر امن اسناد وابسته را طی می‌کند',async()=>{
 const st=seed();st.returns=[{id:'ret',refNo:st.waybills[0].no,itemId:'i1',cartons:1,m2:1.44}];const {window:w}=await bootPage(st);
 const before=w.eval('state.items[0].stockM2');w.removeWaybillCompletely('w1');assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),before);w.close();
});

test('ثبت واردسازی پس از کاهش موجودی و شماره تکراری رد می‌شود',async()=>{
 const st=seed();st.items[0].stockM2=2;const {window:w}=await bootPage(st);
 w._impPlan=[{no:'IMP',customer:'الف',lines:[{itemId:'i1',cartons:10}]}];w.commitImport();
 assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),2);
 w._impPlan=[{no:st.waybills[0].no,customer:'الف',lines:[{itemId:'i1',cartons:1}]}];w.commitImport();
 assert.equal(w.eval('state.waybills.length'),1);assert.equal(w.eval('state.items[0].stockM2'),2);w.close();
});
test('سند بدون نرخ تاریخی در رسید و کارتکس هشدار دارد',async()=>{
 const st=seed();st.settings.digits='en';st.waybills[0].colleague='همکار';delete st.waybills[0].items[0].m2PerCarton;delete st.waybills[0].items[0].m2;
 const {window:w}=await bootPage(st);assert.match(w.eval('buildReceiptHtml(state.waybills[0])'),/نرخ تاریخی/);
 const select=w.document.getElementById('kardexColleague');select.innerHTML='<option value="همکار">همکار</option>';select.value='همکار';w.renderKardex();assert.match(w.document.getElementById('kardexTable').textContent,/نرخ تاریخی/);
 const t={lines:[{itemId:'i1',cartons:1}],date:'2026-12-01'}, bill=w.eval('state.waybills[0]');bill.trips=[t];assert.match(w.loadingReceiptHtml_(bill,t),/نرخ تاریخی/);w.close();
});
test('اکسل حواله و کارتکس متراژ ثبت‌شده را با نرخ جدید کالا جابه‌جا نمی‌کنند',async()=>{
 const st=seed();st.items[0].m2PerCarton=1.6;st.waybills[0].colleague='همکار';st.waybills[0].items=[{itemId:'i1',cartons:10,loaded:0,m2PerCarton:1.44}];
 const {window:w}=await bootPage(st);let rows;w.XLSX={utils:{json_to_sheet(x){rows=x;return{}},book_new(){return{}},book_append_sheet(){}},writeFile(){}};
 w.exportWaybillExcel('w1');assert.equal(rows[0]['متراژ'],14.4);
 const select=w.document.getElementById('kardexColleague');select.innerHTML='<option value="همکار">همکار</option>';select.value='همکار';w.exportKardexExcel();assert.equal(rows[0]['متراژ'],14.4);w.close();
});
test('ویرایش اقلام با ردیف کالای نامعتبر تمام تغییرات را رد می‌کند',async()=>{
 const st=seed();const {window:w}=await bootPage(st);w.editWaybillLines('w1');w.document.querySelector('#wlAdd').click();
 const rows=w.document.querySelectorAll('.wl');rows[1].querySelector('.wl-item').value='کالای نامعتبر';rows[1].querySelector('.wl-c').value='2';
 w.document.querySelector('#wlSave').click();assert.equal(w.eval('state.items[0].stockM2'),21.6);assert.equal(w.eval('state.waybills[0].items.length'),1);assert.ok(w.document.querySelector('#wlSave'));w.close();
});
test('چاپ کارتکس و شکستگی نرخ تاریخی را نمایش می‌دهد',async()=>{
 const st=seed();st.settings.digits='en';st.items[0].m2PerCarton=1.6;st.waybills[0].colleague='همکار';st.waybills[0].items=[{itemId:'i1',cartons:10,loaded:0,m2PerCarton:1.44}];
 const {window:w}=await bootPage(st);let printed='';w.printHtmlNow=html=>{printed=html};const select=w.document.getElementById('kardexColleague');select.innerHTML='<option value="همکار">همکار</option>';select.value='همکار';w.printKardex();assert.match(printed,/14[.,٫]4/);
 w.eval("state.waybills[0].kind='breakage'");w.prompt=()=> '2026-12';w.printBreakage();assert.match(printed,/14[.,٫]4/);w.close();
});
