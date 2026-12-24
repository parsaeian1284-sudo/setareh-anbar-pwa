/* ============================================================
   lib/mobo-drag.js — منطق خالص جابه‌جایی دکمه MOBO
   محدوده صفحه، تشخیص ضربه/کشیدن، چسبیدن به لبه و جای پنل.
   بدون DOM؛ در مرورگر روی window.MoboDrag و در Node با
   module.exports در دسترس است تا تست واحد داشته باشد.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MoboDrag = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MARGIN = 12;          /* فاصله از لبه‌های صفحه */
  var BOTTOM_RESERVE = 88;  /* ناوبری پایین؛ دکمه همیشه بالای آن می‌ماند */
  var UPDATE_RESERVE = 78;  /* نوار «نسخه جدید آماده است» بالای ناوبری */
  var DRAG_THRESHOLD = 8;   /* کمتر از این، ضربه است نه کشیدن */

  function num(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  /* جای دکمه را داخل صفحه نگه می‌دارد: از لبه‌ها فاصله و بالای ناوبری. */
  function clampPosition(pos, size, viewport, opts) {
    opts = opts || {};
    var margin = num(opts.margin, MARGIN);
    var bottomReserve = num(opts.bottomReserve, BOTTOM_RESERVE);
    var w = Math.max(0, num(size && size.width, 0));
    var h = Math.max(0, num(size && size.height, 0));
    var vw = Math.max(0, num(viewport && viewport.width, 0));
    var vh = Math.max(0, num(viewport && viewport.height, 0));
    var maxX = Math.max(margin, vw - w - margin);
    var maxY = Math.max(margin, vh - h - bottomReserve);
    return {
      x: Math.min(Math.max(num(pos && pos.x, margin), margin), maxX),
      y: Math.min(Math.max(num(pos && pos.y, margin), margin), maxY)
    };
  }

  /* پس از رها کردن، دکمه ملایم به لبه نزدیک‌تر (چپ یا راست) می‌چسبد. */
  function snapToEdge(pos, size, viewport, opts) {
    opts = opts || {};
    var margin = num(opts.margin, MARGIN);
    var clamped = clampPosition(pos, size, viewport, opts);
    var w = Math.max(0, num(size && size.width, 0));
    var vw = Math.max(0, num(viewport && viewport.width, 0));
    var center = clamped.x + w / 2;
    clamped.x = center <= vw / 2 ? margin : Math.max(margin, vw - w - margin);
    return clamped;
  }

  /* حرکت کمتر از آستانه یعنی ضربه کوتاه برای باز کردن پنل. */
  function isDrag(dx, dy, threshold) {
    var t = num(threshold, DRAG_THRESHOLD);
    return Math.hypot(num(dx, 0), num(dy, 0)) > t;
  }

  /* جای پیش‌فرض: چپ صفحه و بالای نوار به‌روزرسانی تا آن را نپوشاند. */
  function defaultPosition(size, viewport, opts) {
    opts = opts || {};
    var margin = num(opts.margin, MARGIN);
    var bottomReserve = num(opts.bottomReserve, BOTTOM_RESERVE);
    var updateReserve = num(opts.updateReserve, UPDATE_RESERVE);
    var h = Math.max(0, num(size && size.height, 0));
    var vh = Math.max(0, num(viewport && viewport.height, 0));
    return clampPosition(
      { x: margin, y: vh - bottomReserve - updateReserve - h },
      size, viewport, opts
    );
  }

  /*
   * جای پنل نسبت به دکمه: اگر دکمه در نیمه بالای صفحه بود پنل زیر آن،
   * وگرنه بالای آن باز می‌شود؛ همیشه داخل صفحه و بالای ناوبری.
   */
  function panelPlacement(fabPos, fabSize, panelSize, viewport, opts) {
    opts = opts || {};
    var margin = num(opts.margin, MARGIN);
    var bottomReserve = num(opts.bottomReserve, BOTTOM_RESERVE);
    var gap = num(opts.gap, 10);
    var vw = Math.max(0, num(viewport && viewport.width, 0));
    var vh = Math.max(0, num(viewport && viewport.height, 0));
    var pw = Math.min(Math.max(0, num(panelSize && panelSize.width, 0)), Math.max(0, vw - margin * 2));
    var fabW = Math.max(0, num(fabSize && fabSize.width, 0));
    var fabH = Math.max(0, num(fabSize && fabSize.height, 0));
    var fabX = num(fabPos && fabPos.x, margin);
    var fabY = num(fabPos && fabPos.y, margin);

    /* پنل از سمت دکمه باز می‌شود ولی از صفحه بیرون نمی‌زند. */
    var left = fabX + fabW / 2 <= vw / 2 ? fabX : fabX + fabW - pw;
    left = Math.min(Math.max(left, margin), Math.max(margin, vw - pw - margin));

    var spaceAbove = fabY - gap - margin;
    var spaceBelow = vh - bottomReserve - (fabY + fabH + gap);
    var placement = spaceAbove >= spaceBelow ? 'above' : 'below';
    var available = Math.max(180, placement === 'above' ? spaceAbove : spaceBelow);
    var maxHeight = Math.min(650, available);
    var top = placement === 'above'
      ? Math.max(margin, fabY - gap - maxHeight)
      : fabY + fabH + gap;
    return { left: left, top: top, width: pw, maxHeight: maxHeight, placement: placement };
  }

  return {
    MARGIN: MARGIN,
    BOTTOM_RESERVE: BOTTOM_RESERVE,
    UPDATE_RESERVE: UPDATE_RESERVE,
    DRAG_THRESHOLD: DRAG_THRESHOLD,
    clampPosition: clampPosition,
    snapToEdge: snapToEdge,
    isDrag: isDrag,
    defaultPosition: defaultPosition,
    panelPlacement: panelPlacement
  };
});
