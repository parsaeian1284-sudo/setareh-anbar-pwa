const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const moboChat = require('../api/mobo-chat.js');
const moboJs = fs.readFileSync(path.join(ROOT, 'mobo.js'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

const OFFLINE_FILES = [
  'vendor/spellophone/dist/browser.js',
  'vendor/spellophone/dist/core-w4y-vCu9.js',
  'vendor/spellophone/wasm/espeak-ng.js',
  'vendor/spellophone/wasm/espeak-ng.wasm.b64.txt',
  'vendor/spellophone/espeak-ng-data/manifest.json',
  'vendor/spellophone/espeak-ng-data/core.bin.gz.b64.txt',
  'vendor/spellophone/espeak-ng-data/fa_dict.gz.b64.txt',
  'vendor/spellophone/espeak-ng-data/en_dict.gz.b64.txt'
];

test('صدای سروری MOBO مدل و صدای پیش‌فرض و instructions فارسی دارد', () => {
  const cfg = moboChat._test.config({});
  assert.strictEqual(cfg.ttsModel, 'gpt-4o-mini-tts');
  assert.strictEqual(cfg.ttsVoice, 'coral');
  const body = moboChat._test.ttsBody(cfg, 'سلام پارسا عزیزم');
  assert.strictEqual(body.model, 'gpt-4o-mini-tts');
  assert.strictEqual(body.input, 'سلام پارسا عزیزم');
  assert.strictEqual(body.response_format, 'mp3');
  assert.match(body.instructions, /Persian/);
  // مدل قدیمی tts-1 پارامتر instructions را رد می‌کند؛ نباید فرستاده شود.
  const legacy = moboChat._test.ttsBody({ ttsModel: 'tts-1', ttsVoice: 'nova' }, 'سلام');
  assert.strictEqual('instructions' in legacy, false);
});

test('پنل MOBO دکمه صدا با برچسب روشن دارد و آنلاین سرور مقدم بر آفلاین است', () => {
  assert.match(moboJs, /🔊 صدا روشن/);
  assert.match(moboJs, /🔇 صدا خاموش/);
  assert.match(moboJs, /kind: 'tts'/);
  assert.match(moboJs, /navigator\.onLine === false\) speakOffline\(clean, seq\);\s*\n\s*else speakServer\(clean, seq\);/);
  // جواب‌ها خوانده می‌شوند، جز پیام‌های ساکت وسط دیکته پیوسته که
  // میکروفن نباید صدای خود MOBO را بگیرد؛ تأیید پایانی خوانده می‌شود.
  assert.match(moboJs, /if \(who !== 'user' && !pending && !\(opts && opts\.silent\)\) speak\(el\.textContent\);/);
  assert.match(moboJs, /if \(!\(opts && opts\.silent\)\) speak\(text\);\s*\n\s*return text;/);
  // بستن پنل و خاموش کردن صدا پخش را قطع می‌کند.
  assert.match(moboJs, /function closePanel\(\) \{\s*\n\s*stopSpeaking\(\);/);
  assert.match(moboJs, /if \(!speakOn\) stopSpeaking\(\);/);
});

test('اجازه پخش صدا با لمس کاربر روی عنصر صوتی ثابت باز می‌شود', () => {
  assert.match(moboJs, /function unlockSpeakAudio\(\)/);
  assert.match(moboJs, /fab\.addEventListener\('pointerdown', unlockSpeakAudio\);/);
  assert.match(moboJs, /panel\.addEventListener\('pointerdown', unlockSpeakAudio\);/);
  assert.match(moboJs, /if \(!speakAudio\) speakAudio = new Audio\(\);[\s\S]*audio\.src = url;/);
  assert.doesNotMatch(moboJs, /var audio = new Audio\(url\);/);
  // خطای نهایی پخش بی‌صدا نمی‌ماند و موتور آفلاین پیش‌بارگذاری می‌شود.
  assert.match(moboJs, /if \(!speakPhoneVoice\(clean, seq, null\)\) speakError\(seq\);/);
  assert.match(moboJs, /loadOfflineTts\(\)\.catch/);
  assert.match(moboJs, /controller\.abort\(\); \}, 30000\)/);
});

test('فایل‌های صدای آفلاین فارسی روی دیسک‌اند و سرویس‌ورکر پیش‌کششان می‌کند', () => {
  for (const file of OFFLINE_FILES) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), file + ' روی دیسک نیست');
    assert.ok(swJs.includes("'./" + file + "'"), file + ' در کش sw.js نیست');
  }
  // باینری‌ها base64 متنی‌اند (مسیر انتشار باینری قبول نمی‌کند) و باید سالم برگردند.
  const wasm = Buffer.from(fs.readFileSync(path.join(ROOT, 'vendor/spellophone/wasm/espeak-ng.wasm.b64.txt'), 'utf8'), 'base64');
  assert.deepStrictEqual([...wasm.subarray(0, 4)], [0, 97, 115, 109]); // \0asm
  for (const gz of ['core.bin.gz', 'fa_dict.gz', 'en_dict.gz']) {
    const bytes = Buffer.from(fs.readFileSync(path.join(ROOT, 'vendor/spellophone/espeak-ng-data/' + gz + '.b64.txt'), 'utf8'), 'base64');
    assert.deepStrictEqual([...bytes.subarray(0, 2)], [0x1f, 0x8b], gz);
  }
  assert.match(moboJs, /espeak-ng\.wasm\.b64\.txt/);
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/spellophone/LICENSE')));
  assert.match(moboJs, /vendor\/spellophone\/dist\/browser\.js/);
  assert.match(moboJs, /voice: 'fa', rate: 130, pitch: 50/);
});

// ---- endpoint: احراز مدیر، سقف متن و برگشت صوت ----
function mockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    end(b) { this.body = b; }
  };
}

async function withTtsEnv(fetchImpl, fn) {
  const keys = ['MOBO_AI_API_KEY', 'MOBO_AI_MODEL', 'MOBO_AI_BASE_URL', 'MOBO_SUPABASE_URL', 'MOBO_SUPABASE_ANON_KEY', 'MOBO_TTS_MODEL', 'MOBO_TTS_VOICE', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_TTS_MODEL', 'GEMINI_TTS_VOICE', 'GROQ_API_KEY', 'GROQ_MODEL'];
  const saved = {};
  for (const k of keys) saved[k] = process.env[k];
  process.env.MOBO_AI_API_KEY = 'test-key';
  process.env.MOBO_AI_MODEL = 'gpt-6-luna';
  delete process.env.MOBO_AI_BASE_URL;
  process.env.MOBO_SUPABASE_URL = 'https://example.supabase.co';
  process.env.MOBO_SUPABASE_ANON_KEY = 'anon';
  delete process.env.MOBO_TTS_MODEL;
  delete process.env.MOBO_TTS_VOICE;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_TTS_MODEL;
  delete process.env.GEMINI_TTS_VOICE;
  delete process.env.GEMINI_MODEL;
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_MODEL;
  const realFetch = global.fetch;
  global.fetch = fetchImpl;
  moboChat._test.buckets.clear();
  try { await fn(); } finally {
    global.fetch = realFetch;
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    moboChat._test.buckets.clear();
  }
}

function authFetch(provider) {
  return async (url, options) => {
    const u = String(url);
    if (u.includes('/auth/v1/user')) {
      return { ok: true, json: async () => ({ id: 'manager-1' }) };
    }
    if (u.includes('/rest/v1/warehouse_memberships')) {
      return { ok: true, json: async () => [{ role: 'manager' }] };
    }
    return provider(u, options);
  };
}

test('endpoint صدا بدون ورود مدیر اجرا نمی‌شود', async () => {
  await withTtsEnv(async () => { throw new Error('نباید صدا زده شود'); }, async () => {
    const res = mockRes();
    await moboChat({ method: 'POST', headers: {}, body: { kind: 'tts', text: 'سلام' } }, res);
    assert.strictEqual(res.statusCode, 401);
  });
});

test('endpoint صدا متن خالی و بیش از سقف را رد می‌کند', async () => {
  await withTtsEnv(authFetch(async () => { throw new Error('نباید صدا زده شود'); }), async () => {
    const empty = mockRes();
    await moboChat({ method: 'POST', headers: { authorization: 'Bearer t' }, body: { kind: 'tts', text: '  ' } }, empty);
    assert.strictEqual(empty.statusCode, 400);
    const long = mockRes();
    await moboChat({
      method: 'POST', headers: { authorization: 'Bearer t' },
      body: { kind: 'tts', text: 'س'.repeat(moboChat._test.MAX_TTS_CHARS + 1) }
    }, long);
    assert.strictEqual(long.statusCode, 400);
    assert.match(String(long.body), /tts_too_long/);
  });
});

test('endpoint صدا برای مدیر صوت mp3 برمی‌گرداند و مدل درست را صدا می‌زند', async () => {
  let providerUrl = '';
  let providerBody = null;
  await withTtsEnv(authFetch(async (url, options) => {
    providerUrl = url;
    providerBody = JSON.parse(options.body);
    return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
  }), async () => {
    const res = mockRes();
    await moboChat({
      method: 'POST', headers: { authorization: 'Bearer t' },
      body: { kind: 'tts', text: 'سلام پارسا عزیزم، من اینجام.' }
    }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.headers['Content-Type'], 'audio/mpeg');
    assert.strictEqual(res.body.length, 3);
    assert.match(providerUrl, /\/audio\/speech$/);
    assert.strictEqual(providerBody.model, 'gpt-4o-mini-tts');
    assert.strictEqual(providerBody.input, 'سلام پارسا عزیزم، من اینجام.');
  });
});

test('endpoint صدا خطای ارائه‌دهنده را تمیز گزارش می‌کند تا کلاینت آفلاین شود', async () => {
  await withTtsEnv(authFetch(async () => ({ ok: false, status: 500 })), async () => {
    const res = mockRes();
    await moboChat({
      method: 'POST', headers: { authorization: 'Bearer t' },
      body: { kind: 'tts', text: 'سلام' }
    }, res);
    assert.strictEqual(res.statusCode, 502);
    assert.match(String(res.body), /tts_unavailable/);
    assert.match(String(res.body), /provider_status/);
  });
});

test('endpoint صدا مثل امین اول Gemini فارسی را می‌زند و wav برمی‌گرداند', async () => {
  let geminiUrl = '';
  let geminiBody = null;
  await withTtsEnv(authFetch(async (url, options) => {
    geminiUrl = url;
    geminiBody = JSON.parse(options.body);
    const pcm = Buffer.from([0, 0, 16, 0, 32, 0, 48, 0]);
    return {
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { data: pcm.toString('base64'), mimeType: 'audio/L16;rate=24000' } }] } }] })
    };
  }), async () => {
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const res = mockRes();
    await moboChat({
      method: 'POST', headers: { authorization: 'Bearer <redacted>' },
      body: { kind: 'tts', text: 'سلام پارسا عزیزم' }
    }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.headers['Content-Type'], 'audio/wav');
    assert.strictEqual(res.body.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.match(geminiUrl, /generativelanguage\.googleapis\.com.*gemini-3\.8-flash-lite-tts:generateContent/);
    assert.strictEqual(geminiBody.generationConfig.speechConfig.languageCode, 'fa-IR');
    assert.strictEqual(geminiBody.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Kore');
  });
});

test('endpoint صدا اگر مدل اصلی OpenAI خطا داد tts-1 را امتحان می‌کند', async () => {
  const models = [];
  await withTtsEnv(authFetch(async (url, options) => {
    const body = JSON.parse(options.body);
    models.push(body.model);
    if (body.model === 'gpt-4o-mini-tts') {
      return { ok: false, status: 404, json: async () => ({ error: { code: 'model_not_found' } }) };
    }
    return { ok: true, arrayBuffer: async () => new Uint8Array([9, 9]).buffer };
  }), async () => {
    const res = mockRes();
    await moboChat({
      method: 'POST', headers: { authorization: 'Bearer <redacted>' },
      body: { kind: 'tts', text: 'سلام' }
    }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(models, ['gpt-4o-mini-tts', 'tts-1']);
  });
});

test('کلاینت علت نیامدن صدای اصلی را داخل پنل نشان می‌دهد', () => {
  assert.match(moboJs, /برای صدای اصلی با حساب مدیر وارد شو/);
  assert.match(moboJs, /provider_code/);
  assert.match(moboJs, /صدای اصلی سرور الان نیامد/);
});

test('رنگ‌های خوانا: طلایی متن تیره‌تر و placeholder خوانا در تم روشن', () => {
  const design = fs.readFileSync(path.join(ROOT, 'design.css'), 'utf8');
  assert.match(design, /--ds-lime:#7A5410/);
  assert.match(design, /input::placeholder,[\s\S]*?color:#7A5F4D !important; opacity:1 !important;/);
  assert.match(design, /@media screen \{[\s\S]*--ds-muted:#64483A/);
});

test('زنجیره چت ستاره: Gemini ← Groq ← OpenAI و بدون کلید Groq رد می‌شود', () => {
  const base = moboChat._test.config({
    MOBO_AI_API_KEY: 'o', MOBO_AI_MODEL: 'gpt-6-luna', GEMINI_API_KEY: 'g',
    MOBO_SUPABASE_URL: 'https://x.supabase.co', MOBO_SUPABASE_ANON_KEY: 'a'
  });
  assert.deepStrictEqual(moboChat._test.chatProviderChain(base), ['gemini', 'openai']);
  const withGroq = moboChat._test.config({
    MOBO_AI_API_KEY: 'o', MOBO_AI_MODEL: 'gpt-6-luna', GEMINI_API_KEY: 'g', GROQ_API_KEY: 'q',
    MOBO_SUPABASE_URL: 'https://x.supabase.co', MOBO_SUPABASE_ANON_KEY: 'a'
  });
  assert.deepStrictEqual(moboChat._test.chatProviderChain(withGroq), ['gemini', 'groq', 'openai']);
});

test('چت ستاره اگر سهمیه Gemini تمام شود (429) خودکار به Groq می‌رود', async () => {
  const calls = [];
  await withTtsEnv(authFetch(async (url, options) => {
    calls.push(String(url));
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return { ok: false, status: 429, json: async () => ({ error: 'quota' }) };
    }
    if (String(url).includes('api.groq.com')) {
      assert.strictEqual(options.headers.Authorization, 'Bearer ' + 'q-key');
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'سلام عزیزم، من اینجام.' } }] }) };
    }
    throw new Error('نباید به OpenAI برسد: ' + url);
  }), async () => {
    process.env.GEMINI_API_KEY = 'g-key';
    process.env.GEMINI_MODEL = 'gemini-test';
    process.env.GROQ_API_KEY = 'q-key';
    const res = mockRes();
    await moboChat({
      method: 'POST', headers: { authorization: 'Bearer <redacted>' },
      body: { message: 'سلام موبو', context: {}, history: [] }
    }, res);
    assert.strictEqual(res.statusCode, 200);
    const data = JSON.parse(String(res.body));
    assert.strictEqual(data.reply, 'سلام عزیزم، من اینجام.');
    assert.strictEqual(data.failover, true);
    assert.ok(!JSON.stringify(data).includes('groq'), 'نام موتور نباید جلو بیاید');
    assert.ok(calls.some((u) => u.includes('api.groq.com')));
  });
});

test('زنجیره صدای ستاره: Gemini ← ElevenLabs ← Azure ← OpenAI و بدون کلید رد می‌شود', () => {
  const base = moboChat._test.config({
    GEMINI_API_KEY: 'g', MOBO_AI_API_KEY: 'o',
    MOBO_SUPABASE_URL: 'https://x.supabase.co', MOBO_SUPABASE_ANON_KEY: 'a'
  });
  assert.deepStrictEqual(moboChat._test.ttsProviderChain(base), ['gemini', 'openai']);
  const full = moboChat._test.config({
    GEMINI_API_KEY: 'g', ELEVENLABS_API_KEY: 'e',
    AZURE_SPEECH_KEY: 'a', AZURE_SPEECH_REGION: 'WestEurope', MOBO_AI_API_KEY: 'o',
    MOBO_SUPABASE_URL: 'https://x.supabase.co', MOBO_SUPABASE_ANON_KEY: 'a'
  });
  assert.deepStrictEqual(moboChat._test.ttsProviderChain(full),
    ['gemini', 'elevenlabs', 'azure', 'openai']);
});

test('صدای ستاره اگر سهمیه Gemini تمام شود به ElevenLabs رایگان می‌رود', async () => {
  const calls = [];
  await withTtsEnv(authFetch(async (url, options) => {
    calls.push(String(url));
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return { ok: false, status: 429, json: async () => ({ error: 'quota' }) };
    }
    if (String(url).includes('api.elevenlabs.io')) {
      assert.strictEqual(options.headers['xi-api-key'], 'e-key');
      const body = JSON.parse(options.body);
      assert.strictEqual(body.model_id, 'eleven_v3');
      assert.strictEqual(body.language_code, 'fa');
      return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
    }
    throw new Error('نباید به OpenAI برسد: ' + url);
  }), async () => {
    process.env.GEMINI_API_KEY = 'g-key';
    process.env.GEMINI_TTS_MODEL = 'gemini-tts-test';
    process.env.ELEVENLABS_API_KEY = 'e-key';
    try {
      const res = mockRes();
      await moboChat({
        method: 'POST', headers: { authorization: 'Bearer ' + 'tok' },
        body: { kind: 'tts', text: 'سلام پارسا عزیزم' }
      }, res);
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.headers['Content-Type'], 'audio/mpeg');
      assert.ok(calls.some((u) => u.includes('api.elevenlabs.io')));
    } finally {
      delete process.env.ELEVENLABS_API_KEY;
    }
  });
});
