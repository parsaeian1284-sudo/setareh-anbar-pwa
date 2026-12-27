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

  // کلیدهایی که در پشتیبان خودکار نمی‌آیند (عکس، امضا و بلاب‌های تنظیمات)؛
  // تغییرشان امضای داده را عوض نمی‌کند چون در نسخه‌ی ذخیره‌شده نیستند.
  // (همان منطق stripForBackup، ولی بدون ساختن clone برای هر بررسی امضا.)
  var SIGNATURE_SKIP_KEYS = Object.create(null);
  ['photo', 'photoData', 'signatures', 'signCustomer'].forEach(function (k) { SIGNATURE_SKIP_KEYS[k] = true; });
  SETTINGS_BLOBS.forEach(function (k) { SIGNATURE_SKIP_KEYS[k] = true; });

  // نمایش کانونی پایدار از داده‌ی JSONمانند: ترتیب کلیدهای آبجکت مهم نیست،
  // ولی ترتیب آرایه‌ها و همه‌ی مقادیر مهم‌اند. به این ترتیب هر تغییری در
  // کالا، حواله (مشتری، یادداشت، بارگیری‌شده و بارگیری‌ها)، ورودی، راننده،
  // تنظیمات، صندوق، شیفت یا یادداشت روز اثر انگشت را عوض می‌کند — برخلاف
  // نسخه‌ی قبلی که فقط موجودی کالا، تعداد حواله و آخرین createdAt را می‌دید
  // و تغییرات ورودی‌ها و تنظیمات را نمی‌گرفت (پشتیبان خودکار به‌اشتباه
  // «بدون تغییر» می‌ماند).
  function canonical(v) {
    if (v === null || v === undefined) return 'null';
    var t = typeof v;
    if (t === 'number') return isFinite(v) ? String(v) : 'null';
    if (t === 'string' || t === 'boolean') return JSON.stringify(v);
    if (Array.isArray(v)) {
      var parts = [];
      for (var i = 0; i < v.length; i++) parts.push(canonical(v[i]));
      return '[' + parts.join(',') + ']';
    }
    if (t === 'object') {
      var keys = Object.keys(v).sort();
      var out = [];
      keys.forEach(function (k) {
        if (SIGNATURE_SKIP_KEYS[k]) return;
        var val = v[k];
        if (val === undefined || typeof val === 'function' || typeof val === 'symbol') return;
        out.push(JSON.stringify(k) + ':' + canonical(val));
      });
      return '{' + out.join(',') + '}';
    }
    return 'null';
  }

  // دو هش ساده در یک گذر روی رشته؛ برای تشخیص تغییر کافی است (نه امنیت).
  function fingerprint(str) {
    var h1 = 5381;
    var h2 = 2166136261;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 = ((h1 * 33) ^ c) >>> 0;
      h2 = Math.imul(h2 ^ c, 16777619) >>> 0;
    }
    return h1.toString(36) + '~' + h2.toString(36);
  }

  /**
   * اثر انگشت کامل از محتوای پشتیبان‌شونده‌ی وضعیت: هر تغییری در داده‌ای که
   * واقعاً پشتیبان گرفته می‌شود آن را عوض می‌کند؛ تغییر فقط عکس/امضا نه.
   */
  function signatureOf(state) {
    var s = state || {};
    var canon = canonical(s);
    var itemCount = Array.isArray(s.items) ? s.items.length : 0;
    var waybillCount = Array.isArray(s.waybills) ? s.waybills.length : 0;
    return [itemCount, waybillCount, fingerprint(canon), canon.length].join('|');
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

  /**
   * نگهبان ارسال به سرور (v6.9.53): دستگاه خالی یا بسیار کوچک‌تر از نسخه‌ی
   * ابری نباید روی سرور بنویسد. local/cloud: {itemCount, waybillCount}؛
   * cloud ممکن است null باشد (هنوز خوانده نشده).
   */
  function pushGuard(local, cloud) {
    var li = Math.max(0, Number(local && local.itemCount) || 0);
    var lw = Math.max(0, Number(local && local.waybillCount) || 0);
    if (li === 0 && lw === 0) return { allowed: false, reason: 'empty' };
    if (cloud) {
      var ci = Math.max(0, Number(cloud.itemCount) || 0);
      var cw = Math.max(0, Number(cloud.waybillCount) || 0);
      var lt = li + lw, ct = ci + cw;
      if (ct >= 20 && lt * 2 < ct) return { allowed: false, reason: 'much-smaller' };
    }
    return { allowed: true, reason: 'ok' };
  }

  return {
    SETTINGS_BLOBS: SETTINGS_BLOBS,
    pushGuard: pushGuard,
    stripForBackup: stripForBackup,
    counts: counts,
    signatureOf: signatureOf,
    shouldAutoBackup: shouldAutoBackup,
    mergeLocalBlobs: mergeLocalBlobs,
    purgeLegacyPhotos: purgeLegacyPhotos,
    describeOmitted: describeOmitted
  };
});
