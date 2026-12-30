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
    '<div class="mobo-dictation" id="moboDictation" hidden>' +
      '<span class="mobo-dictation-dot" aria-hidden="true"></span>' +
      '<div class="mobo-dictation-text" id="moboDictationText" aria-live="polite"></div>' +
      '<div class="mobo-location-choices" id="moboLocationChoices" hidden></div>' +
      '<button type="button" id="moboDictationFinish">✓ تمام شد</button>' +
      '<button type="button" id="moboDictationStop">⏹ توقف میکروفن</button>' +
      '<button type="button" id="moboDictationResume" hidden>🎤 ادامه شنیدن</button>' +
      '<button type="button" id="moboDictationExpand">باز کن</button>' +
      '<button type="button" id="moboDictationClose" hidden>بستن</button>' +
    '</div>' +
    '<div class="mobo-mode" role="group" aria-label="حالت پاسخ موبو">' +
      '<button type="button" data-mobo-mode="local">محلی و آفلاین</button>' +
      '<button type="button" data-mobo-mode="ai">هوشمند</button>' +
    '</div>' +
    '<div class="mobo-mode-note" id="moboModeNote"></div>' +
    '<details class="mobo-tinyava" id="moboTinyAva" open>' +
      '<summary class="mobo-tinyava-head"><strong>🎙️ صدای آفلاین قشنگ‌تر</strong>' +
      '<span id="moboTinyAvaBadge">دانلود نشده</span></summary>' +
      '<p id="moboTinyAvaDesc">بدون اینترنت هم MOBO با صدای زنانهٔ طبیعی «مانا» حرف می‌زند. ' +
      'دانلود یک‌باره حدود ۵۷ مگابایت است (مدل‌ها و موتور اجرا) و فقط با زدن دکمهٔ زیر شروع می‌شود؛ ' +
      'هنگام باز شدن برنامه هیچ دانلودی نیست. آنلاین، صدای اصلی سرور مقدم است.</p>' +
      '<label class="mobo-tinyava-voice">صدا ' +
        '<select id="moboTinyAvaVoice" aria-label="انتخاب صدای آفلاین">' +
          '<option value="mana">مانا — صدای واقعی استودیویی (پیشنهادی)</option>' +
          '<option value="parisa">پریسا — صدای گرم فارسی</option>' +
        '</select></label>' +
      '<div class="mobo-tinyava-progress" id="moboTinyAvaProgress" hidden>' +
        '<div class="mobo-tinyava-bar"><div id="moboTinyAvaBarFill"></div></div>' +
        '<span id="moboTinyAvaProgressText" aria-live="polite"></span></div>' +
      '<div class="mobo-tinyava-actions">' +
        '<button type="button" id="moboTinyAvaDownload">⬇️ دانلود صدای آفلاین (حدود ۵۷ مگابایت)</button>' +
        '<button type="button" id="moboTinyAvaTest" hidden>▶️ شنیدن نمونهٔ آفلاین</button>' +
        '<button type="button" id="moboTinyAvaDelete" hidden>حذف از گوشی</button>' +
        '<button type="button" id="moboTinyAvaCancel" hidden>لغو دانلود</button>' +
      '</div>' +
      '<div class="mobo-tinyava-status" id="moboTinyAvaStatus" aria-live="polite"></div>' +
      '<div class="mobo-tinyava-credit" dir="ltr">Powered by tiny-ava (Mehdi Allahyari / OncillaAI), CC BY 4.0</div>' +
    '</details>' +
    '<div class="mobo-messages" id="moboMessages" aria-live="polite"></div>' +
    '<div class="mobo-quick" aria-label="بخش‌ها و پرسش‌های سریع">' +
      '<button type="button" data-mobo-section="inventory">موجودی</button>' +
      '<button type="button" data-mobo-section="incoming">حواله ورودی</button>' +
      '<button type="button" data-mobo-section="newwaybill">حواله خروجی</button>' +
      '<button type="button" data-mobo-section="loading">بارگیری</button>' +
      '<button type="button" data-mobo-section="daily">گزارش روزانه</button>' +
      '<button type="button" data-mobo-section="waybills">فهرست حواله‌ها</button>' +
      '<button type="button" data-mobo-section="more:cash">صندوق</button>' +
      '<button type="button" data-mobo-section="more:whmap">نقشه انبار</button>' +
      '<button type="button" data-mobo-section="more:monthly">گزارش ماهانه</button>' +
      '<button type="button" data-mobo-section="more:returns">برگشتی</button>' +
      '<button type="button" data-mobo-section="more:book">دفترچه تلفن</button>' +
      '<button type="button" data-mobo-section="more:shift">ساعت کار</button>' +
      '<button type="button" data-mobo-section="settings">تنظیمات</button>' +
      '<button type="button" data-mobo-quick="خلاصه امروز">خلاصه امروز</button>' +
      '<button type="button" data-mobo-quick="موجودی کم‌ها">موجودی کم‌ها</button>' +
      '<button type="button" data-mobo-quick="راهنما">راهنما</button>' +
      '<button type="button" id="moboVoiceQuick">🎤 میکروفن پیوسته</button>' +
      '<button type="button" id="moboOcrQuick">📷 عکس حواله کاغذی</button>' +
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
  var tinyAvaCardEl = panel.querySelector('#moboTinyAva');
  var tinyAvaBadgeEl = panel.querySelector('#moboTinyAvaBadge');
  var tinyAvaVoiceEl = panel.querySelector('#moboTinyAvaVoice');
  var tinyAvaProgressEl = panel.querySelector('#moboTinyAvaProgress');
  var tinyAvaBarFillEl = panel.querySelector('#moboTinyAvaBarFill');
  var tinyAvaProgressTextEl = panel.querySelector('#moboTinyAvaProgressText');
  var tinyAvaDownloadEl = panel.querySelector('#moboTinyAvaDownload');
  var tinyAvaTestEl = panel.querySelector('#moboTinyAvaTest');
  var tinyAvaDeleteEl = panel.querySelector('#moboTinyAvaDelete');
  var tinyAvaCancelEl = panel.querySelector('#moboTinyAvaCancel');
  var tinyAvaStatusEl = panel.querySelector('#moboTinyAvaStatus');
  var recognition = null;
  var listening = false;
  var voiceWanted = false;
  var voiceGeneration = 0;
  var restartTimer = null;
  var restartDelay = 350;
  var lastFinalText = '';
  var lastFinalAt = 0;
  var voiceQueue = Promise.resolve();
  var dictationSession = null;
  var dictationRows = [];
  var dictationHadData = false;
  var dictationBarMode = 'idle';
  var dictationStatus = '';
  var hintShown = false;
  var dictationBarEl = panel.querySelector('#moboDictation');
  var dictationTextEl = panel.querySelector('#moboDictationText');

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
    if (!fabPos || panel.classList.contains('mini')) return;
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

  function addMessage(text, who, pending, opts) {
    var el = document.createElement('div');
    el.className = 'mobo-msg ' + (who === 'user' ? 'user' : 'bot') + (pending ? ' pending' : '');
    el.textContent = String(text || '');
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    // جواب‌های MOBO با صدا خوانده می‌شوند؛ پیام در حال فکر و پیام‌های
    // ساکتِ وسط دیکته نه، تا میکروفن صدای خود MOBO را نگیرد و پارسا
    // بدون قطع شدن قسمت‌قسمت بگوید.
    if (who !== 'user' && !pending && !(opts && opts.silent)) speak(el.textContent);
    return el;
  }

  // پاسخ می‌تواند متن ساده یا {text, actions:[{label, run}]} باشد؛ دکمه‌ها برای
  // کارهایی‌اند که مرورگر کلیک کاربر می‌خواهد (اشتراک PDF، چاپ، دیدن فرم).
  function setBotReply(el, reply, opts) {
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
    if (!(opts && opts.silent)) speak(text);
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
        : 'حالت محلی روشن شد. نام یا کد کالا را بگو تا موجودی و جایگاهش را پیدا کنم.', 'bot',
        false, { silent: voiceWanted });
    }
  }

  // باز کردن MOBO دیگر سلام و سؤال ندارد: همان ضربه میکروفن پیوسته را
  // باز می‌کند و MOBO ساکت می‌ماند تا پارسا قسمت‌قسمت دیکته کند.
  var OPEN_HINT = '🎤 میکروفن بازه و ساکتم عزیزم. بگو «حواله خروجی جدید بیار» و قسمت‌قسمت دیکته کن؛ آخرش بگو «تمام شد». اگر طرحی چند جایگاه داشته باشد فقط همان آخر می‌پرسم از کدام کم شود. ثبت نهایی با خودته.';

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
  var speakDone = null;
  function finishSpeak(seq) {
    if (seq !== speakSeq) return;
    var cb = speakDone;
    speakDone = null;
    if (cb) { try { cb(); } catch (e) {} }
  }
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

  function speakError(seq) {
    if (seq != null) finishSpeak(seq);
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
    speakDone = null;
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
      audio.onended = function () { cleanup(); finishSpeak(seq); };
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
    utter.onend = function () { finishSpeak(seq); };
    utter.onerror = function (ev) {
      var err = ev && ev.error;
      if (err === 'interrupted' || err === 'canceled' || err === 'cancelled') return;
      if (seq === speakSeq && speakOn && onFail) onFail();
      else finishSpeak(seq);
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
    if (typeof fetch !== 'function') return Promise.reject(new Error('fetch unavailable'));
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

  /* ---------- صدای آفلاین قشنگ‌تر tiny-ava (اختیاری) ----------
     دانلود مدل و موتور اجرا روی هم حدود ۵۷ مگابایت است و فقط با زدن دکمه دانلود در پنل MOBO
     گرفته می‌شود؛ هنگام باز شدن برنامه و پنل هیچ دانلودی نیست
     (فقط بودنِ کش بررسی می‌شود). آنلاین صدای سرور مقدم است؛
     آفلاین، اگر دانلود شده باشد مانا/پریسا و در نبود یا خطایش
     همان مسیر قبلی (صدای گوشی و eSpeak) پشتیبان می‌ماند. */
  var tinyAvaCore = window.TinyAvaCore || null;
  var tinyAvaDownloaded = false;
  var tinyAvaDownloading = false;
  var tinyAvaChecked = false;
  var tinyAvaWorker = null;
  var tinyAvaReqSeq = 0;
  var tinyAvaPending = {};
  var tinyAvaVoice = 'mana';
  try {
    tinyAvaDownloaded = localStorage.getItem('setareh_tinyava_v1') === '1';
    var savedVoice = localStorage.getItem('setareh_tinyava_voice_v1');
    if (savedVoice === 'parisa' || savedVoice === 'mana') tinyAvaVoice = savedVoice;
  } catch (e) {}
  if (tinyAvaVoiceEl) tinyAvaVoiceEl.value = tinyAvaVoice;

  function tinyAvaSetDownloaded(on) {
    tinyAvaDownloaded = !!on;
    try { localStorage.setItem('setareh_tinyava_v1', on ? '1' : '0'); } catch (e) {}
    syncTinyAvaUi();
  }

  function syncTinyAvaUi(statusText) {
    if (tinyAvaBadgeEl) {
      tinyAvaBadgeEl.textContent = tinyAvaDownloading ? 'در حال دانلود…'
        : (tinyAvaDownloaded ? '✅ دانلود شده و آمادهٔ آفلاین' : 'دانلود نشده');
    }
    if (tinyAvaDownloadEl) tinyAvaDownloadEl.hidden = tinyAvaDownloaded || tinyAvaDownloading;
    if (tinyAvaTestEl) tinyAvaTestEl.hidden = !tinyAvaDownloaded || tinyAvaDownloading;
    if (tinyAvaDeleteEl) tinyAvaDeleteEl.hidden = !tinyAvaDownloaded || tinyAvaDownloading;
    if (tinyAvaCancelEl) tinyAvaCancelEl.hidden = !tinyAvaDownloading;
    if (tinyAvaProgressEl) tinyAvaProgressEl.hidden = !tinyAvaDownloading;
    if (statusText != null && tinyAvaStatusEl) tinyAvaStatusEl.textContent = statusText;
  }

  /* فقط بررسی کش محلی؛ هیچ درخواست شبکه‌ای ندارد و فقط با باز شدن
     پنل صدا زده می‌شود، نه هنگام شروع برنامه. */
  function checkTinyAvaCache() {
    if (tinyAvaChecked || !tinyAvaCore || typeof caches === 'undefined') {
      syncTinyAvaUi();
      return;
    }
    tinyAvaChecked = true;
    caches.open(tinyAvaCore.CACHE_NAME).then(function (cache) {
      return Promise.all(tinyAvaCore.ASSETS.map(function (a) { return cache.match(a.url); }));
    }).then(function (hits) {
      var all = hits.every(Boolean);
      if (all !== tinyAvaDownloaded) tinyAvaSetDownloaded(all);
      else syncTinyAvaUi();
    }).catch(function () { syncTinyAvaUi(); });
  }

  function tinyAvaOrtBlobUrl() {
    /* موتور اجرا آفلاین از کش خوانده می‌شود؛ آنلاینِ اول از CDN می‌آید */
    if (!tinyAvaCore || typeof caches === 'undefined') return Promise.resolve('');
    return caches.open(tinyAvaCore.CACHE_NAME).then(function (cache) {
      return cache.match(tinyAvaCore.ORT_BASE + 'ort.wasm.min.js');
    }).then(function (hit) {
      if (!hit) return '';
      return hit.blob().then(function (blob) { return URL.createObjectURL(blob); });
    }).catch(function () { return ''; });
  }

  function ensureTinyAvaWorker() {
    if (tinyAvaWorker) return tinyAvaWorker;
    var workerUrl = new URL('lib/tiny-ava-worker.js', window.location.href).href;
    tinyAvaWorker = new Worker(workerUrl);
    tinyAvaWorker.onmessage = function (ev) {
      var msg = ev.data || {};
      if (msg.type === 'progress') {
        var pct = tinyAvaCore ? tinyAvaCore.progressPercent(msg.doneBytes, msg.totalBytes) : 0;
        if (tinyAvaBarFillEl) tinyAvaBarFillEl.style.width = pct + '%';
        if (tinyAvaProgressTextEl && tinyAvaCore) {
          tinyAvaProgressTextEl.textContent = msg.stage === 'ort'
            ? 'مدل‌ها آمدند؛ موتور اجرا هم دارد آماده می‌شود…'
            : tinyAvaCore.formatMB(msg.doneBytes) + ' از ' + tinyAvaCore.formatMB(msg.totalBytes) +
              ' (' + tinyAvaCore.faNum(pct) + '٪)';
        }
      } else if (msg.type === 'downloaded') {
        tinyAvaDownloading = false;
        tinyAvaSetDownloaded(true);
        syncTinyAvaUi('تمام شد عزیزم ✅ از این به بعد بدون اینترنت هم با صدای «' +
          (tinyAvaVoice === 'parisa' ? 'پریسا' : 'مانا') + '» حرف می‌زنم. نمونه‌اش را بشنو.');
      } else if (msg.type === 'audio') {
        var pending = tinyAvaPending[msg.id];
        delete tinyAvaPending[msg.id];
        if (pending) pending.resolve(msg);
      } else if (msg.type === 'error') {
        if (msg.stage === 'download') {
          tinyAvaDownloading = false;
          syncTinyAvaUi('دانلود کامل نشد؛ اینترنت را بررسی کن و دوباره بزن. تا آن موقع صدای آفلاین قبلی سر جایش است.');
        }
        var p = tinyAvaPending[msg.id];
        delete tinyAvaPending[msg.id];
        if (p) p.reject(new Error(msg.message || 'tiny-ava error'));
      }
    };
    tinyAvaWorker.onerror = function () {
      Object.keys(tinyAvaPending).forEach(function (id) {
        tinyAvaPending[id].reject(new Error('tiny-ava worker error'));
        delete tinyAvaPending[id];
      });
      if (tinyAvaDownloading) {
        tinyAvaDownloading = false;
        syncTinyAvaUi('دانلود کامل نشد؛ دوباره تلاش کن عزیزم.');
      }
    };
    return tinyAvaWorker;
  }

  function tinyAvaSynthesize(text) {
    return tinyAvaOrtBlobUrl().then(function (ortBlobUrl) {
      return new Promise(function (resolve, reject) {
        var id = ++tinyAvaReqSeq;
        var timer = setTimeout(function () {
          delete tinyAvaPending[id];
          reject(new Error('tiny-ava timeout'));
        }, 30000);
        tinyAvaPending[id] = {
          resolve: function (msg) { clearTimeout(timer); resolve(msg); },
          reject: function (err) { clearTimeout(timer); reject(err); }
        };
        var voice = tinyAvaCore ? tinyAvaCore.voiceById(tinyAvaVoice) : { modelId: 2 };
        ensureTinyAvaWorker().postMessage({
          type: 'speak', id: id, text: text,
          voiceModelId: voice.modelId, ortBlobUrl: ortBlobUrl
        });
      });
    });
  }

  function speakTinyAva(clean, seq, onFail) {
    tinyAvaSynthesize(offlineTtsText(clean)).then(function (msg) {
      if (seq !== speakSeq || !speakOn) return;
      if (!msg.audio || !msg.audio.length || !tinyAvaCore) { onFail(); return; }
      var wav = tinyAvaCore.encodeWav(msg.audio, msg.sampleRate || 24000);
      playSpeakBlob(new Blob([wav], { type: 'audio/wav' }), seq, onFail);
    }).catch(function () {
      if (seq === speakSeq && speakOn) onFail();
    });
  }

  if (tinyAvaVoiceEl) {
    tinyAvaVoiceEl.addEventListener('change', function () {
      tinyAvaVoice = tinyAvaVoiceEl.value === 'parisa' ? 'parisa' : 'mana';
      try { localStorage.setItem('setareh_tinyava_voice_v1', tinyAvaVoice); } catch (e) {}
    });
  }
  if (tinyAvaDownloadEl) {
    tinyAvaDownloadEl.addEventListener('click', function () {
      if (tinyAvaDownloading) return;
      if (typeof Worker === 'undefined' || typeof caches === 'undefined') {
        syncTinyAvaUi('این مرورگر دانلود صدای آفلاین را پشتیبانی نمی‌کند؛ صدای قبلی سر جایش است.');
        return;
      }
      tinyAvaDownloading = true;
      syncTinyAvaUi('دارم دانلود می‌کنم عزیزم؛ برنامه را نبند تا تمام شود.');
      if (tinyAvaBarFillEl) tinyAvaBarFillEl.style.width = '0%';
      if (tinyAvaProgressTextEl) tinyAvaProgressTextEl.textContent = 'شروع دانلود…';
      tinyAvaOrtBlobUrl().then(function (ortBlobUrl) {
        ensureTinyAvaWorker().postMessage({ type: 'download', ortBlobUrl: ortBlobUrl });
      });
    });
  }
  if (tinyAvaCancelEl) {
    tinyAvaCancelEl.addEventListener('click', function () {
      if (tinyAvaWorker) { tinyAvaWorker.terminate(); tinyAvaWorker = null; }
      tinyAvaDownloading = false;
      tinyAvaChecked = false;
      syncTinyAvaUi('دانلود لغو شد؛ هر وقت خواستی دوباره بزن.');
      checkTinyAvaCache();
    });
  }
  if (tinyAvaDeleteEl) {
    tinyAvaDeleteEl.addEventListener('click', function () {
      if (tinyAvaWorker) { tinyAvaWorker.terminate(); tinyAvaWorker = null; }
      var done = function () {
        tinyAvaSetDownloaded(false);
        syncTinyAvaUi('صدای دانلودشده از گوشی حذف شد؛ آفلاین با صدای قبلی حرف می‌زنم.');
      };
      if (tinyAvaCore && typeof caches !== 'undefined') {
        caches.delete(tinyAvaCore.CACHE_NAME).then(done).catch(done);
      } else done();
    });
  }
  if (tinyAvaTestEl) {
    tinyAvaTestEl.addEventListener('click', function () {
      unlockSpeakAudio();
      stopSpeaking();
      var seq = speakSeq;
      speakDone = null;
      syncTinyAvaUi('دارم نمونهٔ آفلاین را می‌خوانم…');
      speakTinyAva('سلام پارسا عزیزم، من موبو هستم و کنارت در انبار ستاره‌ام. ' +
        'این صدای آفلاین من است و بدون اینترنت هم همین‌طور حرف می‌زنم.', seq, function () {
        syncTinyAvaUi('نمونه پخش نشد؛ یک بار دیگر بزن عزیزم.');
      });
    });
  }
  syncTinyAvaUi();

  // آفلاین: اول tiny-ava دانلودشده، وگرنه صدای گوشی یا eSpeak داخل اپ.
  function speakOffline(clean, seq) {
    if (seq !== speakSeq || !speakOn) return;
    var legacyOffline = function () {
      if (seq !== speakSeq || !speakOn) return;
      var wasmFail = function () {
        if (seq !== speakSeq || !speakOn) return;
        if (!speakPhoneVoice(clean, seq, null)) speakError(seq);
      };
      if (speakPhoneVoice(clean, seq, function () { speakWasm(clean, seq, wasmFail); })) return;
      speakWasm(clean, seq, wasmFail);
    };
    if (tinyAvaDownloaded && tinyAvaCore && typeof Worker !== 'undefined') {
      speakTinyAva(clean, seq, legacyOffline);
      return;
    }
    legacyOffline();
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
      var timer = controller ? setTimeout(function () { controller.abort(); }, 18000) : null;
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

  function speak(text, onDone) {
    try {
      var clean = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
      if (!speakOn || !clean) { if (onDone) onDone(); return; }
      // جواب تازه همیشه پخش قبلی (سروری، آفلاین یا گوشی) را قطع می‌کند.
      stopSpeaking();
      var seq = speakSeq;
      speakDone = onDone || null;
      // اگر پخش به هر دلیل گیر کرد، ادامه کار (مثلاً باز شدن میکروفن برای
      // جواب پرسش جایگاه) نباید برای همیشه منتظر بماند.
      setTimeout(function () { finishSpeak(seq); }, 25000);
      if (typeof navigator !== 'undefined' && navigator.onLine === false) speakOffline(clean, seq);
      else speakServer(clean, seq);
    } catch (e) {
      if (onDone) onDone();
      /* صدا اختیاری است؛ خطای آن نباید پنل را خراب کند */
    }
  }

  if (speakEl) {
    speakEl.addEventListener('click', function () {
      speakOn = !speakOn;
      try { localStorage.setItem(SPEAK_KEY, speakOn ? '1' : '0'); } catch (e) {}
      syncSpeakBtn();
      if (!speakOn) stopSpeaking();
      else { unlockSpeakAudio(); if (!voiceWanted) speak('صدای موبو روشن شد عزیزم'); }
    });
  }
  syncSpeakBtn();

  function openPanel() {
    unlockSpeakAudio();
    stopSpeaking();
    /* فقط بودن کش صدای آفلاین بررسی می‌شود؛ دانلودی در کار نیست.
       بعد از دانلود کارت جمع می‌ماند تا پنل برای کار روزانه جا داشته باشد. */
    checkTinyAvaCache();
    if (tinyAvaCardEl && tinyAvaDownloaded && !tinyAvaDownloading) tinyAvaCardEl.open = false;
    panel.classList.add('open');
    // موتور آفلاین (حدود ۱٫۳۵MB فایل + کامپایل WASM) فقط وقتی اینترنت نیست
    // پیش‌بارگذاری می‌شود؛ آنلاین، صدای سرور اصلی است و این بارگذاری فقط
    // پهنای باند و CPU را از میکروفن و پاسخ MOBO می‌گرفت و کندش می‌کرد.
    // اگر وسط کار اینترنت قطع شد، رویداد offline پایین آن را آماده می‌کند و
    // در هر حال speakOffline هنگام نیاز خودش لودش می‌کند.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setTimeout(function () { try { loadOfflineTts().catch(function () {}); } catch (e) {} }, 600);
    }
    fab.setAttribute('aria-expanded', 'true');
    if (!hintShown) {
      hintShown = true;
      addMessage(OPEN_HINT, 'bot', false, { silent: true });
    }
    // ضربه باز کردن = ژست کاربر؛ میکروفن پیوسته همان لحظه شروع می‌شود.
    startVoiceSession();
    if (dictationSession && !dictationSession.finished) {
      setDictationMini(true);
      updateDictationBar();
    } else {
      panel.classList.remove('mini');
      document.body.classList.remove('mobo-dictating');
      placePanel();
    }
  }
  function closePanel() {
    stopSpeaking();
    stopVoiceSession();
    panel.classList.remove('open');
    panel.classList.remove('mini');
    document.body.classList.remove('mobo-dictating');
    fab.setAttribute('aria-expanded', 'false');
    fab.focus();
  }

  var SECTION_PROMPTS = {
    inventory: 'رفتیم موجودی عزیزم. اسم یا کد کدوم کالا رو پیدا کنم؟',
    incoming: 'حواله ورودی رو باز کردم. از کدوم شرکت یا تأمین‌کننده و چه کالایی وارد شده؟ صوتی هم می‌تونی بگی.',
    newwaybill: 'حواله خروجی رو باز کردم. برای کی و چه کالایی بزنیم؟ صوتی هم می‌تونی بگی.',
    loading: 'بارگیری رو باز کردم. بارگیری کی رو بیارم و چند کارتن بار کنیم؟',
    daily: 'گزارش روزانه رو باز کردم. گزارش موجودی رو با چه فیلتری می‌خوای؟ مثلاً بالای پنجاه متر، یا فایلش رو بدم؟',
    waybills: 'فهرست حواله‌ها رو باز کردم. شماره یا اسم مشتری کدوم حواله رو پیدا کنم؟',
    settings: 'تنظیمات رو باز کردم عزیزم؛ پشتیبان، ابر، نمایش و بررسی سلامت داده اینجاست.',
    'more:cash': 'صندوق رو باز کردم. موجودی و تراکنش‌ها رو می‌خوای بگم؟ فقط بگو «صندوق چقدره».',
    'more:whmap': 'نقشه انبار رو باز کردم. جایگاه خالی یا محتوای یک جایگاه رو می‌خوای؟ بگو «جایگاه خالی کجاست».',
    'more:monthly': 'گزارش ماهانه رو باز کردم. خلاصه این ماه رو هم می‌تونم بگم؛ بگو «گزارش ماهانه».',
    'more:returns': 'برگشتی مشتری رو باز کردم. فهرست برگشتی‌ها رو بگم؟',
    'more:book': 'دفترچه تلفن رو باز کردم. شماره کی رو پیدا کنم؟',
    'more:shift': 'ساعت کار انباردارها رو باز کردم. ساعت‌های امروز رو بگم؟'
  };

  function goSection(tab, label) {
    // دکمه حواله = شروع دیکته: فرم کامل جلو می‌آید، پنل جمع می‌شود و
    // میکروفن پیوسته می‌ماند؛ MOBO سؤال اضافه نمی‌پرسد.
    if (tab === 'newwaybill' || tab === 'incoming') {
      startVoiceSession();
      handleDictationText(tab === 'newwaybill'
        ? 'حواله خروجی جدید بیار' : 'حواله ورودی جدید بیار', 'button');
      return;
    }
    addMessage(label, 'user');
    if (tab.indexOf('more:') === 0) {
      switchToTab('more');
      showMoreSection(tab.slice(5));
    } else {
      switchToTab(tab);
    }
    addMessage(SECTION_PROMPTS[tab] || 'حتماً عزیزم، بازش کردم. چکار کنیم؟', 'bot',
      false, { silent: voiceWanted });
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
      switchToTab(answer.actionTab);
      if (answer.actionMore) showMoreSection(answer.actionMore);
    }
    return answer;
  }

  async function accessToken() {
    var b = bridge();
    var client = typeof b.getCloudClient === 'function' ? b.getCloudClient() : null;
    if (!client && typeof window.loadCloudLib === 'function') {
      await window.loadCloudLib();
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

  function showMoreSection(which) {
    if (!which) return;
    var b = bridge();
    if (typeof b.showMore === 'function') b.showMore(which);
    else if (typeof window.showMore === 'function') window.showMore(which);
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
        window.addWaybillItemRow(line.item ? line.item.id : '', line.cartons, line.location || '');
      }
      var rows = document.querySelectorAll('#wbItems .item-row');
      var row = rows[rows.length - 1];
      if (!row) return;
      var select = row.querySelector('.wb-item-select');
      var cartons = row.querySelector('.wb-item-cartons');
      if (select && !line.item) select.value = line.query || '';
      if (cartons) cartons.value = line.cartons;
      var locSelect = row.querySelector('.wb-item-location');
      if (locSelect && line.location) locSelect.value = line.location;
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

  /* ---------- دیکته قدم‌به‌قدم: فرم جلو چشم، پنل جمع، MOBO ساکت ---------- */

  function setDictationMini(mini) {
    panel.classList.toggle('mini', !!mini);
    document.body.classList.toggle('mobo-dictating', !!mini);
    if (mini) {
      panel.classList.add('open');
      panel.style.left = '';
      panel.style.top = '';
      panel.style.right = '';
      panel.style.bottom = '';
      panel.style.width = '';
      panel.style.maxHeight = '';
    } else if (panel.classList.contains('open')) {
      placePanel();
    }
  }

  function updateDictationBar() {
    if (!dictationBarEl) return;
    var active = dictationBarMode !== 'idle' && dictationSession;
    dictationBarEl.hidden = !active;
    if (!active) return;
    dictationBarEl.classList.toggle('finished', dictationBarMode === 'finished');
    dictationBarEl.classList.toggle('stopped', dictationBarMode === 'stopped');
    dictationBarEl.classList.toggle('listening', !!voiceWanted);
    var finishBtn = panel.querySelector('#moboDictationFinish');
    var stopBtn = panel.querySelector('#moboDictationStop');
    var resumeBtn = panel.querySelector('#moboDictationResume');
    var expandBtn = panel.querySelector('#moboDictationExpand');
    var closeBtn = panel.querySelector('#moboDictationClose');
    finishBtn.hidden = dictationBarMode === 'finished' || dictationBarMode === 'location';
    stopBtn.hidden = !voiceWanted || dictationBarMode === 'finished';
    resumeBtn.hidden = voiceWanted || dictationBarMode === 'finished';
    expandBtn.hidden = !panel.classList.contains('mini');
    closeBtn.hidden = (dictationBarMode === 'dictating' || dictationBarMode === 'location') && voiceWanted;
    var choicesEl = panel.querySelector('#moboLocationChoices');
    if (choicesEl && dictationBarMode !== 'location') {
      choicesEl.hidden = true;
      choicesEl.innerHTML = '';
    }
    if (dictationBarMode !== 'finished' && dictationBarMode !== 'location') {
      dictationTextEl.textContent = dictationStatus ||
        (voiceWanted ? '🎤 دارم گوش می‌دم؛ قسمت‌قسمت بگو…' : '⏸ میکروفن متوقف است؛ فرم ثبت نشده.');
    }
  }

  // دکمه‌های انتخاب جایگاه؛ جواب صوتی و متنی هم از همان مسیر می‌گذرند.
  function renderLocationChoices(question) {
    var box = panel.querySelector('#moboLocationChoices');
    if (!box) return;
    box.innerHTML = '';
    box.hidden = !question;
    if (!question) return;
    question.options.forEach(function (option) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mobo-location-choice';
      btn.setAttribute('data-location-code', option.code);
      btn.textContent = 'جایگاه ' + option.code +
        (option.m2 == null ? '' : ' · ' + option.m2 + ' متر');
      btn.addEventListener('click', function () {
        handleDictationText('جایگاه ' + option.code, 'button');
      });
      box.appendChild(btn);
    });
  }

  function flashFilled(el) {
    if (!el) return;
    el.classList.add('mobo-filled-flash');
    if (el._moboFlashTimer) clearTimeout(el._moboFlashTimer);
    el._moboFlashTimer = setTimeout(function () {
      el.classList.remove('mobo-filled-flash');
    }, 1400);
    try {
      if (el.scrollIntoView) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (e) {}
  }

  function dictationFormHasData(type) {
    var ids = type === 'outgoing'
      ? ['wbNo', 'wbCustomer', 'wbPhone', 'wbCity', 'wbDriverName']
      : ['inNo', 'inSupplier', 'inDriver', 'inNotes'];
    var has = ids.some(function (id) {
      var el = document.getElementById(id);
      return el && String(el.value || '').trim() !== '';
    });
    if (has) return true;
    var container = document.getElementById(type === 'outgoing' ? 'wbItems' : 'inItems');
    if (!container) return false;
    return Array.prototype.slice.call(container.querySelectorAll('.item-row')).some(function (row) {
      return rowHasData(row, type === 'outgoing'
        ? ['.wb-item-select', '.wb-item-cartons']
        : ['.in-item-select', '.in-new-code', '.in-new-name']);
    });
  }

  function dictationItemLabel(item) {
    if (!item) return '';
    return item.code + ' | ' + item.name + ' | ' + item.size +
      (item.grade ? ' | ' + String(item.grade).replace(/^درجه\s*/, '') : '');
  }

  function applyDictationFieldsToDom(session, changedFields) {
    var f = session.fields;
    var lastEl = null;
    function set(id, value, key) {
      var el = document.getElementById(id);
      if (!el || value == null) return;
      if (String(el.value || '') !== String(value)) {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (key && changedFields && key in changedFields) lastEl = el;
    }
    if (session.type === 'outgoing') {
      set('wbNo', f.no, 'no');
      set('wbCustomer', f.customer, 'customer');
      set('wbPhone', f.phone, 'phone');
      set('wbCity', f.city, 'city');
      set('wbColleague', f.colleague, 'colleague');
      set('wbDriverName', f.driverName, 'driverName');
      set('wbDriverPhone', f.driverPhone, 'driverPhone');
      set('wbReason', f.reason, 'reason');
      var breakEl = document.getElementById('wbBreak');
      if (breakEl && (f.breakage || f.reason)) breakEl.checked = true;
      set('wbDriver', [f.vehicleType, f.driver,
        f.plate ? 'پلاک ' + f.plate : '',
        f.notes ? 'توضیح: ' + f.notes : ''].filter(Boolean).join(' — '),
        changedFields && ('driver' in changedFields || 'plate' in changedFields ||
          'vehicleType' in changedFields || 'notes' in changedFields) ? 'driver' : null);
      if (f.date) {
        set('wbDate', f.date, 'date');
        if (typeof window.updateWbDateLabel === 'function') window.updateWbDateLabel();
      }
      set('wbTime', f.time, 'time');
    } else {
      set('inNo', f.no, 'no');
      set('inSupplier', f.supplier, 'supplier');
      set('inNotes', f.notes, 'notes');
      set('inDriver', [f.driverName, f.driverPhone, f.vehicleType, f.driver,
        f.plate ? 'پلاک ' + f.plate : ''].filter(Boolean).join(' — '),
        changedFields && ('driverName' in changedFields || 'driverPhone' in changedFields ||
          'driver' in changedFields || 'plate' in changedFields ||
          'vehicleType' in changedFields) ? 'driverName' : null);
      if (f.date) {
        set('inDate', f.date, 'date');
        if (typeof window.updateInDateLabel === 'function') window.updateInDateLabel();
      }
    }
    return lastEl;
  }

  function ensureDictationRow(session, index) {
    var existing = dictationRows[index];
    if (existing && existing.isConnected) return existing;
    var containerId = session.type === 'outgoing' ? 'wbItems' : 'inItems';
    var container = document.getElementById(containerId);
    if (!container) return null;
    var row = null;
    if (index === 0) {
      // ردیف خالیِ از قبل موجود برای اولین کالا استفاده می‌شود تا ردیف
      // خالی اضافه جلوی چشم نماند؛ ردیف پرِ قبلی دست نمی‌خورد.
      var rows = container.querySelectorAll('.item-row');
      for (var i = 0; i < rows.length; i++) {
        var used = dictationRows.indexOf(rows[i]) !== -1;
        var has = rowHasData(rows[i], session.type === 'outgoing'
          ? ['.wb-item-select', '.wb-item-cartons']
          : ['.in-item-select', '.in-new-code', '.in-new-name']);
        if (!used && !has) { row = rows[i]; break; }
      }
    }
    if (!row) {
      if (session.type === 'outgoing' && typeof window.addWaybillItemRow === 'function') {
        window.addWaybillItemRow();
      } else if (session.type === 'incoming' && typeof window.addIncomingItemRow === 'function') {
        window.addIncomingItemRow();
      }
      var all = container.querySelectorAll('.item-row');
      row = all[all.length - 1] || null;
    }
    if (row) dictationRows[index] = row;
    return row;
  }

  function applyDictationLineToDom(session, index) {
    var line = session.lines[index];
    var row = ensureDictationRow(session, index);
    if (!line || !row) return null;
    function setIn(selector, value) {
      var el = row.querySelector(selector);
      if (!el || value == null) return null;
      if (String(el.value || '') !== String(value)) {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return el;
    }
    var focusEl = null;
    if (session.type === 'outgoing') {
      focusEl = setIn('.wb-item-select',
        line.item ? dictationItemLabel(line.item) : (line.query || line.name || line.code || ''));
      var cartonsEl = setIn('.wb-item-cartons', line.cartons == null ? '' : line.cartons);
      if (cartonsEl && line.cartons != null) focusEl = cartonsEl;
      if (typeof window.updateWbTotals === 'function') window.updateWbTotals();
      var locEl = setIn('.wb-item-location', line.location || '');
      if (locEl && line.location) focusEl = locEl;
      if (typeof window.updateWbTotals === 'function') window.updateWbTotals();
    } else {
      setIn('.in-item-select', line.item ? line.item.id : '');
      setIn('.in-new-code', line.code || (line.item ? line.item.code : ''));
      focusEl = setIn('.in-new-name',
        line.name || (line.item ? line.item.name : line.query || ''));
      setIn('.in-new-size', line.size || (line.item ? line.item.size : ''));
      setIn('.in-grade', line.grade || (line.item ? line.item.grade : ''));
      var inCartons = setIn('.in-cartons', line.cartons == null ? '' : line.cartons);
      if (inCartons && line.cartons != null) focusEl = inCartons;
      setIn('.in-m2c', line.m2PerCarton || (line.item ? line.item.m2PerCarton : ''));
      setIn('.in-cpp', line.cartonsPerPallet || '');
      setIn('.in-pallets', line.pallets || '');
      setIn('.in-weight', line.weight || '');
      setIn('.in-value', line.valuePerM2 || '');
      setIn('.in-location', line.location || (line.item ? line.item.location : ''));
      setIn('.in-description', line.description || '');
    }
    return focusEl || row;
  }

  // یک گفته دیکته را اعمال می‌کند؛ true یعنی گفته مال دیکته بود و
  // نباید به چت/هوش مصنوعی برود. وسط کار هیچ صدا و سؤالی نیست.
  function handleDictationText(text, source) {
    var core = window.MoboCore;
    if (!core || typeof core.applyDictationUtterance !== 'function') return false;
    var previous = dictationSession;
    var result = core.applyDictationUtterance(appState(), dictationSession, text);
    if (result.action === 'none') return false;

    if (result.action === 'stop') {
      stopVoiceSession();
      if (dictationSession && dictationSession.awaitingLocation) {
        dictationBarMode = 'location';
        updateDictationBar();
        return true;
      }
      dictationBarMode = dictationSession ? 'stopped' : 'idle';
      dictationStatus = '⏸ میکروفن متوقف شد؛ فرم ثبت نشده است.';
      updateDictationBar();
      return true;
    }

    dictationSession = result.session;
    var isNewSession = dictationSession !== previous;
    if (isNewSession) {
      dictationRows = [];
      dictationHadData = dictationFormHasData(dictationSession.type);
    }
    // فرم کامل جلوی چشم می‌آید و هر قدم همان‌جا پر می‌شود.
    switchToTab(dictationSession.type === 'outgoing' ? 'newwaybill' : 'incoming');
    var lastEl = applyDictationFieldsToDom(dictationSession, result.changedFields);
    result.changedLines.forEach(function (index) {
      var el = applyDictationLineToDom(dictationSession, index);
      if (el) lastEl = el;
    });
    if (lastEl) flashFilled(lastEl);

    if (result.action === 'finish' || result.action === 'location_question') {
      var wasVoice = voiceWanted;
      stopVoiceSession();
      var extra = dictationHadData
        ? ['فرم از قبل داده داشت؛ چیزی پاک نشد و ردیف‌های دیکته به آن اضافه شدند، تکراری‌ها را بررسی کن.']
        : [];
      if (result.action === 'location_question') {
        // پرسش جایگاه فقط آخر کار است: MOBO می‌پرسد، دکمه‌ها دیده می‌شوند و
        // اگر دیکته صوتی بوده بعد از خواندن سؤال میکروفن برای جواب باز می‌شود.
        dictationBarMode = 'location';
        dictationStatus = result.summary;
        setDictationMini(true);
        dictationTextEl.textContent = result.summary;
        renderLocationChoices(result.locationQuestion);
        updateDictationBar();
        addMessage(result.summary, 'bot', false, { silent: true });
        history.push({ role: 'assistant', content: result.summary.slice(0, 1000) });
        history = history.slice(-12);
        var reopenForAnswer = function () {
          if (!wasVoice) return;
          if (dictationSession && dictationSession.awaitingLocation && !voiceWanted) {
            startVoiceSession();
            updateDictationBar();
          }
        };
        speak(result.spokenSummary, reopenForAnswer);
        setTimeout(reopenForAnswer, 12000);
        return true;
      }
      var summary = core.dictationSummaryText(appState(), dictationSession, extra);
      var spoken = core.dictationSpokenSummaryText(appState(), dictationSession, extra);
      dictationBarMode = 'finished';
      dictationStatus = summary;
      setDictationMini(true);
      dictationTextEl.textContent = summary;
      renderLocationChoices(null);
      updateDictationBar();
      addMessage(summary, 'bot', false, { silent: true });
      history.push({ role: 'assistant', content: summary.slice(0, 1000) });
      history = history.slice(-12);
      // فقط تأیید پایانی با صدا خوانده می‌شود؛ ثبت با خود پارسا است.
      speak(spoken);
      return true;
    }

    dictationBarMode = voiceWanted ? 'dictating' : 'stopped';
    dictationStatus = (voiceWanted ? '🎤 گوش می‌دم · ' : '⏸ ') +
      (result.status || 'قسمت‌قسمت بگو…');
    if (source === 'voice' || source === 'button' || voiceWanted) {
      setDictationMini(true);
    }
    updateDictationBar();
    return true;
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
    var timer = controller ? setTimeout(function () { controller.abort(); }, 25000) : null;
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

  async function ask(text, forceLocal, opts) {
    var clean = String(text || '').trim().slice(0, 1000);
    if (!clean || busy) return;
    // دیکته حواله اول: فرم جلوی چشم پر می‌شود، MOBO ساکت می‌ماند و
    // گفته به چت/هوش مصنوعی نمی‌رود. «تمام شد» خلاصه و تأیید می‌دهد.
    if (handleDictationText(clean, (opts && opts.source) || 'typed')) return;
    var silent = !!((opts && opts.silent) || voiceWanted);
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
      var replyText = setBotReply(pending, reply, { silent: silent });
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
      if (!panel.classList.contains('mini')) inputEl.focus();
    }
  }

  /* ---------- خواندن حواله کاغذی از عکس (OCR) ----------
     پارسا از حواله کاغذی عکس می‌گیرد/آپلود می‌کند؛ فقط همان عکس به
     /api/waybill-ocr می‌رود (اول Gemini موجود، OpenRouter رایگان
     فقط با فعال‌سازی صریح مدیر به‌خاطر هشدار حریم خصوصی‌اش، و
     کلودفلر آخرین پشتیبان سقف‌دار تا سهمیه کاشی‌چین حفظ شود) و
     فیلدهای خوانده‌شده جلوی
     چشم در فرم می‌نشینند و قاب طلایی می‌گیرند. تطبیق کالا با موجودی
     روی همین دستگاه انجام می‌شود و هیچ داده دیگری فرستاده نمی‌شود.
     MOBO هرگز حواله را ثبت/ارسال نمی‌کند؛ خلاصه برای بررسی پارسا
     است و ثبت نهایی با دکمه خودش. عکس جایی ذخیره نمی‌شود. */
  var ocrBusy = false;
  var ocrStatusFetched = false;

  function faDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; });
  }

  function updateOcrCapUi(cap) {
    if (!cap || cap.limit == null) return;
    var text = 'پشتیبان کلودفلر امروز: ' + faDigits(cap.remaining) + ' از ' +
      faDigits(cap.limit) + ' عکس مانده؛ خواندن اول با Gemini است تا سهمیه کاشی‌چین حفظ شود.';
    document.querySelectorAll('.mobo-ocr-cap').forEach(function (el) {
      el.textContent = text;
    });
  }

  function updateOcrPrivacyUi(enabled) {
    document.querySelectorAll('.mobo-ocr-privacy').forEach(function (el) {
      el.classList.toggle('warn', !!enabled);
      el.textContent = enabled
        ? '⚠️ پشتیبان رایگان OpenRouter روی سرور فعال است؛ اگر Gemini پاسخ ندهد عکس حواله (با نام مشتری) به آن سرویس رایگان می‌رود که برای داده محرمانه/شخصی هشدار داده است. اگر نمی‌خواهی، در Vercel مقدار OPENROUTER_OCR_ENABLED را خاموش کن.'
        : 'پشتیبان رایگان OpenRouter خاموش است، چون برای داده محرمانه/شخصی هشدار داده و حواله نام مشتری دارد؛ فقط با فعال‌سازی صریح مدیر در سرور روشن می‌شود.';
    });
  }

  async function fetchOcrStatus() {
    if (ocrStatusFetched || typeof fetch !== 'function') return;
    ocrStatusFetched = true;
    try {
      var token = await accessToken();
      if (!token) return;
      var response = await fetch('/api/waybill-ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ kind: 'status' })
      });
      var data = null;
      try { data = await response.json(); } catch (e) {}
      if (data && data.ok) {
        updateOcrCapUi(data.cloudflareCap);
        updateOcrPrivacyUi(data.openRouterEnabled);
      }
    } catch (e) { /* نمایش سقف اختیاری است؛ خواندن عکس به آن وابسته نیست */ }
  }

  function ocrBarIds(type) {
    return type === 'incoming'
      ? { btn: 'inOcrBtn', file: 'inOcrFile', summary: 'inOcrSummary', tab: 'tab-incoming' }
      : { btn: 'wbOcrBtn', file: 'wbOcrFile', summary: 'wbOcrSummary', tab: 'tab-newwaybill' };
  }

  function initOcrBars() {
    ['outgoing', 'incoming'].forEach(function (type) {
      var ids = ocrBarIds(type);
      if (document.getElementById(ids.btn)) return;
      var tab = document.getElementById(ids.tab);
      var card = tab ? tab.querySelector('.card') : null;
      if (!card) return;
      var bar = document.createElement('div');
      bar.className = 'mobo-ocr-bar';
      bar.innerHTML =
        '<button type="button" class="mobo-ocr-btn" id="' + ids.btn + '">📷 خواندن از عکس حواله کاغذی</button>' +
        '<input type="file" id="' + ids.file + '" accept="image/*" capture="environment" hidden />' +
        '<div class="mobo-ocr-hint">از حواله کاغذی عکس بگیر یا عکسش را انتخاب کن؛ شماره، مشتری/شرکت، مقصد، تاریخ و ردیف‌های کالا در همین فرم پر می‌شود و قاب طلایی می‌گیرد. چیزی خودکار ثبت نمی‌شود؛ بررسی و ثبت با خودت است.</div>' +
        '<div class="mobo-ocr-cap">اول با Gemini خوانده می‌شود؛ پشتیبان کلودفلر سقف روزانه کم دارد (پیش‌فرض ۱۰ عکس) تا سهمیه کاشی‌چین حفظ شود.</div>' +
        '<div class="mobo-ocr-privacy">پشتیبان رایگان OpenRouter خاموش است، چون برای داده محرمانه/شخصی هشدار داده و حواله نام مشتری دارد؛ فقط با فعال‌سازی صریح مدیر در سرور روشن می‌شود.</div>' +
        '<div class="mobo-ocr-summary" id="' + ids.summary + '" hidden></div>';
      var heading = card.querySelector('h3');
      if (heading && heading.nextSibling) card.insertBefore(bar, heading.nextSibling);
      else card.insertBefore(bar, card.firstChild);
      var fileEl = bar.querySelector('#' + ids.file);
      bar.querySelector('#' + ids.btn).addEventListener('click', function () {
        if (!ocrBusy) fileEl.click();
      });
      fileEl.addEventListener('change', function () {
        var file = fileEl.files && fileEl.files[0];
        fileEl.value = '';
        if (file) handleOcrFile(type, file);
      });
    });
    var quick = panel.querySelector('#moboOcrQuick');
    if (quick) {
      quick.addEventListener('click', function () {
        var type = currentTab() === 'incoming' ? 'incoming' : 'outgoing';
        switchToTab(type === 'incoming' ? 'incoming' : 'newwaybill');
        closePanel();
        var fileEl = document.getElementById(ocrBarIds(type).file);
        if (fileEl && !ocrBusy) fileEl.click();
      });
    }
    fetchOcrStatus();
  }

  function renderOcrSummary(type, text, previewUrl, isError) {
    var box = document.getElementById(ocrBarIds(type).summary);
    if (!box) return;
    box.hidden = false;
    box.classList.toggle('error', !!isError);
    box.innerHTML = '';
    if (previewUrl) {
      var img = document.createElement('img');
      img.className = 'mobo-ocr-thumb';
      img.alt = 'عکس حواله کاغذی که دادی';
      img.src = previewUrl;
      box.appendChild(img);
    }
    var body = document.createElement('div');
    body.className = 'mobo-ocr-summary-text';
    body.textContent = text;
    box.appendChild(body);
    try { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }

  // عکس گوشی بزرگ است؛ پیش از ارسال روی همان دستگاه کوچک می‌شود تا
  // هم سریع برود هم سهمیه مدل کمتر مصرف شود. اصل عکس دست نمی‌خورد.
  function readFileAsDataUri(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('خواندن فایل عکس انجام نشد.')); };
      reader.readAsDataURL(file);
    });
  }

  async function ocrImageDataUri(file) {
    if (!file || !/^image\//.test(file.type || '')) {
      throw new Error('این فایل عکس نیست عزیزم؛ از حواله کاغذی عکس بگیر یا عکسش را انتخاب کن.');
    }
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('عکس بیش از حد بزرگ است؛ یک عکس نزدیک‌تر و سبک‌تر بده.');
    }
    try {
      var url = URL.createObjectURL(file);
      try {
        var img = await new Promise(function (resolve, reject) {
          var image = new Image();
          image.onload = function () { resolve(image); };
          image.onerror = reject;
          image.src = url;
        });
        var maxSide = 1600;
        var scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        var dataUri = canvas.toDataURL('image/jpeg', 0.85);
        if (dataUri.length > 3600000) dataUri = canvas.toDataURL('image/jpeg', 0.65);
        if (dataUri.length > 4200000) {
          throw new Error('عکس بعد از کوچک‌سازی هم بزرگ ماند؛ نزدیک‌تر عکس بگیر.');
        }
        return dataUri;
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      if (err && /بزرگ/.test(err.message || '')) throw err;
      // مرورگر نتوانست عکس را باز کند (مثلاً HEIC)؛ اگر سبک و قالبش
      // مجاز است همان فایل فرستاده می‌شود، وگرنه پیام روشن داده می‌شود.
      if (file.size <= 3 * 1024 * 1024 &&
          ['image/jpeg', 'image/png', 'image/webp'].indexOf(file.type) !== -1) {
        return readFileAsDataUri(file);
      }
      throw new Error('این عکس روی گوشی باز نشد؛ با دوربین خود برنامه عکس بگیر یا JPG/PNG بده.');
    }
  }

  // تطبیق ردیف خوانده‌شده با موجودی همین دستگاه؛ کد دقیق مقدم است،
  // وگرنه بهترین حدس نام می‌نشیند و ابهامش در خلاصه اعلام می‌شود.
  function matchOcrLine(line, warnings) {
    var core = window.MoboCore;
    var label = line.name || line.code || 'ردیف بدون نام';
    if (!core || typeof core.searchItems !== 'function') return null;
    var state = appState();
    if (line.code) {
      var byCode = core.searchItems(state, line.code, 5).filter(function (item) {
        return core.normalize(item.code) === core.normalize(line.code);
      });
      if (byCode.length === 1) return byCode[0];
      if (byCode.length > 1) {
        var sized = line.size ? byCode.filter(function (item) {
          return core.normalize(item.size) === core.normalize(line.size);
        }) : [];
        if (sized.length === 1) return sized[0];
        warnings.push('کد «' + line.code + '» برای چند کالا ثبت شده؛ بهترین حدس گذاشته شد، ردیف «' + label + '» را بررسی کن.');
        return byCode[0];
      }
    }
    if (!line.name) {
      warnings.push('ردیف با کد «' + line.code + '» در موجودی پیدا نشد؛ همان کد در ردیف ماند تا خودت انتخابش کنی.');
      return null;
    }
    var query = [line.name, line.size].filter(Boolean).join(' ');
    var found = core.searchItems(state, query, 5);
    if (!found.length) {
      warnings.push('کالای «' + line.name + '» در موجودی پیدا نشد؛ همان اسم در ردیف ماند تا خودت انتخابش کنی.');
      return null;
    }
    var sameName = found.filter(function (item) {
      return core.normalize(item.name) === core.normalize(line.name);
    });
    if (sameName.length > 1 && !line.size) {
      warnings.push('برای «' + line.name + '» چند کالا هم‌نام هست؛ بهترین حدس «' +
        (found[0].name || '') + (found[0].size ? ' ' + found[0].size : '') +
        '» گذاشته شد، بررسی‌اش کن.');
    }
    return found[0];
  }

  function markOcrFilled(el) {
    if (!el) return;
    el.classList.add('mobo-ocr-filled');
    el.addEventListener('input', function () {
      el.classList.remove('mobo-ocr-filled');
    }, { once: true });
  }

  // نتیجه خواندن عکس را جلوی چشم در فرم می‌نشاند؛ ثبت/ارسال نمی‌کند.
  function applyOcrResult(rawResult, previewUrl) {
    var ocr = window.WaybillOcr;
    var result = rawResult && rawResult.fields && rawResult.lines
      ? rawResult
      : (ocr ? ocr.normalizeOcrResult(rawResult) : null);
    if (!result) throw new Error('از عکس چیزی خوانده نشد.');
    var warnings = [];
    var core = window.MoboCore;
    var parsedLines = result.lines.map(function (line) {
      var item = matchOcrLine(line, warnings);
      var location = '';
      if (result.type === 'outgoing' && item && core && core.itemLocationOptions) {
        var available = core.itemLocationOptions(item).filter(function (o) { return o.available; });
        if (available.length === 1) location = available[0].code;
        else if (available.length > 1) {
          warnings.push('«' + (item.name || line.name) + '» در چند جایگاه موجود است (' +
            available.map(function (o) { return o.code; }).join('، ') +
            ')؛ جایگاه ردیفش را خودت در فرم انتخاب کن.');
        }
      }
      return {
        item: item,
        query: line.name || line.code || '',
        code: line.code || '',
        name: line.name || '',
        size: line.size || '',
        grade: line.grade || '',
        cartons: line.cartons == null ? '' : line.cartons,
        location: location
      };
    });
    var f = result.fields;
    var parsed = {
      type: result.type,
      fields: {
        no: f.no, customer: f.customer, supplier: f.supplier, city: f.city,
        phone: f.phone, colleague: f.colleague, driverName: f.driverName,
        driverPhone: f.driverPhone, driver: f.driver, notes: f.notes
      },
      lines: parsedLines
    };
    var hadData = result.type === 'incoming' ? fillIncoming(parsed) : fillOutgoing(parsed);
    if (hadData) {
      warnings.push('فرم از قبل ردیف داشت؛ ردیف‌های عکس به آن اضافه شدند و چیزی پاک نشد، تکراری‌ها را بررسی کن.');
    }
    // تاریخ و هایلایت فیلدهای پرشده با قاب طلایی ماندگار تا اصلاح پارسا.
    if (f.date) {
      if (result.type === 'incoming') {
        setFieldValue('inDate', f.date);
        if (typeof window.updateInDateLabel === 'function') window.updateInDateLabel();
      } else {
        setFieldValue('wbDate', f.date);
        if (typeof window.updateWbDateLabel === 'function') window.updateWbDateLabel();
      }
    }
    var fieldIds = result.type === 'incoming'
      ? ['inNo', 'inDate', 'inSupplier', 'inDriver', 'inNotes']
      : ['wbNo', 'wbDate', 'wbCustomer', 'wbPhone', 'wbCity', 'wbColleague', 'wbDriverName', 'wbDriverPhone', 'wbDriver'];
    fieldIds.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && String(el.value || '').trim() !== '') markOcrFilled(el);
    });
    var container = document.getElementById(result.type === 'incoming' ? 'inItems' : 'wbItems');
    var rows = container ? container.querySelectorAll('.item-row') : [];
    parsedLines.forEach(function (line, index) {
      var row = rows[rows.length - parsedLines.length + index];
      if (!row) return;
      // تعداد خوانده‌نشده خالی می‌ماند، نه عدد پیش‌فرض فرم.
      var cartonsEl = row.querySelector(result.type === 'incoming' ? '.in-cartons' : '.wb-item-cartons');
      if (cartonsEl && line.cartons === '') {
        cartonsEl.value = '';
        cartonsEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      row.querySelectorAll('input, select').forEach(function (el) {
        if (String(el.value || '').trim() !== '') markOcrFilled(el);
      });
    });
    if (result.type === 'outgoing' && typeof window.updateWbTotals === 'function') {
      window.updateWbTotals();
    }
    var summary = ocr ? ocr.ocrSummaryText(result, warnings) : 'فرم از روی عکس پر شد؛ بررسی کن.';
    renderOcrSummary(result.type, summary, previewUrl, false);
    addMessage(summary, 'bot', false, { silent: true });
    // فقط جمله عمومی خوانده می‌شود؛ نام مشتری/راننده برای صدا فرستاده نمی‌شود.
    speak('عزیزم از عکس حواله خواندم و فرم را پر کردم؛ فیلدهای طلایی را با عکس مقایسه کن، ثبت نهایی با خودت است.');
    return summary;
  }

  async function handleOcrFile(type, file) {
    if (ocrBusy) return;
    ocrBusy = true;
    var btn = document.getElementById(ocrBarIds(type).btn);
    var oldText = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ در حال خواندن عکس حواله…'; }
    var previewUrl = '';
    try { previewUrl = URL.createObjectURL(file); } catch (e) {}
    try {
      var token = await accessToken();
      if (!token) {
        throw new Error('برای خواندن عکس حواله اول با حساب مدیر وارد شو عزیزم.');
      }
      var dataUri = await ocrImageDataUri(file);
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 90000) : null;
      var data = null;
      try {
        var response = await fetch('/api/waybill-ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
          body: JSON.stringify({ image: dataUri, type: type }),
          signal: controller ? controller.signal : undefined
        });
        try { data = await response.json(); } catch (e) {}
        if (!response.ok || !data || !data.ok) {
          var err = new Error((data && data.message) || 'خواندن عکس حواله انجام نشد؛ کمی بعد دوباره تلاش کن.');
          err.code = data && data.code;
          throw err;
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
      updateOcrCapUi(data.cloudflareCap);
      applyOcrResult(data.result, previewUrl);
    } catch (err) {
      var message = err && err.name === 'AbortError'
        ? 'خواندن عکس خیلی طول کشید؛ اینترنت را بررسی کن و دوباره عکس را بده.'
        : (err && err.message ? err.message : 'خواندن عکس حواله انجام نشد.');
      renderOcrSummary(type, '⚠️ ' + message + '\nفرم دست نخورده و چیزی ثبت نشده است.', previewUrl, true);
      addMessage(message, 'bot', false, { silent: true });
    } finally {
      ocrBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = oldText; }
    }
  }

  initOcrBars();


  /* ---------- شنیدن پیوسته ----------
     باز کردن MOBO میکروفن را شروع می‌کند و تا توقف دستی، «تمام شد» یا
     خطای اجازه، شنیدن ادامه دارد: continuous + interim و بازگشایی
     خودکار در onend/onerror با مکث کوتاهِ رو به افزایش. بعضی مرورگرهای
     گوشی continuous را نادیده می‌گیرند و بعد از هر مکث می‌بندند؛ همان
     بازگشایی خودکار گفته بعدی را می‌گیرد تا پارسا هی میکروفن را نزند. */

  function syncVoiceUi(statusText) {
    micEl.classList.toggle('listening', !!voiceWanted);
    micEl.textContent = voiceWanted ? '⏹ توقف' : '🎤';
    micEl.setAttribute('aria-pressed', voiceWanted ? 'true' : 'false');
    micEl.setAttribute('aria-label', voiceWanted
      ? 'میکروفن باز است و پیوسته گوش می‌دهد؛ برای توقف بزن'
      : 'باز کردن میکروفن پیوسته');
    micEl.title = voiceWanted ? 'توقف میکروفن' : 'میکروفن پیوسته';
    fab.classList.toggle('listening', !!voiceWanted);
    if (statusText != null) voiceStatusEl.textContent = statusText;
    updateDictationBar();
  }

  function voiceErrorText(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      return 'اجازه میکروفون داده نشده است. در تنظیمات مرورگر برای این سایت میکروفون را مجاز کن و دوباره روی MOBO بزن، یا قسمت‌قسمت تایپ کن.';
    }
    if (code === 'audio-capture') return 'میکروفونی پیدا نشد. میکروفون گوشی را بررسی کن یا قسمت‌قسمت تایپ کن.';
    if (code === 'network') return 'تشخیص صدای مرورگر به اینترنت نیاز دارد و الان قطع است؛ خودم دوباره وصل می‌شوم، یا قسمت‌قسمت تایپ کن.';
    return 'تشخیص صدا انجام نشد؛ خودم دوباره میکروفن را باز می‌کنم.';
  }

  function scheduleVoiceRestart() {
    if (!voiceWanted || restartTimer) return;
    var delay = restartDelay;
    restartDelay = Math.min(restartDelay * 2, 4000);
    restartTimer = setTimeout(function () {
      restartTimer = null;
      if (voiceWanted && !listening) startRecognition();
    }, delay);
  }

  function stopVoiceSession() {
    voiceWanted = false;
    voiceGeneration++;
    if (restartTimer) { clearTimeout(restartTimer); restartTimer = null; }
    restartDelay = 350;
    listening = false;
    if (recognition) {
      var rec = recognition;
      recognition = null;
      try { if (rec.abort) rec.abort(); else rec.stop(); } catch (e) {}
    }
    syncVoiceUi('');
  }

  function processVoiceUtterance(text) {
    if (handleDictationText(text, 'voice')) return Promise.resolve();
    // بیرون دیکته هم وسط شنیدن پیوسته جواب فقط دیده می‌شود، خوانده
    // نمی‌شود تا میکروفن صدای خود MOBO را به‌عنوان دستور نگیرد.
    return ask(text, false, { silent: true, source: 'voice' });
  }

  function queueVoiceUtterance(text) {
    var clean = String(text || '').trim();
    if (!clean) return;
    var key = clean.replace(/\s+/g, ' ').toLowerCase();
    var now = Date.now();
    // بازگشایی میکروفن گاهی آخرین گفته را تکرار می‌کند؛ دوباره پر نشود.
    if (key === lastFinalText && now - lastFinalAt < 2500) return;
    lastFinalText = key;
    lastFinalAt = now;
    voiceQueue = voiceQueue.then(function () {
      return processVoiceUtterance(clean);
    }).catch(function () {});
  }

  function startRecognition() {
    if (listening || !voiceWanted) return;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      voiceWanted = false;
      var unsupported = 'ورودی صوتی در این مرورگر پشتیبانی نمی‌شود. همان قسمت‌قسمت را تایپ کن: «حواله خروجی جدید بیار»، «شماره حواله ۱۲۳»، «مشتری احمدی»، «ده کارتن آفتاب»، «تمام شد».';
      syncVoiceUi(unsupported);
      addMessage(unsupported, 'bot', false, { silent: true });
      if (dictationSession && !dictationSession.finished) {
        dictationBarMode = 'stopped';
        dictationStatus = '⏸ ' + unsupported;
        updateDictationBar();
      }
      return;
    }
    var generation = ++voiceGeneration;
    var rec = new SR();
    recognition = rec;
    rec.lang = 'fa-IR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = function () {
      if (generation !== voiceGeneration) return;
      listening = true;
      syncVoiceUi('🎤 دارم گوش می‌دم؛ قسمت‌قسمت بگو، لازم نیست دوباره میکروفن را بزنی.');
      if (dictationSession && !dictationSession.finished && dictationBarMode === 'dictating') {
        dictationStatus = '🎤 گوش می‌دم · ' +
          (dictationStatus.replace(/^🎤 گوش می‌دم · /, '').replace(/^⏸ /, '') ||
            'قسمت‌قسمت بگو…');
        updateDictationBar();
      }
    };
    rec.onresult = function (event) {
      if (generation !== voiceGeneration) return;
      restartDelay = 350;
      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          if (inputEl.dataset.voiceInterim) {
            inputEl.value = '';
            delete inputEl.dataset.voiceInterim;
          }
          queueVoiceUtterance(transcript);
        }
        else interim += transcript;
      }
      interim = interim.trim();
      if (interim) {
        voiceStatusEl.textContent = '🎤 «' + interim + '»';
        if (panel.classList.contains('mini') && dictationBarMode === 'dictating') {
          dictationTextEl.textContent = '🎤 «' + interim + '»';
        } else if (!panel.classList.contains('mini')) {
          inputEl.value = interim;
          inputEl.dataset.voiceInterim = '1';
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    };
    rec.onerror = function (event) {
      if (generation !== voiceGeneration) return;
      var code = event && event.error;
      listening = false;
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        // اجازه/میکروفون: بازگشایی خودکار نداریم تا حلقه خطا ساخته نشود.
        voiceWanted = false;
        var message = voiceErrorText(code);
        syncVoiceUi(message);
        addMessage(message, 'bot', false, { silent: true });
        if (dictationSession && !dictationSession.finished) {
          dictationBarMode = 'stopped';
          dictationStatus = '⏸ ' + message;
          updateDictationBar();
        }
        return;
      }
      // no-speech/network/aborted و بقیه: ساکت و خودکار دوباره باز می‌شود.
      if (code === 'network') syncVoiceUi(voiceErrorText(code));
      scheduleVoiceRestart();
    };
    rec.onend = function () {
      if (generation !== voiceGeneration) return;
      listening = false;
      if (recognition === rec) recognition = null;
      if (voiceWanted) scheduleVoiceRestart();
      // پیام خطای اجازه نباید با onend بعدی پاک شود.
    };
    try {
      rec.start();
    } catch (e) {
      listening = false;
      if (recognition === rec) recognition = null;
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
        voiceWanted = false;
        var denied = voiceErrorText('not-allowed');
        syncVoiceUi(denied);
        addMessage(denied, 'bot', false, { silent: true });
      } else {
        scheduleVoiceRestart();
      }
    }
  }

  function startVoiceSession() {
    if (voiceWanted) {
      if (!listening) startRecognition();
      return;
    }
    voiceWanted = true;
    restartDelay = 350;
    stopSpeaking();
    syncVoiceUi('🎤 دارم گوش می‌دم؛ قسمت‌قسمت بگو، لازم نیست دوباره میکروفن را بزنی.');
    startRecognition();
  }

  // سازگاری با دکمه میکروفن: ضربه = توقف واضح یا شروع دوباره.
  function startVoice() {
    if (voiceWanted) {
      stopVoiceSession();
      if (dictationSession && !dictationSession.finished) {
        dictationBarMode = 'stopped';
        dictationStatus = '⏸ میکروفن متوقف شد؛ فرم ثبت نشده است.';
        updateDictationBar();
      } else {
        syncVoiceUi('⏸ میکروفن متوقف شد.');
      }
      return;
    }
    startVoiceSession();
    if (dictationSession && !dictationSession.finished) {
      dictationBarMode = 'dictating';
      setDictationMini(true);
      updateDictationBar();
    }
  }

  micEl.addEventListener('click', startVoice);
  panel.querySelector('#moboVoiceQuick').addEventListener('click', function () {
    if (!voiceWanted) startVoiceSession();
    syncVoiceUi('🎤 میکروفن پیوسته بازه و ساکتم؛ بگو «حواله خروجی جدید بیار» و قسمت‌قسمت ادامه بده، آخرش «تمام شد».');
  });
  panel.querySelector('#moboDictationStop').addEventListener('click', function () {
    stopVoiceSession();
    dictationBarMode = 'stopped';
    dictationStatus = '⏸ میکروفن متوقف شد؛ فرم ثبت نشده است.';
    updateDictationBar();
  });
  panel.querySelector('#moboDictationResume').addEventListener('click', function () {
    startVoiceSession();
    dictationBarMode = 'dictating';
    dictationStatus = '🎤 گوش می‌دم · قسمت‌قسمت بگو…';
    setDictationMini(true);
    updateDictationBar();
  });
  panel.querySelector('#moboDictationFinish').addEventListener('click', function () {
    handleDictationText('تمام شد', 'button');
  });
  panel.querySelector('#moboDictationExpand').addEventListener('click', function () {
    setDictationMini(false);
    updateDictationBar();
  });
  panel.querySelector('#moboDictationClose').addEventListener('click', function () {
    stopVoiceSession();
    dictationBarMode = 'idle';
    closePanel();
  });
  window.addEventListener('offline', function () {
    if (panel.classList.contains('open')) { try { loadOfflineTts().catch(function () {}); } catch (e) {} }
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && voiceWanted && !listening) scheduleVoiceRestart();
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
  window.MoboAssistant = {
    open: openPanel, close: closePanel, ask: ask,
    startVoice: startVoice, stopVoice: stopVoiceSession,
    dictate: function (text) { return handleDictationText(text, 'button'); },
    applyOcrResult: applyOcrResult,
    getDictation: function () { return dictationSession; },
    isListening: function () { return voiceWanted; },
    speak: speak, stopSpeaking: stopSpeaking
  };
})();
