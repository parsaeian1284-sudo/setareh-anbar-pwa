/* ============================================================
   lib/waybill-lines.js — متراژ هر ردیف حواله (بدون وابستگی)

   مشکل کاربر: در حواله، وقتی کارتن کالای دوم را وارد می‌کرد، فقط
   «جمع» را می‌دید نه متراژ همان کالا. با چند کالا معلوم نمی‌شد
   متراژ کدام کارتن‌ها با نرخ کدام کالا حساب شده.

   این ماژول فقط «یک ردیف» را حساب می‌کند تا بشود تستش کرد.
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WaybillLines = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var EPS = 1e-9;

  function num(v) {
    if (v === null || v === undefined || v === '') return 0;
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  // متراژ یک برگ کاشی از سایز «۶۰×۶۰» یا «60*60» یا «60x60» (سانتی‌متر)
  function sheetM2(size) {
    var m = String(size == null ? '' : size)
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .match(/(\d+(?:[.,]\d+)?)\s*[×xX*]\s*(\d+(?:[.,]\d+)?)/);
    if (!m) return 0;
    var w = Number(String(m[1]).replace(',', '.'));
    var h = Number(String(m[2]).replace(',', '.'));
    if (!(w > 0) || !(h > 0)) return 0;
    return (w * h) / 10000;
  }

  // ورودی: { cartons, unit, m2PerCarton, size }
  //   cartons      عددی که کاربر تایپ کرده (در واحد انتخابی)
  //   unit         'carton' | 'm2' | 'sheet'
  //   m2PerCarton  متراژ هر کارتن (نرخ خودِ کالا)
  //   size         سایز کاشی برای تبدیل «برگ» (اختیاری)
  // خروجی: { cartons, m2, rate, ok, reason }
  //   ok=false یعنی نرخ لازم موجود نیست و عدد قابل اعتماد نیست.
  function lineTotals(input) {
    input = input || {};
    var unit = input.unit || 'carton';
    var raw = num(input.cartons);
    var rate = num(input.m2PerCarton);
    var out = { cartons: 0, m2: 0, rate: rate, ok: false, reason: '' };

    if (!(raw > 0)) { out.reason = 'empty'; return out; }
    if (!(rate > 0)) { out.reason = 'no-rate'; return out; }

    var cartons;
    if (unit === 'm2') {
      cartons = raw / rate;
    } else if (unit === 'sheet') {
      var sheet = sheetM2(input.size);
      if (!(sheet > 0)) { out.reason = 'no-size'; return out; }
      cartons = (raw * sheet) / rate;
    } else {
      cartons = raw;
    }

    if (!isFinite(cartons) || cartons < 0) { out.reason = 'bad'; return out; }

    out.cartons = +cartons.toFixed(4);
    // متراژ از عدد کاربر محاسبه می‌شود، نه از کارتنِ گردشده؛ وگرنه
    // برای ورودی متراژی، خطای گرد کردن در جمع دیده می‌شود.
    out.m2 = unit === 'm2'
      ? +raw.toFixed(4)
      : +(out.cartons * rate).toFixed(4);
    out.ok = true;
    return out;
  }

  // آیا این ردیف باید هشدار بگیرد؟ (برای نشان دادن به کاربر)
  //   بدون نرخ      → نمی‌توان متراژ را حساب کرد
  //   بدون سایز     → «برگ» قابل تبدیل نیست
  function needsAttention(totals) {
    return !!(totals && !totals.ok && (totals.reason === 'no-rate' || totals.reason === 'no-size'));
  }

  // متن هشدار فارسی برای یک ردیف
  function attentionText(totals, itemName) {
    if (!totals) return '';
    var who = itemName ? '«' + itemName + '»' : 'این ردیف';
    if (totals.reason === 'no-rate') {
      return 'برای ' + who + ' متراژ هر کارتن ثبت نشده — متراژ و ارزش این ردیف در جمع نیامد.';
    }
    if (totals.reason === 'no-size') {
      return 'برای ' + who + ' سایز معتبر نیست — تبدیل «برگ» به متراژ ممکن نشد.';
    }
    return '';
  }

  // جمع چند ردیف: فقط ردیف‌های سالم شمرده می‌شوند، ولی تعداد ردیف‌های
  // نادیده‌گرفته‌شده هم برگردانده می‌شود تا کاربر بداند جمع کامل نیست.
  function sumLines(list) {
    var totals = { cartons: 0, m2: 0, count: 0, skipped: 0 };
    (list || []).forEach(function (t) {
      if (!t) return;
      if (t.ok) {
        totals.cartons += num(t.cartons);
        totals.m2 += num(t.m2);
        totals.count += 1;
      } else if (t.reason !== 'empty') {
        totals.skipped += 1;
      }
    });
    totals.cartons = +totals.cartons.toFixed(4);
    totals.m2 = +totals.m2.toFixed(4);
    return totals;
  }

  return {
    sheetM2: sheetM2,
    lineTotals: lineTotals,
    needsAttention: needsAttention,
    attentionText: attentionText,
    sumLines: sumLines
  };
});
