/* ============================================================
   lib/tiny-ava-worker.js — ورکر صدای آفلاین tiny-ava برای MOBO
   این فایل فقط وقتی ساخته می‌شود که پارسا دکمه دانلود را زده
   باشد یا صدای دانلودشده بخواهد آفلاین حرف بزند؛ هنگام باز
   شدن برنامه هیچ دانلود و بارگذاری مدلی اتفاق نمی‌افتد.
   پیام‌ها: download (با پیشرفت) / speak / clear
   مدل tiny-ava v2 (CC BY 4.0, Mehdi Allahyari / OncillaAI)
   + تلفظ فارسی persian-g2p-tiny (MIT)؛ ورودی مدل: tokens,
   stress, voice, speed, pitch_shift, pitch_range و خروجی
   audio با نرخ ۲۴۰۰۰. مانا voice=2 و پریسا voice=0.
   ============================================================ */
'use strict';

var CACHE_NAME = 'setareh-tiny-ava-v1';
var ORT_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
var MODEL_BASE = 'https://raw.githubusercontent.com/mallahyari/tiny-ava/main/demo/assets/';
var ASSETS = [
  { id: 'g2p-encoder', url: MODEL_BASE + 'g2p/g2p_encoder.onnx', bytes: 3459754 },
  { id: 'g2p-decoder', url: MODEL_BASE + 'g2p/g2p_decoder.onnx', bytes: 5305604 },
  { id: 'lexicon-en', url: MODEL_BASE + 'lexicon_en.tsv', bytes: 3454357 },
  { id: 'tts', url: MODEL_BASE + 'tiny-ava-v2.onnx', bytes: 36034045 }
];
var ORT_FILES = ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];
var MODEL_BYTES = ASSETS.reduce(function (a, x) { return a + x.bytes; }, 0);
/* دانلود کامل = مدل‌ها (۴۶ مگابایت) + موتور اجرا (حدود ۱۱) ≈ ۵۷ مگابایت */
var TOTAL_BYTES = MODEL_BYTES + 11 * 1048576;
var SAMPLE_RATE = 24000;

/* جدول ۸۴ نماد مدل (مشخصات منتشرشده tiny-ava-v2.json) */
var SYMBOLS = [
  '<pad>', '<bos>', '<eos>', '<sp>', '<unk>',
  ',', '.', '?', '!', ';', ':', '"', "'", '(', ')', '—', '…',
  'p', 'b', 't', 'd', 'k', 'ɡ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h',
  'm', 'n', 'ŋ', 'l', 'ɹ', 'j', 'w', 'tʃ', 'dʒ', 'ɾ', 'ʔ', 'q', 'x', 'r',
  'ə', 'ɐ', 'ɚ', 'ᵻ', 'ɪ', 'i', 'iː', 'ɛ', 'æ', 'ʌ', 'ɑː', 'ɔ', 'ɔː', 'ʊ', 'uː', 'ɜː',
  'eɪ', 'aɪ', 'ɔɪ', 'oʊ', 'aʊ', 'iə', 'oː',
  'ɑːɹ', 'ɔːɹ', 'oːɹ', 'ɪɹ', 'ɛɹ', 'ʊɹ', 'aɪɚ', 'aɪə', 'əl', 'n̩',
  'a', 'e', 'o', 'u', 'ɑ'
];
var SYMBOL_TO_ID = {};
SYMBOLS.forEach(function (s, i) { SYMBOL_TO_ID[s] = i; });
var PHONE_SET = {};
SYMBOLS.slice(17).forEach(function (s) { PHONE_SET[s] = true; });
var VOWEL_SET = {};
SYMBOLS.slice(46).forEach(function (s) { VOWEL_SET[s] = true; });
var PUNCT = { ',': 1, '.': 1, '?': 1, '!': 1, ';': 1, ':': 1, '"': 1, "'": 1, '(': 1, ')': 1, '—': 1, '…': 1 };
/* خروجی G2P فارسی (Repr.1) به IPA مدل */
var REPR1 = {
  a: 'a', A: 'ɑ', e: 'e', o: 'o', i: 'i', u: 'u',
  p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'ɡ', q: 'q', '?': 'ʔ',
  f: 'f', v: 'v', s: 's', z: 'z', S: 'ʃ', Z: 'ʒ', ';': 'ʒ', x: 'x', h: 'h',
  C: 'tʃ', j: 'dʒ', m: 'm', n: 'n', l: 'l', r: 'r', y: 'j'
};

var sessions = null;
var sessionsPromise = null;
var ortLoaded = false;

function post(msg, transfer) {
  if (transfer) self.postMessage(msg, transfer);
  else self.postMessage(msg);
}

/* فایل‌های موتور اجرا آفلاین از کش خوانده شوند، نه شبکه */
var realFetch = self.fetch.bind(self);
self.fetch = function (input, init) {
  var url = typeof input === 'string' ? input : (input && input.url) || '';
  if (url.indexOf(ORT_BASE) === 0 && typeof caches !== 'undefined') {
    return caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(url);
    }).then(function (hit) {
      return hit || realFetch(input, init);
    }).catch(function () { return realFetch(input, init); });
  }
  return realFetch(input, init);
};

function loadOrt(ortBlobUrl) {
  if (ortLoaded) return;
  try {
    if (ortBlobUrl) importScripts(ortBlobUrl);
  } catch (e) { /* آفلاینِ بدون کش: تلاش شبکه‌ای پایین */ }
  if (typeof ort === 'undefined') importScripts(ORT_BASE + 'ort.wasm.min.js');
  ort.env.wasm.wasmPaths = ORT_BASE;
  ort.env.wasm.numThreads = 1;
  ortLoaded = true;
}

function fetchWithProgress(url, expectedBytes, onBytes) {
  return realFetch(url).then(function (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url);
    if (!res.body || !res.body.getReader) {
      return res.arrayBuffer().then(function (buf) {
        onBytes(buf.byteLength);
        return new Uint8Array(buf);
      });
    }
    var reader = res.body.getReader();
    var chunks = [];
    var got = 0;
    function step() {
      return reader.read().then(function (r) {
        if (r.done) {
          var out = new Uint8Array(got);
          var off = 0;
          chunks.forEach(function (c) { out.set(c, off); off += c.length; });
          return out;
        }
        chunks.push(r.value);
        got += r.value.length;
        onBytes(Math.min(got, expectedBytes || got));
        return step();
      });
    }
    return step();
  });
}

function cachedBytes(cache, url) {
  return cache.match(url).then(function (hit) {
    if (!hit) return null;
    return hit.arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }).catch(function () { return null; });
}

/* دانلود یک‌باره حدود ۵۷ مگابایتی: مدل‌ها + موتور اجرا، با پیشرفت بایتی */
function downloadAll(ortBlobUrl) {
  return caches.open(CACHE_NAME).then(function (cache) {
    var doneBase = 0;
    var chain = Promise.resolve();
    ASSETS.forEach(function (asset) {
      chain = chain.then(function () {
        return cachedBytes(cache, asset.url).then(function (hit) {
          if (hit && hit.length >= asset.bytes * 0.99) {
            doneBase += asset.bytes;
            post({ type: 'progress', doneBytes: doneBase, totalBytes: TOTAL_BYTES, stage: asset.id });
            return null;
          }
          var start = doneBase;
          return fetchWithProgress(asset.url, asset.bytes, function (got) {
            post({ type: 'progress', doneBytes: start + got, totalBytes: TOTAL_BYTES, stage: asset.id });
          }).then(function (bytes) {
            doneBase += asset.bytes;
            return cache.put(asset.url, new Response(bytes, {
              headers: { 'Content-Type': 'application/octet-stream' }
            }));
          });
        });
      });
    });
    return chain.then(function () {
      post({ type: 'progress', doneBytes: MODEL_BYTES, totalBytes: TOTAL_BYTES, stage: 'ort' });
      var ortChain = Promise.resolve();
      ORT_FILES.forEach(function (name) {
        ortChain = ortChain.then(function () {
          var url = ORT_BASE + name;
          return cache.match(url).then(function (hit) {
            if (hit) return null;
            return realFetch(url).then(function (res) {
              if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + name);
              return cache.put(url, res);
            });
          });
        });
      });
      return ortChain;
    }).then(function () {
      /* آماده‌سازی مدل همان لحظه تا خطا همان‌جا دیده شود، نه وسط حرف */
      return ensureSessions(ortBlobUrl);
    });
  });
}

function ensureSessions(ortBlobUrl) {
  if (sessions) return Promise.resolve(sessions);
  if (sessionsPromise) return sessionsPromise;
  sessionsPromise = caches.open(CACHE_NAME).then(function (cache) {
    return Promise.all(ASSETS.map(function (a) { return cachedBytes(cache, a.url); }));
  }).then(function (parts) {
    if (parts.some(function (p) { return !p || !p.length; })) {
      throw new Error('tiny-ava not downloaded');
    }
    loadOrt(ortBlobUrl);
    var lexicon = new Map();
    new TextDecoder('utf-8').decode(parts[2]).split('\n').forEach(function (line) {
      var t = line.indexOf('\t');
      if (t > 0) lexicon.set(line.slice(0, t), line.slice(t + 1).trim());
    });
    var opts = { executionProviders: ['wasm'] };
    return Promise.all([
      ort.InferenceSession.create(parts[0], opts),
      ort.InferenceSession.create(parts[1], opts),
      ort.InferenceSession.create(parts[3], opts)
    ]).then(function (s) {
      sessions = { g2pEnc: s[0], g2pDec: s[1], tts: s[2], lexicon: lexicon };
      return sessions;
    });
  }).catch(function (e) {
    sessionsPromise = null;
    throw e;
  });
  return sessionsPromise;
}

function normalizeFa(text) {
  var map = {
    'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ة': 'ه', 'ۀ': 'ه',
    'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ـ': '', '‍': '', '﻿': '',
    '،': ',', '؟': '?', '؛': ';', '«': '"', '»': '"', '–': '—'
  };
  var out = '';
  var s = String(text || '').normalize('NFC');
  for (var i = 0; i < s.length; i++) out += (s[i] in map) ? map[s[i]] : s[i];
  /* اعراب کمکی حذف می‌شود ولی کسره اضافه (ـِ) می‌ماند تا G2P ببیند */
  return out.replace(/[\u064b-\u064d\u0652-\u065f\u0670]/g, '')
    .replace(/\s+/g, ' ').trim();
}

function splitSentences(text) {
  var cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  var raw = cleaned.split(/(?<=[.!؟?…])\s+/).map(function (x) { return x.trim(); })
    .filter(function (x) { return /[\p{L}\p{N}]/u.test(x); });
  var out = [];
  raw.forEach(function (s) {
    if (s.length <= 110) { out.push(s); return; }
    s.split(/(?<=[،,؛;:])\s+/).forEach(function (c) {
      if (/[\p{L}\p{N}]/u.test(c)) out.push(c.trim());
    });
  });
  return out;
}

function faG2p(clause) {
  var bytes = new TextEncoder().encode(clause);
  var inIds = new BigInt64Array(bytes.length + 1);
  for (var i = 0; i < bytes.length; i++) inIds[i] = BigInt(bytes[i] + 3);
  inIds[bytes.length] = 1n;
  var attn = new BigInt64Array(inIds.length).fill(1n);
  return sessions.g2pEnc.run({
    input_ids: new ort.Tensor('int64', inIds, [1, inIds.length]),
    attention_mask: new ort.Tensor('int64', attn, [1, attn.length])
  }).then(function (encOut) {
    var hidden = encOut.encoder_hidden_states;
    var attnTensor = new ort.Tensor('int64', attn, [1, attn.length]);
    var decIds = [0];
    function step(n) {
      if (n >= 256) return Promise.resolve(decIds);
      var dTensor = new ort.Tensor('int64',
        BigInt64Array.from(decIds.map(function (x) { return BigInt(x); })), [1, decIds.length]);
      return sessions.g2pDec.run({
        decoder_input_ids: dTensor,
        encoder_hidden_states: hidden,
        encoder_attention_mask: attnTensor
      }).then(function (decOut) {
        var logits = decOut.logits.data;
        var vocab = decOut.logits.dims[2];
        var off = (decIds.length - 1) * vocab;
        var best = 0;
        for (var v = 1; v < vocab; v++) if (logits[off + v] > logits[off + best]) best = v;
        if (best === 1) return decIds;
        decIds.push(best);
        return step(n + 1);
      });
    }
    return step(0);
  }).then(function (decIds) {
    var out = [];
    decIds.slice(1).forEach(function (id) { if (id >= 3 && id <= 258) out.push(id - 3); });
    return new TextDecoder('utf-8').decode(new Uint8Array(out)).trim();
  });
}

function repr1Words(repr1) {
  var words = [];
  String(repr1 || '').trim().split(/\s+/).forEach(function (raw) {
    if (!raw) return;
    var m = raw.match(/^(.*?)-(ye|e)$/);
    var stem = (m && m[1] ? m[1] : raw).replace(/-/g, '');
    var ezafe = m && m[1] ? m[2] : '';
    if (stem.length >= 2 && stem[0] === '?' && 'aAeoiu'.indexOf(stem[1]) >= 0) stem = stem.slice(1);
    var phones = [];
    for (var i = 0; i < stem.length; i++) {
      if (stem[i] === 'z' && stem[i + 1] === 'h') { phones.push(['ʒ', 0]); i++; continue; }
      if (REPR1[stem[i]]) phones.push([REPR1[stem[i]], 0]);
    }
    for (var j = phones.length - 1; j >= 0; j--) {
      if (VOWEL_SET[phones[j][0]]) { phones[j][1] = 1; break; }
    }
    ezafe.split('').forEach(function (ch) {
      if (REPR1[ch]) phones.push([REPR1[ch], VOWEL_SET[REPR1[ch]] ? 2 : 0]);
    });
    if (phones.length) words.push(phones);
  });
  return words;
}

function englishWords(span) {
  var words = [];
  var matches = String(span).match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
  matches.forEach(function (w) {
    var ipa = sessions.lexicon.get(w.toLowerCase());
    if (!ipa) return; /* واژه ناشناخته انگلیسی خوانده نمی‌شود؛ فارسی اصل است */
    var units = [];
    ipa.split(/\s+/).forEach(function (u) {
      if (!u) return;
      var lvl = 0;
      if (u[0] === 'ˈ') { lvl = 1; u = u.slice(1); }
      else if (u[0] === 'ˌ') { lvl = 2; u = u.slice(1); }
      if (PHONE_SET[u]) units.push([u, lvl]);
    });
    if (units.length) words.push(units);
  });
  return words;
}

function phonemize(sentence) {
  var norm = normalizeFa(sentence);
  if (norm && '.!?…,'.indexOf(norm.slice(-1)) < 0) norm += '.';
  /* تکه‌های نشانه‌گذاری جدا می‌مانند تا مکث طبیعی ساخته شود */
  var pieces = [];
  var buf = '';
  for (var i = 0; i < norm.length; i++) {
    if (PUNCT[norm[i]]) {
      if (buf.trim()) pieces.push({ punct: false, text: buf.trim() });
      pieces.push({ punct: true, text: norm[i] });
      buf = '';
    } else buf += norm[i];
  }
  if (buf.trim()) pieces.push({ punct: false, text: buf.trim() });

  var syms = ['<bos>'];
  var stress = [0];
  var chain = Promise.resolve();
  pieces.forEach(function (piece) {
    chain = chain.then(function () {
      if (piece.punct) {
        if (syms[syms.length - 1] !== piece.text) { syms.push(piece.text); stress.push(0); }
        return null;
      }
      var spans = [];
      var cur = null;
      var curBuf = [];
      piece.text.split(/\s+/).forEach(function (tok) {
        var lang = /[\u0600-\u06FF]/.test(tok) ? 'fa' : (/[A-Za-z]/.test(tok) ? 'en' : (cur || 'fa'));
        if (cur && lang !== cur) { spans.push([cur, curBuf.join(' ')]); curBuf = []; }
        cur = lang;
        curBuf.push(tok);
      });
      if (curBuf.length) spans.push([cur, curBuf.join(' ')]);
      var spanChain = Promise.resolve();
      spans.forEach(function (span) {
        spanChain = spanChain.then(function () {
          var wordsPromise = span[0] === 'fa'
            ? faG2p(span[1]).then(repr1Words)
            : Promise.resolve(englishWords(span[1]));
          return wordsPromise.then(function (words) {
            words.forEach(function (word) {
              var prev = syms[syms.length - 1];
              if (PHONE_SET[prev] || prev === '<unk>') { syms.push('<sp>'); stress.push(0); }
              word.forEach(function (ph) {
                syms.push(PHONE_SET[ph[0]] ? ph[0] : '<unk>');
                stress.push(PHONE_SET[ph[0]] ? ph[1] : 0);
              });
            });
          });
        });
      });
      return spanChain;
    });
  });
  return chain.then(function () {
    syms.push('<eos>');
    stress.push(0);
    var hasPhone = syms.some(function (s) { return PHONE_SET[s]; });
    if (!hasPhone) return null;
    return {
      ids: syms.map(function (s) { return SYMBOL_TO_ID[s]; }),
      stress: stress
    };
  });
}

function speak(text, voiceModelId, ortBlobUrl) {
  return ensureSessions(ortBlobUrl).then(function () {
    var sentences = splitSentences(text);
    if (!sentences.length) throw new Error('empty text');
    var waves = [];
    var chain = Promise.resolve();
    sentences.forEach(function (sentence) {
      chain = chain.then(function () {
        return phonemize(sentence).then(function (ph) {
          if (!ph) return null;
          var n = ph.ids.length;
          return sessions.tts.run({
            tokens: new ort.Tensor('int64', BigInt64Array.from(ph.ids.map(function (x) { return BigInt(x); })), [1, n]),
            stress: new ort.Tensor('int64', BigInt64Array.from(ph.stress.map(function (x) { return BigInt(x); })), [1, n]),
            voice: new ort.Tensor('int64', BigInt64Array.from([BigInt(voiceModelId)]), [1]),
            speed: new ort.Tensor('float32', Float32Array.from([1.0]), [1]),
            pitch_shift: new ort.Tensor('float32', Float32Array.from([0.0]), [1]),
            pitch_range: new ort.Tensor('float32', Float32Array.from([1.05]), [1])
          }).then(function (out) {
            var wave = out.audio.data;
            var peak = 0;
            for (var i = 0; i < wave.length; i++) peak = Math.max(peak, Math.abs(wave[i]));
            var copy = new Float32Array(wave.length);
            var gain = peak > 0.99 ? 0.99 / peak : 1;
            for (var j = 0; j < wave.length; j++) copy[j] = wave[j] * gain;
            waves.push(copy);
          });
        });
      });
    });
    return chain.then(function () {
      if (!waves.length) throw new Error('nothing pronounceable');
      var gap = Math.round(SAMPLE_RATE * 0.12);
      var total = waves.reduce(function (a, w) { return a + w.length; }, 0) + gap * (waves.length - 1);
      var full = new Float32Array(total);
      var off = 0;
      waves.forEach(function (w, idx) {
        full.set(w, off);
        off += w.length + (idx < waves.length - 1 ? gap : 0);
      });
      return full;
    });
  });
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  if (msg.type === 'download') {
    downloadAll(msg.ortBlobUrl || '')
      .then(function () { post({ type: 'downloaded' }); })
      .catch(function (e) { post({ type: 'error', stage: 'download', message: String(e && e.message || e) }); });
  } else if (msg.type === 'speak') {
    speak(msg.text || '', msg.voiceModelId == null ? 2 : msg.voiceModelId, msg.ortBlobUrl || '')
      .then(function (audio) {
        post({ type: 'audio', id: msg.id, audio: audio, sampleRate: SAMPLE_RATE }, [audio.buffer]);
      })
      .catch(function (e) {
        post({ type: 'error', stage: 'speak', id: msg.id, message: String(e && e.message || e) });
      });
  } else if (msg.type === 'clear') {
    sessions = null;
    sessionsPromise = null;
    caches.delete(CACHE_NAME).then(function () { post({ type: 'cleared' }); });
  }
};
