/* ============================================================
   lib/wh-map-core.js — منطق خالص نقشه انبار
   برند غالب، بلندی پشته پالت، پیشنهاد جای خالی و مسیر راهنما.
   بدون DOM؛ در مرورگر روی window.WhMapCore و در Node با
   module.exports در دسترس است تا تست واحد داشته باشد.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WhMapCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ROWS = [
    { k: 'A', v0: 0, v1: 3 }, { k: 'BR', v0: 7, v1: 10 }, { k: 'BL', v0: 10, v1: 13 },
    { k: 'CR', v0: 17, v1: 20 }, { k: 'CL', v0: 20, v1: 23 }, { k: 'D', v0: 27, v1: 30 }
  ];
  var AISLES = [[3, 7], [13, 17], [23, 27]];
  var AISLE_NAMES = ['اول', 'دوم', 'سوم'];
  /* نزدیک‌ترین راهروی ماشین به هر ردیف */
  var ROW_AISLE = { A: 0, BR: 0, BL: 1, CR: 1, CL: 2, D: 2 };
  var CODE_RE = /^(BR|BL|CR|CL|A|D)(10|[1-9])$/;
  var PART_LEN = 7; /* هر قسمت ۷ متر از طول ۷۰ متری */

  /* رنگ هر برند: رویه، پهلوی راست، پهلوی چپ و متن روی رویه */
  var BRAND_COLORS = {
    'ستاره': { top: 'var(--brand-setareh)', side: 'var(--brand-setareh-dark)', dark: 'var(--black-gloss)', text: 'var(--on-black)' },
    'حافظ': { top: 'var(--brand-hafez)', side: 'var(--brand-hafez-dark)', dark: 'var(--black-gloss)', text: 'var(--black-gloss)' },
    'سایر': { top: 'var(--brand-other)', side: 'var(--brand-other-dark)', dark: 'var(--black-gloss)', text: 'var(--on-black)' }
  };
  var EXTRA_PALETTE = [
    { top: 'var(--gold-soft)', side: 'var(--gold)', dark: 'var(--black-gloss)', text: 'var(--black-gloss)' },
    { top: 'var(--silver)', side: 'var(--brand-other)', dark: 'var(--black-gloss)', text: 'var(--black-gloss)' },
    { top: 'var(--accent)', side: 'var(--brand-setareh-dark)', dark: 'var(--black-gloss)', text: 'var(--on-black)' },
    { top: 'var(--surface-3)', side: 'var(--border)', dark: 'var(--muted)', text: 'var(--text)' }
  ];
  var NEUTRAL = { top: 'var(--surface-2)', side: 'var(--border)', dark: 'var(--muted)', text: 'var(--muted)' };

  function num(value) {
    var n = Number(value);
    return isFinite(n) ? n : 0;
  }

  function parseCode(code) {
    var m = CODE_RE.exec(String(code || '').trim().toUpperCase());
    if (!m) return null;
    var row = null;
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i].k === m[1]) row = ROWS[i];
    return { code: m[1] + m[2], row: m[1], part: Number(m[2]), v0: row.v0, v1: row.v1 };
  }

  function brandColor(brand) {
    var name = String(brand || '').trim();
    if (!name) return NEUTRAL;
    if (BRAND_COLORS[name]) return BRAND_COLORS[name];
    var hash = 0;
    for (var i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return EXTRA_PALETTE[hash % EXTRA_PALETTE.length];
  }

  /* entries: [{brand, m2}] → برند غالب بر اساس متراژ همان جایگاه */
  function dominantBrand(entries) {
    var totals = {};
    var sum = 0;
    (entries || []).forEach(function (e) {
      var brand = String((e && e.brand) || '').trim() || 'سایر';
      var m2 = Math.max(0, num(e && e.m2));
      totals[brand] = (totals[brand] || 0) + m2;
      sum += m2;
    });
    var best = '', bestM2 = -1;
    Object.keys(totals).sort().forEach(function (brand) {
      if (totals[brand] > bestM2) { best = brand; bestM2 = totals[brand]; }
    });
    if (!best) return { brand: '', m2: 0, share: 0, totals: totals };
    return { brand: best, m2: bestM2, share: sum > 0 ? bestM2 / sum : 0, totals: totals };
  }

  /* تعداد لایه‌های پشته پالت؛ مقیاس لگاریتمی تا اختلاف دیده شود */
  function stackLayers(m2) {
    var v = Math.max(0, num(m2));
    if (v <= 0) return 0;
    if (v <= 30) return 1;
    if (v <= 100) return 2;
    if (v <= 250) return 3;
    if (v <= 500) return 4;
    if (v <= 900) return 5;
    return 6;
  }

  function stackHeight(m2) { return stackLayers(m2) * 4; }

  /* نشانه پر بودن جایگاه: ۰ تا ۱ */
  function fullness(m2) { return Math.min(1, Math.max(0, num(m2)) / 900); }

  /* cells: [{code, m2, count}] → خالی‌ترین و نزدیک‌ترین به ورودی اول */
  function suggestCells(cells, limit) {
    var rows = (cells || []).filter(function (c) { return c && parseCode(c.code); }).map(function (c) {
      var p = parseCode(c.code);
      return {
        code: p.code, row: p.row, part: p.part,
        m2: Math.max(0, num(c.m2)), count: Math.max(0, Math.round(num(c.count))),
        empty: Math.max(0, num(c.m2)) <= 0 && Math.max(0, num(c.count)) <= 0
      };
    });
    rows.sort(function (a, b) {
      if (a.m2 !== b.m2) return a.m2 - b.m2;
      if (a.count !== b.count) return a.count - b.count;
      if (a.part !== b.part) return a.part - b.part;
      return a.code < b.code ? -1 : 1;
    });
    return rows.slice(0, Math.max(1, Math.round(num(limit)) || 5));
  }

  /* مسیر از ورودی ماشین تا جایگاه، در مختصات انبار (u=طول، v=عرض) */
  function routeFor(code) {
    var p = parseCode(code);
    if (!p) return null;
    var aisle = ROW_AISLE[p.row];
    var aisleMid = (AISLES[aisle][0] + AISLES[aisle][1]) / 2;
    var rowMid = (p.v0 + p.v1) / 2;
    var uCenter = (p.part - 0.5) * PART_LEN;
    return {
      code: p.code, row: p.row, part: p.part,
      aisle: aisle, aisleName: AISLE_NAMES[aisle],
      meters: Math.round(uCenter),
      points: [
        { u: 0, v: aisleMid },
        { u: uCenter, v: aisleMid },
        { u: uCenter, v: rowMid }
      ],
      text: 'از ورودی وارد راهروی ' + AISLE_NAMES[aisle] + ' شو، حدود ' +
        Math.round(uCenter) + ' متر جلو برو تا قسمت ' + p.part + ' ردیف ' + p.row +
        '؛ جایگاه ' + p.code + ' همان‌جاست.'
    };
  }

  return {
    ROWS: ROWS, AISLES: AISLES, CODE_RE: CODE_RE,
    parseCode: parseCode, brandColor: brandColor,
    dominantBrand: dominantBrand, stackLayers: stackLayers,
    stackHeight: stackHeight, fullness: fullness,
    suggestCells: suggestCells, routeFor: routeFor
  };
});
