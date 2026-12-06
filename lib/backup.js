/* ============================================================
   lib/backup.js — منطق خالص پشتیبان‌گیری خودکار
   بدون وابستگی به DOM یا Supabase؛ در Node هم قابل تست است.

   تصمیم‌های مهمی که اینجا گرفته می‌شود:
   ۱) هرگز از داده‌ی خالی پشتیبان گرفته نشود (تا نسخه‌ی سالم سرور
      با یک state خالی بازنویسی نشود).
   ۲) امضاهای base64 و هر عکس باقی‌مانده‌ی قدیمی از snapshot حذف شوند —
      وگرنه هر پشتیبان چند ده مگابایت می‌شود و روی موبایل عملی نیست.
   ۳) پشتیبان فقط وقتی گرفته شود که داده واقعاً تغییر کرده باشد.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.Backup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // فیلدهای سنگین (base64) که در پشتیبان خودکار نمی‌آیند
  var SETTINGS_BLOBS = ['logoData', 'footLogo', 'prepSig', 'sigData', 'warehouseSig'];

  function clone(x) {
    return JSON.parse(JSON.stringify(x == null ? {} : x));
  }

  /**
   * یک نسخه‌ی سبک از state برای ذخیره در ابر.
   * خروجی: { snapshot, omitted } — omitted تعداد فیلدهای حذف‌شده را می‌گوید
   * تا در رابط کاربری صادقانه نمایش داده شود.
   */
  function stripForBackup(state) {
    var snap = clone(state);
    var omitted = { photos: 0, signatures: 0, settingsBlobs: 0 };

    (snap.waybills || []).forEach(function (w) {
      if (!w) return;
      if (w.photo) { delete w.photo; omitted.photos++; }
      if (w.signatures) {
        if ((w.signatures.customer || w.signatures.warehouse)) omitted.signatures++;
        delete w.signatures;
      }
      if (w.signCustomer) { delete w.signCustomer; omitted.signatures++; }
      if (w.photoData) { delete w.photoData; omitted.photos++; }
    });

    if (snap.settings) {
      SETTINGS_BLOBS.forEach(function (k) {
        if (snap.settings[k]) { delete snap.settings[k]; omitted.settingsBlobs++; }
      });
    }

    // پرچم‌ها بیرون از snapshot نگه داشته می‌شوند تا روی داده اثر نگذارند
    return { snapshot: snap, omitted: omitted };
  }

  /** تعداد کالا و حواله‌ی یک snapshot */
  function counts(snapshot) {
    return {
      itemCount: (snapshot && snapshot.items ? snapshot.items.length : 0),
      waybillCount: (snapshot && snapshot.waybills ? snapshot.waybills.length : 0)
    };
  }

  function djb2(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /**
   * اثر انگشت ارزان از وضعیت: اگر موجودی یا تعداد حواله‌ها عوض شود
   * تغییر می‌کند، و برای هزاران کالا هم سریع است.
   */
  function signatureOf(state) {
    var items = (state && state.items) || [];
    var wbs = (state && state.waybills) || [];
    var totalStock = 0;
    var parts = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {};
      var s = Math.round((Number(it.stockM2) || 0) * 100) / 100;
      totalStock += s;
      parts += (it.id || it.code || '') + ':' + s + ';';
    }
    var lastAt = '';
    for (var j = 0; j < wbs.length; j++) {
      var at = (wbs[j] && wbs[j].createdAt) || '';
      if (at > lastAt) lastAt = at;
    }
    return [items.length, wbs.length, Math.round(totalStock * 100), lastAt, djb2(parts)].join('|');
  }

  /**
   * آیا همین حالا باید پشتیبان خودکار گرفته شود؟
   * خروجی: { take: boolean, reason: string }
   */
  function shouldAutoBackup(opts) {
    var o = opts || {};
    var itemCount = Number(o.itemCount) || 0;
    var waybillCount = Number(o.waybillCount) || 0;

    // محافظ اصلی: پشتیبان گرفتن از داده‌ی خالی ممنوع (حتی با force)
    if (itemCount === 0 && waybillCount === 0) return { take: false, reason: 'empty' };

    // force (دکمه‌ی «همین حالا پشتیبان بگیر») تغییرنکردن و فاصله‌ی زمانی را نادیده می‌گیرد
    if (!o.force) {
      if (o.signature && o.lastSignature && o.signature === o.lastSignature) {
        return { take: false, reason: 'unchanged' };
      }

      var interval = Number(o.minIntervalMs) || 0;
      var now = Number(o.now) || 0;
      var lastAt = Number(o.lastAt) || 0;
      if (interval > 0 && lastAt > 0 && (now - lastAt) < interval) {
        return { take: false, reason: 'too-soon', waitMs: interval - (now - lastAt) };
      }
    }

    return { take: true, reason: 'changed' };
  }

  /**
   * هنگام بازیابی: فیلدهای سنگینِ static (لوگو و امضای آماده) از
   * وضعیت فعلی دستگاه برگردانده می‌شوند تا بازیابی باعث از دست
   * رفتن سربرگ و لوگو نشود.
   */
  function mergeLocalBlobs(restored, current) {
    var out = clone(restored);
    if (!current) return out;

    // امضاهای حواله‌ها در پشتیبان ابری نیستند؛ اگر همان حواله (با همان id)
    // روی این گوشی امضا داشته، امضا برگردانده می‌شود تا بازیابی آن را پاک نکند.
    var localWb = {};
    (current.waybills || []).forEach(function (w) {
      if (w && w.id) localWb[w.id] = w;
    });
    (out.waybills || []).forEach(function (w) {
      if (!w || !w.id) return;
      var src = localWb[w.id];
      if (!src) return;
      if (!w.signatures && src.signatures) w.signatures = clone(src.signatures);
      if (!w.signCustomer && src.signCustomer) w.signCustomer = src.signCustomer;
    });

    if (!current.settings) return out;
    out.settings = out.settings || {};
    SETTINGS_BLOBS.forEach(function (k) {
      if (!out.settings[k] && current.settings[k]) out.settings[k] = current.settings[k];
    });
    return out;
  }

  /**
   * پاک‌سازی عکس‌های قدیمی از داده‌ی روی دستگاه.
   * قابلیت عکس از برنامه حذف شده است؛ این تابع یک‌بار در زمان بارگذاری
   * فیلدهای باقی‌مانده را می‌زداید تا سهمیه‌ی localStorage آزاد شود.
   * امضاها هرگز دست نمی‌خورند.
   *
   * خروجی: { removed: number, changed: boolean }
   */
  function purgeLegacyPhotos(state) {
    var removed = 0;
    var changed = false;
    if (!state) return { removed: 0, changed: false };

    (state.waybills || []).forEach(function (w) {
      if (!w) return;
      if ('photo' in w) { delete w.photo; removed++; changed = true; }
      if ('photoData' in w) { delete w.photoData; removed++; changed = true; }
    });

    (state.items || []).forEach(function (it) {
      if (!it) return;
      if ('photo' in it) { delete it.photo; removed++; changed = true; }
    });

    return { removed: removed, changed: changed };
  }

  /** متن کوتاه وضعیت برای نمایش به کاربر */
  function describeOmitted(omitted) {
    var o = omitted || {};
    var parts = [];
    if (o.photos) parts.push(o.photos + ' عکس');
    if (o.signatures) parts.push(o.signatures + ' امضا');
    if (!parts.length) return '';
    return 'بدون ' + parts.join(' و ') + ' (فقط در فایل پشتیبان دستی هستند)';
  }

  return {
    SETTINGS_BLOBS: SETTINGS_BLOBS,
    stripForBackup: stripForBackup,
    counts: counts,
    signatureOf: signatureOf,
    shouldAutoBackup: shouldAutoBackup,
    mergeLocalBlobs: mergeLocalBlobs,
    purgeLegacyPhotos: purgeLegacyPhotos,
    describeOmitted: describeOmitted
  };
});
