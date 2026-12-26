/* دستیار موبو داخل اپ — حالت محلی آفلاین + حالت هوشمند امن از /api/mobo-chat */
(function () {
  'use strict';

  var MODE_KEY = 'setareh_mobo_mode';
  var mode = 'local';
  try { mode = localStorage.getItem(MODE_KEY) === 'ai' ? 'ai' : 'local'; } catch (e) {}
  var history = [];
  var busy = false;

  function bridge() { return window.MoboBridge || {}; }
  function appState() {
    var b = bridge();
    if (typeof b.getState === 'function') return b.getState() || {};
    try { return JSON.parse(localStorage.getItem('setareh_v5') || '{}'); } catch (e) { return {}; }
  }
  function today() {
    var d = new Date();
    var local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }
  function currentTab() {
    var active = document.querySelector('.tab-content.active');
    return active ? String(active.id || '').replace(/^tab-/, '') : '';
  }

  var fab = document.createElement('button');
  fab.id = 'moboFab';
  fab.type = 'button';
  fab.setAttribute('aria-haspopup', 'dialog');
  fab.setAttribute('aria-expanded', 'false');
  fab.setAttribute('aria-controls', 'moboPanel');
  fab.setAttribute('aria-label', 'صدا زدن MOBO؛ برای جابه‌جایی بکشید');
  fab.title = 'MOBO — برای جابه‌جایی بکشید';
  fab.innerHTML = '<img class="mobo-face" src="./mobo-face.svg" alt="" aria-hidden="true" draggable="false" /><span class="mobo-name" dir="ltr">MOBO</span>';

  var panel = document.createElement('section');
  panel.id = 'moboPanel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-labelledby', 'moboTitle');
  panel.innerHTML =
    '<div class="mobo-head">' +
      '<img class="mobo-avatar" src="./mobo-face.svg" alt="" aria-hidden="true" />' +
      '<div class="mobo-title"><strong id="moboTitle"><span dir="ltr">MOBO</span>، کنارت در انبار ستاره</strong>' +
      '<span id="moboSubtitle">حالت محلی؛ بدون اینترنت هم کار می‌کند</span></div>' +
      '<button class="mobo-speak" id="moboSpeak" type="button" aria-pressed="true" title="صدای موبو روشن است؛ برای خاموش کردن بزن" aria-label="صدای موبو روشن">🔊 صدا روشن</button>' +
      '<button class="mobo-close" id="moboClose" type="button" aria-label="بستن موبو">×</button>' +
    '</div>' +
    '<div class="mobo-mode" role="group" aria-label="حالت پاسخ موبو">' +
      '<button type="button" data-mobo-mode="local">محلی و آفلاین</button>' +
      '<button type="button" data-mobo-mode="ai">هوشمند</button>' +
    '</div>' +
    '<div class="mobo-mode-note" id="moboModeNote"></div>' +
    '<div class="mobo-messages" id="moboMessages" aria-live="polite"></div>' +
    '<div class="mobo-quick" aria-label="بخش‌ها و پرسش‌های سریع">' +
      '<button type="button" data-mobo-section="inventory">موجودی</button>' +
      '<button type="button" data-mobo-section="incoming">حواله ورودی</button>' +
      '<button type="button" data-mobo-section="newwaybill">حواله خروجی</button>' +
      '<button type="button" data-mobo-section="loading">بارگیری</button>' +
      '<button type="button" data-mobo-section="daily">گزارش روزانه</button>' +
      '<button type="button" data-mobo-quick="خلاصه امروز">خلاصه امروز</button>' +
      '<button type="button" data-mobo-quick="موجودی کم‌ها">موجودی کم‌ها</button>' +
      '<button type="button" data-mobo-quick="راهنما">راهنما</button>' +
      '<button type="button" id="moboVoiceQuick">🎤 دستور صوتی</button>' +
    '</div>' +
    '<form class="mobo-form" id="moboForm">' +
      '<label class="sr-only" for="moboInput">پیام به موبو</label>' +
      '<textarea id="moboInput" rows="1" maxlength="1000" placeholder="بگو یا بنویس؛ حواله، بارگیری یا گزارش روزانه…" autocomplete="off"></textarea>' +
      '<button class="mobo-mic" id="moboMic" type="button" aria-label="گفتن دستور با صدا" aria-pressed="false" title="گفتن دستور با صدا">🎤</button>' +
      '<button class="mobo-send" id="moboSend" type="submit">بفرست</button>' +
    '</form>' +
    '<div class="mobo-voice-status" id="moboVoiceStatus" aria-live="polite"></div>';

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  var messagesEl = panel.querySelector('#moboMessages');
  var inputEl = panel.querySelector('#moboInput');
  var sendEl = panel.querySelector('#moboSend');
  var subtitleEl = panel.querySelector('#moboSubtitle');
  var noteEl = panel.querySelector('#moboModeNote');
  var micEl = panel.querySelector('#moboMic');
  var voiceStatusEl = panel.querySelector('#moboVoiceStatus');
  var speakEl = panel.querySelector('#moboSpeak');
  var recognition = null;
  var listening = false;

  /* ---------- دکمه MOBO قابل جابه‌جایی ----------
     با انگشت/ماوس کشیده می‌شود تا روی دکمه به‌روزرسانی یا هر دکمه دیگری
     نماند؛ ضربه کوتاه پنل را باز می‌کند، پس از رها کردن به لبه نزدیک
     می‌چسبد و جایش در localStorage ذخیره می‌شود. */
  var POS_KEY = 'setareh_mobo_pos';
  var dragCore = window.MoboDrag || null;
  var fabPos = null;
  var suppressClickUntil = 0;

  function viewportSize() {
    return { width: window.innerWidth || 0, height: window.innerHeight || 0 };
  }
  function fabSize() {
    return {
      width: fab.offsetWidth || 132,
      height: fab.offsetHeight || 52
    };
  }
  function clampPos(pos) {
    if (dragCore) return dragCore.clampPosition(pos, fabSize(), viewportSize());
    return pos;
  }
  function applyFabPos(pos, save) {
    fabPos = clampPos(pos);
    fab.style.left = fabPos.x + 'px';
    fab.style.top = fabPos.y + 'px';
    fab.style.bottom = 'auto';
    fab.style.right = 'auto';
    if (save) {
      try { localStorage.setItem(POS_KEY, JSON.stringify(fabPos)); } catch (e) {}
    }
    if (panel.classList.contains('open')) placePanel();
  }
  function storedFabPos() {
    try {
      var raw = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (raw && isFinite(raw.x) && isFinite(raw.y)) return raw;
    } catch (e) {}
    return null;
  }
  function resetFabPos() {
    var pos = dragCore
      ? dragCore.defaultPosition(fabSize(), viewportSize())
      : { x: 12, y: Math.max(12, viewportSize().height - 220) };
    applyFabPos(pos, true);
  }
  function initFabPos() {
    var stored = storedFabPos();
    if (stored) applyFabPos(stored, false);
    else resetFabPos();
  }

  /* پنل متناسب با جای دکمه باز می‌شود و از صفحه بیرون نمی‌زند. */
  function placePanel() {
    if (!fabPos) return;
    var placement = dragCore
      ? dragCore.panelPlacement(fabPos, fabSize(), { width: 430, height: 650 }, viewportSize())
      : null;
    if (!placement) return;
    panel.style.left = placement.left + 'px';
    panel.style.top = placement.top + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.width = placement.width + 'px';
    panel.style.maxHeight = placement.maxHeight + 'px';
  }

  (function makeDraggable() {
    var start = null;
    fab.addEventListener('pointerdown', function (event) {
      if (event.button != null && event.button !== 0) return;
      if (!fabPos) initFabPos();
      start = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        posX: fabPos.x,
        posY: fabPos.y,
        dragging: false
      };
      try { fab.setPointerCapture(event.pointerId); } catch (e) {}
    });
    fab.addEventListener('pointermove', function (event) {
      if (!start || event.pointerId !== start.id) return;
      var dx = event.clientX - start.x;
      var dy = event.clientY - start.y;
      if (!start.dragging) {
        var moved = dragCore ? dragCore.isDrag(dx, dy) : Math.hypot(dx, dy) > 8;
        if (!moved) return;
        start.dragging = true;
        fab.classList.add('dragging');
      }
      event.preventDefault();
      applyFabPos({ x: start.posX + dx, y: start.posY + dy }, false);
    });
    function endDrag(event) {
      if (!start || event.pointerId !== start.id) return;
      var wasDragging = start.dragging;
      start = null;
      fab.classList.remove('dragging');
      if (!wasDragging) return;
      /* کلیکِ بعد از کشیدن نباید پنل را باز/بسته کند. */
      suppressClickUntil = Date.now() + 350;
      fab.classList.add('snapping');
      var snapped = dragCore
        ? dragCore.snapToEdge(fabPos, fabSize(), viewportSize())
        : fabPos;
      applyFabPos(snapped, true);
      setTimeout(function () { fab.classList.remove('snapping'); }, 280);
    }
    fab.addEventListener('pointerup', endDrag);
    fab.addEventListener('pointercancel', endDrag);
    /* دوبار ضربه/کلیک: برگشت به جای پیش‌فرض بالای نوار به‌روزرسانی */
    fab.addEventListener('dblclick', function (event) {
      event.preventDefault();
      suppressClickUntil = Date.now() + 350;
      fab.classList.add('snapping');
      resetFabPos();
      setTimeout(function () { fab.classList.remove('snapping'); }, 280);
    });
  })();

  window.addEventListener('resize', function () {
    if (fabPos) applyFabPos(fabPos, false);
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { if (fabPos) applyFabPos(fabPos, false); }, 120);
  });
  /* وقتی مدیر وارد می‌شود و دکمه دیده می‌شود، جا دوباره داخل محدوده می‌آید. */
  if (typeof MutationObserver === 'function') {
    new MutationObserver(function () {
      if (document.body.classList.contains('manager-authenticated')) {
        if (fabPos) applyFabPos(fabPos, false);
        else initFabPos();
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  initFabPos();

  function addMessage(text, who, pending) {
    var el = document.createElement('div');
    el.className = 'mobo-msg ' + (who === 'user' ? 'user' : 'bot') + (pending ? ' pending' : '');
    el.textContent = String(text || '');
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    // همه جواب‌های MOBO با صدا خوانده می‌شوند (سلام، بخش‌ها، خطاها)؛ پیام در حال فکر نه.
    if (who !== 'user' && !pending) speak(el.textContent);
    return el;
  }

  // پاسخ می‌تواند متن ساده یا {text, actions:[{label, run}]} باشد؛ دکمه‌ها برای
  // کارهایی‌اند که مرورگر کلیک کاربر می‌خواهد (اشتراک PDF، چاپ، دیدن فرم).
  function setBotReply(el, reply) {
    var text = typeof reply === 'string' ? reply : String((reply && reply.text) || '');
    el.textContent = text;
    el.classList.remove('pending');
    var actions = (reply && reply.actions) || [];
    if (actions.length) {
      var box = document.createElement('div');
      box.className = 'mobo-actions';
      actions.forEach(function (action) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = action.label;
        btn.addEventListener('click', function () { action.run(); });
        box.appendChild(btn);
      });
      el.appendChild(box);
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
    speak(text);
    return text;
  }

  function setMode(next, announce) {
    mode = next === 'ai' ? 'ai' : 'local';
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    panel.querySelectorAll('[data-mobo-mode]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-mobo-mode') === mode ? 'true' : 'false');
    });
    if (mode === 'ai') {
      subtitleEl.textContent = 'حالت هوشمند؛ فقط با ورود مدیر و فعال‌سازی سرور';
      noteEl.textContent = 'در حالت هوشمند فقط خلاصه محدود انبار و کالاهای مرتبط فرستاده می‌شود؛ نام مشتری، تلفن و امضا فرستاده نمی‌شود.';
    } else {
      subtitleEl.textContent = 'حالت محلی؛ بدون اینترنت هم کار می‌کند';
      noteEl.textContent = 'پاسخ‌ها مستقیم از داده همین دستگاه ساخته می‌شوند و چیزی از اپ بیرون نمی‌رود.';
    }
    if (announce) {
      addMessage(mode === 'ai'
        ? 'حالت هوشمند روشن شد. سؤال آزاد بپرس؛ اگر هنوز روی سرور فعال نشده باشد، با حالت محلی کمکت می‌کنم.'
        : 'حالت محلی روشن شد. نام یا کد کالا را بگو تا موجودی و جایگاهش را پیدا کنم.', 'bot');
    }
  }

  var GREETING = 'سلام پارسا عزیزم، من اینجام. کدوم قسمت بریم و چکار کنیم؟';

  /* ---------- صدای MOBO ----------
     آنلاین: صدای سروری قشنگ از /api/mobo-chat (kind:'tts') مقدم است، حتی اگر
     گوشی صدای فارسی داشته باشد. آفلاین یا خطای سرور: صدای فارسی داخل خود اپ
     (eSpeak NG / WASM در vendor/spellophone، تنبل بارگذاری و پیش‌کش سرویس‌ورکر)
     تا به صدای فارسی نصب‌شده روی گوشی نیازی نباشد؛ کیفیت آفلاین رباتیک است.
     فایل‌های باینری (wasm و داده‌های gz) به فرم متنی base64 در مخزن‌اند چون مسیر
     انتشار باینری قبول نمی‌کند؛ هنگام بارگذاری داخل اپ به بایت برگردانده می‌شوند.
     دکمه «🔊 صدا روشن / 🔇 صدا خاموش» همه مسیرها را کنترل می‌کند و جواب تازه
     یا بستن پنل پخش قبلی را قطع می‌کند. */
  var SPEAK_KEY = 'setareh_mobo_speak_v1';
  var speakOn = true;
  try { speakOn = localStorage.getItem(SPEAK_KEY) !== '0'; } catch (e) {}
  var speakSeq = 0;
  var speakAudio = null;
  var speakAudioUrl = '';
  var speakUnlocked = false;
  var speakPlaying = false;
  var lastSpeakErrorAt = 0;
  // WAV سکوت بسیار کوتاه برای باز کردن اجازه پخش با لمس کاربر.
  var SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  var offlineTts = null;
  var offlineTtsPromise = null;

  function syncSpeakBtn() {
    if (!speakEl) return;
    speakEl.textContent = speakOn ? '🔊 صدا روشن' : '🔇 صدا خاموش';
    speakEl.setAttribute('aria-pressed', speakOn ? 'true' : 'false');
    speakEl.setAttribute('title', speakOn ? 'صدای موبو روشن است؛ برای خاموش کردن بزن' : 'صدای موبو خاموش است؛ برای روشن کردن بزن');
    speakEl.setAttribute('aria-label', speakOn ? 'صدای موبو روشن' : 'صدای موبو خاموش');
  }

  function speakError() {
    var now = Date.now();
    if (now - lastSpeakErrorAt < 10000) return;
    lastSpeakErrorAt = now;
    if (voiceStatusEl) voiceStatusEl.textContent = 'موبو: صدایم الان پخش نشد؛ دکمه «صدا روشن» را بزن و دوباره بازم کن.';
  }

  // گوشی اجازه پخش را به لمس کاربر گره می‌زند؛ صدای سروری/آفلاین دیر آماده
  // می‌شود و پخش تازه آن موقع بی‌صدا رد می‌شود. با همان لمس باز کردن پنل،
  // یک عنصر صوتی ثابت را با سکوت باز می‌کنیم و همه پخش‌ها روی همان انجام می‌شود.
  function unlockSpeakAudio() {
    if (!speakOn || speakPlaying || typeof Audio === 'undefined') return;
    try {
      if (!speakAudio) speakAudio = new Audio();
      if (speakUnlocked) return;
      speakAudio.src = SILENT_WAV;
      speakUnlocked = true;
      var p = speakAudio.play();
      if (p && typeof p.catch === 'function') p.catch(function () { speakUnlocked = false; });
    } catch (e) {}
  }

  function stopSpeaking() {
    speakSeq += 1;
    speakPlaying = false;
    if (speakAudio) {
      try { speakAudio.pause(); } catch (e) {}
      try { speakAudio.removeAttribute('src'); } catch (e) {}
      // عنصر ثابت می‌ماند تا اجازه پخشِ گرفته‌شده با لمس از بین نرود.
    }
    if (speakAudioUrl) {
      try { URL.revokeObjectURL(speakAudioUrl); } catch (e) {}
      speakAudioUrl = '';
    }
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  function playSpeakBlob(blob, seq, onFail) {
    var fail = function () { if (seq === speakSeq && speakOn && onFail) onFail(); };
    try {
      var url = URL.createObjectURL(blob);
      if (!speakAudio) speakAudio = new Audio();
      var audio = speakAudio;
      speakAudioUrl = url;
      speakPlaying = true;
      var cleanup = function () {
        speakPlaying = false;
        if (speakAudioUrl === url) speakAudioUrl = '';
        try { URL.revokeObjectURL(url); } catch (e) {}
      };
      audio.onended = cleanup;
      audio.onerror = function () { cleanup(); fail(); };
      audio.src = url;
      var playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () { cleanup(); fail(); });
      }
      return true;
    } catch (e) { fail(); return false; }
  }

  function pickFaVoice() {
    try {
      var voices = (window.speechSynthesis && speechSynthesis.getVoices) ? speechSynthesis.getVoices() : [];
      for (var i = 0; i < voices.length; i++) {
        if (/^fa([_-]|$)/i.test(String(voices[i].lang || ''))) return voices[i];
      }
      for (var j = 0; j < voices.length; j++) {
        if (/persian|farsi|فارسی/i.test(String(voices[j].name || ''))) return voices[j];
      }
    } catch (e) {}
    return null;
  }

  function speakPhoneVoice(clean, seq, onFail) {
    var fa = pickFaVoice();
    if (!fa || typeof SpeechSynthesisUtterance === 'undefined') return false;
    var utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'fa-IR';
    utter.voice = fa;
    utter.onerror = function (ev) {
      var err = ev && ev.error;
      if (err === 'interrupted' || err === 'canceled' || err === 'cancelled') return;
      if (seq === speakSeq && speakOn && onFail) onFail();
    };
    try { if (speechSynthesis.resume) speechSynthesis.resume(); } catch (e) {}
    speechSynthesis.cancel();
    // روی اندروید cancel و speak پشت سر هم گاهی صدا را بی‌صدا می‌کند؛ مکث کوتاه لازم است.
    setTimeout(function () {
      if (seq !== speakSeq || !speakOn) return;
      try { speechSynthesis.speak(utter); } catch (e) { if (onFail) onFail(); }
    }, 80);
    return true;
  }


  function faNumberWords(n) {
    var ones=['صفر','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه','ده','یازده','دوازده','سیزده','چهارده','پانزده','شانزده','هفده','هجده','نوزده'];
    var tens=['','','بیست','سی','چهل','پنجاه','شصت','هفتاد','هشتاد','نود'];
    var hundreds=['','یکصد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد','نهصد'];
    function under1000(x){var p=[];if(x>=100){p.push(hundreds[Math.floor(x/100)]);x%=100}if(x>=20){p.push(tens[Math.floor(x/10)]);if(x%10)p.push(ones[x%10])}else if(x>0)p.push(ones[x]);return p.join(' و ')}
    n=Math.floor(Math.abs(n)); if(n===0)return ones[0];
    var parts=[]; var scales=[[1000000,'میلیون'],[1000,'هزار']];
    for(var i=0;i<scales.length;i++){var q=Math.floor(n/scales[i][0]);if(q){parts.push((q===1&&scales[i][0]===1000?'یک':under1000(q))+' '+scales[i][1]);n%=scales[i][0]}}
    if(n)parts.push(under1000(n)); return parts.join(' و ');
  }

  function offlineTtsText(clean) {
    var text=String(clean||'')
      .replace(/MOBO/gi,'موبو').replace(/https?:\/\/\S+/g,' ')
      .replace(/[\u200c\u200d]/g,' ')
      .replace(/[۰-۹]/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)})
      .replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)})
      .replace(/\u066C/g,'').replace(/(\d),(\d{3})/g,'$1$2')
      .replace(/(\d+)\.(\d+)/g,function(_,a,b){return faNumberWords(+a)+' ممیز '+b.split('').map(function(d){return faNumberWords(+d)}).join(' ')})
      .replace(/\d+/g,function(d){return d.length>7?d.split('').map(function(x){return faNumberWords(+x)}).join(' '):faNumberWords(+d)})
      .replace(/%/g,' درصد ').replace(/\//g,' ').replace(/[-–—]/g,'، ')
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu,' ')
      .replace(/[_#*`~|<>()\[\]{}]/g,' ')
      .replace(/([.!؟?؛:])\s*/g,'$1 ')
      .replace(/\s+/g,' ').trim();
    return text;
  }
  function offlineSentences(text) { return text.split(/(?<=[.!؟?؛])\s+/).map(function(x){return x.trim()}).filter(Boolean); }

  function fetchB64Bytes(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('offline tts asset ' + res.status);
      return res.text();
    }).then(function (text) {
      var bin = atob(String(text).replace(/\s+/g, ''));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    });
  }

  function loadOfflineTts() {
    if (offlineTts) return Promise.resolve(offlineTts);
    if (offlineTtsPromise) return offlineTtsPromise;
    var base = window.location.href;
    var moduleUrl = new URL('vendor/spellophone/dist/browser.js', base).href;
    var dataUrl = new URL('vendor/spellophone/espeak-ng-data/', base).href;
    var wasmB64Url = new URL('vendor/spellophone/wasm/espeak-ng.wasm.b64.txt', base).href;
    // داده‌های .gz در مخزن base64 متنی‌اند؛ درخواستشان را به فایل متنی برگردان و بایت تحویل بده.
    var dataFetch = function (url) {
      var href = String(url);
      if (/\.gz$/.test(href)) {
        return fetchB64Bytes(href + '.b64.txt').then(function (bytes) {
          return new Response(bytes, { status: 200, headers: { 'Content-Type': 'application/gzip' } });
        });
      }
      return fetch(url);
    };
    offlineTtsPromise = Promise.all([import(moduleUrl), fetchB64Bytes(wasmB64Url)]).then(function (parts) {
      var mod = parts[0];
      var wasmUrl = URL.createObjectURL(new Blob([parts[1]], { type: 'application/wasm' }));
      return mod.createEspeak({ dataUrl: dataUrl, languages: ['fa'], wasmUrl: wasmUrl, fetch: dataFetch }).then(function (espeak) {
        return espeak.loadVoice('fa').then(function () {
          offlineTts = { espeak: espeak, encodeWav: mod.encodeWav };
          return offlineTts;
        });
      });
    }).catch(function (e) {
      offlineTtsPromise = null;
      throw e;
    });
    return offlineTtsPromise;
  }

  async function speakWasm(clean, seq, onFail) {
    try {
      var tts = await loadOfflineTts();
      if (seq !== speakSeq || !speakOn) return;
      var chunks = offlineSentences(offlineTtsText(clean));
      var pieces = []; var sampleRate = 22050; var peak = 0;
      chunks.forEach(function (chunk, idx) {
        var r = tts.espeak.synthesize(chunk, { voice: 'fa', rate: 130, pitch: 50 });
        if (!r || !r.samples || !r.samples.length) return;
        sampleRate = r.sampleRate || sampleRate;
        for (var i=0;i<r.samples.length;i++) peak=Math.max(peak,Math.abs(r.samples[i]));
        pieces.push(r.samples);
        if (idx < chunks.length-1) pieces.push(new Int16Array(Math.floor(sampleRate*0.22)));
      });
      var totalLen = pieces.reduce(function(a,x){return a+x.length},0);
      var merged = new Int16Array(totalLen); var off=0; var gain = peak>0 ? Math.min(1.25, 30000/peak) : 1;
      pieces.forEach(function(piece){ for(var i=0;i<piece.length;i++) merged[off+i]=Math.max(-32767,Math.min(32767,Math.round(piece[i]*gain))); off+=piece.length; });
      var result = { samples: merged, sampleRate: sampleRate };
      if (seq !== speakSeq || !speakOn) return;
      if (!result || !result.samples || !result.samples.length) throw new Error('empty offline tts');
      var wav = tts.encodeWav(result.samples, result.sampleRate);
      playSpeakBlob(new Blob([wav], { type: 'audio/wav' }), seq, onFail);
    } catch (e) {
      if (seq === speakSeq && speakOn && onFail) onFail();
    }
  }

  // آفلاین: اگر گوشی صدای فارسی آماده دارد همان، وگرنه موتور فارسی داخل خود اپ.
  function speakOffline(clean, seq) {
    if (seq !== speakSeq || !speakOn) return;
    var wasmFail = function () {
      if (seq !== speakSeq || !speakOn) return;
      if (!speakPhoneVoice(clean, seq, null)) speakError();
    };
    if (speakPhoneVoice(clean, seq, function () { speakWasm(clean, seq, wasmFail); })) return;
    speakWasm(clean, seq, wasmFail);
  }

  async function speakServer(clean, seq) {
    var fallback = function (reason) {
      if (voiceStatusEl && navigator.onLine !== false) {
        voiceStatusEl.textContent = 'صدای اصلی سرور الان نیامد؛ با صدای آفلاین می‌خوانم.' + (reason ? ' (' + reason + ')' : '');
      }
      speakOffline(clean, seq);
    };
    try {
      if (typeof fetch !== 'function' || typeof Audio === 'undefined') { fallback(); return; }
      var token = await accessToken();
      if (seq !== speakSeq || !speakOn) return;
      if (!token) { fallback('برای صدای اصلی با حساب مدیر وارد شو'); return; }
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 30000) : null;
      var res;
      try {
        res = await fetch('/api/mobo-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
          body: JSON.stringify({ kind: 'tts', text: clean.slice(0, 500) }),
          signal: controller ? controller.signal : undefined
        });
      } finally { if (timer) clearTimeout(timer); }
      if (seq !== speakSeq || !speakOn) return;
      if (!res.ok) {
        var diag = '';
        try { var err = await res.json(); diag = [err.code, err.provider_code, err.provider_status].filter(Boolean).join(' '); } catch (e) {}
        if (seq === speakSeq && speakOn) fallback(diag);
        return;
      }
      var blob = await res.blob();
      if (seq !== speakSeq || !speakOn) return;
      if (!blob || !blob.size) { fallback(); return; }
      playSpeakBlob(blob, seq, function () { fallback('پخش صدای سرور نشد'); });
    } catch (e) {
      if (seq === speakSeq && speakOn) fallback();
    }
  }

  function speak(text) {
    try {
      if (!speakOn) return;
      var clean = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
      if (!clean) return;
      // جواب تازه همیشه پخش قبلی (سروری، آفلاین یا گوشی) را قطع می‌کند.
      stopSpeaking();
      var seq = speakSeq;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) speakOffline(clean, seq);
      else speakServer(clean, seq);
    } catch (e) { /* صدا اختیاری است؛ خطای آن نباید پنل را خراب کند */ }
  }

  if (speakEl) {
    speakEl.addEventListener('click', function () {
      speakOn = !speakOn;
      try { localStorage.setItem(SPEAK_KEY, speakOn ? '1' : '0'); } catch (e) {}
      syncSpeakBtn();
      if (!speakOn) stopSpeaking();
      else { unlockSpeakAudio(); speak('صدای موبو روشن شد عزیزم'); }
    });
  }
  syncSpeakBtn();

  function openPanel() {
    unlockSpeakAudio();
    panel.classList.add('open');
    // موتور آفلاین را در پس‌زمینه آماده کن تا fallback منتظر بارگذاری نماند.
    setTimeout(function () { loadOfflineTts().catch(function () {}); }, 600);
    placePanel();
    fab.setAttribute('aria-expanded', 'true');
    addMessage(GREETING, 'bot');
    // روی موبایل کیبورد را خودکار باز نکن تا دکمه‌های بخش‌ها و میکروفون دیده شوند.
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      setTimeout(function () { inputEl.focus(); }, 30);
    }
  }
  function closePanel() {
    stopSpeaking();
    panel.classList.remove('open');
    fab.setAttribute('aria-expanded', 'false');
    fab.focus();
  }

  var SECTION_PROMPTS = {
    inventory: 'رفتیم موجودی عزیزم. اسم یا کد کدوم کالا رو پیدا کنم؟',
    incoming: 'حواله ورودی رو باز کردم. از کدوم شرکت یا تأمین‌کننده و چه کالایی وارد شده؟ صوتی هم می‌تونی بگی.',
    newwaybill: 'حواله خروجی رو باز کردم. برای کی و چه کالایی بزنیم؟ صوتی هم می‌تونی بگی.',
    loading: 'بارگیری رو باز کردم. بارگیری کی رو بیارم و چند کارتن بار کنیم؟',
    daily: 'گزارش روزانه رو باز کردم. گزارش موجودی رو با چه فیلتری می‌خوای؟ مثلاً بالای پنجاه متر، یا فایلش رو بدم؟'
  };

  function goSection(tab, label) {
    addMessage(label, 'user');
    var b = bridge();
    if (typeof b.switchTab === 'function') b.switchTab(tab);
    else if (typeof window.switchTab === 'function') window.switchTab(tab);
    addMessage(SECTION_PROMPTS[tab] || 'حتماً عزیزم، بازش کردم. چکار کنیم؟', 'bot');
  }

  fab.addEventListener('pointerdown', unlockSpeakAudio);
  panel.addEventListener('pointerdown', unlockSpeakAudio);
  fab.addEventListener('click', function () {
    if (Date.now() < suppressClickUntil) return;
    if (panel.classList.contains('open')) closePanel(); else openPanel();
  });
  panel.querySelector('#moboClose').addEventListener('click', closePanel);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && panel.classList.contains('open')) closePanel();
  });
  panel.querySelectorAll('[data-mobo-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () { setMode(btn.getAttribute('data-mobo-mode'), true); });
  });
  panel.querySelectorAll('[data-mobo-quick]').forEach(function (btn) {
    btn.addEventListener('click', function () { ask(btn.getAttribute('data-mobo-quick'), true); });
  });
  panel.querySelectorAll('[data-mobo-section]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      goSection(btn.getAttribute('data-mobo-section'), btn.textContent.trim());
    });
  });

  function runLocal(text) {
    var core = window.MoboCore;
    if (!core) return { handled: false, text: 'هسته محلی موبو هنوز آماده نیست؛ چند لحظه بعد دوباره تلاش کن.' };
    var answer = core.answerLocal(appState(), text, today());
    if (answer.actionTab) {
      var b = bridge();
      if (typeof b.switchTab === 'function') b.switchTab(answer.actionTab);
      else if (typeof window.switchTab === 'function') window.switchTab(answer.actionTab);
    }
    return answer;
  }

  async function accessToken() {
    var b = bridge();
    var client = typeof b.getCloudClient === 'function' ? b.getCloudClient() : null;
    if (!client && typeof window.loadHeavyLibs === 'function') {
      await window.loadHeavyLibs();
      if (typeof b.initCloud === 'function') b.initCloud();
      client = typeof b.getCloudClient === 'function' ? b.getCloudClient() : null;
    }
    if (!client || !client.auth || typeof client.auth.getSession !== 'function') return '';
    var result = await client.auth.getSession();
    return result && result.data && result.data.session ? result.data.session.access_token || '' : '';
  }

  function setFieldValue(id, value) {
    if (value == null || value === '') return false;
    var el = document.getElementById(id);
    if (!el) return false;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function switchToTab(tab) {
    var b = bridge();
    if (typeof b.switchTab === 'function') b.switchTab(tab);
    else if (typeof window.switchTab === 'function') window.switchTab(tab);
  }

  function rowHasData(row, selectors) {
    return selectors.some(function (selector) {
      var el = row.querySelector(selector);
      return el && String(el.value || '').trim() !== '' && String(el.value || '').trim() !== '1';
    });
  }

  function clearEmptyRows(containerId, selectors) {
    var box = document.getElementById(containerId);
    if (!box) return false;
    var hadData = false;
    Array.prototype.slice.call(box.querySelectorAll('.item-row')).forEach(function (row) {
      if (rowHasData(row, selectors)) hadData = true;
      else row.remove();
    });
    return hadData;
  }

  function fillOutgoing(parsed) {
    switchToTab('newwaybill');
    var f = parsed.fields;
    setFieldValue('wbNo', f.no);
    setFieldValue('wbCustomer', f.customer);
    setFieldValue('wbPhone', f.phone);
    setFieldValue('wbCity', f.city);
    setFieldValue('wbColleague', f.colleague);
    setFieldValue('wbDriverName', f.driverName);
    setFieldValue('wbDriverPhone', f.driverPhone);
    setFieldValue('wbDriver', [f.driver, f.notes].filter(Boolean).join(' — '));
    var hadData = clearEmptyRows('wbItems', ['.wb-item-select', '.wb-item-cartons']);
    parsed.lines.forEach(function (line) {
      if (typeof window.addWaybillItemRow === 'function') {
        window.addWaybillItemRow(line.item ? line.item.id : '', line.cartons);
      }
      var rows = document.querySelectorAll('#wbItems .item-row');
      var row = rows[rows.length - 1];
      if (!row) return;
      var select = row.querySelector('.wb-item-select');
      var cartons = row.querySelector('.wb-item-cartons');
      if (select && !line.item) select.value = line.query || '';
      if (cartons) cartons.value = line.cartons;
      [select, cartons].forEach(function (el) {
        if (!el) return;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
    if (typeof window.updateWbTotals === 'function') window.updateWbTotals();
    return hadData;
  }

  function fillIncoming(parsed) {
    switchToTab('incoming');
    var f = parsed.fields;
    setFieldValue('inNo', f.no);
    setFieldValue('inSupplier', f.supplier);
    setFieldValue('inDriver', [f.driverName, f.driverPhone, f.driver].filter(Boolean).join(' — '));
    setFieldValue('inNotes', f.notes);
    var hadData = clearEmptyRows('inItems', ['.in-item-select', '.in-new-code', '.in-new-name']);
    parsed.lines.forEach(function (line) {
      if (typeof window.addIncomingItemRow === 'function') window.addIncomingItemRow();
      var rows = document.querySelectorAll('#inItems .item-row');
      var row = rows[rows.length - 1];
      if (!row) return;
      function setIn(selector, value) {
        var el = row.querySelector(selector);
        if (!el || value == null || value === '') return;
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (line.item) {
        setIn('.in-item-select', line.item.id);
        setIn('.in-new-code', line.item.code);
        setIn('.in-new-name', line.item.name);
        setIn('.in-new-size', line.item.size);
        setIn('.in-grade', line.item.grade);
        setIn('.in-m2c', line.item.m2PerCarton);
        setIn('.in-location', line.item.location);
      } else {
        setIn('.in-new-name', line.query);
      }
      setIn('.in-cartons', line.cartons);
    });
    return hadData;
  }

  // دستور حواله همیشه محلی پردازش می‌شود تا نام مشتری، تلفن و راننده به AI فرستاده نشود.
  function tryFillWaybill(text) {
    var core = window.MoboCore;
    if (!core || typeof core.parseWaybillCommand !== 'function') return null;
    var parsed = core.parseWaybillCommand(appState(), text);
    if (!parsed.isWaybillCommand) return null;
    var hadData = false;
    if (parsed.type === 'outgoing') hadData = fillOutgoing(parsed);
    else if (parsed.type === 'incoming') hadData = fillIncoming(parsed);
    var reply = core.waybillSummaryText(parsed);
    if (hadData) {
      reply += '\n⚠️ فرم از قبل ردیف داشت؛ ردیف‌های تازه به آن اضافه شدند و چیزی پاک نشد. ردیف‌های تکراری را بررسی کن.';
    }
    if (mode === 'ai') {
      reply += '\nبرای حفظ حریم خصوصی، این دستور روی همین دستگاه پردازش شد و اطلاعات مشتری/راننده به هوش مصنوعی فرستاده نشد.';
    }
    return reply;
  }

  function setElementValue(el, value) {
    if (!el || value == null || value === '') return false;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  // بارگیری صوتی/متنی: فرم واقعی ماشین/راننده باز و پر می‌شود، ولی ثبت و
  // تیک تطبیق و امضا همیشه با خود کاربر است؛ confirmLoading صدا زده نمی‌شود.
  function tryLoading(text) {
    var core = window.MoboCore;
    if (!core || typeof core.parseLoadingCommand !== 'function') return null;
    var parsed = core.parseLoadingCommand(appState(), text);
    if (!parsed.isLoadingCommand) return null;
    switchToTab('loading');
    var reply = core.loadingSummaryText(parsed);
    if (mode === 'ai') {
      reply += '\nبرای حفظ حریم خصوصی، این دستور روی همین دستگاه پردازش شد و اطلاعات مشتری/راننده به هوش مصنوعی فرستاده نشد.';
    }
    if (parsed.status !== 'matched' || !parsed.waybill) return reply;

    if (typeof window.openLoadModal === 'function') window.openLoadModal(parsed.waybill.id);
    else if (typeof window.openTripModal === 'function') window.openTripModal(parsed.waybill.id);

    var f = parsed.fields;
    // فرم مرحله‌ای بارگیری (addons.js): انتخاب راننده یا راننده جدید + ردیف‌ها.
    var pick = document.getElementById('tpPick');
    if (pick) {
      if (parsed.driverId) {
        setElementValue(pick, parsed.driverId);
      } else if (f.driverName || f.driverPhone || f.plate || f.vehicleType || f.city) {
        setElementValue(pick, '__new');
        setElementValue(document.getElementById('dfName'), f.driverName);
        setElementValue(document.getElementById('dfPhone'), f.driverPhone);
        setElementValue(document.getElementById('dfCity'), f.city);
        setElementValue(document.getElementById('dfVt'), f.vehicleType);
        setElementValue(document.getElementById('dfPlate'), f.plate || f.driver);
      }
      setElementValue(document.getElementById('tpReceiver'), f.receiver);
      parsed.allocations.forEach(function (line) {
        var row = document.querySelector('.tp-line[data-li="' + line.idx + '"]');
        if (!row) return;
        setElementValue(row.querySelector('.tp-qty'), line.cartons);
        var unit = row.querySelector('.tp-unit');
        if (unit) setElementValue(unit, 'carton');
        if (f.reason) setElementValue(row.querySelector('.tp-reason'), f.reason);
        // تیک تطبیق عمداً زده نمی‌شود تا کاربر خودش ردیف را بررسی کند.
      });
    } else {
      // فرم ساده جایگزین: فقط تعداد ردیف‌ها؛ مشخصات راننده در این فرم نیست.
      parsed.allocations.forEach(function (line) {
        var input = document.querySelector('.load-input[data-idx="' + line.idx + '"]');
        setElementValue(input, line.cartons);
      });
      if (f.driverName || f.plate) {
        reply += '\n⚠️ فرم ساده بارگیری جای مشخصات راننده ندارد؛ راننده را در بخش رانندگان/فرم اصلی بررسی کن.';
      }
    }
    return {
      text: reply,
      actions: [{ label: 'دیدن فرم بارگیری و بررسی', run: closePanel }]
    };
  }

  // گزارش روزانه صوتی/متنی: فیلترهای واقعی صفحه تنظیم و گزارش رندر می‌شود؛
  // فایل/چاپ با دکمه‌ای انجام می‌شود که کلیک کاربر را دارد.
  function tryDailyReport(text) {
    var core = window.MoboCore;
    if (!core || typeof core.parseDailyReportCommand !== 'function') return null;
    var parsed = core.parseDailyReportCommand(appState(), text);
    if (!parsed.isReportCommand) return null;
    switchToTab('daily');
    function setDailyField(id, value) {
      var el = document.getElementById(id);
      if (!el) return;
      el.value = value == null ? '' : value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    setDailyField('dailyFrom', parsed.from);
    setDailyField('dailyTo', parsed.to);
    setDailyField('dailyBrand', parsed.brand);
    setDailyField('dailyQuery', [parsed.query, parsed.size ? parsed.size.replace('x', '×') : '']
      .filter(Boolean).join(' '));
    document.querySelectorAll('#tab-daily .chip').forEach(function (chip) { chip.classList.remove('active'); });
    if (typeof window.renderDaily === 'function') window.renderDaily();

    var actions = [{ label: 'دیدن صفحه گزارش', run: closePanel }];
    if (parsed.output === 'pdf' || parsed.output === 'share') {
      actions.unshift({
        label: 'ساخت فایل PDF گزارش',
        run: function () {
          closePanel();
          if (typeof window.shareDailyPDF === 'function') window.shareDailyPDF();
        }
      });
    } else if (parsed.output === 'print') {
      actions.unshift({
        label: 'چاپ / ذخیره PDF گزارش',
        run: function () {
          closePanel();
          if (typeof window.printDaily === 'function') window.printDaily();
        }
      });
    }
    return { text: core.dailyReportSummaryText(parsed), actions: actions };
  }

  async function askAi(text) {
    var token = await accessToken();
    if (!token) {
      var noLogin = new Error('برای حالت هوشمند اول با حساب مدیر وارد شو.');
      noLogin.code = 'login_required';
      throw noLogin;
    }
    var core = window.MoboCore;
    var context = core ? core.buildAiContext(appState(), text, currentTab(), today()) : { currentTab: currentTab() };
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 30000) : null;
    try {
      var response = await fetch('/api/mobo-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ message: text, history: history.slice(-6), context: context }),
        signal: controller ? controller.signal : undefined
      });
      var data = null;
      try { data = await response.json(); } catch (e) {}
      if (!response.ok || !data || !data.ok) {
        var err = new Error((data && data.message) || 'حالت هوشمند پاسخ نداد.');
        err.code = data && data.code;
        throw err;
      }
      return String(data.reply || '').trim();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function ask(text, forceLocal) {
    var clean = String(text || '').trim().slice(0, 1000);
    if (!clean || busy) return;
    busy = true;
    sendEl.disabled = true;
    addMessage(clean, 'user');
    var pending = addMessage(mode === 'ai' && !forceLocal ? 'دارم فکر می‌کنم…' : 'دارم در داده اپ نگاه می‌کنم…', 'bot', true);
    try {
      // دستورهای عملیاتی همیشه محلی‌اند تا داده مشتری/راننده به AI نرود.
      var reply = tryDailyReport(clean) || tryLoading(clean) || tryFillWaybill(clean);
      if (reply) {
        // فرم/گزارش آماده شد؛ پاسخ خلاصه همان reply است و چیزی ثبت نشده است.
      } else if (mode === 'ai' && !forceLocal) {
        try {
          reply = await askAi(clean);
          if (!reply) throw new Error('پاسخ هوشمند خالی بود.');
        } catch (err) {
          var local = runLocal(clean);
          var reason = err && err.code === 'ai_not_configured'
            ? 'حالت هوشمند هنوز روی سرور فعال نشده است.'
            : (err && err.message ? err.message : 'حالت هوشمند در دسترس نیست.');
          reply = reason + '\n\nبا حالت محلی:\n' + local.text;
        }
      } else {
        reply = runLocal(clean).text;
      }
      var replyText = setBotReply(pending, reply);
      history.push({ role: 'user', content: clean });
      history.push({ role: 'assistant', content: replyText.slice(0, 1000) });
      history = history.slice(-12);
    } catch (err) {
      pending.textContent = 'یه مشکلی پیش آمد؛ دوباره تلاش کن.';
      pending.classList.remove('pending');
    } finally {
      busy = false;
      sendEl.disabled = false;
      messagesEl.scrollTop = messagesEl.scrollHeight;
      inputEl.focus();
    }
  }

  function setListening(on, statusText) {
    listening = on;
    micEl.classList.toggle('listening', on);
    micEl.setAttribute('aria-pressed', on ? 'true' : 'false');
    micEl.setAttribute('aria-label', on ? 'در حال شنیدن؛ برای توقف بزن' : 'گفتن دستور با صدا');
    voiceStatusEl.textContent = statusText || '';
  }

  function voiceErrorText(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      return 'اجازه میکروفون داده نشده است. در تنظیمات مرورگر برای این سایت میکروفون را مجاز کن، یا دستور را تایپ کن.';
    }
    if (code === 'audio-capture') return 'میکروفونی پیدا نشد. دستور را تایپ کن یا میکروفون گوشی را بررسی کن.';
    if (code === 'no-speech') return 'صدایی شنیده نشد. دوباره دکمه میکروفون را بزن و نزدیک‌تر صحبت کن، یا تایپ کن.';
    if (code === 'network') return 'تشخیص صدا به اینترنت مرورگر نیاز دارد و الان در دسترس نیست. دستور را تایپ کن؛ پر کردن فرم محلی کار می‌کند.';
    if (code === 'aborted') return '';
    return 'تشخیص صدا انجام نشد. دوباره تلاش کن یا دستور را تایپ کن.';
  }

  function startVoice() {
    if (listening && recognition) {
      try { recognition.stop(); } catch (e) {}
      return;
    }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      var unsupported = 'ورودی صوتی در این مرورگر پشتیبانی نمی‌شود. دستور را همین‌جا تایپ کن؛ مثلاً «بارگیری آقای احمدی رو بیار، پنج کارتن بار کن» یا «گزارش روزانه موجودی بالای پنجاه متر».';
      setListening(false, unsupported);
      addMessage(unsupported, 'bot');
      inputEl.focus();
      return;
    }
    recognition = new SR();
    recognition.lang = 'fa-IR';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    var finalText = '';
    recognition.onstart = function () {
      setListening(true, '🎤 دارم گوش می‌دهم… دستورت را بگو؛ حواله، بارگیری یا گزارش.');
    };
    recognition.onresult = function (event) {
      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += transcript;
        else interim += transcript;
      }
      inputEl.value = (finalText + interim).trim();
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      if (interim) voiceStatusEl.textContent = '🎤 ' + interim.trim();
    };
    recognition.onerror = function (event) {
      var message = voiceErrorText(event && event.error);
      setListening(false, message);
      if (message) addMessage(message, 'bot');
    };
    recognition.onend = function () {
      var wasListening = listening;
      setListening(false, '');
      recognition = null;
      var text = (finalText || inputEl.value || '').trim();
      if (wasListening && text) {
        inputEl.value = '';
        inputEl.style.height = '';
        ask(text, false);
      } else if (wasListening) {
        inputEl.focus();
      }
    };
    try {
      setListening(true, '🎤 دارم گوش می‌دهم… دستورت را بگو؛ حواله، بارگیری یا گزارش.');
      recognition.start();
    } catch (e) {
      setListening(false, 'شروع میکروفون انجام نشد. دستور را تایپ کن.');
      recognition = null;
    }
  }

  micEl.addEventListener('click', startVoice);
  panel.querySelector('#moboVoiceQuick').addEventListener('click', function () {
    addMessage('دکمه میکروفون را بزن و مثلاً بگو: «حواله خروجی برای آقای احمدی شهر یزد ده کارتن آفتاب»، «بارگیری آقای احمدی رو بیار، پنج کارتن بار کن، راننده محمدی» یا «گزارش روزانه موجودی بالای پنجاه متر رو فایل بده». فرم و گزارش را آماده می‌کنم، ولی ثبت نهایی با خودت است.', 'bot');
    startVoice();
  });

  panel.querySelector('#moboForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var text = inputEl.value;
    inputEl.value = '';
    inputEl.style.height = '';
    ask(text, false);
  });
  inputEl.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      panel.querySelector('#moboForm').requestSubmit();
    }
  });
  inputEl.addEventListener('input', function () {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 110) + 'px';
  });

  setMode(mode, false);
  window.MoboAssistant = { open: openPanel, close: closePanel, ask: ask, startVoice: startVoice, speak: speak, stopSpeaking: stopSpeaking };
})();
