/* ============================================================
   lib/health.js — بررسی سلامت داده‌ی انبار (بدون هیچ وابستگی)
   state را می‌گیرد و فهرست ایرادها را برمی‌گرداند:
     { level: 'error' | 'warn', code, message, ref }
   «error» یعنی عددی که ذخیره شده معتبر نیست و باید اصلاح شود.
   «warn»  یعنی چیزی مشکوک است ولی برنامه را نمی‌شکند.
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Health = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var EPS = 0.001;

  // «نبودن» مقدار با «خراب بودن» آن فرق دارد: کالای قدیمی که فیلد موجودی ندارد
  // در برنامه صفر خوانده می‌شود و خرابی نیست.
  function isMissing(v) { return v === null || v === undefined || v === ''; }
  function num(v) {
    if (isMissing(v)) return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function isBad(n) { return n === null || !isFinite(n); }
  function label(it) {
    if (!it) return '';
    return String(it.code || '') + (it.name ? ' — ' + it.name : '');
  }
  // متراژ یک ردیف حواله/برگشتی، با همان ترتیبی که برنامه (app.js: lineM2_)
  // موجودی را کم و زیاد می‌کند. اگر این ترتیب با برنامه یکی نباشد، بررسی
  // سلامت درباره‌ی همان اعدادِ صحیح هشدار الکی می‌دهد یا هشدار جاافتاده.
  //   ۱) نرخ ثبت‌شده در همان ردیف (snapshot)
  //   ۲) متراژ ذخیره‌شده‌ی ردیف (m2) — حواله‌های قدیمی این را دارند
  //   ۳) نرخ فعلی کالا (فقط وقتی هیچ‌کدام نبود)
  function lineM2(line, fallbackRate) {
    var snap = num(line && line.m2PerCarton);
    if (snap !== null && snap > 0) {
      return round4((num(line && line.cartons) || 0) * snap);
    }
    var stored = num(line && line.m2);
    if (stored !== null && stored > 0) return stored;
    var rate = num(fallbackRate) || 0;
    return round4((num(line && line.cartons) || 0) * rate);
  }
  // متراژ ثبت‌شده‌ی ردیف اگر موجود باشد، وگرنه محاسبه با نرخ.
  // با ترتیب جدیدِ lineM2 این تابع برای ردیف‌هایی که m2 دارند همان مقدار را
  // می‌دهد، پس هر دو طرف (فروش و برگشتی) از یک مبنا حساب می‌شوند.
  function lineStoredM2(line, fallbackRate) {
    var stored = num(line && line.m2);
    return (stored !== null && stored > 0) ? stored : lineM2(line, fallbackRate);
  }
  // شماره‌ی حواله‌ی مبدأ یک برگشتی: «WB-12-R2» → «WB-12»
  function saleNoOf(returnWaybill) {
    var no = String((returnWaybill && returnWaybill.no) || '');
    return no.replace(/-R\d+$/, '');
  }

  function checkState(state) {
    var issues = [];
    function add(level, code, message, ref) {
      issues.push({ level: level, code: code, message: message, ref: ref || '' });
    }

    state = state || {};
    // ورودی غیرآبجکتی (مثل رشته) «داده‌ی خالی» نیست؛ خراب است و باید دیده شود.
    // null/undefined همچنان تمیز است: یعنی هنوز داده‌ای بار نشده.
    if (typeof state !== 'object' || Array.isArray(state)) {
      add('error', 'BAD_SHAPE_STATE', 'ساختار داده‌ی ذخیره‌شده معتبر نیست؛ بررسی سلامت کامل انجام نمی‌شود', '');
      return issues;
    }
    // کلکشن خراب (رشته/آبجکت به‌جای آرایه) نباید بی‌صدا به فهرست خالی تبدیل شود؛
    // ولی نبودن کلکشن یا null یعنی داده‌ی جزئی/قدیمی و ایراد نیست.
    ['items', 'waybills', 'incomings', 'returns'].forEach(function (k) {
      var v = state[k];
      if (v !== null && v !== undefined && !Array.isArray(v)) {
        add('error', 'BAD_SHAPE_' + k.toUpperCase(), 'فهرست «' + k + '» در داده‌های ذخیره‌شده به شکل خراب است و خوانده نمی‌شود؛ ممکن است بخشی از اطلاعات از دست رفته باشد', k);
      }
    });
    var items = Array.isArray(state.items) ? state.items : [];
    var waybills = Array.isArray(state.waybills) ? state.waybills : [];
    var incomings = Array.isArray(state.incomings) ? state.incomings : [];
    var returns = Array.isArray(state.returns) ? state.returns : [];

    // Object.create(null): با {} خالی، شناسه‌ای مثل "constructor" یا "toString"
    // به‌خاطر ارث‌بری از Object.prototype به‌اشتباه «تکراری» دیده می‌شد.
    var byId = Object.create(null);
    var seenIds = Object.create(null);
    var seenCodes = Object.create(null);

    // ---- کالاها ----
    items.forEach(function (it, idx) {
      if (!it) return;
      // کالای بی‌شناسه نباید بی‌صدا رد شود: موجودی خرابش هم دیگر دیده نمی‌شد.
      if (!it.id) {
        add('error', 'MISSING_ITEM_ID', 'کالای «' + (label(it) || 'ردیف ' + (idx + 1)) + '» شناسه ندارد؛ موجودی و حواله‌هایش قابل ردیابی نیست', '');
        return;
      }
      if (seenIds[it.id]) {
        add('error', 'DUP_ITEM_ID', 'دو کالا با یک شناسه ذخیره شده‌اند: ' + label(it), it.id);
      }
      seenIds[it.id] = true;
      byId[it.id] = it;

      // کد کالا در عمل کلید شناسایی است (جست‌وجو، اسکنر، ایمپورت و موجودی
      // عمومی با کد کار می‌کنند)، پس کد تکراری — حتی با بزرگی/کوچکی متفاوت
      // حروف — خطاست، نه فقط شناسه‌ی تکراری.
      var codeKey = String(it.code || '').trim().toLowerCase();
      if (codeKey) {
        if (seenCodes[codeKey]) {
          add('error', 'DUP_ITEM_CODE', 'دو کالا با یک کد ذخیره شده‌اند: ' + label(it), it.id);
        } else {
          seenCodes[codeKey] = true;
        }
      }

      var stock = num(it.stockM2);
      var stockMissing = isMissing(it.stockM2);
      if (isBad(stock) && !stockMissing) {
        add('error', 'NAN_STOCK', 'موجودی «' + label(it) + '» عدد معتبری نیست: ' + String(it.stockM2), it.id);
      } else if (stock !== null && stock < -EPS) {
        add('error', 'NEGATIVE_STOCK', 'موجودی «' + label(it) + '» منفی است: ' + stock + ' متر', it.id);
      }

      var rate = num(it.m2PerCarton) || 0;
      if (rate <= 0 && stock > EPS) {
        add('error', 'NO_RATE', 'برای «' + label(it) + '» متراژ هر کارتن ثبت نشده ولی موجودی دارد؛ تا وقتی نرخ آن اصلاح نشود، حواله و برگشتی این کالا درست حساب نمی‌شود', it.id);
      }

      // دو دفتر موجودی: جمع جایگاه‌ها باید با موجودی کل بخواند
      if (it.cellStock && typeof it.cellStock === 'object') {
        var keys = Object.keys(it.cellStock);
        keys.forEach(function (cell) {
          var v = it.cellStock[cell];
          var n = num(v);
          // مقدار خراب یا منفی در یک جایگاه، با وجود دفتر کل، موجودی همان
          // جایگاه را غیرقابل‌اعتماد می‌کند (و در نقشه اشتباه نشان می‌دهد).
          if (!isMissing(v) && (n === null || n < -EPS)) {
            add('error', 'BAD_CELL_STOCK', 'موجودی جایگاه «' + cell + '» برای «' + label(it) + '» معتبر نیست: ' + String(v), it.id);
          }
        });
        if (keys.length) {
          var sum = keys.reduce(function (s, k) { return s + (num(it.cellStock[k]) || 0); }, 0);
          if (!isBad(stock) && Math.abs(sum - stock) > 0.01) {
            add('error', 'CELL_MISMATCH', 'جمع موجودی جایگاه‌های «' + label(it) + '» (' + round4(sum) + ') با موجودی کل (' + round4(stock) + ') نمی‌خواند', it.id);
          }
        }
      }

      if (it.archived && !isBad(stock) && stock > EPS) {
        add('warn', 'ARCHIVED_WITH_STOCK', '«' + label(it) + '» بایگانی شده ولی ' + round4(stock) + ' متر موجودی دارد — در فهرست انبار دیده نمی‌شود', it.id);
      }
    });

    // ---- حواله‌ها ----
    var seenNos = {};
    waybills.forEach(function (wb) {
      if (!wb) return;
      var no = String(wb.no || '');
      if (no) {
        if (seenNos[no]) add('warn', 'DUP_WAYBILL_NO', 'شماره حواله تکراری: ' + no, no);
        seenNos[no] = true;
      }
      if (!wb.date) add('warn', 'NO_DATE', 'حواله «' + no + '» تاریخ ندارد', no);

      (wb.items || []).forEach(function (l) {
        if (!l) return;
        var it = byId[l.itemId];
        if (!l.itemId) {
          add('error', 'MISSING_ITEM_ID', 'در حواله «' + no + '» یک ردیف شناسه‌ی کالا ندارد؛ موجودی این ردیف قابل ردیابی نیست', no);
        } else if (!it) {
          add('warn', 'MISSING_ITEM', 'حواله «' + no + '» به کالایی اشاره می‌کند که در فهرست نیست', no);
        }
        var cartons = num(l.cartons);
        if (isBad(cartons) || cartons <= 0) {
          add('warn', 'BAD_LINE', 'در حواله «' + no + '» یک ردیف تعداد معتبر ندارد', no);
        }
        var loaded = num(l.loaded) || 0;
        if (!isBad(cartons) && loaded > cartons + EPS) {
          add('warn', 'OVER_LOADED', 'در حواله «' + no + '» بارگیری‌شده (' + loaded + ') از تعداد کارتن (' + cartons + ') بیشتر است', no);
        }
        var m2 = lineM2(l, it && it.m2PerCarton);
        if (!isFinite(m2)) {
          add('error', 'NAN_LINE_M2', 'متراژ یک ردیف حواله «' + no + '» عدد معتبری نیست', no);
        }
      });
    });

    // ---- برگشتی: نباید از فروش همان حواله بیشتر باشد ----
    // منابع برگشتی دو دفتر جداست: state.returns (برگشتی جزئی هر کالا) و
    // state.waybills با kind==='return' (برگشتی کامل با شماره‌ی «WB-..-R n»).
    var soldByRef = Object.create(null);
    waybills.forEach(function (wb) {
      if (!wb || wb.kind === 'return') return;
      (wb.items || []).forEach(function (l) {
        if (!l) return;
        var it = byId[l.itemId];
        var key = String(wb.no || '') + '|' + String(l.itemId);
        soldByRef[key] = (soldByRef[key] || 0) + lineM2(l, it && it.m2PerCarton);
      });
    });
    var returnedByRef = Object.create(null);
    returns.forEach(function (r) {
      if (!r) return;
      if (!r.itemId) {
        add('error', 'MISSING_ITEM_ID', 'یک ردیف برگشتی شناسه‌ی کالا ندارد', String(r.refNo || ''));
        return;
      }
      var key = String(r.refNo || '') + '|' + String(r.itemId);
      returnedByRef[key] = (returnedByRef[key] || 0) + (num(r.m2) || 0);
    });
    waybills.forEach(function (wb) {
      if (!wb || wb.kind !== 'return') return;
      var saleNo = saleNoOf(wb);
      (wb.items || []).forEach(function (l) {
        if (!l) return;
        if (!l.itemId) {
          add('error', 'MISSING_ITEM_ID', 'برگشتی «' + String(wb.no || '') + '» یک ردیف بدون شناسه‌ی کالا دارد', String(wb.no || ''));
          return;
        }
        var it = byId[l.itemId];
        var key = saleNo + '|' + String(l.itemId);
        returnedByRef[key] = (returnedByRef[key] || 0) + lineStoredM2(l, it && it.m2PerCarton);
      });
    });
    Object.keys(returnedByRef).forEach(function (key) {
      var parts = key.split('|');
      var sold = soldByRef[key];
      if (sold === undefined) {
        // برگشتی‌ای که به هیچ حواله‌ای وصل نیست: موجودی را زیاد کرده ولی
        // معلوم نیست بابت کدام فروش بوده. بی‌صدا رد نمی‌شود.
        add('warn', 'ORPHAN_RETURN',
          'برگشتی ' + round4(returnedByRef[key]) + ' متر برای حواله‌ای ثبت شده که پیدا نشد (شماره: «' + parts[0] + '»)' +
          (byId[parts[1]] ? ' — کالا: ' + label(byId[parts[1]]) : ''),
          key);
        return;
      }
      if (returnedByRef[key] > sold + EPS) {
        add('warn', 'OVER_RETURN', 'برگشتی بیشتر از فروش ثبت شده است (فروش ' + round4(sold) + ' متر، برگشتی ' + round4(returnedByRef[key]) + ' متر)', key);
      }
    });

    // ---- ورودی‌ها: متراژ ردیف باید با کارتن × نرخ بخواند ----
    // نرخ هر ردیف باید همان نرخ تاریخی رسید باشد. فقط وقتی ردیف نرخ ندارد،
    // نرخ فعلی کالا مبنای مقایسه می‌شود و اختلاف به‌عنوان هشدار گزارش می‌شود.
    incomings.forEach(function (rec) {
      (rec.items || []).forEach(function (l) {
        if (!l) return;
        if (!l.itemId) {
          add('error', 'MISSING_ITEM_ID', 'رسید «' + String(rec.no || '') + '» یک ردیف بدون شناسه‌ی کالا دارد', String(rec.no || ''));
          return;
        }
        var it = byId[l.itemId];
        var m2 = num(l.m2);
        var cartons = num(l.cartons) || 0;
        var snap = num(l.m2PerCarton);
        var hasSnapshot = snap !== null && snap > 0;
        var rate = hasSnapshot ? snap : (num(it && it.m2PerCarton) || 0);
        if (m2 !== null && rate > 0 && cartons > 0) {
          if (Math.abs(m2 - cartons * rate) > 0.01) {
            add('warn', 'INCOMING_MISMATCH', 'در رسید «' + String(rec.no || '') + '» متراژ ردیف (' + round4(m2) + ') با کارتن × نرخ' +
              (hasSnapshot ? ' ثبت‌شده‌ی همان رسید' : ' فعلی کالا') + ' (' + round4(cartons * rate) + ') نمی‌خواند', String(rec.no || ''));
          }
        }
        // رسید نباید متراژ منفی بسازد (موجودی منفی کالا جداگانه گزارش می‌شود)
        if (m2 !== null && m2 < -EPS) {
          add('error', 'NEGATIVE_STOCK', 'رسید «' + String(rec.no || '') + '» متراژ منفی ثبت کرده است: ' + round4(m2), String(rec.no || ''));
        }
      });
    });

    return issues;
  }

  function round4(n) { return Math.round((Number(n) || 0) * 10000) / 10000; }

  // ------------------------------------------------------------
  // بررسی «پشتیبان‌گیری» — جدا از checkState چون ورودی‌اش state نیست،
  // بلکه وضعیت ذخیره‌سازی این گوشی است (چه زمانی پشتیبان گرفته شد و…).
  // عمداً به‌صورت تابع مستقل نوشته شد تا checkState (که فقط دربارهٔ درستی
  // داده‌هاست) دست نخورد و تست‌های موجودش بی‌تغییر بمانند.
  // ------------------------------------------------------------
  var DAY = 24 * 3600 * 1000;
  var BACKUP_MAX_AGE_DAYS = 7;
  var SEND_MAX_AGE_DAYS = 7;

  function faDigits(n) {
    var map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return String(n).replace(/[0-9]/g, function (d) { return map[+d]; });
  }

  // ورودی: { lastBackupAt, lastServerSendAt, nowMs, saveFailed }
  //   lastBackupAt / lastServerSendAt  میلی‌ثانیه‌ی یونیکس (Date.now()) به‌صورت رشته یا عدد
  //                                   (۰ یا نبود = هیچ‌وقت). واحد ثانیه نیست.
  //   nowMs                            برای تست‌پذیری؛ پیش‌فرض Date.now()
  //   saveFailed                       اگر آخرین ذخیرهٔ محلی ناموفق بوده true
  function checkBackup(info) {
    var issues = [];
    info = info || {};

    function add(level, code, message) {
      issues.push({ level: level, code: code, message: message, ref: '' });
    }

    var now = num(info.nowMs);
    if (now === null) now = Date.now();

    // «نبودن» را با ۰ یکی می‌گیریم: پروژه تاریخ ۰ را «هیچ‌وقت» می‌فهمد.
    function ageDays(v) {
      var t = num(v);
      if (t === null || !(t > 0)) return null;
      var d = (now - t) / DAY;
      return d < 0 ? 0 : d;         // ساعت گوشی عقب باشد → منفی نشود
    }

    // ---- ۱) پشتیبان فایل JSON روی گوشی ----
    // این تنها چیزی است که وقتی حافظهٔ مرورگر پاک شود کاربر را نجات می‌دهد.
    var bDays = ageDays(info.lastBackupAt);
    if (bDays === null) {
      add('warn', 'NO_BACKUP_EVER', 'هنوز هیچ پشتیبان JSON گرفته نشده است؛ اگر حافظهٔ این مرورگر پاک شود همهٔ اطلاعات از دست می‌رود. از بخش تنظیمات «پشتیبان» بگیر.');
    } else if (bDays > BACKUP_MAX_AGE_DAYS) {
      add('warn', 'BACKUP_OLD', 'آخرین پشتیبان ' + faDigits(Math.floor(bDays)) + ' روز پیش گرفته شده است؛ در تنظیمات یک پشتیبان تازه بگیر.');
    }

    // ---- ۲) ارسال به سرور ----
    var sDays = ageDays(info.lastServerSendAt);
    if (sDays === null) {
      add('warn', 'NO_SERVER_SEND_EVER', 'اطلاعات این گوشی هنوز به سرور ارسال نشده است؛ با یک گوشی دیگر قابل بازیابی نیست.');
    } else if (sDays > SEND_MAX_AGE_DAYS) {
      add('warn', 'SERVER_SEND_OLD', 'آخرین ارسال به سرور ' + faDigits(Math.floor(sDays)) + ' روز پیش بوده است؛ از بخش ابری دوباره ارسال کن.');
    }

    // ---- ۳) ذخیرهٔ ناموفق اخیر ----
    // این «خطا» است نه «هشدار»: تغییرات کاربر جایی ذخیره نشده‌اند.
    if (info.saveFailed) {
      add('error', 'SAVE_FAILED', 'آخرین ذخیرهٔ اطلاعات روی این گوشی ناموفق بود (احتمالاً حافظهٔ مرورگر پر است). تا فرصت هست پشتیبان بگیر و فضای خالی کن.');
    }

    return issues;
  }

  function summarize(issues) {
    var errors = 0, warns = 0;
    (issues || []).forEach(function (i) { if (i.level === 'error') errors++; else warns++; });
    return { errors: errors, warns: warns, total: errors + warns, ok: errors + warns === 0 };
  }

  return { checkState: checkState, checkBackup: checkBackup, summarize: summarize, lineM2: lineM2, lineStoredM2: lineStoredM2, saleNoOf: saleNoOf };
});
