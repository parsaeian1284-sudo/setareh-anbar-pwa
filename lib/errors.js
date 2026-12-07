/* ============================================================
   lib/errors.js — ثبت و نمایش خطاهای اجرایی (بدون وابستگی)

   چرا لازم است: تا امروز اگر یک خطای جاوااسکریپت روی گوشی کاربر رخ می‌داد،
   هیچ‌جا ثبت نمی‌شد. کاربر فقط می‌دید «کار نمی‌کند» و سازنده‌ی برنامه هیچ
   سرنخی نداشت.

   این ماژول «کم‌حرف» است:
     * چیزی را به سرور نمی‌فرستد (حریم خصوصی و آفلاین).
     * فقط آخرین چند خطا را در حافظه و اختیاراً در localStorage نگه می‌دارد.
     * خطای تکراری را ادغام می‌کند تا یک حلقهٔ خراب، حافظه را نخورد.

   خروجی: { install, record, list, clear, format, MAX }
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Errors = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX = 20;
  var STORE_KEY = 'setareh_errors_v1';

  var memory = [];
  // هر پنجره فقط یک بار شنونده می‌گیرد. با فهرست نگه می‌داریم (نه یک پرچم
  // سراسری) تا اگر همین ماژول در محیط دیگری — مثلاً iframe یا تست — با
  // پنجره‌ی تازه نصب شود، شنونده‌هایش را از دست ندهد.
  var installedWindows = [];
  var onNew = null;

  function nowIso() {
    try { return new Date().toISOString(); } catch (e) { return ''; }
  }

  function shortText(v, n) {
    var s = '';
    try { s = String(v == null ? '' : v); } catch (e) { s = '[unprintable]'; }
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  // یک رکورد از هر ورودی می‌سازد. هیچ استثنایی بیرون نمی‌دهد: ثبت خطا
  // نباید خودش باعث خطای تازه شود.
  function normalize(kind, message, extra) {
    var msg = shortText(message, 300);
    if (!msg) msg = '(بدون پیام)';
    var rec = {
      at: nowIso(),
      kind: shortText(kind || 'error', 40),
      message: msg,
      where: '',
      count: 1
    };
    if (extra && extra.where) rec.where = shortText(extra.where, 120);
    if (extra && extra.stack) rec.where = shortText(extra.stack, 120) || rec.where;
    return rec;
  }

  // امضای یکتا برای ادغام خطاهای تکراری
  function sig(rec) { return rec.kind + '|' + rec.message + '|' + rec.where; }

  function persist(list) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, MAX)));
    } catch (e) { /* حالت خصوصی/پر: نگه‌داری در حافظه کافی است */ }
  }

  function load() {
    if (memory.length) return memory;
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return memory;
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return memory;
      var arr = JSON.parse(raw);
      if (Array.isArray(arr)) memory = arr.slice(0, MAX);
    } catch (e) { /* خراب: فهرست خالی */ }
    return memory;
  }

  function record(kind, message, extra) {
    var rec = normalize(kind, message, extra);
    var list = load();
    var s = sig(rec);
    var found = null;
    for (var i = 0; i < list.length; i++) {
      if (sig(list[i]) === s) { found = list[i]; break; }
    }
    if (found) {
      // همان خطا تکرار شد: فقط شمارنده و زمان را تازه کن، ردیف تازه نساز.
      found.count = (Number(found.count) || 1) + 1;
      found.at = rec.at;
      // به ابتدای فهرست ببر تا «آخرین خطا» اول دیده شود
      list.splice(list.indexOf(found), 1);
      list.unshift(found);
    } else {
      list.unshift(rec);
      if (list.length > MAX) list.length = MAX;
    }
    persist(list);
    try { if (typeof onNew === 'function') onNew(rec); } catch (e) {}
    return rec;
  }

  function list() { return load().slice(); }
  function count() { return load().length; }

  function clear() {
    memory = [];
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.removeItem(STORE_KEY);
    } catch (e) {}
  }

  // متن فارسی برای نمایش در مودال/اشتراک‌گذاری
  function format() {
    var arr = load();
    if (!arr.length) return 'هیچ خطایی ثبت نشده است.';
    var lines = [];
    for (var i = 0; i < arr.length; i++) {
      var r = arr[i];
      var n = Number(r.count) || 1;
      lines.push(
        (i + 1) + ') ' + (r.at || '—') + ' — ' + (r.kind || 'error') +
        (n > 1 ? ' ×' + n : '') +
        '\n   ' + (r.message || '') +
        (r.where ? '\n   ' + r.where : '')
      );
    }
    return lines.join('\n');
  }

  // نصب شنونده‌های مرورگر. در محیط بدون window (Node) بی‌اثر است.
  // onNewReport: اختیاری، هنگام رسیدن خطای تازه صدا زده می‌شود.
  function install(win, onNewReport) {
    if (!win) return false;
    if (installedWindows.indexOf(win) !== -1) return false;
    installedWindows.push(win);
    onNew = typeof onNewReport === 'function' ? onNewReport : null;

    win.addEventListener('error', function (e) {
      // خطای بارگذاری منبع (img/script) هم رویداد error می‌دهد و target دارد
      if (e && e.target && e.target !== win && e.target.tagName) {
        record('resource', 'بارگذاری ناموفق: ' + shortText(e.target.src || e.target.href || e.target.tagName, 160));
        return;
      }
      record('error', e && e.message ? e.message : 'خطای نامشخص', {
        where: (e && e.filename ? e.filename : '') + (e && e.lineno ? ':' + e.lineno : '')
      });
    });

    win.addEventListener('unhandledrejection', function (e) {
      var r = e && e.reason;
      var msg = r && r.message ? r.message : r;
      record('promise', msg || 'قول رد شد');
    });

    return true;
  }

  return {
    install: install,
    record: record,
    list: list,
    count: count,
    clear: clear,
    format: format,
    MAX: MAX,
    STORE_KEY: STORE_KEY
  };
});
