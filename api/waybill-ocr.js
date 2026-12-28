'use strict';

/*
 * خواندن حواله کاغذی از عکس — فقط سمت سرور.
 * عکس را خود پارسا می‌دهد و فقط همان عکس برای مدل بینایی فرستاده
 * می‌شود؛ هیچ داده مشتری/موجودی دیگری همراهش نیست و عکس جایی
 * ذخیره نمی‌شود. برای اینکه سهمیه کلودفلرِ پروژه کاشی‌چین گرسنه
 * نماند، مسیر اصلی Gemini موجود است، OpenRouter رایگان پشتیبان دوم
 * است ولی به‌خاطر هشدار حریم خصوصی‌اش (داده محرمانه/شخصی نفرستید)
 * پیش‌فرض خاموش است و فقط با OPENROUTER_OCR_ENABLED=1 روشن می‌شود،
 * و Cloudflare Moondream (@cf/moondream/moondream3.1-9B-A2B)
 * آخرین پشتیبان است، با سقف روزانه سخت و کم (پیش‌فرض ۱۰ عکس در
 * روز، با env قابل تنظیم).
 * هر دو env-gated‌اند و کلیدها
 * هرگز به مرورگر نمی‌روند. بدون نشست معتبر Supabase و عضویت مدیر
 * انبار «setareh» هیچ درخواستی اجرا نمی‌شود (مثل /api/mobo-chat).
 * خروجی فقط فیلدهای خوانده‌شده است؛ ثبت حواله همیشه با پارسا است.
 */

const WaybillOcr = require('../lib/waybill-ocr.js');

const MOONDREAM_MODEL = '@cf/moondream/moondream3.1-9B-A2B';
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT = 20; // عکس سنگین‌تر از چت است؛ سقف ساعتی جدا و کمتر.
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_BASE64_CHARS = 4_200_000;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const DEFAULT_OPENROUTER_VISION_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
const DEFAULT_GEMINI_OCR_MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const buckets = new Map();
const cloudflareDaily = new Map(); // روز (تهران) -> تعداد فراخوانی Moondream
const DEFAULT_CLOUDFLARE_DAILY_CAP = 10;
const MAX_CLOUDFLARE_DAILY_CAP = 50;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function cleanText(value, max) {
  return String(value == null ? '' : value).replace(/\u0000/g, '').trim().slice(0, max);
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_BASE64_CHARS + 100000) throw new Error('body_too_large');
    return JSON.parse(req.body || '{}');
  }
  return {};
}

// سقف روزانه Moondream: پیش‌فرض ۱۰، با CLOUDFLARE_OCR_DAILY_CAP قابل
// تنظیم ولی هرگز بالای ۵۰ نمی‌رود تا سهمیه کاشی‌چین حفظ شود. صفر یعنی
// کلودفلر کاملاً خاموش. مقدار خراب یعنی همان پیش‌فرض کم.
function parseDailyCap(value) {
  if (value == null || String(value).trim() === '') return DEFAULT_CLOUDFLARE_DAILY_CAP;
  const n = Number(value);
  if (!isFinite(n) || n < 0) return DEFAULT_CLOUDFLARE_DAILY_CAP;
  return Math.min(Math.floor(n), MAX_CLOUDFLARE_DAILY_CAP);
}

function tehranDay(now) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(now || new Date());
  } catch (_) {
    return new Date(now || Date.now()).toISOString().slice(0, 10);
  }
}

// وضعیت سقف امروز کلودفلر برای نمایش در UI. شمارنده در حافظه نمونه
// سرورلس است (مثل rate limit موجود)؛ سقف سختِ سراسری بین همه نمونه‌ها
// به شمارنده مشترک (مثلاً جدول Supabase) نیاز دارد و در یادداشت انتشار
// به‌عنوان محدودیت گفته شده است.
function cloudflareCapStatus(cfg, now) {
  const day = tehranDay(now);
  const used = cloudflareDaily.get(day) || 0;
  const limit = cfg.cloudflareDailyCap;
  return { day, limit, used, remaining: Math.max(0, limit - used) };
}

// پیش از هر فراخوانی Moondream یک واحد از سقف امروز رزرو می‌شود؛
// اگر سقف پر باشد اصلاً به کلودفلر نمی‌رویم.
function reserveCloudflareCall(cfg, now) {
  const status = cloudflareCapStatus(cfg, now);
  if (status.remaining <= 0) return null;
  cloudflareDaily.set(status.day, status.used + 1);
  if (cloudflareDaily.size > 7) {
    for (const day of cloudflareDaily.keys()) {
      if (day !== status.day) cloudflareDaily.delete(day);
    }
  }
  return cloudflareCapStatus(cfg, now);
}

function config(env) {
  const source = env || process.env;
  return {
    cloudflareAccountId: cleanText(source.CLOUDFLARE_ACCOUNT_ID, 64),
    cloudflareApiToken: cleanText(source.CLOUDFLARE_API_TOKEN, 500),
    geminiKey: cleanText(source.GEMINI_API_KEY, 500),
    geminiOcrModel: cleanText(source.GEMINI_OCR_MODEL, 200),
    openRouterKey: cleanText(source.OPENROUTER_API_KEY, 500),
    openRouterModel: cleanText(source.OPENROUTER_VISION_MODEL, 200) || DEFAULT_OPENROUTER_VISION_MODEL,
    // حریم خصوصی: سرویس رایگان OpenRouter هشدار می‌دهد داده محرمانه یا
    // شخصی نفرستید و حواله نام مشتری دارد؛ پس حتی با کلید هم خاموش است
    // مگر مدیر صریحاً OPENROUTER_OCR_ENABLED=1 گذاشته باشد.
    openRouterEnabled: /^(1|true|yes)$/i.test(cleanText(source.OPENROUTER_OCR_ENABLED, 10)),
    cloudflareDailyCap: parseDailyCap(source.CLOUDFLARE_OCR_DAILY_CAP),
    supabaseUrl: cleanText(source.MOBO_SUPABASE_URL, 300).replace(/\/+$/, ''),
    supabaseAnonKey: cleanText(source.MOBO_SUPABASE_ANON_KEY, 1000)
  };
}

// زنجیره خواندن عکس: اول Gemini موجود، دوم OpenRouter رایگان (فقط با
// فعال‌سازی صریح مدیر، به‌خاطر هشدار حریم خصوصی‌اش)، آخر Moondream
// کلودفلر به‌عنوان پشتیبانِ سقف‌دار؛ فقط ارائه‌دهنده‌ای که envهایش
// کامل است امتحان می‌شود و کلودفلر وقتی سقف روزانه‌اش پر باشد اصلاً
// صدا زده نمی‌شود.
function ocrProviderChain(cfg) {
  const chain = [];
  if (cfg.geminiKey) chain.push('gemini');
  if (cfg.openRouterEnabled && cfg.openRouterKey) chain.push('openrouter');
  if (/^[a-z0-9]{16,64}$/i.test(cfg.cloudflareAccountId) && cfg.cloudflareApiToken &&
      cfg.cloudflareDailyCap > 0) {
    chain.push('cloudflare');
  }
  return chain;
}

function isConfigured(cfg) {
  return Boolean(ocrProviderChain(cfg).length && cfg.supabaseUrl && cfg.supabaseAnonKey);
}

function validHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch (_) {
    return false;
  }
}

function rateLimited(key, now, limit) {
  const at = now || Date.now();
  const recent = (buckets.get(key) || []).filter((time) => at - time < RATE_WINDOW_MS);
  if (recent.length >= (limit || RATE_LIMIT)) {
    buckets.set(key, recent);
    return true;
  }
  recent.push(at);
  buckets.set(key, recent);
  if (buckets.size > 1000) {
    for (const [bucketKey, times] of buckets) {
      if (!times.length || at - times[times.length - 1] >= RATE_WINDOW_MS) buckets.delete(bucketKey);
    }
  }
  return false;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 45000);
  try {
    return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

// همان بررسی مدیر /api/mobo-chat: نشست Supabase + نقش manager در ستاره.
async function verifyManager(cfg, token) {
  const authResponse = await fetchWithTimeout(cfg.supabaseUrl + '/auth/v1/user', {
    method: 'GET',
    headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + token }
  }, 10000);
  if (!authResponse.ok) return null;
  const user = await authResponse.json().catch(() => null);
  if (!user || !user.id) return null;

  const query = new URLSearchParams({
    select: 'role',
    warehouse_id: 'eq.setareh',
    user_id: 'eq.' + user.id,
    limit: '1'
  });
  const membershipResponse = await fetchWithTimeout(
    cfg.supabaseUrl + '/rest/v1/warehouse_memberships?' + query.toString(),
    {
      method: 'GET',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: 'Bearer ' + token,
        Accept: 'application/json'
      }
    },
    10000
  );
  if (!membershipResponse.ok) return null;
  const rows = await membershipResponse.json().catch(() => []);
  if (!Array.isArray(rows) || !rows[0] || rows[0].role !== 'manager') return null;
  return user;
}

// ورودی عکس: data URI یا base64 خام + mimeType. فقط jpeg/png/webp و
// با سقف اندازه؛ هر چیز دیگر پیش از رسیدن به مدل رد می‌شود.
function parseImageInput(body) {
  const raw = String((body && body.image) || '').trim();
  if (!raw || raw.length > MAX_BASE64_CHARS + 100) return null;
  let mimeType = cleanText(body && body.mimeType, 40).toLowerCase();
  let base64 = raw;
  const dataUri = raw.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (dataUri) {
    mimeType = dataUri[1].toLowerCase();
    base64 = dataUri[2];
  }
  base64 = base64.replace(/\s+/g, '');
  if (ALLOWED_MIME.indexOf(mimeType) === -1) return null;
  if (!base64 || base64.length > MAX_BASE64_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    return null;
  }
  const bytes = Math.floor(base64.length * 3 / 4);
  if (bytes < 100 || bytes > MAX_IMAGE_BYTES) return null;
  return { mimeType, base64, dataUri: 'data:' + mimeType + ';base64,' + base64 };
}

function logOcr(fields) {
  // فقط وضعیت و کد خطا؛ نه عکس، نه فیلد خوانده‌شده، نه کلید، نه توکن.
  try { console.log(JSON.stringify(Object.assign({ event: 'waybill_ocr' }, fields))); } catch (_) {}
}

async function callCloudflareMoondream(cfg, image) {
  try {
    const r = await fetchWithTimeout(
      'https://api.cloudflare.com/client/v4/accounts/' +
        encodeURIComponent(cfg.cloudflareAccountId) + '/ai/run/' + MOONDREAM_MODEL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + cfg.cloudflareApiToken
        },
        body: JSON.stringify({
          task: 'query',
          image: image.dataUri,
          question: WaybillOcr.OCR_PROMPT,
          reasoning: false,
          temperature: 0,
          max_tokens: 2048
        })
      }, 45000);
    const data = await r.json().catch(() => null);
    if (!r.ok || !data || data.success === false) {
      logOcr({ provider: 'cloudflare', model: MOONDREAM_MODEL, status: r.status });
      return { ok: false, status: r.status, code: 'cloudflare_ocr_http_' + r.status };
    }
    const result = data.result || {};
    const text = typeof result === 'string' ? result
      : String(result.answer || result.caption || result.response || result.description || '');
    if (!text.trim()) {
      logOcr({ provider: 'cloudflare', model: MOONDREAM_MODEL, status: 502, code: 'empty_answer' });
      return { ok: false, status: 502, code: 'cloudflare_ocr_empty' };
    }
    logOcr({ provider: 'cloudflare', model: MOONDREAM_MODEL, status: 200 });
    return { ok: true, text };
  } catch (e) {
    const code = (e && e.name === 'AbortError') ? 'cloudflare_ocr_timeout' : 'cloudflare_ocr_network';
    logOcr({ provider: 'cloudflare', model: MOONDREAM_MODEL, status: 504, code });
    return { ok: false, status: 504, code };
  }
}

async function callGeminiOcr(cfg, image) {
  const models = cfg.geminiOcrModel
    ? cfg.geminiOcrModel.split(',').map((m) => m.trim()).filter(Boolean)
    : DEFAULT_GEMINI_OCR_MODELS;
  let last = { status: 502, code: 'gemini_ocr_unavailable' };
  for (const model of models) {
    try {
      const r = await fetchWithTimeout(
        'https://generativelanguage.googleapis.com/v1beta/models/' +
          encodeURIComponent(model) + ':generateContent',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.geminiKey },
          body: JSON.stringify({
            contents: [{
              role: 'user',
              parts: [
                { text: WaybillOcr.OCR_PROMPT },
                { inlineData: { mimeType: image.mimeType, data: image.base64 } }
              ]
            }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 2048,
              responseMimeType: 'application/json'
            }
          })
        }, 45000);
      if (!r.ok) {
        last = { status: r.status, code: 'gemini_ocr_http_' + r.status };
        logOcr({ provider: 'gemini', model, status: r.status });
        if (r.status === 404 || r.status === 429 || r.status >= 500) continue;
        break;
      }
      const data = await r.json().catch(() => null);
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
        Array.isArray(data.candidates[0].content.parts) ? data.candidates[0].content.parts : [];
      const text = parts.map((p) => p.text || '').join('').trim();
      if (!text) {
        last = { status: 502, code: 'gemini_ocr_empty' };
        continue;
      }
      logOcr({ provider: 'gemini', model, status: 200 });
      return { ok: true, text };
    } catch (e) {
      last = { status: 504, code: (e && e.name === 'AbortError') ? 'gemini_ocr_timeout' : 'gemini_ocr_network' };
      logOcr({ provider: 'gemini', model, status: last.status, code: last.code });
    }
  }
  return { ok: false, status: last.status, code: last.code };
}

async function callOpenRouterOcr(cfg, image) {
  // پشتیبان رایگان دوم؛ سقف‌های رایگانش حدود ۲۰ درخواست در دقیقه و
  // ۵۰ در روز است و rate limit ساعتی خودمان پایین‌تر از آن نگهش می‌دارد.
  try {
    const r = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + cfg.openRouterKey,
        'X-Title': 'Setareh warehouse waybill OCR'
      },
      body: JSON.stringify({
        model: cfg.openRouterModel,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: WaybillOcr.OCR_PROMPT },
            { type: 'image_url', image_url: { url: image.dataUri } }
          ]
        }],
        temperature: 0,
        max_tokens: 2048
      })
    }, 45000);
    const data = await r.json().catch(() => null);
    if (!r.ok || !data || data.error) {
      logOcr({ provider: 'openrouter', model: cfg.openRouterModel, status: r.status });
      return { ok: false, status: r.status, code: 'openrouter_ocr_http_' + r.status };
    }
    const message = data.choices && data.choices[0] && data.choices[0].message;
    let text = '';
    if (message && typeof message.content === 'string') text = message.content;
    else if (message && Array.isArray(message.content)) {
      text = message.content.map((part) => (part && part.text) || '').join('');
    }
    if (!text.trim()) {
      logOcr({ provider: 'openrouter', model: cfg.openRouterModel, status: 502, code: 'empty_answer' });
      return { ok: false, status: 502, code: 'openrouter_ocr_empty' };
    }
    logOcr({ provider: 'openrouter', model: cfg.openRouterModel, status: 200 });
    return { ok: true, text };
  } catch (e) {
    const code = (e && e.name === 'AbortError') ? 'openrouter_ocr_timeout' : 'openrouter_ocr_network';
    logOcr({ provider: 'openrouter', model: cfg.openRouterModel, status: 504, code });
    return { ok: false, status: 504, code };
  }
}

async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { ok: false, code: 'method_not_allowed', message: 'فقط POST مجاز است.' });
  }

  const cfg = config();
  if (!isConfigured(cfg) || !validHttpsUrl(cfg.supabaseUrl)) {
    return send(res, 503, {
      ok: false,
      code: 'ocr_not_configured',
      message: 'خواندن عکس حواله هنوز روی سرور فعال نشده است؛ GEMINI_API_KEY (مسیر اصلی) یا envهای CLOUDFLARE_ACCOUNT_ID و CLOUDFLARE_API_TOKEN (آخرین پشتیبان سقف‌دار) در Vercel لازم‌اند.'
    });
  }

  const authorization = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token || token.length > 4096) {
    return send(res, 401, { ok: false, code: 'login_required', message: 'برای خواندن عکس حواله اول با حساب مدیر وارد شو.' });
  }

  let body;
  try {
    body = parseBody(req);
  } catch (_) {
    return send(res, 400, { ok: false, code: 'bad_request', message: 'درخواست معتبر نیست؛ عکس شاید بیش از حد بزرگ باشد.' });
  }
  const isStatus = body.kind === 'status';
  const image = isStatus ? null : parseImageInput(body);
  if (!isStatus && !image) {
    return send(res, 400, {
      ok: false,
      code: 'bad_image',
      message: 'عکس معتبر نیست؛ یک عکس JPG یا PNG واضح از حواله کاغذی بده (حداکثر حدود ۳ مگابایت).'
    });
  }
  const hintType = body.type === 'incoming' || body.type === 'outgoing' ? body.type : '';

  let user;
  try {
    user = await verifyManager(cfg, token);
  } catch (_) {
    return send(res, 502, { ok: false, code: 'auth_unavailable', message: 'بررسی ورود مدیر انجام نشد؛ کمی بعد دوباره تلاش کن.' });
  }
  if (!user) {
    return send(res, 403, { ok: false, code: 'manager_required', message: 'خواندن عکس حواله فقط برای مدیر واردشده انبار ستاره فعال است.' });
  }
  // وضعیت سقف روزانه کلودفلر برای نمایش کنار دکمه عکس؛ چیزی مصرف نمی‌کند.
  if (isStatus) {
    return send(res, 200, {
      ok: true,
      providers: ocrProviderChain(cfg),
      openRouterEnabled: Boolean(cfg.openRouterEnabled && cfg.openRouterKey),
      cloudflareCap: cloudflareCapStatus(cfg)
    });
  }
  if (rateLimited('ocr:' + user.id, null, RATE_LIMIT)) {
    return send(res, 429, { ok: false, code: 'rate_limited', message: 'تعداد خواندن عکس در این ساعت زیاد شده؛ کمی بعد دوباره تلاش کن.' });
  }

  const callers = { gemini: callGeminiOcr, openrouter: callOpenRouterOcr, cloudflare: callCloudflareMoondream };
  const chain = ocrProviderChain(cfg);
  let lastError = null;
  for (let i = 0; i < chain.length; i++) {
    const provider = chain[i];
    if (provider === 'cloudflare' && !reserveCloudflareCall(cfg)) {
      // سقف روزانه کلودفلر پر است؛ برای حفظ سهمیه کاشی‌چین اصلاً صدا نمی‌زنیم.
      lastError = { status: 429, code: 'cloudflare_daily_cap_reached' };
      logOcr({ provider, status: 429, code: lastError.code });
      continue;
    }
    const result = await callers[provider](cfg, image);
    if (!result.ok) {
      lastError = result;
      continue;
    }
    const normalized = WaybillOcr.normalizeOcrResult(result.text, hintType);
    if (!normalized || !normalized.hasAny) {
      // پاسخ آمد ولی چیزی از حواله در آن نبود؛ ارائه‌دهنده بعدی امتحان می‌شود.
      lastError = { status: 422, code: provider + '_ocr_unreadable' };
      logOcr({ provider, status: 422, code: lastError.code });
      continue;
    }
    return send(res, 200, {
      ok: true,
      provider,
      failover: i > 0,
      result: normalized,
      summary: WaybillOcr.ocrSummaryText(normalized),
      cloudflareCap: cloudflareCapStatus(cfg)
    });
  }

  if (lastError && lastError.status === 422) {
    return send(res, 422, {
      ok: false,
      code: 'ocr_unreadable',
      cloudflareCap: cloudflareCapStatus(cfg),
      message: 'از این عکس چیزی از حواله خوانده نشد عزیزم؛ عکس واضح‌تر و نزدیک‌تر، بدون سایه و با همه جدول داخل قاب بگیر و دوباره بده.'
    });
  }
  const diag = lastError || { status: 503, code: 'ocr_not_configured' };
  return send(res, 502, {
    ok: false,
    code: 'ocr_unavailable',
    provider_status: diag.status,
    provider_code: diag.code,
    cloudflareCap: cloudflareCapStatus(cfg),
    message: diag.code === 'cloudflare_daily_cap_reached'
      ? 'سقف روزانه پشتیبان کلودفلر امروز پر شده و مسیر اصلی هم پاسخ نداد؛ فردا دوباره تلاش کن یا فرم را دستی/با دیکته پر کن.'
      : 'خواندن عکس حواله الان انجام نشد؛ کمی بعد دوباره تلاش کن یا فرم را دستی/با دیکته پر کن.'
  });
}

module.exports = handler;
module.exports._test = {
  config,
  isConfigured,
  ocrProviderChain,
  validHttpsUrl,
  parseImageInput,
  parseDailyCap,
  cloudflareCapStatus,
  reserveCloudflareCall,
  cloudflareDaily,
  rateLimited,
  buckets,
  MOONDREAM_MODEL,
  DEFAULT_OPENROUTER_VISION_MODEL,
  RATE_LIMIT,
  MAX_IMAGE_BYTES
};
