/* دستیار موبو داخل اپ — حالت محلی آفلاین + حالت هوشمند امن از /api/mobo-chat */
(function () {
  'use strict';

  var MODE_KEY = 'setareh_mobo_mode';
  var mode = 'local';
  try { mode = localStorage.getItem(MODE_KEY) === 'ai' ? 'ai' : 'local'; } catch (e) {}
  var history = [];
  var busy = false;
  var greeted = false;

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
  fab.innerHTML = '<span class="mobo-dot" aria-hidden="true"></span><span>موبو</span>';

  var panel = document.createElement('section');
  panel.id = 'moboPanel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-labelledby', 'moboTitle');
  panel.innerHTML =
    '<div class="mobo-head">' +
      '<div class="mobo-avatar" aria-hidden="true">✦</div>' +
      '<div class="mobo-title"><strong id="moboTitle">موبو، کنارت در انبار ستاره</strong>' +
      '<span id="moboSubtitle">حالت محلی؛ بدون اینترنت هم کار می‌کند</span></div>' +
      '<button class="mobo-close" id="moboClose" type="button" aria-label="بستن موبو">×</button>' +
    '</div>' +
    '<div class="mobo-mode" role="group" aria-label="حالت پاسخ موبو">' +
      '<button type="button" data-mobo-mode="local">محلی و آفلاین</button>' +
      '<button type="button" data-mobo-mode="ai">هوشمند</button>' +
    '</div>' +
    '<div class="mobo-mode-note" id="moboModeNote"></div>' +
    '<div class="mobo-messages" id="moboMessages" aria-live="polite"></div>' +
    '<div class="mobo-quick" aria-label="پرسش‌های سریع">' +
      '<button type="button" data-mobo-quick="خلاصه امروز">خلاصه امروز</button>' +
      '<button type="button" data-mobo-quick="موجودی کم‌ها">موجودی کم‌ها</button>' +
      '<button type="button" data-mobo-quick="برو به بارگیری">بارگیری</button>' +
      '<button type="button" data-mobo-quick="راهنما">راهنما</button>' +
    '</div>' +
    '<form class="mobo-form" id="moboForm">' +
      '<label class="sr-only" for="moboInput">پیام به موبو</label>' +
      '<textarea id="moboInput" rows="1" maxlength="1000" placeholder="نام یا کد کالا، یا سؤالت را بنویس…" autocomplete="off"></textarea>' +
      '<button class="mobo-send" id="moboSend" type="submit">بفرست</button>' +
    '</form>';

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  var messagesEl = panel.querySelector('#moboMessages');
  var inputEl = panel.querySelector('#moboInput');
  var sendEl = panel.querySelector('#moboSend');
  var subtitleEl = panel.querySelector('#moboSubtitle');
  var noteEl = panel.querySelector('#moboModeNote');

  function addMessage(text, who, pending) {
    var el = document.createElement('div');
    el.className = 'mobo-msg ' + (who === 'user' ? 'user' : 'bot') + (pending ? ' pending' : '');
    el.textContent = String(text || '');
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return el;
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

  function openPanel() {
    panel.classList.add('open');
    fab.setAttribute('aria-expanded', 'true');
    if (!greeted) {
      greeted = true;
      addMessage('سلام پارسا، من موبوام و داخل اپ کنارت هستم. نام یا کد کالا را بگو، یا یکی از پرسش‌های سریع را بزن.', 'bot');
    }
    setTimeout(function () { inputEl.focus(); }, 30);
  }
  function closePanel() {
    panel.classList.remove('open');
    fab.setAttribute('aria-expanded', 'false');
    fab.focus();
  }

  fab.addEventListener('click', function () {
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
      var reply;
      if (mode === 'ai' && !forceLocal) {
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
      pending.textContent = reply;
      pending.classList.remove('pending');
      history.push({ role: 'user', content: clean });
      history.push({ role: 'assistant', content: reply.slice(0, 1000) });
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
  window.MoboAssistant = { open: openPanel, close: closePanel, ask: ask };
})();
