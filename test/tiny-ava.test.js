/* صدای آفلاین tiny-ava: دانلود فقط با دکمه، سرور آنلاین مقدم،
   eSpeak پشتیبان، و کش مدل با به‌روزرسانی برنامه پاک نمی‌شود. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const core = require('../lib/tiny-ava-core.js');
const moboJs = fs.readFileSync(path.join(ROOT, 'mobo.js'), 'utf8');
const workerJs = fs.readFileSync(path.join(ROOT, 'lib/tiny-ava-worker.js'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('tiny-ava: مدل‌ها ۴۶ و دانلود کامل با موتور اجرا حدود ۵۷ مگابایت است و مانا پیش‌فرض است', () => {
  assert.strictEqual(core.ASSETS.length, 4);
  assert.ok(Math.abs(core.TOTAL_BYTES / 1048576 - 46.0) < 0.1,
    'TOTAL_BYTES=' + core.TOTAL_BYTES);
  assert.ok(Math.abs(core.DOWNLOAD_TOTAL_BYTES / 1048576 - 57.0) < 0.1,
    'DOWNLOAD_TOTAL_BYTES=' + core.DOWNLOAD_TOTAL_BYTES);
  assert.strictEqual(core.DEFAULT_VOICE, 'mana');
  assert.strictEqual(core.voiceById('mana').modelId, 2);
  assert.strictEqual(core.voiceById('parisa').modelId, 0);
  assert.strictEqual(core.voiceById('نامعلوم').id, 'mana');
  for (const a of core.ASSETS) assert.match(a.url, /^https:\/\//);
});

test('tiny-ava: پیشرفت و قالب فارسی اندازه درست حساب می‌شود', () => {
  assert.strictEqual(core.progressPercent(0), 0);
  assert.strictEqual(core.progressPercent(core.DOWNLOAD_TOTAL_BYTES), 100);
  assert.strictEqual(core.progressPercent(core.DOWNLOAD_TOTAL_BYTES * 2), 100);
  assert.strictEqual(core.progressPercent(core.DOWNLOAD_TOTAL_BYTES / 2), 50);
  assert.match(core.formatMB(core.DOWNLOAD_TOTAL_BYTES), /۵۷٫۰ مگابایت/);
});

test('tiny-ava: WAV ساخته‌شده سربرگ و طول درست دارد', () => {
  const wav = core.encodeWav(new Float32Array([0, 0.5, -0.5, 1]), 24000);
  const view = new DataView(wav);
  assert.strictEqual(wav.byteLength, 44 + 8);
  assert.strictEqual(String.fromCharCode(...new Uint8Array(wav, 0, 4)), 'RIFF');
  assert.strictEqual(view.getUint32(24, true), 24000);
  assert.strictEqual(view.getInt16(44 + 6, true), 32767);
});

test('tiny-ava: دانلود فقط با زدن دکمه است، نه هنگام باز شدن برنامه یا پنل', () => {
  assert.match(moboJs, /tinyAvaDownloadEl\.addEventListener\('click'/);
  assert.match(moboJs, /postMessage\(\{ type: 'download'/);
  // باز شدن پنل فقط کش محلی را بررسی می‌کند
  assert.match(moboJs, /function openPanel\(\) \{[\s\S]*?checkTinyAvaCache\(\);/);
  const checkBody = moboJs.match(/function checkTinyAvaCache\(\) \{([\s\S]*?)\n  \}/)[1];
  assert.doesNotMatch(checkBody, /fetch\(|postMessage|new Worker/);
  // ورکر هنگام ساخته‌شدن هیچ دانلودی شروع نمی‌کند
  assert.doesNotMatch(workerJs, /downloadAll\(.*\);\s*$/m);
  assert.match(workerJs, /if \(msg\.type === 'download'\)/);
  // سرویس‌ورکر مدل را پیش‌کش نمی‌کند؛ فقط کد کوچک را
  assert.doesNotMatch(swJs, /\.onnx|lexicon_en/);
  assert.match(swJs, /'\.\/lib\/tiny-ava-core\.js'/);
  assert.match(swJs, /'\.\/lib\/tiny-ava-worker\.js'/);
});

test('tiny-ava: کش مدل با به‌روزرسانی برنامه پاک نمی‌شود', () => {
  assert.match(swJs, /k !== CACHE && k !== 'setareh-tiny-ava-v1'/);
  assert.strictEqual(core.CACHE_NAME, 'setareh-tiny-ava-v1');
});

test('tiny-ava: آنلاین سرور مقدم، آفلاین tiny-ava و بعد eSpeak پشتیبان است', () => {
  assert.match(moboJs, /navigator\.onLine === false\) speakOffline\(clean, seq\);\s*\n\s*else speakServer\(clean, seq\);/);
  assert.match(moboJs, /if \(tinyAvaDownloaded && tinyAvaCore[\s\S]*?speakTinyAva\(clean, seq, legacyOffline\);/);
  assert.match(moboJs, /speakWasm\(clean, seq, wasmFail\)/);
  // کارت دانلود: اندازه، پیشرفت، حذف، لغو و انتساب CC BY دیده می‌شود
  assert.match(moboJs, /دانلود صدای آفلاین \(حدود ۵۷ مگابایت\)/);
  assert.match(moboJs, /moboTinyAvaBarFill/);
  assert.match(moboJs, /حذف از گوشی/);
  assert.match(moboJs, /لغو دانلود/);
  assert.match(moboJs, /Powered by tiny-ava \(Mehdi Allahyari \/ OncillaAI\), CC BY 4\.0/);
  assert.match(moboJs, /مانا — صدای واقعی استودیویی/);
});

test('tiny-ava: هسته قبل از mobo.js لود می‌شود و ورکر قرارداد مدل را دارد', () => {
  const coreIdx = indexHtml.indexOf('lib/tiny-ava-core.js');
  const moboIdx = indexHtml.indexOf('./mobo.js');
  assert.ok(coreIdx > 0 && coreIdx < moboIdx);
  for (const field of ['tokens', 'stress', 'voice', 'speed', 'pitch_shift', 'pitch_range']) {
    assert.match(workerJs, new RegExp(field + ': new ort\\.Tensor'));
  }
  assert.match(workerJs, /SAMPLE_RATE = 24000/);
  assert.match(workerJs, /numThreads = 1/);
});
