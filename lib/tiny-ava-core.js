/* ============================================================
   lib/tiny-ava-core.js — ثابت‌ها و منطق خالص صدای آفلاین tiny-ava
   مدل‌ها هرگز هنگام باز شدن برنامه دانلود نمی‌شوند؛ فقط وقتی
   پارسا دکمه «دانلود صدای آفلاین» را در پنل MOBO بزند، ورکر
   آن‌ها را می‌گیرد و در CacheStorage جدا نگه می‌دارد تا با
   به‌روزرسانی برنامه پاک نشوند. آنلاین، صدای سرور مقدم است؛
   آفلاینِ دانلودشده tiny-ava و در نبودش eSpeak پشتیبان است.
   صداها: مانا (صدای واقعی استودیویی، پیش‌فرض) و پریسا.
   مدل‌ها CC BY 4.0 — انتساب در پنل MOBO دیده می‌شود.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TinyAvaCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CACHE_NAME = 'setareh-tiny-ava-v1';
  var FLAG_KEY = 'setareh_tinyava_v1';
  var VOICE_KEY = 'setareh_tinyava_voice_v1';
  var ORT_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
  var MODEL_BASE = 'https://raw.githubusercontent.com/mallahyari/tiny-ava/main/demo/assets/';

  /* اندازه‌ها بایت دقیق فایل‌های منتشرشده‌اند (HEAD بررسی شد)؛
     جمع مدل‌ها ۴۶٫۰ مگابایت است. */
  var ASSETS = [
    { id: 'g2p-encoder', url: MODEL_BASE + 'g2p/g2p_encoder.onnx', bytes: 3459754, labelFa: 'تلفظ فارسی' },
    { id: 'g2p-decoder', url: MODEL_BASE + 'g2p/g2p_decoder.onnx', bytes: 5305604, labelFa: 'تلفظ فارسی' },
    { id: 'lexicon-en', url: MODEL_BASE + 'lexicon_en.tsv', bytes: 3454357, labelFa: 'واژه‌نامه انگلیسی' },
    { id: 'tts', url: MODEL_BASE + 'tiny-ava-v2.onnx', bytes: 36034045, labelFa: 'صدای مانا و پریسا' }
  ];
  /* موتور اجرای ONNX هم همراهش کش می‌شود تا آفلاین کار کند؛
     حدود ۱۱ مگابایت است، پس دانلود کامل روی هم حدود ۵۷ مگابایت
     می‌شود (۴۶ مگابایت مدل + موتور اجرا) و متن دکمه همین را می‌گوید. */
  var ORT_FILES = ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];
  var ORT_BYTES_ESTIMATE = 11 * 1048576;

  var TOTAL_BYTES = ASSETS.reduce(function (a, x) { return a + x.bytes; }, 0);
  var DOWNLOAD_TOTAL_BYTES = TOTAL_BYTES + ORT_BYTES_ESTIMATE;

  var VOICES = [
    { id: 'mana', modelId: 2, labelFa: 'مانا — صدای واقعی استودیویی (پیشنهادی)' },
    { id: 'parisa', modelId: 0, labelFa: 'پریسا — صدای گرم فارسی' }
  ];
  var DEFAULT_VOICE = 'mana';

  function voiceById(id) {
    for (var i = 0; i < VOICES.length; i++) if (VOICES[i].id === id) return VOICES[i];
    return VOICES[0];
  }

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faNum(n, digits) {
    var s = Number(n).toFixed(digits == null ? 0 : digits);
    return s.replace(/[0-9]/g, function (d) { return FA_DIGITS[Number(d)]; })
      .replace('.', '٫');
  }
  function formatMB(bytes) { return faNum(bytes / 1048576, 1) + ' مگابایت'; }
  function progressPercent(doneBytes, totalBytes) {
    var total = totalBytes > 0 ? totalBytes : DOWNLOAD_TOTAL_BYTES;
    if (!(doneBytes > 0)) return 0;
    return Math.min(100, Math.floor((doneBytes / total) * 100));
  }

  /* Float32 نمونه‌ها → WAV شانزده‌بیتی برای پخش با همان عنصر صوتی MOBO */
  function encodeWav(samples, sampleRate) {
    var n = samples.length;
    var buffer = new ArrayBuffer(44 + n * 2);
    var view = new DataView(buffer);
    function writeStr(off, s) { for (var i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); }
    writeStr(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true);
    view.setUint16(34, 16, true); writeStr(36, 'data'); view.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) {
      var v = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, Math.round(v * 32767), true);
    }
    return buffer;
  }

  return {
    CACHE_NAME: CACHE_NAME,
    FLAG_KEY: FLAG_KEY,
    VOICE_KEY: VOICE_KEY,
    ORT_BASE: ORT_BASE,
    MODEL_BASE: MODEL_BASE,
    ASSETS: ASSETS,
    ORT_FILES: ORT_FILES,
    TOTAL_BYTES: TOTAL_BYTES,
    ORT_BYTES_ESTIMATE: ORT_BYTES_ESTIMATE,
    DOWNLOAD_TOTAL_BYTES: DOWNLOAD_TOTAL_BYTES,
    VOICES: VOICES,
    DEFAULT_VOICE: DEFAULT_VOICE,
    voiceById: voiceById,
    faNum: faNum,
    formatMB: formatMB,
    progressPercent: progressPercent,
    encodeWav: encodeWav
  };
});
