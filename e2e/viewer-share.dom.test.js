/* ============================================================
   تست‌های viewer.html (موجودی آنلاین با ورود) و share.html
   (موجودی داخل لینک): رندر، فیلتر، مرتب‌سازی و خنثی‌سازی XSS.
   اجرا: node --test e2e/viewer-share.dom.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html' };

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

async function bootFile(page, opts) {
  opts = opts || {};
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, page), 'utf8'), {
    runScripts: 'dangerously',
    resources: localResources,
    pretendToBeVisual: false,
    url: opts.url || ('http://localhost/' + page),
    virtualConsole: vc,
    beforeParse(window) {
      if (opts.supabase) window.supabase = { createClient: () => opts.supabase };
    }
  });
  const { window } = dom;
  await new Promise(resolve => {
    if (window.document.readyState === 'complete') return resolve();
    window.addEventListener('load', () => resolve());
    setTimeout(resolve, 2500);
  });
  await new Promise(r => setTimeout(r, 30));
  return window;
}

async function waitFor(fn, timeoutMs) {
  const end = Date.now() + (timeoutMs || 3000);
  while (Date.now() < end) {
    if (fn()) return true;
    await new Promise(r => setTimeout(r, 10));
  }
  return !!fn();
}

function mockSupabase(cfg) {
  cfg = cfg || {};
  const calls = { eq: [], signIn: [] };
  const client = {
    auth: {
      getSession: async () => ({ data: { session: cfg.session === false ? null : { user: { id: 'u1' } } } }),
      signInWithPassword: async creds => { calls.signIn.push(creds); return { error: cfg.signInError || null }; },
      signOut: async () => ({})
    },
    from() {
      const b = {
        select() { return b; },
        eq(col, val) { calls.eq.push([col, val]); return b; },
        then(resolve, reject) {
          return Promise.resolve(cfg.error ? { data: null, error: cfg.error } : { data: cfg.rows || [], error: null }).then(resolve, reject);
        }
      };
      return b;
    }
  };
  return { client, calls };
}

const ROWS = [
  { code: 'ST-1001', name: 'آبادیس', size: '60×60', grade: '1', stock_m2: 100, m2_per_carton: 1.44, cartons_per_pallet: 40, brand: 'ستاره', updated_at: '2026-12-20T10:00:00.000Z' },
  { code: 'ST-2002', name: '<img src=x onerror=alert(1)>', size: '60×60', grade: '2', stock_m2: 11, m2_per_carton: 3, cartons_per_pallet: 10, brand: '', updated_at: '2026-12-21T10:00:00.000Z' },
  { code: 'AM-3003', name: 'طرح کوچک', size: '30×30', grade: '1', stock_m2: 50, m2_per_carton: 0, cartons_per_pallet: 0, brand: 'امین', updated_at: '2026-12-19T10:00:00.000Z' }
];

/* ---------- viewer.html ---------- */

test('viewer: نشست فعال موجودی را گروه‌بندی‌شده و ایمن رندر می‌کند', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: true });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  const list = () => window.document.getElementById('list').innerHTML;
  assert.ok(await waitFor(() => list().indexOf('آبادیس') !== -1), 'موجودی باید بارگیری شود: ' + window.document.getElementById('status').textContent);
  assert.ok(list().indexOf('سایز 60×60') !== -1, 'گروه سایز باید باشد');
  assert.ok(list().indexOf('>001<') !== -1 || list().indexOf('001') !== -1, 'کد کوتاه‌شده باید بیاید');
  assert.ok(list().indexOf('<img src=x onerror') === -1, 'HTML تزریقی نباید خام بیاید');
  assert.ok(list().indexOf('&lt;img') !== -1, 'نام مخرب باید escape شود');
  assert.ok(list().indexOf('<td>69</td>') !== -1, 'کارتن موجودی ۱۰۰ متر با ۱٫۴۴ باید ۶۹ شود (floor)');
  assert.ok(list().indexOf('<td>3</td>') !== -1, 'کارتن ۱۱ متر با ۳ باید ۳ شود نه ۴');
  const sizes = window.document.getElementById('fSize').options;
  assert.strictEqual(sizes.length, 3, 'دو سایز + گزینه همه');
  assert.ok(window.document.getElementById('upd').innerHTML.indexOf('آخرین به‌روزرسانی') !== -1);
});

test('viewer: جست‌وجو و فیلتر سایز فهرست را محدود می‌کند', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: true });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  const listEl = window.document.getElementById('list');
  assert.ok(await waitFor(() => listEl.innerHTML.indexOf('آبادیس') !== -1));
  const q = window.document.getElementById('q');
  q.value = 'آبادیس';
  q.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.ok(listEl.innerHTML.indexOf('آبادیس') !== -1);
  assert.ok(listEl.innerHTML.indexOf('طرح کوچک') === -1, 'جست‌وجو باید سطر نامربوط را حذف کند');
  q.value = 'zzz';
  q.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.ok(listEl.innerHTML.indexOf('کالایی پیدا نشد') !== -1);
  q.value = '';
  const fs = window.document.getElementById('fSize');
  fs.value = '30×30';
  fs.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.ok(listEl.innerHTML.indexOf('طرح کوچک') !== -1);
  assert.ok(listEl.innerHTML.indexOf('آبادیس') === -1, 'فیلتر سایز باید ۶۰×۶۰ها را حذف کند');
});

test('viewer: مرتب‌سازی برحسب بیشترین متراژ در گروه سایز اعمال می‌شود', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: true });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  const listEl = window.document.getElementById('list');
  assert.ok(await waitFor(() => listEl.innerHTML.indexOf('آبادیس') !== -1));
  const sort = window.document.getElementById('sort');
  sort.value = 'stockDesc';
  sort.dispatchEvent(new window.Event('input', { bubbles: true }));
  const html = listEl.innerHTML;
  assert.ok(html.indexOf('آبادیس') < html.indexOf('&lt;img'), 'در گروه ۶۰×۶۰، موجودی ۱۰۰ باید پیش از ۱۱ بیاید');
});

test('viewer: بدون نشست فرم ورود دیده می‌شود و ورود موفق رمز را پاک می‌کند', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: false });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  assert.ok(await waitFor(() => window.document.getElementById('login').style.display === ''), 'فرم ورود باید نمایش داده شود');
  assert.strictEqual(window.document.getElementById('app').style.display, 'none');
  window.document.getElementById('email').value = 'viewer@example.com';
  window.document.getElementById('pass').value = 'secret-1';
  window.document.getElementById('btnLogin').click();
  assert.ok(await waitFor(() => window.document.getElementById('app').style.display === ''), 'بعد از ورود باید موجودی بیاید');
  assert.strictEqual(window.document.getElementById('pass').value, '', 'رمز نباید در فیلد بماند');
  assert.strictEqual(mock.calls.signIn[0].email, 'viewer@example.com');
});

test('viewer: خطای ورود در فرم نوشته می‌شود و وارد برنامه نمی‌شود', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: false, signInError: { message: 'Invalid credentials' } });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  assert.ok(await waitFor(() => window.document.getElementById('login').style.display === ''));
  window.document.getElementById('email').value = 'viewer@example.com';
  window.document.getElementById('pass').value = 'wrong';
  window.document.getElementById('btnLogin').click();
  assert.ok(await waitFor(() => window.document.getElementById('loginErr').textContent.indexOf('ورود ناموفق: Invalid credentials') !== -1),
    'خطای ورود باید نمایش داده شود: ' + window.document.getElementById('loginErr').textContent);
  assert.strictEqual(window.document.getElementById('app').style.display, 'none');
});

test('viewer: خطای دریافت موجودی به کاربر گفته می‌شود', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: true, error: { message: 'boom-row' } });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  assert.ok(await waitFor(() => window.document.getElementById('status').textContent.indexOf('boom-row') !== -1),
    'خطا باید در وضعیت بیاید: ' + window.document.getElementById('status').textContent);
  assert.strictEqual(window.document.getElementById('app').style.display, 'none');
});

test('viewer: موجودی خالی پیام راهنما می‌دهد', async (t) => {
  const mock = mockSupabase({ rows: [], session: true });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  assert.ok(await waitFor(() => window.document.getElementById('status').textContent.indexOf('موجودی منتشر نشده') !== -1),
    'پیام خالی‌بودن باید بیاید: ' + window.document.getElementById('status').textContent);
});

test('viewer: تغییر انبار، پرس‌وجو را با warehouse_id تازه تکرار می‌کند', async (t) => {
  const mock = mockSupabase({ rows: ROWS, session: true });
  const window = await bootFile('viewer.html', { supabase: mock.client });
  t.after(() => window.close());
  assert.ok(await waitFor(() => window.document.getElementById('list').innerHTML.indexOf('آبادیس') !== -1));
  const wh = window.document.getElementById('whSel');
  wh.value = 'amin';
  wh.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.ok(await waitFor(() => mock.calls.eq.some(([c, v]) => c === 'warehouse_id' && v === 'amin')), 'باید با amin پرس‌وجو شود: ' + JSON.stringify(mock.calls.eq));
});

test('viewer: نبود کلاینت Supabase پیام «هنوز وصل نیست» می‌دهد', async (t) => {
  const window = await bootFile('viewer.html', {});
  t.after(() => window.close());
  assert.ok(await waitFor(() => window.document.getElementById('status').textContent.indexOf('هنوز به سرور وصل نیست') !== -1),
    'پیام قطع‌بودن باید بیاید: ' + window.document.getElementById('status').textContent);
});

/* ---------- share.html ---------- */

const b64url = obj => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64')
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const FUTURE = () => Date.now() + 24 * 3600 * 1000;

test('share: لینک معتبر موجودی فارسی را با کلیدهای کوتاه رندر می‌کند', async (t) => {
  const payload = b64url({
    title: 'موجودی یزد', exp: FUTURE(),
    rows: [
      { c: 'ST-1001', n: 'آبادیس', s: '60×60', g: '1', b: 'ستاره', m: 100 },
      { c: 'ST-2002', n: 'طرح دوم', s: '30×30', g: '2', b: '', m: 25.5 }
    ]
  });
  const window = await bootFile('share.html', { url: 'http://localhost/share.html#' + payload });
  t.after(() => window.close());
  const html = window.document.getElementById('list').innerHTML;
  assert.ok(html.indexOf('آبادیس') !== -1, 'نام فارسی باید رندر شود');
  assert.ok(html.indexOf('1001') !== -1, 'کد کوتاه‌شده باید بیاید');
  const meta = window.document.getElementById('meta').textContent;
  assert.ok(meta.indexOf('موجودی یزد') !== -1 && meta.indexOf('2 کالا') !== -1, 'متای صفحه: ' + meta);
  assert.notStrictEqual(window.document.getElementById('filters').style.display, 'none');
});

test('share: نام مخرب در لینک escape می‌شود', async (t) => {
  const payload = b64url({ exp: FUTURE(), rows: [{ c: 'X1', n: '<script>alert(1)<\/script>', s: '60×60', g: '1', m: 5 }] });
  const window = await bootFile('share.html', { url: 'http://localhost/share.html#' + payload });
  t.after(() => window.close());
  const html = window.document.getElementById('list').innerHTML;
  assert.ok(html.indexOf('<script>alert') === -1, 'تگ تزریقی نباید خام بیاید');
  assert.ok(html.indexOf('&lt;script&gt;') !== -1, 'نام باید escape شده باشد');
});

test('share: لینک منقضی موجودی را نشان نمی‌دهد', async (t) => {
  const payload = b64url({ exp: Date.now() - 1000, rows: [{ c: 'X1', n: 'آبادیس', s: '60×60', g: '1', m: 5 }] });
  const window = await bootFile('share.html', { url: 'http://localhost/share.html#' + payload });
  t.after(() => window.close());
  assert.ok(window.document.getElementById('status').textContent.indexOf('مهلت این لینک به‌سر رسیده') !== -1,
    'پیام انقضا باید بیاید: ' + window.document.getElementById('status').textContent);
  assert.strictEqual(window.document.getElementById('list').innerHTML, '');
  assert.ok(window.document.getElementById('meta').textContent.indexOf('منقضی‌شده') !== -1);
});

test('share: هش خراب یا نبود داده پیام لینک نامعتبر می‌دهد', async (t) => {
  for (const hash of ['!!!not-base64!!!', '']) {
    const window = await bootFile('share.html', { url: 'http://localhost/share.html' + (hash ? '#' + hash : '') });
    assert.ok(window.document.getElementById('status').textContent.indexOf('لینک نامعتبر است') !== -1,
      'برای هش «' + hash + '» باید نامعتبر باشد: ' + window.document.getElementById('status').textContent);
    window.close();
  }
  const notRows = b64url({ exp: FUTURE(), rows: { a: 1 } });
  const window = await bootFile('share.html', { url: 'http://localhost/share.html#' + notRows });
  t.after(() => window.close());
  assert.ok(window.document.getElementById('status').textContent.indexOf('لینک نامعتبر است') !== -1, 'rows غیرآرایه‌ای باید رد شود');
});

test('share: کلیدهای بلند و فیلترهای جست‌وجو/سایز کار می‌کنند', async (t) => {
  const payload = b64url({
    exp: FUTURE(),
    rows: [
      { code: 'ST-1001', name: 'آبادیس', size: '60×60', grade: '1', brand: 'ستاره', stock: 100 },
      { code: 'AM-3003', name: 'طرح کوچک', size: '30×30', grade: '1', brand: 'امین', stock: 50 }
    ]
  });
  const window = await bootFile('share.html', { url: 'http://localhost/share.html#' + payload });
  t.after(() => window.close());
  const listEl = window.document.getElementById('list');
  const q = window.document.getElementById('q');
  q.value = 'آبادیس';
  q.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.ok(listEl.innerHTML.indexOf('آبادیس') !== -1 && listEl.innerHTML.indexOf('طرح کوچک') === -1, 'جست‌وجو باید محدود کند');
  const fs = window.document.getElementById('fSize');
  fs.value = '30×30';
  fs.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.ok(listEl.innerHTML.indexOf('کالایی پیدا نشد') !== -1, 'ترکیب جست‌وجوی آبادیس + سایز ۳۰ خالی است');
  q.value = '';
  q.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.ok(listEl.innerHTML.indexOf('طرح کوچک') !== -1 && listEl.innerHTML.indexOf('آبادیس') === -1, 'فیلتر سایز باید تنها ۳۰×۳۰ را نشان دهد');
});
