/* خواندن حواله کاغذی از عکس: منطق خالص استخراج + endpoint سرور.
   اولویت سهمیه: اول Gemini موجود، Moondream کلودفلر فقط پشتیبان
   با سقف روزانه سخت و کم تا سهمیه کاشی‌چین گرسنه نماند. */
const test = require('node:test');
const assert = require('node:assert');
const Ocr = require('../lib/waybill-ocr.js');
const endpoint = require('../api/waybill-ocr.js');

test('متن مدل با حصار JSON و متن اضافه دورش خوانده می‌شود و متن خراب رد می‌شود', () => {
  assert.deepStrictEqual(
    Ocr.parseModelText('```json\n{"waybill_no":"12"}\n```'), { waybill_no: '12' });
  assert.deepStrictEqual(
    Ocr.parseModelText('نتیجه: {"waybill_no":"13"} تمام'), { waybill_no: '13' });
  assert.strictEqual(Ocr.parseModelText('هیچ JSONی نیست'), null);
  assert.strictEqual(Ocr.parseModelText(''), null);
});

test('حواله خروجی فارسی با ارقام فارسی و تاریخ شمسی به شکل فرم درمی‌آید', () => {
  const result = Ocr.normalizeOcrResult({
    type: 'outgoing',
    waybill_no: '۷۳۳۵',
    customer: 'همکار دقیق گردفرامرز',
    destination: 'یزد',
    date: '۱۴۰۵/۱۰/۶',
    lines: [
      { name: 'پرادو', code: '۲۰۱', qty: '۱۰', unit: 'کارتن', size: '60×60' },
      { name: 'آفتاب', code: null, qty: null }
    ],
    unreadable: ['تلفن مشتری خوانا نبود']
  });
  assert.strictEqual(result.type, 'outgoing');
  assert.strictEqual(result.fields.no, '7335');
  assert.strictEqual(result.fields.customer, 'همکار دقیق گردفرامرز');
  assert.strictEqual(result.fields.city, 'یزد');
  assert.strictEqual(result.fields.date, '2026-12-27');
  assert.strictEqual(result.fields.dateRaw, '۱۴۰۵/۱۰/۶');
  assert.deepStrictEqual(result.lines.map((l) => [l.name, l.code, l.cartons]),
    [['پرادو', '201', 10], ['آفتاب', '', null]]);
  assert.match(result.warnings.join(' '), /تعداد ردیف ۲/);
  assert.match(result.warnings.join(' '), /خوانا نبود: تلفن مشتری/);
  const summary = Ocr.ocrSummaryText(result);
  assert.match(summary, /هنوز هیچ‌چیز ثبت نشده/);
  assert.match(summary, /پرادو/);
});

test('انتخاب فرم پارسا بر حدس مدل مقدم است و تأمین‌کننده ورودی پر می‌شود', () => {
  const result = Ocr.normalizeOcrResult({
    type: 'outgoing', customer: 'کاشی ستاره', date: '05/10/06',
    items: [{ product: 'مهتاب', quantity: 25 }]
  }, 'incoming');
  assert.strictEqual(result.type, 'incoming');
  assert.strictEqual(result.typeGuessed, false);
  assert.strictEqual(result.fields.supplier, 'کاشی ستاره');
  assert.strictEqual(result.fields.date, '2026-12-27');
  assert.match(result.warnings.join(' '), /دو رقمی/);
  assert.strictEqual(result.lines[0].cartons, 25);
});

test('تاریخ و تعداد نامفهوم حدس زده نمی‌شوند', () => {
  assert.strictEqual(Ocr.parseOcrDate('دی ماه').iso, '');
  assert.match(Ocr.parseOcrDate('دی ماه').warning, /قالبش روشن نیست/);
  assert.strictEqual(Ocr.parseQty('نامشخص'), null);
  assert.strictEqual(Ocr.parseQty(0), null);
  assert.strictEqual(Ocr.parseQty('۱٬۲۰۰'), 1200);
  const empty = Ocr.normalizeOcrResult({ type: null, lines: [] });
  assert.strictEqual(empty.hasAny, false);
});

test('زنجیره ارائه‌دهنده: Gemini اول، کلودفلر پشتیبان سقف‌دار', () => {
  const both = endpoint._test.config({
    GEMINI_API_KEY: 'g', CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32),
    CLOUDFLARE_API_TOKEN: 't', MOBO_SUPABASE_URL: 'https://x.supabase.co',
    MOBO_SUPABASE_ANON_KEY: 'anon'
  });
  assert.deepStrictEqual(endpoint._test.ocrProviderChain(both), ['gemini', 'cloudflare']);
  assert.strictEqual(endpoint._test.isConfigured(both), true);
  assert.strictEqual(both.cloudflareDailyCap, 10);

  const cfOnly = endpoint._test.config({
    CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 't'
  });
  assert.deepStrictEqual(endpoint._test.ocrProviderChain(cfOnly), ['cloudflare']);

  // سقف صفر یعنی کلودفلر کاملاً خاموش؛ سقف بزرگ هم از ۵۰ بالاتر نمی‌رود.
  const off = endpoint._test.config({
    CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 't',
    CLOUDFLARE_OCR_DAILY_CAP: '0'
  });
  assert.deepStrictEqual(endpoint._test.ocrProviderChain(off), []);
  assert.strictEqual(endpoint._test.parseDailyCap('999'), 50);
  assert.strictEqual(endpoint._test.parseDailyCap('خراب'), 10);
  assert.strictEqual(endpoint._test.parseDailyCap('3'), 3);
  assert.deepStrictEqual(endpoint._test.ocrProviderChain(endpoint._test.config({})), []);
});

test('سقف روزانه کلودفلر رزرو می‌شود و بعد از پر شدن دیگر اجازه نمی‌دهد', () => {
  endpoint._test.cloudflareDaily.clear();
  const cfg = endpoint._test.config({ CLOUDFLARE_OCR_DAILY_CAP: '2' });
  assert.strictEqual(endpoint._test.cloudflareCapStatus(cfg).remaining, 2);
  assert.strictEqual(endpoint._test.reserveCloudflareCall(cfg).remaining, 1);
  assert.strictEqual(endpoint._test.reserveCloudflareCall(cfg).remaining, 0);
  assert.strictEqual(endpoint._test.reserveCloudflareCall(cfg), null);
  endpoint._test.cloudflareDaily.clear();
});

test('ورودی عکس فقط قالب مجاز و اندازه محدود قبول می‌کند', () => {
  const base64 = Buffer.alloc(300, 7).toString('base64');
  const ok = endpoint._test.parseImageInput({ image: 'data:image/jpeg;base64,' + base64 });
  assert.strictEqual(ok.mimeType, 'image/jpeg');
  assert.strictEqual(endpoint._test.parseImageInput(
    { image: 'data:image/gif;base64,' + base64 }), null);
  assert.strictEqual(endpoint._test.parseImageInput({ image: 'not-base64!!' }), null);
  assert.strictEqual(endpoint._test.parseImageInput({}), null);
});

/* ---------- endpoint با fetch ساختگی: مدیر، Gemini، پشتیبان و سقف ---------- */

const IMAGE = 'data:image/jpeg;base64,' + Buffer.alloc(300, 7).toString('base64');
const MODEL_JSON = JSON.stringify({
  type: 'outgoing', waybill_no: '7335', customer: 'احمدی', destination: 'یزد',
  date: '1405/10/6', lines: [{ name: 'پرادو', code: '201', qty: 10 }]
});

function mockRes() {
  return {
    statusCode: 0, headers: {}, body: '',
    setHeader(k, v) { this.headers[k] = v; },
    end(body) { this.body = body || ''; },
    json() { return JSON.parse(this.body); }
  };
}

async function runHandler({ userId, geminiOk, body, openRouterEnabled }) {
  const calls = [];
  const realFetch = global.fetch;
  const savedEnv = { ...process.env };
  Object.assign(process.env, {
    GEMINI_API_KEY: 'test-gemini',
    CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32),
    CLOUDFLARE_API_TOKEN: 'test-cf',
    CLOUDFLARE_OCR_DAILY_CAP: '1',
    OPENROUTER_API_KEY: 'test-openrouter',
    OPENROUTER_OCR_ENABLED: openRouterEnabled ? '1' : '',
    MOBO_SUPABASE_URL: 'https://example.supabase.co',
    MOBO_SUPABASE_ANON_KEY: 'anon'
  });
  global.fetch = async (url) => {
    const href = String(url);
    calls.push(href);
    const json = (obj, status) => ({
      ok: (status || 200) < 300, status: status || 200,
      json: async () => obj
    });
    if (href.includes('/auth/v1/user')) return json({ id: userId });
    if (href.includes('/rest/v1/warehouse_memberships')) return json([{ role: 'manager' }]);
    if (href.includes('generativelanguage.googleapis.com')) {
      return geminiOk
        ? json({ candidates: [{ content: { parts: [{ text: MODEL_JSON }] } }] })
        : json({ error: {} }, 500);
    }
    if (href.includes('openrouter.ai')) {
      return json({ choices: [{ message: { content: MODEL_JSON } }] });
    }
    if (href.includes('api.cloudflare.com')) {
      return json({ success: true, result: { answer: MODEL_JSON } });
    }
    throw new Error('unexpected fetch: ' + href);
  };
  try {
    const res = mockRes();
    await endpoint({
      method: 'POST',
      headers: { authorization: 'Bearer token' },
      body: body || { image: IMAGE, type: 'outgoing' }
    }, res);
    return { res, calls };
  } finally {
    global.fetch = realFetch;
    process.env = savedEnv;
  }
}

test('endpoint اول Gemini را صدا می‌زند و کلودفلر دست نمی‌خورد', async () => {
  endpoint._test.cloudflareDaily.clear();
  const { res, calls } = await runHandler({ userId: 'u-gemini', geminiOk: true });
  assert.strictEqual(res.statusCode, 200);
  const data = res.json();
  assert.strictEqual(data.provider, 'gemini');
  assert.strictEqual(data.result.fields.no, '7335');
  assert.strictEqual(data.cloudflareCap.remaining, 1);
  assert.ok(!calls.some((u) => u.includes('api.cloudflare.com')),
    'وقتی Gemini جواب می‌دهد نباید سهمیه کلودفلر مصرف شود');
});

test('Gemini که نیاید، Moondream پشتیبان با سقف روزانه صدا زده می‌شود و سقف پر دیگر صدا نمی‌زند', async () => {
  endpoint._test.cloudflareDaily.clear();
  const first = await runHandler({ userId: 'u-cf-1', geminiOk: false });
  assert.strictEqual(first.res.statusCode, 200);
  assert.strictEqual(first.res.json().provider, 'cloudflare');
  assert.strictEqual(first.res.json().cloudflareCap.remaining, 0);
  assert.ok(first.calls.some((u) =>
    u.includes('/ai/run/@cf/moondream/moondream3.1-9B-A2B')));

  const second = await runHandler({ userId: 'u-cf-2', geminiOk: false });
  assert.strictEqual(second.res.statusCode, 502);
  assert.strictEqual(second.res.json().provider_code, 'cloudflare_daily_cap_reached');
  assert.ok(!second.calls.some((u) => u.includes('api.cloudflare.com')),
    'سقف پر یعنی هیچ فراخوانی کلودفلر، برای حفظ سهمیه کاشی‌چین');
  endpoint._test.cloudflareDaily.clear();
});

test('وضعیت سقف برای UI بدون مصرف سهمیه برمی‌گردد', async () => {
  endpoint._test.cloudflareDaily.clear();
  const { res, calls } = await runHandler({
    userId: 'u-status', geminiOk: true, body: { kind: 'status' }
  });
  assert.strictEqual(res.statusCode, 200);
  assert.deepStrictEqual(res.json().providers, ['gemini', 'cloudflare']);
  assert.strictEqual(res.json().cloudflareCap.limit, 1);
  assert.strictEqual(res.json().cloudflareCap.remaining, 1);
  assert.ok(!calls.some((u) => u.includes('generativelanguage') || u.includes('cloudflare.com')));
});

test('OpenRouter با کلید تنها خاموش است و فقط با فعال‌سازی صریح دوم زنجیره می‌شود', () => {
  const keyOnly = endpoint._test.config({
    GEMINI_API_KEY: 'g', OPENROUTER_API_KEY: 'or',
    CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 't'
  });
  assert.deepStrictEqual(endpoint._test.ocrProviderChain(keyOnly), ['gemini', 'cloudflare'],
    'بدون OPENROUTER_OCR_ENABLED=1 نباید عکس حواله به سرویس رایگان برود');
  const enabled = endpoint._test.config({
    GEMINI_API_KEY: 'g', OPENROUTER_API_KEY: 'or', OPENROUTER_OCR_ENABLED: '1',
    CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 't'
  });
  assert.deepStrictEqual(endpoint._test.ocrProviderChain(enabled),
    ['gemini', 'openrouter', 'cloudflare']);
  assert.strictEqual(enabled.openRouterModel, 'nvidia/nemotron-3.5-super-vl:free');
});

test('Gemini که نیاید و OpenRouter صریحاً فعال باشد، او می‌خواند و کلودفلر دست نمی‌خورد', async () => {
  endpoint._test.cloudflareDaily.clear();
  const { res, calls } = await runHandler({
    userId: 'u-openrouter', geminiOk: false, openRouterEnabled: true
  });
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.json().provider, 'openrouter');
  assert.ok(calls.some((u) => u.includes('openrouter.ai/api/v1/chat/completions')));
  assert.ok(!calls.some((u) => u.includes('api.cloudflare.com')));
  assert.strictEqual(res.json().cloudflareCap.remaining, 1);
});
