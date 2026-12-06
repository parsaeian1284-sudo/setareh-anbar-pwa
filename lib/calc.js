/* ============================================================
   lib/calc.js — منطق خالص محاسبات انبار
   بدون وابستگی به DOM؛ در مرورگر روی window.Calc و در Node
   به‌صورت module.exports در دسترس است.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.Calc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  // ارقام فارسی/عربی → لاتین، جداکننده‌ی اعشار و هزارگان
  function toEnNum(s) {
    return String(s == null ? '' : s)
      .replace(/[۰-۹]/g, function (d) { return FA_DIGITS.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return AR_DIGITS.indexOf(d); })
      .replace(/٫/g, '.')
      .replace(/[,،٬]/g, '')
      .trim();
  }

  // "60×60" / "60*60" / "۶۰ در ۶۰" → متراژ یک برگ
  function sheetM2(size) {
    var parts = String(size == null ? '' : size)
      .replace(/[*xX×]/g, '×')
      .replace(/\s*در\s*/g, '×')
      .split('×')
      .map(function (p) { return parseFloat(toEnNum(p)); });
    if (parts.length !== 2) return 0;
    if (!(parts[0] > 0) || !(parts[1] > 0)) return 0;
    return round4(parts[0] * parts[1] / 10000);
  }

  function round4(n) {
    var x = Number(n);
    if (!isFinite(x)) return 0;
    return Math.round(x * 10000) / 10000;
  }

  // متراژ کل کارتن‌ها با نرخ تبدیل داده‌شده
  function m2ForCartons(cartons, m2PerCarton) {
    // toEnNum: اگر جایی ورودی خام کاربر (ارقام فارسی) به این تابع برسد،
    // بی‌صدا صفر نشود.
    var c = Number(toEnNum(cartons)) || 0;
    var m = Number(toEnNum(m2PerCarton)) || 0;
    if (c <= 0 || m <= 0) return 0;
    return round4(c * m);
  }

  // متراژ هر کارتن از «تعداد برگ در هر کارتن» و سایز برگ.
  // مثال: کارتن ۲ برگ از سایز ۶۰×۶۰ → ۰٫۷۲ متر. اگر سایز یا تعداد نامعتبر باشد صفر برمی‌گرداند.
  function m2PerCartonFromSheets(sheetsPerCarton, size) {
    var n = Number(toEnNum(sheetsPerCarton));
    if (!(n > 0)) return 0;
    var area = sheetM2(size);
    if (!(area > 0)) return 0;
    return round4(n * area);
  }

  /**
   * تفکیک متراژ موجودی به کارتن کامل + برگ اضافه (برای نمایش در ویرایش کالا).
   * cartonsM2 و sheetsM2 دقیق‌اند (بدون گرد شدن)، تا ذخیره‌ی بعدی موجودی را بی‌دلیل تغییر ندهد.
   * sheets فقط برای نمایش گرد می‌شود.
   */
  function splitStock(stock, m2PerCarton, sheetArea) {
    var s = Math.max(0, Number(stock) || 0);
    var r = Number(m2PerCarton) || 0;
    var a = Number(sheetArea) || 0;
    var cartons = r > 0 ? Math.floor(s / r + 1e-9) : 0;
    var cartonsM2 = round4(cartons * r);
    var sheetsM2 = Math.max(0, round4(s - cartonsM2));
    var sheets = a > 0 ? Math.round(sheetsM2 / a) : 0;
    return { cartons: cartons, cartonsM2: cartonsM2, sheets: sheets, sheetsM2: sheetsM2 };
  }

  /**
   * موجودی جدید بعد از ویرایش.
   * اگر کارتن یا برگ دست‌کاری شده باشد، آن بخش با عدد کاربر حساب می‌شود
   * و بخش دست‌نخورده همان متراژ دقیق قبلی را نگه می‌دارد (بدون گرد شدن).
   * اگر هیچ‌کدام دست‌کاری نشده باشد، همان موجودی تایپ‌شده برمی‌گردد.
   */
  function stockAfterEdit(o) {
    if (!o.cartonsChanged && !o.sheetsChanged) return round4(Number(o.typedStock) || 0);
    var rate = Number(o.rate) || 0, area = Number(o.area) || 0;
    var cPart = o.cartonsChanged ? (Number(o.cartonsIn) || 0) * rate : (Number(o.keptCartonsM2) || 0);
    var sPart = o.sheetsChanged ? (Number(o.sheetsIn) || 0) * area : (Number(o.keptSheetsM2) || 0);
    return round4(Math.max(0, cPart + sPart));
  }

  // کارتن از متراژ
  function calcCartons(m2, m2PerCarton) {
    var m = Number(toEnNum(m2PerCarton)) || 0;
    if (m <= 0) return 0;
    return Math.round((Number(toEnNum(m2)) || 0) / m);
  }

  /**
   * متراژ یک سطر حواله.
   * اولویت با نرخی است که هنگام ثبت حواله ذخیره شده (snapshot)؛
   * فقط اگر آن نبود از نرخ فعلی کالا استفاده می‌شود.
   * این تابع جلوی این باگ را می‌گیرد: تغییر «متراژ هر کارتن» کالا
   * باعث می‌شد حذف/ویرایش حواله‌ی قدیمی موجودی را با عدد غلط برگرداند.
   */
  function lineM2(line, item) {
    var snap = Number(line && line.m2PerCarton);
    if (isFinite(snap) && snap > 0) return snap;
    return Number(item && item.m2PerCarton) || 0;
  }

  // متراژ کل یک سطر = تعداد کارتن × نرخ تبدیل همان سطر
  function lineTotalM2(line, item) {
    return m2ForCartons(Number(line && line.cartons) || 0, lineM2(line, item));
  }

  // جمع نیاز هر کالا در چند سطر (برای اعتبارسنجی تجمیعی)
  function sumByItem(lines, itemResolver) {
    var out = new Map();
    (lines || []).forEach(function (l) {
      var key = l && l.itemId;
      if (!key) return;
      var item = itemResolver ? itemResolver(key) : null;
      var add = lineTotalM2(l, item);
      out.set(key, round4((out.get(key) || 0) + add));
    });
    return out;
  }

  /**
   * آیا کسر/برگشت باعث منفی شدن موجودی می‌شود؟
   * entries: [{ id, stock, minus, plus }]  (plus اختیاری؛ برای ویرایش)
   * خروجی: آرایه‌ی مواردی که بعد از اعمال، منفی می‌شوند.
   * جایگزین الگوی خطرناک Math.max(0, stock - x) است که اختلاف را بی‌صدا می‌خورد.
   */
  function overdrawing(entries, epsilon) {
    var eps = epsilon == null ? 0.001 : epsilon;
    var out = [];
    (entries || []).forEach(function (e) {
      if (!e) return;
      var after = round4((Number(e.stock) || 0) - (Number(e.minus) || 0) + (Number(e.plus) || 0));
      if (after < -eps) out.push({ entry: e, after: after });
    });
    return out;
  }

  // آیا نیاز این کالا از موجودی بیشتر است؟
  function isOverStock(neededM2, stockM2, epsilon) {
    var eps = epsilon == null ? 0.001 : epsilon;
    return (Number(neededM2) || 0) > (Number(stockM2) || 0) + eps;
  }

  return {
    toEnNum: toEnNum,
    sheetM2: sheetM2,
    m2PerCartonFromSheets: m2PerCartonFromSheets,
    splitStock: splitStock,
    stockAfterEdit: stockAfterEdit,
    calcCartons: calcCartons,
    m2ForCartons: m2ForCartons,
    lineM2: lineM2,
    lineTotalM2: lineTotalM2,
    sumByItem: sumByItem,
    isOverStock: isOverStock,
    overdrawing: overdrawing,
    round4: round4
  };
});
