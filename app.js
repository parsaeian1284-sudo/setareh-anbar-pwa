// نسخه‌ی برنامه: فقط اینجا و در package.json تغییر کند (برچسب بالای صفحه از این می‌آید)
const APP_VERSION = '6.9.56';
(function setVersionLabel() {
  const el = document.getElementById('appVersionLabel');
  if (el) el.textContent = 'نسخه ' + APP_VERSION + ' · ۸ دی ۱۴۰۵';
})();
    // ==================== STATE & STORAGE ====================
        async function ensureHeavyLibs() {
      if (typeof loadHeavyLibs === "function") await loadHeavyLibs();
    }
    // جدا جدا تا ابر/MOBO منتظر کتابخانه‌های خروجی نماند و برعکس
    async function ensureCloudLibs() {
      if (typeof loadCloudLib === "function") await loadCloudLib();
      else await ensureHeavyLibs();
    }
    async function ensureExportLibs() {
      if (typeof loadExportLibs === "function") await loadExportLibs();
      else await ensureHeavyLibs();
    }
    async function ensureLogoLib() {
      if (typeof loadLogoLib === "function") await loadLogoLib();
    }
    async function withXlsx(fn) {
      await ensureExportLibs();
      if (typeof XLSX === "undefined") { toast("کتابخانه اکسل آماده نیست؛ چند ثانیه بعد دوباره تلاش کنید"); return; }
      return fn();
    }
    const STORAGE_KEY = 'setareh_v5';
    // Logo (embedded for offline PDF/print)
    let LOGO_DATA = window.LOGO_DATA || "";
    // logo.js تنبل لود می‌شود؛ هنگام چاپ/PDF مقدار تازه خوانده می‌شود.
    // لوگوی سفارشی تنظیمات (LOGO_DATA) همیشه مقدم است.
    function logoData_() { return LOGO_DATA || window.LOGO_DATA || ""; }
    const LOGO_HAFEZ = window.LOGO_HAFEZ || "";

    const DEFAULT_SETTINGS = {
      mapLink: '',
      address: 'یزد، انبار نماینده انحصاری استان یزد',
      preparer: 'Parsaeian',
      phone: '',
      auditActor: '',
      receiptFooter: 'بار پس از خروج از انبار به عهده خریدار است.',
      smsTemplate: 'جناب {customer}\nحواله بارتون (شماره {no}) *برای تحویل آماده هست، اقدام نمایید*\n\nآدرس انبار: {address}\nلوکیشن: {map}',
      minStock: {}, // size -> number
      dailyAlpha: true, // گزارش روزانه: ردیف‌ها الفبایی (الف تا ی)
      digits: 'en',
      calendar: 'shamsi'
    };

    let state = {
      items: [],
      waybills: [],
      incomings: [],
      stockMovements: [],
      settings: { ...DEFAULT_SETTINGS }
    };

    let stockAuditBaseline_ = null;
    let stockAuditContext_ = null;
    const ITEM_STOCK_ZERO_EPSILON = 0.0001;
    let inventoryArchiveView_ = false;

    function stockSnapshot_() {
      const snap = new Map();
      (state.items || []).forEach(item => {
        const key = String(item.id || ('code:' + String(item.code || '')));
        snap.set(key, {
          id: key,
          code: String(item.code || ''),
          name: String(item.name || ''),
          size: String(item.size || ''),
          stockM2: Number(item.stockM2) || 0
        });
      });
      return snap;
    }

    function reconcileZeroStockArchive_(initial = false) {
      let changed = false;
      const baseline = stockAuditBaseline_ instanceof Map ? stockAuditBaseline_ : null;
      (state.items || []).forEach(item => {
        const stock = Number(item.stockM2) || 0;
        const key = String(item.id || ('code:' + String(item.code || '')));
        const before = baseline && baseline.get(key);
        const previousStock = before ? Number(before.stockM2) || 0 : 0;
        if (stock <= ITEM_STOCK_ZERO_EPSILON && !item.archived && (initial || previousStock > ITEM_STOCK_ZERO_EPSILON)) {
          item.archived = true;
          item.archiveType = 'zero-stock';
          item.archivedAt = item.archivedAt || new Date().toISOString();
          item.archiveReason = 'موجودی کالا به صفر رسید';
          changed = true;
        } else if (stock > ITEM_STOCK_ZERO_EPSILON && item.archived && item.archiveType === 'zero-stock') {
          item.archived = false;
          delete item.archiveType;
          delete item.archivedAt;
          delete item.archiveReason;
          changed = true;
        }
      });
      return changed;
    }

    function stockMovementActor_() {
      const configured = String((state.settings && state.settings.auditActor) || '').trim();
      if (configured) return configured;
      const email = typeof cloudUser !== 'undefined' && cloudUser && cloudUser.email;
      return email || 'کاربر این دستگاه';
    }

    function saveStateWithAudit_(context) {
      const previous = stockAuditContext_;
      stockAuditContext_ = context || null;
      try { saveState(); }
      finally { stockAuditContext_ = previous; }
    }

    let currentSigWaybillId = null;
    let currentLoadWaybillId = null;
    let sigPads = { customer: null, warehouse: null };

    // قابلیت عکس از برنامه حذف شده است؛ عکس‌های باقی‌مانده در داده‌ی قدیمی
    // پاک می‌شوند تا سهمیه‌ی حافظه آزاد شود (امضاها دست نمی‌خورند).
    function purgeLegacyPhotos_(target) {
      try {
        if (!window.Backup || typeof window.Backup.purgeLegacyPhotos !== 'function') return 0;
        const r = window.Backup.purgeLegacyPhotos(target);
        return r && r.removed ? r.removed : 0;
      } catch (e) { return 0; }
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.waybills)) {
            state = parsed;
            if (!state.settings) state.settings = { ...DEFAULT_SETTINGS };
    if (!state.settings.minStock) state.settings.minStock = {};
    if (state.settings.letterBg === 'var(--info)' || state.settings.letterBg === 'var(--info)') state.settings.letterBg = 'var(--accent)';
    if (state.settings.sizeRowBg === 'var(--info-bg)') delete state.settings.sizeRowBg;
    // v6.1.0: عنابیِ ذخیره‌شده در تنظیمات گوشی → قرمز جیغ (درخواست: «کلا عنابی حذف شود»)
    ['var(--accent)', 'var(--accent)', 'var(--accent)', 'var(--accent)', 'var(--accent)', 'var(--accent)'].forEach(function (old) {
      if (String(state.settings.letterBg || '').toLowerCase() === old) state.settings.letterBg = 'var(--accent)';
      if (String(state.settings.sizeRowTx || '').toLowerCase() === old) state.settings.sizeRowTx = 'var(--accent)';
    });
            // v5.9.1: اعداد پیش‌فرض انگلیسی شد. یک‌بار برای داده‌های قبلی هم اعمال می‌شود؛
            // بعد از آن، انتخاب خود کاربر در تنظیمات دست‌نخورده می‌ماند.
            // v5.9.5: مهاجرت فقط وقتی مقدار پیش‌فرضِ قبلی روی «fa» نبوده اعمال می‌شود؛
            // انتخاب صریح کاربر ('fa' یا 'en') هرگز بازنویسی نمی‌شود.
            if (!state.settings.digitsDefaultV591) {
              if (state.settings.digits !== 'fa' && state.settings.digits !== 'en') state.settings.digits = 'en';
              state.settings.digitsDefaultV591 = true;
              try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
            }
    if (state.settings.sizeRowTx === 'var(--accent)') state.settings.sizeRowTx = 'var(--accent)';
            if (!Array.isArray(state.incomings)) state.incomings = [];
            if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
            reconcileZeroStockArchive_(true);
            if (reconcileItemRates_(state)) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
            stockAuditBaseline_ = stockSnapshot_();
            { const removedPhotos = purgeLegacyPhotos_(state);
              if (removedPhotos) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} } }
            return true;
          }
        }
      } catch (e) {
        console.error('load error', e);
        toast('خطا در خواندن داده ذخیره‌شده');
      }
      if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
      stockAuditBaseline_ = stockSnapshot_();
      return false;
    }

    function storageInfo() {
      const kb = Math.round((JSON.stringify(state).length * 2) / 1024);
      const el = document.getElementById('storageInfo');
      const txt = 'حافظه مصرفی برنامه: ' + kb + ' کیلوبایت (حدود ۵۰۰۰ کیلوبایت ظرفیت مرورگر)';
      if (el) el.textContent = txt;
      return kb;
    }
    // پرچم «ذخیره نشد» تا کاربر گمان نکند حواله‌ای که ثبت شده واقعاً ذخیره شده است
    function markUnsaved_(on, err) {
      try {
        const banner = document.getElementById('unsavedBanner');
        if (on) {
          localStorage.setItem('setareh_last_save_failed', new Date().toISOString());
          if (banner) { banner.style.display = 'block'; }
          else {
            const b = document.createElement('div');
            b.id = 'unsavedBanner';
            b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:100050;background:var(--accent);color:var(--surface);padding:10px;text-align:center;font-size:13px;direction:rtl';
            b.textContent = 'تغییرات ذخیره نشد (حافظه پر است). همین حالا از «پشتیبان» خروجی بگیرید.';
            document.body.appendChild(b);
          }
        } else {
          localStorage.removeItem('setareh_last_save_failed');
          if (banner) banner.style.display = 'none';
        }
      } catch (e) {}
    }
    // حذف پشتیبان‌های خودکار قدیمی؛ اگر چیزی پاک شد، حجم آزادشده (کیلوبایت) برمی‌گردد
    function pruneOldBackups_() {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.indexOf('setareh_backup_before_pull_') === 0) keys.push(k);
        }
        if (keys.length <= 1) return '0';
        keys.sort();                                     // نام‌ها شامل تاریخ ISO هستند
        const remove = keys.slice(0, keys.length - 1);    // جدیدترین پشتیبان می‌ماند
        let freed = 0;
        remove.forEach(k => { freed += String(localStorage.getItem(k) || '').length; localStorage.removeItem(k); });
        return String(Math.max(1, Math.round(freed / 1024)));
      } catch (e) { return '0'; }
    }
    // پرچم «تغییر ذخیره‌نشده». visibilitychange/pagehide فقط وقتی ذخیره می‌کنند
    // که چیزی از آخرین ذخیره تغییر کرده باشد؛ وگرنه هر بار پنهان‌شدن تب یک
    // نوشتن سنگین بی‌فایده در localStorage داشت.
    let stateDirty_ = false;
    function markDirty_() { stateDirty_ = true; }
    function stateIsDirty_() { return stateDirty_; }
    function markStateSaved_() { stateDirty_ = false; }
    window.markDirty_ = markDirty_;
    window.stateIsDirty_ = stateIsDirty_;
    window.markStateSaved_ = markStateSaved_;

    function saveState() {
      const previousMovements = Array.isArray(state.stockMovements) ? state.stockMovements.slice() : null;
      try {
        reconcileZeroStockArchive_();
        if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
        if (stockAuditBaseline_ instanceof Map) {
          const next = stockSnapshot_();
          const keys = new Set([...stockAuditBaseline_.keys(), ...next.keys()]);
          const ctx = stockAuditContext_ || {};
          keys.forEach(key => {
            const before = stockAuditBaseline_.get(key);
            const after = next.get(key);
            const beforeM2 = before ? Number(before.stockM2) || 0 : 0;
            const afterM2 = after ? Number(after.stockM2) || 0 : 0;
            const delta = afterM2 - beforeM2;
            if (Math.abs(delta) < 0.0001) return;
            const item = after || before || {};
            state.stockMovements.unshift({
              id: uid(), itemId: key, code: item.code || '', name: item.name || '', size: item.size || '',
              at: new Date().toISOString(), type: ctx.type || (before ? (after ? 'adjustment' : 'item-delete') : 'opening'),
              deltaM2: Math.round(delta * 10000) / 10000, beforeM2, afterM2,
              reason: String(ctx.reason || (after ? (before ? 'اصلاح موجودی' : 'ثبت موجودی اولیه') : 'حذف کالا')),
              reference: String(ctx.reference || item.code || ''), actor: stockMovementActor_()
            });
          });
          if (state.stockMovements.length > 5000) state.stockMovements.length = 5000;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        markStateSaved_();
        stockAuditBaseline_ = stockSnapshot_();
        // اگر قبلاً هشدار «ذخیره نشد» نشان داده شده و حالا ذخیره موفق شد، پاک شود
        try { if (localStorage.getItem('setareh_last_save_failed')) markUnsaved_(false); } catch (e) {}
        try { if (typeof scheduleAutoBackup_ === 'function') scheduleAutoBackup_(); } catch (e) {}
      } catch (e) {
        state.stockMovements = previousMovements || [];
        if (e.name === 'QuotaExceededError') {
          // ترتیب نجات: ۱) پشتیبان‌های خودکار قدیمی پاک می‌شوند  ۲) دوباره تلاش می‌شود
          //            ۳) فقط اگر باز هم جا نشد، قدیمی‌ترین گردش‌ها قربانی می‌شوند.
          // گردش موجودی در تلاش اول دست‌نخورده می‌ماند تا سابقه بی‌دلیل از دست نرود.
          const freed = pruneOldBackups_();
          let retried = false;
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); retried = true; } catch (e2) {}
          if (!retried) {
            const movements = Array.isArray(state.stockMovements) ? state.stockMovements : [];
            if (movements.length > 500) {
              const keep = movements.slice(0, 500);
              try {
                state.stockMovements = keep;
                localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
                retried = true;
              } catch (e3) {
                state.stockMovements = movements;
              }
            }
          }
          if (retried) {
            markStateSaved_();
            stockAuditBaseline_ = stockSnapshot_();
            markUnsaved_(false);
            toast('حافظه پر شده بود؛ پشتیبان قدیمی پاک شد (' + freed + ' کیلوبایت) و اطلاعات ذخیره شد.');
          } else {
            markUnsaved_(true, e);
            toast('اخطار: حافظه پر است و تغییرات ذخیره نشد. پیش از بستن برنامه خروجی پشتیبان بگیرید.');
          }
        } else {
          markUnsaved_(true, e);
          toast('خطا در ذخیره: ' + e.message);
        }
      }
    }

    function stockMovementTypeLabel_(type) {
      const labels = {
        opening: 'موجودی اولیه', incoming: 'ورود کالا', 'incoming-reversal': 'برگشت رسید ورودی',
        outbound: 'خروج حواله', breakage: 'خروج شکستگی/ضایعات', 'waybill-cancel': 'ابطال حواله',
        return: 'برگشتی از مشتری', adjustment: 'اصلاح موجودی', import: 'ورود از فایل',
        'waybill-edit': 'اصلاح حواله', 'cell-adjustment': 'اصلاح جایگاه', 'cloud-sync': 'دریافت از ابر',
        'item-delete': 'حذف کالا'
      };
      return labels[type] || 'تغییر موجودی';
    }

    function openStockMovementHistory() {
      const all = (state.stockMovements || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 500);
      const overlay = document.createElement('div');
      overlay.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 48%, transparent);z-index:100020;display:flex;align-items:flex-end;justify-content:center';
      overlay.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:14px;width:100%;max-width:980px;max-height:92vh;overflow:auto;direction:rtl">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><strong style="color:var(--brand-ink);font-size:16px">گردش موجودی کالا</strong><button id="smClose" class="btn btn-outline btn-sm">بستن</button></div>' +
        '<div style="font-size:12px;color:var(--muted);margin:6px 0">آخرین ۵۰۰ تغییر؛ گردش خودکار از نصب این نسخه به بعد ثبت می‌شود. برای حواله‌های قدیمی، کارتکس هر کالا را ببینید.</div>' +
        '<input id="smSearch" placeholder="جستجوی کد، نام کالا، دلیل، شماره حواله یا ثبت‌کننده" style="width:100%;margin:6px 0 10px">' +
        '<div id="smRows" style="overflow:auto"></div></div>';
      document.body.appendChild(overlay);
      const close = () => overlay.remove();
      overlay.querySelector('#smClose').onclick = close;
      overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
      const render = () => {
        const q = (overlay.querySelector('#smSearch').value || '').trim().toLowerCase();
        const rows = all.filter(m => [m.code, m.name, m.reason, m.reference, m.actor].some(v => String(v || '').toLowerCase().includes(q)));
        const body = rows.map(m => {
          const delta = Number(m.deltaM2) || 0;
          const deltaText = (delta > 0 ? '+' : '') + faNum(delta);
          let when = '—'; try { when = new Date(m.at).toLocaleString(calLocale()); } catch (_) {}
          return '<tr><td>' + esc(when) + '</td><td>' + esc(m.code || '') + '<br>' + esc(m.name || '') + '</td>' +
            '<td>' + esc(stockMovementTypeLabel_(m.type)) + '</td><td style="font-weight:700;color:' + (delta >= 0 ? 'var(--success)' : 'var(--accent)') + '">' + deltaText + '</td>' +
            '<td>' + faNum(m.beforeM2 || 0) + ' ← ' + faNum(m.afterM2 || 0) + '</td><td>' + esc(m.reason || '') + '</td>' +
            '<td>' + esc(m.reference || '') + '</td><td>' + esc(m.actor || '') + '</td></tr>';
        }).join('');
        overlay.querySelector('#smRows').innerHTML = rows.length ? '<table style="width:100%;border-collapse:collapse;font-size:12px;min-width:850px"><thead><tr style="background:var(--accent);color:var(--surface)"><th>زمان</th><th>کالا</th><th>نوع</th><th>تغییر (مترمربع)</th><th>قبل ← بعد</th><th>دلیل</th><th>مرجع</th><th>ثبت‌کننده</th></tr></thead><tbody>' + body + '</tbody></table>' : '<div class="empty">گردشی برای این جستجو پیدا نشد.</div>';
      };
      overlay.querySelector('#smSearch').addEventListener('input', render);
      render();
    }

    // ==================== UTILS ====================
    function esc(s) {
      if (s == null) return '';
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // امن‌سازی مقداری که داخل یک on*="..." درون‌خطی می‌نشیند: هم لایه‌ی
    // جاوااسکریپت باید بسته شود (بک‌اسلش و نقل‌قول تکی) و هم لایه‌ی HTML
    // (نقل‌قول دوتایی، <، >، &). اگر فقط لایه‌ی JS بسته شود، یک «"» در نام
    // مشتری از رشته‌ی attribute بیرون می‌زند و canWrite جدید روی همان دکمه
    // می‌سازد — این دقیقاً باگی بود که تست‌ها نمی‌دیدند چون فقط نقل‌قول تکی
    // را می‌سنجیدند.
    //
    // ترتیب مهم است: اول JS escape، بعد HTML escape. نتیجه‌ی نهایی در attribute
    // (پس از decode شدن توسط مرورگر) به همان رشته‌ی اصلی برمی‌گردد.
    //
    // عمداً از CSS.escape استفاده نمی‌شود: آن برای انتخابگر CSS است و «"»،
    // «<»، «>» و «&» را فرار نمی‌دهد.
    function escJsAttr(v) {
      if (v == null) return '';
      const js = String(v)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
      return js
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
    window.escJsAttr = escJsAttr;

    // لینک tel:/sms: فقط از ارقام ساخته می‌شود. شماره از دفترچه‌ی رانندگان یا
    // حواله می‌آید و هر نویسه‌ای (فاصله، نقل‌قول، اسکیمه‌ی دوم) می‌توانست
    // آدرس را بشکند یا لینک را به جای دیگری ببرد.
    function phoneHref_(scheme, phone) {
      const sch = String(scheme || '').toLowerCase();
      if (sch !== 'tel' && sch !== 'sms') return '';
      let raw = toLatinDigits_(String(phone == null ? '' : phone)).replace(/[^0-9+]/g, '');
      const plus = raw.startsWith('+');
      const digits = raw.replace(/\D/g, '');
      if (digits.length < 4 || digits.length > 15) return '';
      return sch + ':' + (plus ? '+' : '') + digits;
    }
    window.phoneHref_ = phoneHref_;

    function calLocale() {
      const en = state.settings && state.settings.digits === 'en';
      const miladi = state.settings && state.settings.calendar === 'miladi';
      // تقویم میلادی باید ارقام فارسی را هم نگه دارد: فقط تقویم عوض می‌شود،
      // نه سیستم ارقام (قبلاً fa-IR-u-nu-latn ارقام فارسی را می‌شکست).
      if (miladi) return en ? 'en-US' : 'fa-IR-u-ca-gregory';
      return en ? 'fa-IR-u-ca-persian-nu-latn' : 'fa-IR-u-ca-persian';
    }
    function faNum(n, digits = 2) {
      const en = state.settings && state.settings.digits === 'en';
      if (n == null || isNaN(n)) return en ? '0' : '۰';
      return Number(n).toLocaleString(en ? 'en-US' : 'fa-IR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    }

    const FA_DIGIT_CHARS = '۰۱۲۳۴۵۶۷۸۹';
    const AR_DIGIT_CHARS = '٠١٢٣٤٥٦٧٨٩';

    // هر رقم فارسی/عربی را به لاتین برمی‌گرداند (برای حالت «اعداد انگلیسی»)
    function toLatinDigits_(str) {
      return String(str == null ? '' : str)
        .replace(/[۰-۹٠-٩]/g, ch => {
          const fa = FA_DIGIT_CHARS.indexOf(ch);
          if (fa >= 0) return String(fa);
          const ar = AR_DIGIT_CHARS.indexOf(ch);
          return ar >= 0 ? String(ar) : ch;
        })
        .replace(/\u066B/g, '.')   // ممیز فارسی ٫
        .replace(/\u066C/g, ',');  // جداکننده‌ی هزارگان ٬
    }
    function toFaDigits_(str) {
      return String(str == null ? '' : str).replace(/[0-9]/g, d => FA_DIGIT_CHARS[+d]);
    }
    // عدد یا رشته را با ارقام همان حالتِ انتخابی برمی‌گرداند
    function digitText_(str) {
      return digitsAreLatin_() ? toLatinDigits_(str) : toFaDigits_(str);
    }
    window.digitText_ = digitText_;

    function digitsAreLatin_() {
      return !!(state.settings && state.settings.digits === 'en');
    }

    // در حالت اعداد انگلیسی، هر رقم فارسی که از قالب‌های ثابت یا کتابخانه‌ها جا مانده باشد
    // به لاتین تبدیل می‌شود تا کل برنامه یکدست بماند.
    function digitsLatin_(root) {
      if (!digitsAreLatin_()) return 0;
      const rootEl = root || (document.body || document.documentElement);
      if (!rootEl || !rootEl.querySelectorAll) return 0;
      let changed = 0;

      // متن‌های صفحه
      try {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const p = node.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
            return /[۰-۹٠-٩]/.test(node.nodeValue || '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(node => {
          const next = toLatinDigits_(node.nodeValue);
          if (next !== node.nodeValue) { node.nodeValue = next; changed++; }
        });
      } catch (e) { /* مرورگرهای قدیمی: بی‌خیال */ }

      // مقدار فیلدها (به‌جز فیلدی که کاربر دارد تایپ می‌کند)
      try {
        rootEl.querySelectorAll('input, textarea').forEach(el => {
          if (el === document.activeElement) return;
          const type = (el.getAttribute('type') || '').toLowerCase();
          if (type === 'date' || type === 'password' || type === 'file') return;
          const val = el.value == null ? '' : el.value;
          if (/[۰-۹٠-٩]/.test(val)) { el.value = toLatinDigits_(val); changed++; }
        });
      } catch (e) {}

      return changed;
    }
    window.digitsLatin_ = digitsLatin_;
    window.toLatinDigits_ = toLatinDigits_;

    function faDate(d, withTime = false) {
      try {
        const dt = d ? new Date(d) : new Date();
        if (withTime) {
          return dt.toLocaleString(calLocale(), { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        }
        return dt.toLocaleDateString(calLocale(), { year: 'numeric', month: 'long', day: 'numeric' });
      } catch {
        return d || '';
      }
    }

    function updateWbDateLabel() {
      const el = document.getElementById('wbDate');
      const label = document.getElementById('wbDateLabel');
      if (el && label) {
        label.textContent = el.value ? faDate(el.value) : '';
      }
    }

    function todayISO() {
      const d = new Date();
      return d.toISOString().slice(0, 10);
    }

    function toast(msg, ms = 2800) {
      const el = document.getElementById('toast');
      if (!el) return;   // اگر المان نبود، بی‌صدا نادیده بگیر (نباید بقیه‌ی جریان را بشکند)
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), ms);
    }

    function uid() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    // منطق خالص محاسبات در lib/calc.js است تا قابل تست باشد (test/calc.test.js)
    const Calc = window.Calc || {};
    function sheetM2(size) {
      if (typeof Calc.sheetM2 === 'function') return Calc.sheetM2(size);
      const nums = String(size || '').replace(/[*xX]/g, '×').split('×').map(s => parseFloat(String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
      return nums.length === 2 && nums[0] > 0 && nums[1] > 0 ? +(nums[0] * nums[1] / 10000).toFixed(4) : 0;
    }
    // متراژ یک سطر حواله: اولویت با نرخ ثبت‌شده در همان سطر
    function lineM2_(line, item) {
      if (!(Number(line && line.m2PerCarton) > 0) && Number(line && line.m2) > 0) return Number(line.m2);
      if (typeof Calc.lineTotalM2 === 'function') {
        return Calc.lineTotalM2({ cartons: Number(line && line.cartons) || 0, m2PerCarton: line && line.m2PerCarton }, item);
      }
      const snap = Number(line && line.m2PerCarton);
      const rate = (isFinite(snap) && snap > 0) ? snap : (Number(item && item.m2PerCarton) || 0);
      return +((Number(line && line.cartons) || 0) * rate).toFixed(4);
    }
    function historicalM2Missing_(line) {
      return !(Number(line && line.m2PerCarton) > 0) && !(Number(line && line.m2) > 0);
    }
    function historicalM2Notice_(lines) {
      return (lines || []).some(historicalM2Missing_) ? '<div style="color:var(--accent);background:var(--warn-bg);padding:7px;margin:6px 0">هشدار: نرخ تاریخی برخی ردیف‌ها موجود نیست؛ متراژ آنها با نرخ فعلی محاسبه شده و باید با سند اصلی تطبیق داده شود.</div>' : '';
    }
    function fmtC(n) {
      const x = Number(n) || 0;
      return Number.isInteger(x) ? faNum(x, 0) : faNum(+x.toFixed(2), 2);
    }
    function calcCartons(m2, m2PerCarton) {
      if (!m2PerCarton || m2PerCarton <= 0) return 0;
      return Math.round(m2 / m2PerCarton);
    }

    function calcPallets(cartons, cpp) {
      if (!cpp || cpp <= 0) return { pallets: 0, remain: cartons };
      return { pallets: Math.floor(cartons / cpp), remain: cartons % cpp };
    }

    function getBrand(desc) {
      const d = String(desc ?? '').trim();
      if (!d) return 'سایر';
      const starred = /ستاره\u200cدار/.test(d);
      if (!starred && d.includes('ستاره')) return 'ستاره';
      if (d.includes('حافظ')) return 'حافظ';
      return 'سایر';
    }

    // ==================== INVENTORY ====================
    function calcManualFromPallets() {
      const pallets = parseFloat(document.getElementById('mPallets').value);
      const cpp = parseFloat(document.getElementById('mCpp').value) || 0;
      const m2c = parseFloat(document.getElementById('mM2').value) || 0;
      if (!isNaN(pallets) && pallets > 0 && cpp > 0 && m2c > 0) {
        document.getElementById('mStock').value = (pallets * cpp * m2c).toFixed(2);
      }
    }

    // برگ در هر کارتن → متراژ هر کارتن (تابع خالص در lib/calc.js)
    function m2PerCartonFromSheets_(sheets, size) {
      if (typeof Calc.m2PerCartonFromSheets !== 'function') return 0;
      return Calc.m2PerCartonFromSheets(sheets, size);
    }
    // کالایی که «برگ در هر کارتن» دارد ولی نرخ متراژش صفر است (دادهٔ قدیمی،
    // بازیابی فایل، دریافت از سرور یا تغییر سایز از مسیر ایمپورت): نرخ از
    // برگ×سایز برگ ساخته می‌شود تا NO_RATE و تبدیل واحدها برایش کار کند.
    // نرخ دستیِ موجود (>۰) هرگز دست نمی‌خورد.
    function reconcileItemRates_(target) {
      let changed = false;
      ((target && target.items) || []).forEach(function (item) {
        if (!item || Number(item.m2PerCarton) > 0) return;
        const sheets = Number(item.sheetsPerCarton) || 0;
        if (!(sheets > 0)) return;
        const m = m2PerCartonFromSheets_(sheets, item.size);
        if (m > 0) { item.m2PerCarton = m; changed = true; }
      });
      return changed;
    }
    // فرم ثبت کالا: اگر «برگ در هر کارتن» و سایز معتبر باشد، متراژ کارتن خودکار پر می‌شود.
    // اگر خالی باشد، مقدار دستی کاربر دست‌نخورده می‌ماند.
    function syncManualSheets() {
      const sheets = document.getElementById('mSPC').value;
      const size = document.getElementById('mSize').value.trim();
      const hint = document.getElementById('mSPCHint');
      if (!String(sheets).trim()) { hint.textContent = ''; return; }
      const m = m2PerCartonFromSheets_(sheets, size);
      if (m > 0) {
        document.getElementById('mM2').value = m;
        calcManualFromPallets();
        hint.textContent = '= ' + faNum(m, 4) + ' متر مربع در هر کارتن (از سایز ' + size.replace(/\*/g, '×') + ')';
      } else {
        hint.textContent = 'برای محاسبه‌ی متراژ کارتن، سایز را مثل 60×60 وارد کنید';
      }
    }

    // کاربر متراژ کارتن را دستی زد: برگ در هر کارتن دیگر معتبر نیست
    function manualM2Typed() {
      const sp = document.getElementById('mSPC'); if (sp) sp.value = '';
      const h = document.getElementById('mSPCHint'); if (h) h.textContent = '';
      calcManualFromPallets();
    }
    function addManualItem() {
      const code = document.getElementById('mCode').value.trim();
      const name = document.getElementById('mName').value.trim();
      if (!code || !name) { toast('کد و نام الزامی است'); return; }
      finishAddItem(code, name);
    }

    function finishAddItem(code, name) {
      const item = {
        id: uid(),
        code,
        name,
        size: document.getElementById('mSize').value.trim().replace(/\*/g, '×'),
        grade: document.getElementById('mGrade').value.trim(),
        stockM2: parseFloat(document.getElementById('mStock').value) || 0,
        m2PerCarton: parseFloat(document.getElementById('mM2').value) || 0,
        sheetsPerCarton: parseFloat(document.getElementById('mSPC')?.value) || 0,
        cartonsPerPallet: parseFloat(document.getElementById('mCpp').value) || 0,
        weightPerCarton: parseFloat(document.getElementById('mWgt').value) || 0,
        valuePerM2: parseFloat(document.getElementById('mVal')?.value) || 0,
        location: document.getElementById('mLoc').value.trim(),
        description: document.getElementById('mDesc').value.trim(),
        brand: getBrand(document.getElementById('mDesc').value)
      };
      state.items.push(item);
      saveStateWithAudit_({ type: 'opening', reason: 'ثبت کالای جدید', reference: item.code });
      ['mCode','mName','mSize','mGrade','mStock','mM2','mSPC','mCpp','mPallets','mWgt','mLoc','mDesc'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      const hintEl = document.getElementById('mSPCHint'); if (hintEl) hintEl.textContent = '';
      renderInventory();
      toast('کالا افزوده شد');
    }

    function itemKardex(id) {
      const it = state.items.find(i => i.id === id);
      if (!it) return;
      const rows = [];
      let tc = 0, tm = 0, tk = 0;
      state.waybills.forEach(w => (w.items || []).forEach(l => {
        if (l.itemId !== id) return;
        const m2 = lineM2_(l, it), kg = +((Number(l.cartons) || 0) * (Number(it.weightPerCarton) || 0)).toFixed(4);
        tc += l.cartons; tm += m2; tk += kg;
        rows.push({ date: w.date, no: w.no, customer: w.customer, colleague: w.colleague, cartons: l.cartons, m2, kg });
      }));
      rows.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const td = 'border-bottom:1px solid var(--surface);padding:6px;text-align:center';
      const audit = (state.stockMovements || []).filter(m => String(m.itemId) === String(id) || (m.code && String(m.code) === String(it.code))).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
      const auditBody = audit.map(m => {
        let when = '—'; try { when = new Date(m.at).toLocaleString(calLocale()); } catch (_) {}
        const delta = Number(m.deltaM2) || 0;
        return '<tr><td style="' + td + '">' + esc(when) + '</td><td style="' + td + '">' + esc(stockMovementTypeLabel_(m.type)) + '</td><td style="' + td + '">' + (delta > 0 ? '+' : '') + faNum(delta) + '</td><td style="' + td + '">' + esc(m.reason || '') + '</td><td style="' + td + '">' + esc(m.reference || '') + '</td><td style="' + td + '">' + esc(m.actor || '') + '</td></tr>';
      }).join('');
      const auditTable = '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;text-align:center"><thead><tr style="background:var(--accent);color:var(--surface)"><th>زمان</th><th>نوع</th><th>تغییر م²</th><th>دلیل</th><th>مرجع</th><th>ثبت‌کننده</th></tr></thead><tbody>' + (auditBody || '<tr><td colspan="6" style="padding:8px">از زمان نصب این نسخه، تغییری برای این کالا ثبت نشده است.</td></tr>') + '</tbody></table></div>';
      const body = rows.map(r => '<tr><td style="' + td + '">' + dateTextOf(r.date) + '</td><td style="' + td + '"><b>' + esc(r.no) + '</b></td><td style="' + td + ';text-align:right">' + esc(r.customer) + '</td><td style="' + td + '">' + esc(r.colleague || '-') + '</td><td style="' + td + '">' + fmtC(r.cartons) + '</td><td style="' + td + '">' + faNum(r.m2) + '</td><td style="' + td + '">' + faNum(r.kg) + '</td></tr>').join('');
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 72%, transparent);z-index:100003;display:flex;align-items:flex-end;justify-content:center';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:600px;max-height:90vh;overflow:auto;direction:rtl">' +
        '<div style="font-weight:700;color:var(--accent-bright);font-size:16px">کارتکس کالا: ' + esc(it.name) + '</div>' +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">' + esc(it.code) + ' · ' + esc(it.size) + ' · ' + esc(gradeShow(it.grade)) + '</div>' +
        '<div style="font-weight:700;margin:8px 0 4px">گردش ثبت‌شده از نسخهٔ جدید</div>' + auditTable +
        '<div style="font-weight:700;margin:10px 0 4px">حواله‌های موجود (سابقهٔ پیشین)</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center"><thead><tr style="background:var(--accent);color:var(--surface)"><th style="padding:6px">تاریخ</th><th>حواله</th><th>مشتری</th><th>همکار</th><th>کارتن</th><th>متراژ</th><th>وزن</th></tr></thead>' +
        '<tbody>' + (body || '<tr><td colspan="7" style="padding:10px">این کالا در هیچ حواله‌ای نیست</td></tr>') + '</tbody>' +
        '<tfoot><tr style="font-weight:700"><td colspan="4" style="padding:6px">جمع</td><td>' + fmtC(tc) + '</td><td>' + faNum(tm) + '</td><td>' + faNum(tk) + '</td></tr></tfoot></table>' +
        '<div style="display:flex;gap:8px;margin-top:12px"><button id="ikPrint" class="btn btn-primary" style="flex:1">چاپ / PDF</button><button id="ikClose" class="btn btn-outline" style="flex:1">بستن</button></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
      ov.querySelector('#ikClose').onclick = () => ov.remove();
      ov.querySelector('#ikPrint').onclick = () => { ov.remove(); printHtmlNow('<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;padding:10px">' + receiptHeaderHtml('کارتکس کالا', null, 'تاریخ', '') + '<h3>گردش ثبت‌شده از نسخهٔ جدید</h3>' + auditTable + '<h3>حواله‌های موجود (سابقهٔ پیشین)</h3><table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center;margin-top:10px"><tbody>' + body + '</tbody></table></div>'); };
    }

    function editItem(id) {
      const it = state.items.find(i => i.id === id);
      if (!it) return;
      const f = (label, key, type, step) => '<div><label>' + label + '</label><input data-k="' + key + '" type="' + (type || 'text') + '"' +
        (step ? ' step="' + step + '"' : '') + ' value="' + esc(it[key] == null ? '' : it[key]) + '" /></div>';
      const sp0 = Calc.splitStock(Number(it.stockM2) || 0, Number(it.m2PerCarton) || 0, sheetM2(it.size));
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 72%, transparent);z-index:100002;display:flex;align-items:flex-end;justify-content:center';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:90vh;overflow:auto;direction:rtl">' +
        '<div style="font-weight:700;color:var(--brand-ink);font-size:16px;margin-bottom:10px">ویرایش کالا</div>' +
        '<div class="row">' + f('کد طرح', 'code') + f('نام طرح', 'name') + '</div>' +
        '<div class="row">' + f('سایز', 'size') + f('گرید / درجه', 'grade') + '</div>' +
        '<div class="row">' + f('برگ در هر کارتن (اختیاری)', 'sheetsPerCarton', 'number', '1') + f('متراژ هر کارتن', 'm2PerCarton', 'number', '0.01') + '</div>' +
        '<div data-k="sheetsHint" style="font-size:11px;color:var(--muted);margin:-4px 0 6px"></div>' +
        '<div class="row">' + f('متراژ موجود', 'stockM2', 'number', '0.01') + '</div>' +
        '<div class="row"><div><label>کارتن موجود</label><input data-k="cartonsVirt" type="number" step="1" value="' + sp0.cartons + '" /></div>' +
        '<div><label>برگ اضافه (تک‌تایل)</label><input data-k="sheetsVirt" type="number" step="1" value="' + sp0.sheets + '" /></div></div>' +
        '<div style="font-size:11px;color:var(--muted);margin:-4px 0 6px">کارتن، برگ و متراژ به هم وصل‌اند. هر کدام را عوض کنید، بقیه خودکار به‌روز می‌شود. اگر فقط نرخ کارتن یا سایز را عوض کنید، متراژ کل ثابت می‌ماند.</div>' +
        '<div class="row">' + f('کارتن در پالت', 'cartonsPerPallet', 'number') + f('وزن هر کارتن (کیلو)', 'weightPerCarton', 'number', '0.01') + '</div>' +
        '<div class="row">' + f('ارزش تقریبی هر متر مربع (برای بیمه)', 'valuePerM2', 'number', '1') + '</div>' +
        '<div class="row">' + f('جایگاه', 'location') + f('توضیحات / برند', 'description') + '</div>' +
        '<label>دلیل تغییر موجودی (هنگام تغییر مقدار الزامی است)</label><input data-k="auditReason" placeholder="مثلاً شمارش مجدد / شکستگی" />' +
        '<div style="display:flex;gap:8px;margin-top:12px"><button id="eiSave" class="btn btn-primary" style="flex:1">ذخیره</button><button id="eiCancel" class="btn btn-outline" style="flex:1">انصراف</button></div></div>';
      document.body.appendChild(ov);
      if (typeof digitsLatin_ === 'function') digitsLatin_(ov);
      const fld = k => ov.querySelector('[data-k="' + k + '"]');
      ov.querySelector('#eiCancel').onclick = () => ov.remove();
      ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });

      // زنجیرهٔ محاسبه دوطرفه:
      // - تغییر متراژ/نرخ/سایز/برگ‌در‌کارتن → کارتن و برگ نمایشی
      // - تغییر کارتن یا برگ اضافه → متراژ موجود به‌روز می‌شود
      const numVal = (el) => {
        if (!el) return 0;
        const raw = toLatinDigits_(String(el.value || '').trim());
        const n = parseFloat(raw);
        return isFinite(n) ? n : 0;
      };
      let syncingEdit_ = false;
      const refreshSplit = (from) => {
        if (syncingEdit_) return;
        syncingEdit_ = true;
        try {
          const size = fld('size').value.trim();
          const sheetsRaw = toLatinDigits_(fld('sheetsPerCarton').value.trim());
          const hint = fld('sheetsHint');
          if (sheetsRaw !== '') {
            const m = m2PerCartonFromSheets_(sheetsRaw, size);
            if (m > 0) {
              fld('m2PerCarton').value = String(m);
              hint.textContent = '= ' + faNum(m, 4) + ' متر مربع در هر کارتن (از سایز ' + size.replace(/\*/g, '×') + ')';
            } else {
              hint.textContent = 'برای محاسبه‌ی متراژ کارتن، سایز را مثل 60×60 وارد کنید';
            }
          } else if (from !== 'm2PerCarton') {
            hint.textContent = '';
          }
          const rate = Math.max(0, numVal(fld('m2PerCarton')));
          const area = sheetM2(size);
          if (from === 'cartonsVirt' || from === 'sheetsVirt') {
            // کاربر کارتن/برگ را عوض کرده → متراژ کل را از روی آن‌ها بساز
            if (from === 'cartonsVirt' && !(rate > 0)) {
              // بدون نرخ نمی‌شود کارتن را به متراژ تبدیل کرد
            } else {
              const c = Math.max(0, Math.floor(numVal(fld('cartonsVirt'))));
              const s = Math.max(0, Math.floor(numVal(fld('sheetsVirt'))));
              const stock = (c * rate) + (s * (area > 0 ? area : 0));
              fld('stockM2').value = String(+stock.toFixed(4));
              fld('cartonsVirt').value = String(c);
              fld('sheetsVirt').value = String(s);
            }
          } else {
            // متراژ/نرخ/سایز تغییر کرده → کارتن و برگ را از متراژ بساز
            const stock = Math.max(0, numVal(fld('stockM2')));
            const split = Calc.splitStock(stock, rate, area);
            fld('cartonsVirt').value = String(split.cartons);
            fld('sheetsVirt').value = String(split.sheets);
          }
          if (typeof digitsLatin_ === 'function') digitsLatin_(ov);
        } finally {
          syncingEdit_ = false;
        }
      };
      ['sheetsPerCarton', 'size', 'stockM2'].forEach(k => fld(k).addEventListener('input', () => refreshSplit(k)));
      fld('m2PerCarton').addEventListener('input', () => {
        const hadSheets = fld('sheetsPerCarton').value.trim() !== '';
        fld('sheetsPerCarton').value = '';
        refreshSplit('m2PerCarton');
        if (hadSheets) fld('sheetsHint').textContent = 'برگ در هر کارتن پاک شد چون متراژ کارتن را دستی وارد کردید';
      });
      fld('cartonsVirt').addEventListener('input', () => refreshSplit('cartonsVirt'));
      fld('sheetsVirt').addEventListener('input', () => refreshSplit('sheetsVirt'));

      ov.querySelector('#eiSave').onclick = () => {
        const get = k => fld(k).value.trim();
        const getNum = k => {
          const raw = toLatinDigits_(get(k));
          const n = parseFloat(raw);
          return isFinite(n) ? n : 0;
        };
        const code = get('code'), name = get('name');
        if (!code || !name) { toast('کد و نام الزامی است'); return; }
        const newSize = get('size').replace(/\*/g, '×');
        const rate = Math.max(0, getNum('m2PerCarton'));
        const area = sheetM2(newSize);
        const stockIn = Math.max(0, getNum('stockM2'));
        const cIn = toLatinDigits_(get('cartonsVirt')), sIn = toLatinDigits_(get('sheetsVirt'));
        // مقایسه با تفکیکِ همین لحظه: اگر کاربر دست نزده باشد، برابر است
        const split = Calc.splitStock(stockIn, rate, area);
        const cartonsChanged = cIn !== '' && Number(cIn) !== split.cartons;
        const sheetsChanged = sIn !== '' && Number(sIn) !== split.sheets;
        if (cartonsChanged && !(rate > 0)) { toast('برای تغییر تعداد کارتن، متراژ هر کارتن را وارد کنید'); return; }
        if (sheetsChanged && !(area > 0)) { toast('برای تغییر تعداد برگ، سایز معتبر (مثل 60×60) وارد کنید'); return; }
        const newStock = Calc.stockAfterEdit({
          rate: rate, area: area,
          cartonsIn: Number(cIn) || 0, sheetsIn: Number(sIn) || 0,
          cartonsChanged: cartonsChanged, sheetsChanged: sheetsChanged,
          keptCartonsM2: split.cartonsM2, keptSheetsM2: split.sheetsM2,
          typedStock: stockIn
        });
        const auditReason = get('auditReason');
        if (Math.abs(newStock - (Number(it.stockM2) || 0)) >= 0.0001 && !auditReason) { toast('برای تغییر موجودی، دلیل را وارد کنید'); return; }
        it.code = code; it.name = name; it.size = newSize; it.grade = get('grade');
        it.sheetsPerCarton = Math.max(0, Number(get('sheetsPerCarton')) || 0);
        it.m2PerCarton = rate; it.stockM2 = newStock;
        it.cartonsPerPallet = Math.max(0, Math.floor(Number(get('cartonsPerPallet')) || 0));
        it.weightPerCarton = Math.max(0, Number(get('weightPerCarton')) || 0);
        it.valuePerM2 = Math.max(0, Number(get('valuePerM2')) || 0);
        it.location = get('location'); it.description = get('description');
        saveStateWithAudit_({ type: 'adjustment', reason: auditReason || 'ویرایش مشخصات کالا', reference: it.code });
        ov.remove(); renderInventory(); toast('کالا ویرایش شد');
      };
    }

    function deleteItem(id) {
      const it = state.items.find(i => String(i.id) === String(id));
      if (!it) return;
      const stock = Number(it.stockM2) || 0;
      const hasStock = stock > ITEM_STOCK_ZERO_EPSILON;
      const warning = hasStock
        ? 'این کالا ' + faNum(stock) + ' متر مربع موجودی دارد. برای بایگانی، موجودی آن صفر و در گردش موجودی ثبت می‌شود. سوابق حواله و کارتکس حفظ می‌شود. ادامه می‌دهید؟'
        : 'این کالا به بایگانی منتقل می‌شود؛ سوابق حواله و کارتکس حفظ می‌شود و حذف دائمی نیست. ادامه می‌دهید؟';
      if (!confirm(warning)) return;
      if (hasStock) it.stockM2 = 0;
      it.archived = true;
      it.archiveType = 'manual';
      it.archivedAt = new Date().toISOString();
      it.archiveReason = 'بایگانی دستی توسط کاربر';
      saveStateWithAudit_({ type: 'item-delete', reason: hasStock ? 'بایگانی دستی کالا و اصلاح موجودی' : 'بایگانی دستی کالا', reference: it.code || '' });
      renderInventory();
      toast('کالا با حفظ سوابق به بایگانی منتقل شد');
    }

    function restoreArchivedItem_(id) {
      const it = state.items.find(i => String(i.id) === String(id));
      if (!it || !it.archived) return;
      if (!confirm('این کالا از بایگانی خارج و در فهرست فعال نمایش داده شود؟')) return;
      it.archived = false;
      delete it.archiveType;
      delete it.archivedAt;
      delete it.archiveReason;
      saveState();
      renderInventory();
      toast('کالا از بایگانی خارج شد');
    }

    function setInventoryArchiveView_(showArchived) {
      inventoryArchiveView_ = !!showArchived;
      const filters = document.getElementById('brandFilters');
      if (filters) filters.dataset.active = '';
      renderInventory();
    }


    let _invTimer = null;
    function renderInventoryDebounced() {
      clearTimeout(_invTimer);
      _invTimer = setTimeout(function () { if (typeof renderInventory === 'function') renderInventory(); }, 130);
    }
    window.renderInventoryDebounced = renderInventoryDebounced;

    /* v6.9.56 — موجودی سریع: با ۲۲۵ کالا هر حرف جستجو کل جدول و چیپ‌ها
       از نو ساخته می‌شد و اسکرول روی ۲۲۵ ردیف سنگین بود. حالا:
       متن جستجو و HTML هر ردیف کش می‌شود، چیپ/آمار فقط وقتی عوض
       شده‌اند نوشته می‌شوند و ردیف‌ها تکه‌تکه (۶۴ تا) با اسکرول
       می‌آیند. ظاهر، ترتیب و داده دقیقاً همان قبلی است. */
    const INV_CHUNK_ = 64;
    const _invHayCache_ = new Map();
    const _invRowCache_ = new Map();
    let _invList_ = [], _invShown_ = 0, _invChipsSig_ = '', _invStatsSig_ = '', _invObs_ = null;
    function invItemSig_(i) {
      return [i.code, i.name, i.size, i.grade, i.stockM2, i.m2PerCarton, i.cartonsPerPallet, i.location, i.archived ? 1 : 0].join('|');
    }
    function invHay_(i) {
      const sig = [i.code, i.name, i.size, i.location, i.description || ''].join('|');
      const hit = _invHayCache_.get(i.id);
      if (hit && hit.sig === sig) return hit.s;
      const s = sig.replace(/\|/g, ' ').toLowerCase();
      _invHayCache_.set(i.id, { sig, s });
      return s;
    }
    function invRowHtml_(i) {
      const sig = invItemSig_(i);
      const hit = _invRowCache_.get(i.id);
      if (hit && hit.sig === sig) return hit.html;
      const cartons = calcCartons(i.stockM2, i.m2PerCarton);
      const { pallets, remain } = calcPallets(cartons, i.cartonsPerPallet);
      const palletStr = pallets ? (faNum(pallets, 0) + (remain ? ' + ' + faNum(remain, 0) + ' ک' : '')) : faNum(cartons, 0) + ' ک';
      const html = '<tr data-item-id="' + esc(i.id) + '" data-archived="' + (i.archived ? '1' : '0') + '">' +
        '<td>' + esc(i.code) + '</td>' +
        '<td class="inv-name">' + esc(i.name) + '</td>' +
        '<td>' + esc(i.size) + '</td>' +
        '<td>' + esc(i.grade) + '</td>' +
        '<td>' + faNum(i.stockM2) + '</td>' +
        '<td>' + faNum(cartons, 0) + '</td>' +
        '<td>' + palletStr + '</td>' +
        '<td>' + esc(i.location) + '</td>' +
        '</tr>';
      _invRowCache_.set(i.id, { sig, html });
      return html;
    }
    function invAppendChunk_() {
      const tbody = document.getElementById('invBody');
      if (!tbody || _invShown_ >= _invList_.length) return;
      const next = _invList_.slice(_invShown_, _invShown_ + INV_CHUNK_);
      _invShown_ += next.length;
      const sentinel = tbody.querySelector('.inv-more-sentinel');
      const html = next.map(invRowHtml_).join('');
      if (sentinel) sentinel.insertAdjacentHTML('beforebegin', html);
      else tbody.insertAdjacentHTML('beforeend', html);
      if (_invShown_ >= _invList_.length && sentinel) sentinel.remove();
      if (typeof window.__invAfterAppend_ === 'function') { try { window.__invAfterAppend_(); } catch (e) {} }
    }
    function invWatchSentinel_() {
      const tbody = document.getElementById('invBody');
      const sentinel = tbody && tbody.querySelector('.inv-more-sentinel');
      if (!sentinel) return;
      if (typeof IntersectionObserver !== 'function') { while (_invShown_ < _invList_.length) invAppendChunk_(); return; }
      if (!_invObs_) {
        _invObs_ = new IntersectionObserver(function (entries) {
          if (!entries.some(en => en.isIntersecting)) return;
          // تا وقتی نشانه هنوز نزدیک دید است تکه بعدی هم بیاید
          // (اسکرول تند نباید به تهِ ردیف‌های آمده بخورد)
          const fill = function () {
            const tb = document.getElementById('invBody');
            const sen = tb && tb.querySelector('.inv-more-sentinel');
            if (!sen || _invShown_ >= _invList_.length) return;
            const root = document.querySelector('.main');
            const limit = (root ? root.getBoundingClientRect().bottom : window.innerHeight) + 700;
            if (sen.getBoundingClientRect().top <= limit) { invAppendChunk_(); requestAnimationFrame(fill); }
          };
          fill();
        }, { root: document.querySelector('.main'), rootMargin: '700px 0px' });
      }
      _invObs_.disconnect();
      _invObs_.observe(sentinel);
    }
    window.__invShownCount_ = function () { return _invShown_; };
    function renderInventory() {
      const q = (document.getElementById('invSearch')?.value || '').trim().toLowerCase();
      const brandFilters = document.getElementById('brandFilters');
      const viewItems = state.items.filter(i => !!i.archived === inventoryArchiveView_);
      const brands = [...new Set(viewItems.map(i => i.brand || 'سایر'))].sort();
      const activeBrand = brandFilters?.dataset.active || '';
      const archivedCount = state.items.reduce((n, i) => n + (i.archived ? 1 : 0), 0);
      const chipsSig = brands.join('|') + '#' + activeBrand + '#' + (inventoryArchiveView_ ? 1 : 0) + '#' + archivedCount;
      if (brandFilters && chipsSig !== _invChipsSig_) {
        _invChipsSig_ = chipsSig;
        brandFilters.innerHTML = '<button class="chip ' + (!activeBrand ? 'active' : '') + '" onclick="setBrandFilter(\'\',this)">همه</button>' +
          brands.map(b => '<button class="chip ' + (activeBrand === b ? 'active' : '') + '" onclick="setBrandFilter(\'' + escJsAttr(b) + '\',this)">' + esc(b) + '</button>').join('');
        const archiveFilters = document.getElementById('invArchiveFilters');
        if (archiveFilters) {
          archiveFilters.innerHTML = '<button class="chip ' + (!inventoryArchiveView_ ? 'active' : '') + '" onclick="setInventoryArchiveView_(false)">فعال</button>' +
            '<button class="chip ' + (inventoryArchiveView_ ? 'active' : '') + '" onclick="setInventoryArchiveView_(true)">بایگانی (' + faNum(archivedCount, 0) + ')</button>';
        }
      }
      const list = viewItems.filter(i => {
        if (activeBrand && (i.brand || 'سایر') !== activeBrand) return false;
        if (!q) return true;
        return invHay_(i).includes(q);
      });
      const totalM2 = list.reduce((s, i) => s + (i.stockM2 || 0), 0);
      const statsSig = list.length + '|' + totalM2;
      if (statsSig !== _invStatsSig_) {
        _invStatsSig_ = statsSig;
        document.getElementById('invStats').innerHTML =
          '<div class="stat"><div class="val">' + faNum(list.length, 0) + '</div><div class="lbl">کالا</div></div>' +
          '<div class="stat"><div class="val">' + faNum(totalM2) + '</div><div class="lbl">متر مربع</div></div>';
      }
      _invList_ = list;
      _invShown_ = 0;
      const tbody = document.getElementById('invBody');
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty">کالایی یافت نشد</td></tr>';
        return;
      }
      tbody.innerHTML = (list.length > INV_CHUNK_
        ? '<tr class="inv-more-sentinel" aria-hidden="true"><td colspan="8" style="height:1px;padding:0;border:none;background:transparent"></td></tr>'
        : '');
      invAppendChunk_();
      invWatchSentinel_();
    }

    function setBrandFilter(b, el) {
      document.getElementById('brandFilters').dataset.active = b;
      document.querySelectorAll('#brandFilters .chip').forEach(c => c.classList.remove('active'));
      el.classList.add('active');
      renderInventory();
    }

    function pickCol(row, names) {
      const norm = s => String(s || '').replace(/[\s\u200c\u200d\u200e\u200f\/\\_\-]/g, '').toLowerCase();
      const want = names.map(norm);
      const keys = Object.keys(row);
      for (const w of want) {
        const k = keys.find(x => norm(x) === w);
        if (k !== undefined && row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') return row[k];
      }
      return '';
    }
    function numFa(v) {
      return String(v ?? 0).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[,،٬]/g, '');
    }
    function handleExcelImport(e) {
      const file = e.target.files[0];
      if (!file) return;
      if (!confirm('موجودی با فایل جدید به‌روز می‌شود؛ کالاهای جدید اضافه و حواله‌ها حفظ می‌شوند. ادامه می‌دهید؟')) {
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      const resetInput = () => { try { e.target.value = ''; } catch (_) {} };
      reader.onerror = function () { resetInput(); toast('خواندن فایل ناموفق بود'); };
      reader.onload = function (ev) {
        try {
          const data = new Uint8Array(ev.target.result);
          const wb = XLSX.read(data, { type: 'array', cellDates: true });
          let sheetName = wb.SheetNames.find(n => n.trim() === 'Base') || wb.SheetNames[0];
          const sheet = wb.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
          if (!rows.length) {
            toast('شیت خالی است');
            resetInput();
            return;
          }
          const items = [];
          let negativeRows = 0;
          rows.forEach((row, idx) => {
            let code = row['کد طرح'] ?? row['کد'] ?? row['code'] ?? '';
            let name = row['نام طرح'] ?? row['نام'] ?? row['name'] ?? '';
            // handle Excel date-converted codes
            // سال جاری پویاست؛ «2026» ثابت فقط برای همان سال درست بود و از
            // سال بعد کدها اشتباه ساخته می‌شدند.
            {
              const IMPORT_YEAR = new Date().getFullYear();
              if (code instanceof Date || (typeof code === 'object' && code && code.getFullYear)) {
                const y = code.getFullYear();
                const m = code.getMonth() + 1;
                const d = code.getDate();
                if (y === IMPORT_YEAR) code = m + '-' + d;
                else code = y + '-' + m;
              } else if (typeof code === 'number') {
                // sometimes serial date
                try {
                  const dt = XLSX.SSF.parse_date_code(code);
                  if (dt) {
                    if (dt.y === IMPORT_YEAR) code = dt.m + '-' + dt.d;
                    else code = dt.y + '-' + dt.m;
                  }
                } catch (_) {}
              }
            }
            code = String(code).trim();
            name = String(name).trim();
            if (!code || !name) return; // skip summary rows

            let size = String(row['سایز'] ?? row['size'] ?? '').replace(/\*/g, '×').trim();
            let gradeRaw = pickCol(row, ['گرید / درجه', 'گرید', 'درجه', 'grade']);
            let grade = numFa(gradeRaw).trim();
            if (/^\d+(\.0+)?$/.test(grade)) grade = String(parseInt(grade, 10));

            const cpp = parseFloat(numFa(row['کارتن در هر پالت'] ?? row['کارتن در پالت'] ?? 0)) || 0;
            const m2c = parseFloat(numFa(row['متراژ هر کارتن'] ?? 0)) || 0;
            const wgt = parseFloat(numFa(row['وزن هر کارتن'] ?? 0)) || 0;
      const valM2 = parseFloat(String(row['ارزش'] ?? 0).replace(/[۰-۹٠-٩]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d) >= 0 ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(d) : '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/,|٬/g, '')) || 0;
            const stockRaw = pickCol(row, ['موجودی نهایی (متراژ)', 'موجودی نهایی', 'موجودی', 'متراژ کل']);
            const cartonsRaw = pickCol(row, ['کل کارتن']);
            if (stockRaw === '' && cartonsRaw === '') return; // no stock column in this row: never overwrite stock with zero
            let stock = stockRaw !== '' ? (parseFloat(numFa(stockRaw)) || 0) : ((parseFloat(numFa(cartonsRaw)) || 0) * m2c);
            // موجودی منفی در فایل یعنی ستون اشتباه انتخاب شده؛ مقدار صفر می‌نشیند
            // تا موجودی انبار منفی نشود (و در هشدارها دیده می‌شود).
            if (!Number.isFinite(stock) || stock < 0) { negativeRows++; stock = 0; }
            let loc = String(row['جایگاه نهایی'] ?? row['جایگاه'] ?? '').trim();
            let desc = String(row['توضیحات'] ?? '').trim();

            items.push({
              id: uid(),
              code, name, size, grade,
              cartonsPerPallet: cpp,
              m2PerCarton: m2c,
              weightPerCarton: wgt,
              valuePerM2: valM2,
              stockM2: stock,
              location: loc,
              description: desc,
              brand: getBrand(desc)
            });
          });

          // تطبیق کالا با «کد + گرید»: یک کد طرح می‌تواند چند گرید داشته باشد و
          // تطبیق فقط با کد، موجودی گریدهای دیگر را با هم قاطی می‌کرد.
          const oldItems = state.items || [];
          const keyOf = (x) => String(x.code == null ? '' : x.code).trim() + '|' + String(x.grade == null ? '' : x.grade).trim();
          const usedIds = new Set();
          items.forEach(ni => {
            const o = oldItems.find(x => keyOf(x) === keyOf(ni) && !usedIds.has(x.id))
              || oldItems.find(x => String(x.code) === String(ni.code) && !usedIds.has(x.id));
            if (o) { ni.id = o.id; if (o.archived) { ni.archived = o.archived; ni.archiveType = o.archiveType; } usedIds.add(o.id); }
          });
          const keptOld = oldItems.filter(o => !usedIds.has(o.id));
          state.items = items.concat(keptOld);
          state.incomings = [];
          saveStateWithAudit_({ type: 'import', reason: 'ورود/به‌روزرسانی موجودی از فایل اکسل' });
          renderAll();
          toast(faNum(items.length, 0) + ' کالا وارد شد' + (negativeRows ? ' — ' + faNum(negativeRows, 0) + ' ردیف موجودی منفی داشت و صفر ثبت شد' : ''));
        } catch (err) {
          console.error(err);
          toast('خطا در خواندن فایل: ' + err.message);
        }
        // ورودی فایل پاک می‌شود؛ وگرنه انتخاب دوباره‌ی همان فایل رویداد نمی‌دهد
        resetInput();
      };
      reader.readAsArrayBuffer(file);
    }

    function exportInventoryExcel() {
      const data = state.items.map(i => {
        const cartons = calcCartons(i.stockM2, i.m2PerCarton);
        const { pallets } = calcPallets(cartons, i.cartonsPerPallet);
        return {
          'کد': i.code,
          'نام': i.name,
          'سایز': i.size,
          'گرید': i.grade,
          'جایگاه': i.location,
          'متراژ': i.stockM2,
          'کارتن': cartons,
          'پالت': pallets,
          'توضیحات': i.description
        };
      });
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'موجودی');
      XLSX.writeFile(wb, 'mojoodi-setareh.xlsx');
    }

    
    // ==================== INCOMING (حواله ورودی) ====================
    function addIncomingItemRow() {
      const div = document.getElementById('inItems');
      if (!div) return;
      const row = document.createElement('div');
      row.className = 'item-row incoming-item-row';
      const opts = state.items.map(i =>
        '<option value="' + i.id + '">' + esc(i.code) + ' | ' + esc(i.name) + ' | ' + esc(i.size) + '</option>'
      ).join('');
      row.innerHTML =
        '<div class="in-existing-field"><label>کالای موجود (اختیاری)</label><select class="in-item-select"><option value="">کالای جدید را وارد می‌کنم</option>' + opts + '</select><small>اگر کالا قبلاً ثبت نشده، همین گزینه را خالی بگذارید.</small></div>' +
        '<div><label>کد کالا *</label><input class="in-new-code" placeholder="مثلاً 1201" /></div>' +
        '<div><label>نام طرح *</label><input class="in-new-name" placeholder="نام کامل کالا" /></div>' +
        '<div><label>سایز</label><input class="in-new-size" placeholder="مثلاً 60×60" /></div>' +
        '<div><label>درجه / گرید</label><input class="in-grade" placeholder="مثلاً 1 یا A" /></div>' +
        '<div><label>تعداد کارتن *</label><input type="number" class="in-cartons" min="1" value="1" /></div>' +
        '<div><label>متراژ هر کارتن *</label><input type="number" step="0.01" class="in-m2c" placeholder="مثلاً 1.44" /></div>' +
        '<div><label>کارتن در پالت</label><input type="number" class="in-cpp" min="0" placeholder="اختیاری" /></div>' +
        '<div><label>تعداد پالت</label><input type="number" step="0.01" class="in-pallets" min="0" placeholder="اختیاری" /></div>' +
        '<div><label>وزن هر کارتن</label><input type="number" step="0.01" class="in-weight" min="0" placeholder="کیلو" /></div>' +
        '<div><label>ارزش تقریبی هر متر</label><input type="number" step="1" class="in-value" min="0" placeholder="اختیاری" /></div>' +
        '<div><label>جایگاه</label><input class="in-location" placeholder="مثلاً A-12" /></div>' +
        '<div><label>توضیحات / برند</label><input class="in-description" placeholder="اختیاری" /></div>' +
        '<button class="btn btn-danger btn-sm in-remove" title="حذف ردیف" onclick="this.parentElement.remove()">×</button>';
      div.appendChild(row);
    }

    function updateInDateLabel() {
      const el = document.getElementById('inDate');
      const label = document.getElementById('inDateLabel');
      if (el && label) label.textContent = el.value ? faDate(el.value) : '';
    }

    function saveIncoming() {
      const no = (document.getElementById('inNo')?.value || '').trim();
      const date = document.getElementById('inDate')?.value || todayISO();
      const supplier = (document.getElementById('inSupplier')?.value || '').trim();
      const notes = (document.getElementById('inNotes')?.value || '').trim();
      const driverIn = (document.getElementById('inDriver')?.value || '').trim();
      const lines = [];
      let hasError = false;

      document.querySelectorAll('#inItems .item-row').forEach(row => {
        const existingId = row.querySelector('.in-item-select')?.value;
        const cartons = parseFloat(toEnNum(row.querySelector('.in-cartons')?.value)) || 0;
        if (cartons <= 0) return;

        if (existingId) {
          let item = state.items.find(i => i.id === existingId);
          if (!item) return;
          const wantGrade = (row.querySelector('.in-grade')?.value || '').trim();
          if (wantGrade && wantGrade !== String(item.grade || '')) {
            const gItem = state.items.find(i => i.code === item.code && String(i.grade || '') === wantGrade);
            if (gItem) { item = gItem; }
            else {
              const created = Object.assign({}, item, { id: uid(), grade: wantGrade, stockM2: 0 });
              state.items.push(created); item = created;
            }
          }
          const m2 = cartons * (item.m2PerCarton || 0);
          item.stockM2 = (item.stockM2 || 0) + m2;
          lines.push({ itemId: item.id, code: item.code, name: item.name, size: item.size, grade: item.grade || '', cartons, m2 });
        } else {
          const code = (row.querySelector('.in-new-code')?.value || '').trim();
          const name = (row.querySelector('.in-new-name')?.value || '').trim();
          const size = (row.querySelector('.in-new-size')?.value || '').trim().replace(/\*/g, '×');
          const m2c = parseFloat(toEnNum(row.querySelector('.in-m2c')?.value)) || 0;
          const grade = (row.querySelector('.in-grade')?.value || '').trim();
          const cpp = parseFloat(row.querySelector('.in-cpp')?.value) || 0;
          const pallets = parseFloat(row.querySelector('.in-pallets')?.value) || 0;
          const weight = parseFloat(row.querySelector('.in-weight')?.value) || 0;
          const valuePerM2 = parseFloat(row.querySelector('.in-value')?.value) || 0;
          const location = (row.querySelector('.in-location')?.value || '').trim();
          const description = (row.querySelector('.in-description')?.value || '').trim();
          if (!code || !name) {
            toast('برای کالای جدید کد و نام الزامی است');
            hasError = true;
            return;
          }
          if (m2c <= 0) {
            toast('متراژ هر کارتن برای کالای جدید الزامی است');
            hasError = true;
            return;
          }
          const m2 = cartons * m2c;
          const newItem = {
            id: uid(), code, name, size, grade,
            stockM2: m2, m2PerCarton: m2c, cartonsPerPallet: cpp,
            pallets, weightPerCarton: weight, valuePerM2,
            location, description: description || supplier || notes,
            brand: getBrand(description || supplier || notes)
          };
          state.items.push(newItem);
          lines.push({ itemId: newItem.id, code, name, size, grade: newItem.grade || '', cartons, m2 });
        }
      });

      if (hasError) return;
      if (!lines.length) { toast('حداقل یک ردیف کالا وارد کنید'); return; }

      const rec = {
        id: uid(), no: no || ('IN-' + Date.now().toString(36).toUpperCase()),
        date, supplier, notes, driver: driverIn, items: lines, createdAt: new Date().toISOString()
      };
      if (!state.incomings) state.incomings = [];
      state.incomings.unshift(rec);
      if (rec.driver) { state.book = state.book || { drivers: {}, colleagues: {} }; state.book.drivers[String(rec.driver).trim()] = state.book.drivers[String(rec.driver).trim()] || { phone: '' }; }
      setTimeout(() => printIncoming(rec), 300);
      saveStateWithAudit_({ type: 'incoming', reason: 'ثبت حواله ورودی' + (supplier ? ' از ' + supplier : ''), reference: rec.no });

      document.getElementById('inNo').value = '';
      document.getElementById('inSupplier').value = '';
      document.getElementById('inNotes').value = '';
      document.getElementById('inItems').innerHTML = '';
      addIncomingItemRow();
      renderIncomings();
      renderInventory();
      toast('حواله ورودی ثبت شد — موجودی افزایش یافت');
    }

    function renderIncomings() {
      const box = document.getElementById('incomingsList');
      if (!box) return;
      const list = (state.incomings || []).filter(r => !r.archived);
      if (!list.length) {
        box.innerHTML = '<div class="empty" style="padding:12px">هنوز حواله ورودی فعالی نیست</div>';
        return;
      }
      box.innerHTML = '<h4 style="margin:0 0 8px;font-size:13px;color:var(--brand-ink)">آخرین ورودی‌ها</h4>' +
        list.slice(0, 20).map(r => {
          const totalM = (r.items || []).reduce((s, i) => s + (i.m2 || 0), 0);
          const totalC = (r.items || []).reduce((s, i) => s + (i.cartons || 0), 0);
          return '<div style="padding:10px;background:var(--success-bg);border-radius:8px;margin-bottom:8px;border:1px solid var(--success);font-size:12px;color: var(--text)">' +
            '<strong>#' + esc(r.no) + '</strong> — ' + faDate(r.date) +
            (r.supplier ? ' | ' + esc(r.supplier) : '') +
            '<br>کارتن: ' + faNum(totalC, 0) + ' | متراژ: ' + faNum(totalM) +
            (r.notes ? '<br><span style="color:var(--muted)">' + esc(r.notes) + '</span>' : '') +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' +
            '<button class="btn btn-outline btn-sm" onclick="incView && incView(\'' + escJsAttr(r.id) + '\')">مشاهده</button>' +
            '<button class="btn btn-outline btn-sm" onclick="incEdit && incEdit(\'' + escJsAttr(r.id) + '\')">ویرایش</button>' +
            '<button class="btn btn-outline btn-sm" onclick="archiveIncoming(\'' + escJsAttr(r.id) + '\')">📁 به آرشیو</button>' +
            '<button class="btn btn-danger btn-sm" onclick="deleteIncoming(\'' + escJsAttr(r.id) + '\')">حذف</button>' +
            '</div></div>';
        }).join('');
    }

    // اگر موجودی به کالای بایگانی‌شده برگردد (مثلاً حواله‌اش حذف شود)،
    // کالا باید دوباره در فهرست دیده شود؛ وگرنه موجودی واقعی از دید انبار پنهان می‌ماند.
    function revealIfStockBack_(item) {
      if (!item || !item.archived) return false;
      if ((Number(item.stockM2) || 0) <= ITEM_STOCK_ZERO_EPSILON) return false;
      item.archived = false;
      delete item.archiveType;
      delete item.archivedAt;
      delete item.archiveReason;
      return true;
    }

    // خالص تغییر موجودی هر کالا اگر یک حواله ورودی حذف (newLines خالی) یا ویرایش شود.
    // قبلاً از Math.max(0, stock - m2) استفاده می‌شد که اگر بخشی از ورودی قبلاً
    // فروش رفته بود، اختلاف را بی‌صدا می‌خورد (۲۰ متر موجودی → ۰).
    function incomingReversalBlockers_(oldLines, newLines) {
      const delta = {};
      (oldLines || []).forEach(l => {
        if (!l || !l.itemId) return;
        delta[l.itemId] = (delta[l.itemId] || 0) - (Number(l.m2) || 0);
      });
      (newLines || []).forEach(l => {
        if (!l || !l.itemId) return;
        delta[l.itemId] = (delta[l.itemId] || 0) + (Number(l.m2) || 0);
      });
      const bad = [];
      Object.keys(delta).forEach(id => {
        const it = state.items.find(i => i.id === id);
        if (!it) return;
        const after = +((Number(it.stockM2) || 0) + delta[id]).toFixed(4);
        if (after < -0.001) bad.push({ item: it, after: after, delta: +delta[id].toFixed(4) });
      });
      return bad;
    }

    function negativeStockMessage_(bad, context) {
      const b = bad[0];
      const nm = (b.item && (b.item.name || b.item.code)) || 'کالا';
      return 'امکان‌پذیر نیست: موجودی «' + nm + '» منفی می‌شود (' + faNum(b.after) + ' متر). ' + (context || '');
    }

    function incomingBlockMessage_(bad) {
      return negativeStockMessage_(bad, 'بخشی از این ورودی قبلاً در حواله‌ها مصرف شده است؛ اول آن حواله‌ها را اصلاح یا برگشت بزنید.');
    }

    function deleteIncoming(id) {
      const rec = (state.incomings || []).find(r => r.id === id);
      if (!rec) return;
      const bad = incomingReversalBlockers_(rec.items, []);
      if (bad.length) { toast(incomingBlockMessage_(bad)); return; }
      if (!confirm('حذف حواله ورودی و کم کردن از موجودی؟')) return;
      rec.items.forEach(l => {
        const item = state.items.find(i => i.id === l.itemId);
        if (item) item.stockM2 = +((Number(item.stockM2) || 0) - (Number(l.m2) || 0)).toFixed(4);
      });
      state.incomings = state.incomings.filter(r => r.id !== id);
      saveStateWithAudit_({ type: 'incoming-reversal', reason: 'حذف حواله ورودی و کسر از موجودی', reference: rec.no });
      renderIncomings();
      renderInventory();
      toast('حذف شد');
    }

// ==================== WAYBILL ====================
    // جایگاه‌های یک طرح با موجودی هر جایگاه (همان داده نقشه انبار).
    function wbCanonicalLocation_(value) {
      const raw = String(value == null ? '' : value).trim();
      if (!raw) return '';
      const compact = raw.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        .replace(/[\s\-_]+/g, '').toUpperCase();
      return /^[A-Z]{1,2}\d{1,2}$/.test(compact) ? compact : raw;
    }
    function wbLocationOptions_(item) {
      if (!item) return [];
      const codes = [];
      const seen = new Set();
      String(item.location || '').split(/[+,،\/;|]+/).forEach(part => {
        const code = wbCanonicalLocation_(part);
        if (code && !seen.has(code)) { seen.add(code); codes.push(code); }
      });
      const cellStock = (item.cellStock && typeof item.cellStock === 'object') ? item.cellStock : {};
      Object.keys(cellStock).sort().forEach(cell => {
        const code = wbCanonicalLocation_(cell);
        if (code && !seen.has(code)) { seen.add(code); codes.push(code); }
      });
      const byCode = {};
      Object.keys(cellStock).forEach(cell => { byCode[wbCanonicalLocation_(cell)] = Number(cellStock[cell]) || 0; });
      return codes.map(code => {
        const known = Object.prototype.hasOwnProperty.call(byCode, code);
        const m2 = known ? byCode[code] : null;
        return { code, m2, available: known ? m2 > 0.0001 : (Number(item.stockM2) || 0) > 0.0001 };
      });
    }
    // انتخاب جایگاه ردیف را با کالای همان ردیف همگام می‌کند: یک جایگاه موجود
    // خودش انتخاب می‌شود، چند جایگاه منتظر انتخاب کاربر می‌ماند.
    function syncWbRowLocation_(row, item) {
      const select = row.querySelector('.wb-item-location');
      if (!select) return null;
      const options = wbLocationOptions_(item);
      const available = options.filter(o => o.available);
      const sig = (item ? item.id : '') + '|' + options.map(o => o.code + ':' + (o.m2 == null ? '' : o.m2)).join(',');
      if (row.dataset.locSig !== sig) {
        let current = select.value || '';
        if (row.dataset.locItemId !== (item ? item.id : '') && select.dataset.auto === '1') current = '';
        const preferred = row.dataset.locPreferred || '';
        if (preferred && options.some(o => o.code === preferred)) current = preferred;
        select.innerHTML = '';
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = !item ? 'اول کالا را انتخاب کنید'
          : !options.length ? 'جایگاه ثبت نشده'
          : available.length > 1 ? 'جایگاه را انتخاب کنید'
          : available.length === 1 ? 'جایگاه ' + available[0].code
          : 'موجودی جایگاه صفر است';
        select.appendChild(placeholder);
        options.forEach(o => {
          const opt = document.createElement('option');
          opt.value = o.code;
          opt.textContent = o.code + (o.m2 == null ? '' : ' (' + faNum(o.m2) + ' متر)');
          select.appendChild(opt);
        });
        if (current && options.some(o => o.code === current)) {
          select.value = current;
          select.dataset.auto = preferred === current ? '0' : (select.dataset.auto || '0');
        } else if (available.length === 1) {
          select.value = available[0].code;
          select.dataset.auto = '1';
        } else {
          select.value = '';
          select.dataset.auto = '0';
        }
        select.disabled = !options.length;
        row.dataset.locSig = sig;
        row.dataset.locItemId = item ? item.id : '';
        if (preferred) delete row.dataset.locPreferred;
      }
      return options;
    }
    // موجودی یک جایگاه را همراه موجودی کل جابه‌جا می‌کند تا syncCells همان
    // تغییر را دوباره از جایگاه دیگری کم/زیاد نکند.
    function adjustCellStock_(item, location, deltaM2) {
      if (!item) return;
      const code = wbCanonicalLocation_(location);
      if (code && item.cellStock && typeof item.cellStock === 'object' &&
          Object.prototype.hasOwnProperty.call(item.cellStock, code)) {
        const next = (Number(item.cellStock[code]) || 0) + deltaM2;
        item.cellStock[code] = Math.abs(next) <= 0.0001 ? 0 : +next.toFixed(4);
      }
      item._lastTotal = Number(item.stockM2) || 0;
    }

    function addWaybillItemRow(itemId = '', cartons = '', location = '') {
      const div = document.getElementById('wbItems');
      const row = document.createElement('div');
      row.className = 'item-row';
      refreshItemList();
      const cur = itemId ? state.items.find(i => i.id === itemId) : null;
      row.innerHTML =
        '<div style="flex:1 1 100%;display:flex;gap:6px;align-items:center">' +
          '<div style="flex:1;min-width:0"><label>کالا (با نام، کد یا سایز جستجو کنید)</label><input class="wb-item-select" list="wbItemsList" value="' + (cur ? esc(itemLabel(cur)) : '') + '" placeholder="مثلاً آبادیس یا 960905" oninput="updateWbTotals()" /></div>' +
          '<button type="button" class="btn btn-danger btn-sm" onclick="this.closest(\'.item-row\').remove();updateWbTotals()" style="margin-top:16px;flex:0 0 auto">×</button>' +
        '</div>' +
        '<div style="flex:1 1 100%;display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' +
          '<div><label style="margin-bottom:2px">تعداد</label><div style="display:flex;gap:4px;align-items:center">' +
            '<button type="button" class="wb-step" data-d="-1" aria-label="کم">−</button>' +
            '<input type="number" class="wb-item-cartons" min="0" step="0.01" value="' + esc(cartons) + '" oninput="updateWbTotals()" style="width:96px;text-align:center;font-size:17px;font-weight:700" />' +
            '<button type="button" class="wb-step" data-d="1" aria-label="زیاد">+</button>' +
          '</div></div>' +
          '<div class="wb-units">' +
            '<button type="button" class="wb-unit-chip active" data-u="carton">کارتن</button>' +
            '<button type="button" class="wb-unit-chip" data-u="m2">متر مربع</button>' +
            '<button type="button" class="wb-unit-chip" data-u="sheet">برگ</button>' +
          '</div>' +
          '<select class="wb-unit" onchange="updateWbTotals()" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" tabindex="-1" aria-hidden="true"><option value="carton">کارتن</option><option value="m2">متراژ</option><option value="sheet">برگ</option></select>' +
          '<div><label style="margin-bottom:2px">جایگاه</label>' +
            '<select class="wb-item-location" aria-label="جایگاه کالا" onchange="this.dataset.auto=\'0\';updateWbTotals()" style="min-width:128px;min-height:40px;font-weight:700"></select>' +
          '</div>' +
        '</div>';
      const palHint = document.createElement('div'); palHint.className = 'wb-pal-hint'; palHint.style.cssText='font-size:11px;color:var(--muted);margin:2px 0 6px;flex:1 1 100%;'; row.appendChild(palHint);
      // v5.9.7: متراژ همین ردیف، زیر خودش. قبلاً فقط «جمع» دیده می‌شد و
      // با چند کالا معلوم نبود متراژ کارتن‌ها با نرخ کدام کالا حساب شده.
      const lineInfo = document.createElement('div');
      lineInfo.className = 'wb-line-info';
      lineInfo.setAttribute('role', 'status');
      row.appendChild(lineInfo);
      if (location) row.dataset.locPreferred = wbCanonicalLocation_(location);
      div.appendChild(row);
      updateWbTotals();
    }

    // متراژ یک ردیف حواله را می‌سنجد و متن زیر ردیف را پر می‌کند.
    // از lib/waybill-lines.js استفاده می‌کند تا منطقش تست داشته باشد؛
    // اگر آن فایل لود نشده باشد، به محاسبه‌ی محلی برمی‌گردد.
    function wbLineInfoHtml_(t, item, row) {
      if (!t) return '';
      // ردیف ناقص (مثلاً بدون نرخ) هم باید نمایش داده شود؛ وگرنه کاربر
      // هیچ سرنخی ندارد که چرا این ردیف در جمع نیامد. قبلاً اینجا
      // شرط «متراژ یا کارتن > ۰» بود و همان هشدار را می‌بلعید.
      const hasProblem = (t.reason === 'no-rate' || t.reason === 'no-size');
      if (!hasProblem && !(Number(t.cartons) > 0 || Number(t.m2) > 0)) return '';
      if (t.ok) {
        const parts = [
          'متراژ: ' + faNum(t.m2) + ' م²',
          'کارتن: ' + faNum(t.cartons),
          'هر کارتن: ' + faNum(t.rate) + ' م²'
        ];
        if (item && item.size) parts.push('سایز ' + esc(item.size));
        const cpp = item ? Number(item.cartonsPerPallet) || 0 : 0;
        if (cpp > 0) {
          parts.push('هر پالت ' + faNum(cpp, 0) + ' کارتن (' + faNum(cpp * t.rate) + ' م²)');
        } else if (item) {
          parts.push('⚠️ کارتن در پالت ثبت نشده');
        }
        const locSelect = row ? row.querySelector('.wb-item-location') : null;
        const options = wbLocationOptions_(item);
        const available = options.filter(o => o.available);
        const chosen = locSelect ? options.find(o => o.code === locSelect.value) : null;
        if (chosen) {
          parts.push('جایگاه ' + esc(chosen.code) +
            (chosen.m2 == null ? '' : ' (موجودی ' + faNum(chosen.m2) + ' م²)'));
        } else if (available.length > 1) {
          parts.push('⚠️ جایگاه را انتخاب کنید: ' + available.map(o => esc(o.code)).join('، '));
        } else if (item && !options.length) {
          parts.push('⚠️ جایگاه ثبت نشده');
        } else if (item && options.length && !available.length) {
          parts.push('⚠️ موجودی جایگاه‌ها صفر است');
        }
        return '<span class="wb-line-ok">' + parts.join(' · ') + '</span>';
      }
      const why = (typeof window.WaybillLines === 'object' && window.WaybillLines.attentionText)
        ? window.WaybillLines.attentionText(t, item ? item.name : '')
        : 'برای این کالا متراژ هر کارتن ثبت نشده؛ متراژ این ردیف حساب نشد.';
      return '<span class="wb-line-warn">⚠️ ' + esc(why) + '</span>';
    }


    function lineCartons(row) {
      const id = itemIdFromLabel(row.querySelector('.wb-item-select').value);
      const it = state.items.find(i => i.id === id);
      const v = parseFloat(toEnNum(row.querySelector('.wb-item-cartons').value)) || 0;
      const unit = row.querySelector('.wb-unit')?.value || 'carton';
      if (!it || v <= 0) return 0;
      const m = Number(it.m2PerCarton) || 0;
      if (unit === 'm2') return m > 0 ? +(v / m).toFixed(4) : 0;
      if (unit === 'sheet') {
        const sheet = sheetM2(it.size);
        return (m > 0 && sheet > 0) ? +((v * sheet) / m).toFixed(4) : 0;
      }
      return +v.toFixed(4);
    }
    function itemLabel(i) { return i.code + ' | ' + i.name + ' | ' + i.size + (i.grade ? ' | ' + gradeShow(i.grade) : ''); }
    function itemIdFromLabel(v) {
      const t = String(v || '').trim();
      if (!t) return '';
      const norm = x => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const tn = norm(t);
      const it = state.items.find(i => itemLabel(i) === t)
        || state.items.find(i => i.code === t)
        || state.items.find(i => norm(itemLabel(i)) === tn)
        || state.items.find(i => norm(i.code) === tn);
      return it ? it.id : '';
    }
    function refreshItemList() {
      let dl = document.getElementById('wbItemsList');
      if (!dl) { dl = document.createElement('datalist'); dl.id = 'wbItemsList'; document.body.appendChild(dl); }
      dl.innerHTML = state.items.filter(i => i.stockM2 > 0)
        .map(i => '<option value="' + esc(itemLabel(i)) + '">موجودی: ' + faNum(i.stockM2) + '</option>').join('');
    }

    function updateWbTotals() {
      let totalCartons = 0, totalM2 = 0, totalWgt = 0, totalVal = 0;
      let skippedLines = 0, lineCount = 0;
      document.querySelectorAll('#wbItems .item-row').forEach(row => {
        const id = itemIdFromLabel(row.querySelector('.wb-item-select').value);
        const c = lineCartons(row);
        const item = state.items.find(i => i.id === id);
        syncWbRowLocation_(row, item);
        const hint = row.querySelector('.wb-pal-hint');
        if (hint) { const cpp = item ? Number(item.cartonsPerPallet || 0) : 0; hint.textContent = (item && c > 0 && cpp > 0) ? ('= ' + faNum(Math.floor(c / cpp), 0) + ' پالت و ' + faNum(Math.round((c - Math.floor(c / cpp) * cpp) * 100) / 100, 0) + ' کارتن (هر پالت ' + faNum(cpp, 0) + ' کارتن)') : ''; }

        // --- متراژ همین ردیف (v5.9.7) ---
        const unit = row.querySelector('.wb-unit') ? row.querySelector('.wb-unit').value : 'carton';
        const rawVal = parseFloat(toEnNum(row.querySelector('.wb-item-cartons').value)) || 0;
        let t;
        if (window.WaybillLines && typeof window.WaybillLines.lineTotals === 'function') {
          t = window.WaybillLines.lineTotals({
            cartons: rawVal,
            unit: unit,
            m2PerCarton: item ? item.m2PerCarton : 0,
            size: item ? item.size : ''
          });
        } else {
          // پشتیبان: همان محاسبه، بدون ماژول
          const rate = item ? (Number(item.m2PerCarton) || 0) : 0;
          if (rawVal > 0 && rate > 0) {
            const cartons = unit === 'm2' ? rawVal / rate
              : unit === 'sheet' ? ((rawVal * sheetM2(item && item.size)) / rate)
              : rawVal;
            t = { ok: true, cartons: +cartons.toFixed(4), m2: +(cartons * rate).toFixed(4), rate: rate, reason: '' };
          } else {
            t = { ok: false, cartons: 0, m2: 0, rate: rate, reason: rawVal > 0 ? 'no-rate' : 'empty' };
          }
        }
        const info = row.querySelector('.wb-line-info');
        if (info) info.innerHTML = wbLineInfoHtml_(t, item, row);
        if (rawVal > 0) {
          lineCount++;
          if (!t.ok) skippedLines++;
        }

        if (item && c > 0) {
          totalCartons += c;
          totalM2 += c * (item.m2PerCarton || 0);
          totalWgt += c * (item.weightPerCarton || 0);
          totalVal += c * (item.m2PerCarton || 0) * (item.valuePerM2 || 0);
        }
      });
      // اگر ردیفی حساب نشده، جمع «کامل نیست» و کاربر باید بداند چرا.
      // قبلاً جمع بی‌صدا کوچک‌تر می‌شد و کسی نمی‌فهمید.
      const warnNote = skippedLines > 0
        ? '<div class="wb-sum-warn" role="alert">⚠️ ' + faNum(skippedLines, 0) + ' ردیف بی‌متراژ در جمع نیامد — جمع زیر کامل نیست. برای آن کالا «متراژ هر کارتن» را در انبار ثبت کنید.</div>'
        : '';
      document.getElementById('wbTotals').innerHTML =
        '<div class="stat"><div class="val">' + faNum(totalCartons, 0) + '</div><div class="lbl">کارتن</div></div>' +
        '<div class="stat"><div class="val">' + faNum(totalM2) + '</div><div class="lbl">متر مربع' + (skippedLines > 0 ? ' (ناقص)' : '') + '</div></div>' +
        '<div class="stat"><div class="val">' + faNum(totalWgt) + '</div><div class="lbl">کیلوگرم</div></div>' +
        '<div class="stat"><div class="val">' + faNum(totalVal) + '</div><div class="lbl">ارزش تقریبی (جمع)</div></div>' +
        (lineCount > 1 ? '<div class="stat" style="grid-column:1/-1"><div class="lbl">' + faNum(lineCount, 0) + ' ردیف کالا</div></div>' : '') +
        warnNote;
    }

    function waybillReturnTotals_(sale) {
      const totals = new Map();
      const seen = new Set();
      const add = (id, cartons) => {
        if (!id) return;
        totals.set(id, (totals.get(id) || 0) + (Number(cartons) || 0));
      };
      (state.waybills || []).filter(r => r.kind === 'return' && r.returnOf === sale.id).forEach(ret => {
        if (ret.id && seen.has(ret.id)) return;
        if (ret.id) seen.add(ret.id);
        (ret.items || []).forEach(line => add(line.itemId, line.cartons));
      });
      const soldIds = new Set((sale.items || []).map(line => line.itemId));
      (state.returns || []).filter(r => String(r.refNo) === String(sale.no)).forEach(ret => {
        if (ret.id && seen.has(ret.id)) return;
        if (ret.id) seen.add(ret.id);
        let itemId = ret.itemId;
        if (!soldIds.has(itemId)) {
          const candidates = (sale.items || []).map(line => state.items.find(item => item.id === line.itemId)).filter(item => item &&
            String(item.code) === String(ret.code) && (!ret.size || String(item.size || '') === String(ret.size)) && (!ret.name || String(item.name || '') === String(ret.name)));
          const unique = [...new Set(candidates.map(item => item.id))];
          itemId = unique.length === 1 ? unique[0] : null;
        }
        add(itemId, ret.cartons);
      });
      return totals;
    }

    function waybillHasReturns_(sale) {
      return (state.waybills || []).some(r => r.kind === 'return' && r.returnOf === sale.id) ||
        (state.returns || []).some(r => String(r.refNo) === String(sale.no));
    }

    function saveWaybill() {
      const no = document.getElementById('wbNo').value.trim();
      const customer = document.getElementById('wbCustomer').value.trim();
      if (!no) { toast('شماره حواله الزامی است'); return; }
      if (!customer) { toast('نام مشتری الزامی است'); return; }
      if (state.waybills.some(w => w.no === no)) { toast('شماره حواله تکراری است'); return; }

      try { syncCells(); } catch (e) {}
      const lines = [];
      let invalidLine = false;
      let locationError = '';
      document.querySelectorAll('#wbItems .item-row').forEach(row => {
        const raw = String(row.querySelector('.wb-item-cartons')?.value || '').trim();
        if (!raw) return;
        const qty = parseFloat(toEnNum(raw));
        if (!Number.isFinite(qty) || qty < 0) { invalidLine = true; return; }
        if (qty === 0) return;
        const id = itemIdFromLabel(row.querySelector('.wb-item-select').value);
        const c = lineCartons(row);
        const item = state.items.find(i => i.id === id);
        if (!item || item.archived || !(c > 0) || !Number.isFinite(c) || !(Number(item.m2PerCarton) > 0)) { invalidLine = true; return; }
        const rate = Number(item.m2PerCarton) || 0;
        syncWbRowLocation_(row, item);
        const locOptions = wbLocationOptions_(item);
        const locAvailable = locOptions.filter(o => o.available);
        let location = wbCanonicalLocation_(row.querySelector('.wb-item-location')?.value || '');
        if (!location && locAvailable.length === 1) location = locAvailable[0].code;
        if (!location && locAvailable.length > 1 && !locationError) {
          locationError = 'جایگاه «' + item.name + '» را انتخاب کنید؛ در چند جایگاه موجود است: ' +
            locAvailable.map(o => o.code).join('، ');
        }
        if (location && locOptions.length && !locOptions.some(o => o.code === location) && !locationError) {
          locationError = 'جایگاه «' + location + '» برای «' + item.name + '» در موجودی نیست';
        }
        lines.push({
          itemId: id,
          cartons: c,
          loaded: 0,
          location,
          // نرخ تبدیل همین لحظه ذخیره می‌شود تا ابطال/ویرایش بعدی با عدد درست برگردد
          m2PerCarton: rate,
          value: c * rate * (item.valuePerM2 || 0)
        });
      });
      if (invalidLine) { toast('تعداد، کالا یا متراژ هر کارتن معتبر نیست؛ هیچ حواله‌ای ثبت نشد'); return; }
      if (locationError) { toast(locationError + '؛ هیچ حواله‌ای ثبت نشد'); return; }
      if (!lines.length) { toast('حداقل یک کالا اضافه کنید'); return; }

      // اعتبارسنجی تجمیعی: همه‌ی سطرهای یک کالا با هم سنجیده می‌شوند، نه سطر به سطر
      let blocked = null;
      lines.reduce((acc, l) => {
        acc.set(l.itemId, +(acc.get(l.itemId) || 0) + l.cartons * l.m2PerCarton);
        return acc;
      }, new Map()).forEach((neededM2, itemId) => {
        if (blocked) return;
        const item = state.items.find(i => i.id === itemId);
        const stock = Number(item && item.stockM2) || 0;
        if (neededM2 > stock + ITEM_STOCK_ZERO_EPSILON) blocked = { item, neededM2, stock };
      });
      if (blocked) {
        toast('موجودی کافی نیست برای: ' + (blocked.item ? blocked.item.name : '') + ' (نیاز: ' + faNum(blocked.neededM2) + '، موجود: ' + faNum(blocked.stock) + ')');
        return;
      }
      // موجودی همان جایگاه انتخابی هم باید کافی باشد، نه فقط موجودی کل.
      let cellBlocked = null;
      lines.reduce((acc, l) => {
        if (l.location) acc.set(l.itemId + '|' + l.location,
          (acc.get(l.itemId + '|' + l.location) || 0) + l.cartons * l.m2PerCarton);
        return acc;
      }, new Map()).forEach((neededM2, key) => {
        if (cellBlocked) return;
        const [itemId, location] = key.split('|');
        const item = state.items.find(i => i.id === itemId);
        const option = wbLocationOptions_(item).find(o => o.code === location);
        if (option && option.m2 != null && neededM2 > option.m2 + ITEM_STOCK_ZERO_EPSILON) {
          cellBlocked = { item, location, neededM2, stock: option.m2 };
        }
      });
      if (cellBlocked) {
        toast('موجودی «' + (cellBlocked.item ? cellBlocked.item.name : '') + '» در جایگاه ' +
          cellBlocked.location + ' کافی نیست (نیاز: ' + faNum(cellBlocked.neededM2) +
          '، موجود در این جایگاه: ' + faNum(cellBlocked.stock) + ')؛ جایگاه دیگری انتخاب کنید');
        return;
      }
      if (lines.some(l => !(l.m2PerCarton > 0))) {
        toast('متراژ هر کارتن برای بعضی کالاها خالی است؛ حواله ثبت می‌شود ولی موجودی متری آن‌ها کم نمی‌شود');
      }

      // deduct stock — بدون بریدن به صفر؛ اعتبارسنجی بالا کمبود را رد کرده است
      lines.forEach(l => {
        const item = state.items.find(i => i.id === l.itemId);
        if (item) {
          const amount = l.cartons * l.m2PerCarton;
          const next = (Number(item.stockM2) || 0) - amount;
          item.stockM2 = Math.abs(next) <= ITEM_STOCK_ZERO_EPSILON ? 0 : +next.toFixed(4);
          adjustCellStock_(item, l.location, -amount);
        }
      });

      const wb = {
        id: uid(),
        no,
        date: document.getElementById('wbDate').value || todayISO(),
        time: document.getElementById('wbTime')?.value || '',
        customer,
        phone: document.getElementById('wbPhone').value.trim(),
        city: document.getElementById('wbCity').value.trim(),
        colleague: document.getElementById('wbColleague').value.trim(),
        driverInfo: document.getElementById('wbDriver').value.trim(),
        driverName: (document.getElementById('wbDriverName')?.value || '').trim(),
        kind: document.getElementById('wbBreak')?.checked ? 'breakage' : 'sale',
        reason: (document.getElementById('wbReason')?.value || '').trim(),
        driverPhone: (document.getElementById('wbDriverPhone')?.value || '').trim(),
        items: lines,
        signatures: { customer: null, warehouse: null },
        createdAt: new Date().toISOString()
      };
      try {
        state.book = state.book || { drivers: {}, colleagues: {} };
        state.book.customers = state.book.customers || {};
        state.book.drivers = state.book.drivers || {};
        if (customer && wb.phone) state.book.customers[customer] = { phone: wb.phone, at: Date.now() };
        if (wb.driverName && wb.driverPhone) state.book.drivers[wb.driverName] = { phone: wb.driverPhone, at: Date.now() };
      } catch (e) {}
      state.waybills.unshift(wb);
      if (wb.colleague) localStorage.setItem('lastColleague', wb.colleague);
      saveStateWithAudit_({ type: wb.kind === 'breakage' ? 'breakage' : 'outbound', reason: wb.kind === 'breakage' ? (wb.reason || 'ثبت حواله شکستگی/ضایعات') : 'ثبت حواله خروجی', reference: wb.no + (wb.customer ? ' · ' + wb.customer : '') });
      { let kg = 0, cartons = 0; wb.items.forEach(l => { const it = state.items.find(i => i.id === l.itemId); if (it) { kg += l.cartons * (it.weightPerCarton || 0); cartons += l.cartons; } });
        toast('وزن کل: ' + faNum(kg) + ' کیلو · ماشین پیشنهادی: ' + vehicleFor(kg));
        sendToChannel({ type: 'waybill', no: wb.no, date: wb.date, customer: wb.customer, city: wb.city, colleague: wb.colleague, cartons: cartons, weightKg: kg, vehicle: vehicleFor(kg), driver: wb.driverInfo }); }
      // clear form
      document.getElementById('wbNo').value = '';
      document.getElementById('wbCustomer').value = '';
      document.getElementById('wbPhone').value = '';
      document.getElementById('wbCity').value = '';
      document.getElementById('wbColleague').value = '';
      document.getElementById('wbDriver').value = '';
      document.getElementById('wbItems').innerHTML = '';
      addWaybillItemRow();
      updateWbTotals();
      renderAll();
      toast('حواله ثبت شد؛ امضا را در مرحله بارگیری بگیرید');
    }

    function getWaybillTotals(wb) {
      let totalCartons = 0, totalLoaded = 0, totalM2 = 0, totalWgt = 0;
      wb.items.forEach(l => {
        const item = state.items.find(i => i.id === l.itemId) || {};
        totalCartons += l.cartons;
        totalLoaded += (l.loaded || 0);
        totalM2 += lineM2_(l, item);
        totalWgt += (Number(l.cartons) || 0) * (Number(item.weightPerCarton) || 0);
      });
      return { totalCartons, totalLoaded, remain: totalCartons - totalLoaded, totalM2, totalWgt };
    }

    function deleteWaybill(id) {
      const wb = (state.waybills || []).find(w => w.id === id);
      if (!wb) return false;
      const isReturn = wb.kind === 'return';
      if (!isReturn && waybillHasReturns_(wb)) {
        toast('این حواله برگشتی وابسته دارد؛ ابتدا برگشتی‌های مرتبط را حذف یا تعیین‌تکلیف کنید');
        return false;
      }
      if (!isReturn && ((wb.trips || []).length || (wb.items || []).some(line => (Number(line.loaded) || 0) > ITEM_STOCK_ZERO_EPSILON))) {
        toast('این حواله بارگیری یا سابقهٔ بارگیری دارد؛ برای جلوگیری از مغایرت، ابتدا بارگیری‌های وابسته را تعیین‌تکلیف کنید');
        return false;
      }
      const itemById = new Map((state.items || []).map(item => [item.id, item]));
      const quantitiesM2 = new Map();
      const quantitiesByLocation = new Map();
      for (const line of (wb.items || [])) {
        const item = itemById.get(line.itemId);
        if (!item || !(Number(line.m2PerCarton) > 0 || Number(item.m2PerCarton) > 0) || !(Number(line.cartons) >= 0)) {
          toast('حذف رد شد؛ یکی از کالاها یا مقادیر سند معتبر نیست');
          return false;
        }
        const amount = lineM2_(line, item);
        if (!Number.isFinite(amount)) { toast('حذف رد شد؛ متراژ سند معتبر نیست'); return false; }
        quantitiesM2.set(line.itemId, (quantitiesM2.get(line.itemId) || 0) + amount);
        const locKey = line.itemId + '|' + wbCanonicalLocation_(line.location || '');
        quantitiesByLocation.set(locKey, (quantitiesByLocation.get(locKey) || 0) + amount);
      }
      if (isReturn) {
        for (const [itemId, amount] of quantitiesM2) {
          const item = itemById.get(itemId);
          const current = Number(item.stockM2) || 0;
          if (current + ITEM_STOCK_ZERO_EPSILON < amount) {
            toast('حذف برگشتی ممکن نیست؛ موجودی فعلی «' + item.name + '» برای معکوس‌کردن آن کافی نیست. ابتدا خروج‌های بعدی را تعیین‌تکلیف کنید');
            return false;
          }
        }
      }
      if ((wb.items || []).some(l => !(Number(l.m2PerCarton) > 0)) && !confirm('هشدار: نرخ تاریخی بعضی ردیف‌ها ثبت نشده است. موجودی با نرخ فعلی کالا محاسبه می‌شود و ممکن است نادرست باشد. فقط پس از بررسی سند ادامه دهید.')) return false;
      if (!confirm(isReturn ? 'حذف رکورد برگشتی و کسر مقدار برگشتی از موجودی؟' : 'حذف حواله؟ متراژ به موجودی برمی‌گردد.')) return false;
      const revealed = [];
      quantitiesM2.forEach((amount, itemId) => {
        const item = itemById.get(itemId);
        const current = Number(item.stockM2) || 0;
        const next = current + (isReturn ? -amount : amount);
        item.stockM2 = Math.abs(next) <= ITEM_STOCK_ZERO_EPSILON ? 0 : +next.toFixed(4);
        if (!isReturn && revealIfStockBack_(item)) revealed.push(item.name || item.code || '');
      });
      quantitiesByLocation.forEach((amount, key) => {
        const sep = key.indexOf('|');
        const item = itemById.get(key.slice(0, sep));
        if (item) adjustCellStock_(item, key.slice(sep + 1), isReturn ? -amount : amount);
      });
      state.waybills = state.waybills.filter(w => w.id !== id);
      saveStateWithAudit_({ type: isReturn ? 'return-reversal' : 'waybill-cancel', reason: isReturn ? 'حذف برگشتی و معکوس‌کردن اثر آن' : 'حذف حواله و بازگشت موجودی', reference: wb.no });
      renderAll();
      toast((isReturn ? 'برگشتی حذف و اثر آن از موجودی کسر شد' : 'حواله حذف شد و موجودی برگشت') + (revealed.length ? ' — بازگشت کالا از بایگانی: ' + revealed.join('، ') : ''));
      return true;
    }

    function editWaybillLines(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb || wb.kind === 'return') return;
      if (waybillHasReturns_(wb) || (wb.trips || []).length || (wb.items || []).some(l => (Number(l.loaded) || 0) > ITEM_STOCK_ZERO_EPSILON)) { toast('ویرایش اقلام رد شد؛ حواله برگشتی یا بارگیری وابسته دارد'); return; }
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100005;display:flex;align-items:flex-end;justify-content:center';
      const rowsHtml = (wb.items || []).map((l, idx) => {
        const it = state.items.find(i => i.id === l.itemId) || {};
        const locOpts = wbLocationOptions_(it);
        const locHtml = '<select class="wl-loc" aria-label="جایگاه" style="width:118px;min-height:38px"><option value="">' +
          (locOpts.filter(o => o.available).length > 1 ? 'جایگاه؟' : 'جایگاه') + '</option>' +
          locOpts.map(o => '<option value="' + esc(o.code) + '"' +
            (wbCanonicalLocation_(l.location || '') === o.code ? ' selected' : '') + '>' +
            esc(o.code) + (o.m2 == null ? '' : ' (' + faNum(o.m2) + ' متر)') + '</option>').join('') + '</select>';
        return '<div class="wl" data-idx="' + idx + '" style="display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap"><input class="wl-item" list="wlItems" value="' + esc(it.code ? itemLabel(it) : '') + '" style="flex:2;min-width:150px" /><input class="wl-c" type="number" min="0" step="0.01" value="' + l.cartons + '" style="width:90px" />' + locHtml + '</div>';
      }).join('');
      const opts = state.items.map(i => '<option value="' + esc(itemLabel(i)) + '"></option>').join('');
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:90vh;overflow:auto;direction:rtl"><div style="font-weight:700;color:var(--brand-ink);font-size:16px">ویرایش کالاهای حواله ' + esc(wb.no) + '</div><div style="font-size:12px;color:var(--muted);margin:4px 0 8px">کالا یا تعداد را تغییر دهید. موجودی به‌صورت خودکار اصلاح می‌شود.</div>' + rowsHtml + '<button id="wlAdd" class="btn btn-outline" style="width:100%;margin-bottom:8px">+ افزودن ردیف کالا</button><datalist id="wlItems">' + opts + '</datalist><div style="display:flex;gap:8px;margin-top:10px"><button id="wlSave" class="btn btn-primary" style="flex:1">ذخیره</button><button id="wlCancel" class="btn btn-outline" style="flex:1">انصراف</button></div></div>';
      document.body.appendChild(ov);
      ov.querySelector('#wlCancel').onclick = () => ov.remove();
      ov.querySelector('#wlAdd').onclick = () => {
        const box = ov.querySelectorAll('.wl').length;
        const row = document.createElement('div');
        row.className = 'wl'; row.dataset.idx = String(box);
        row.style.cssText='display:flex;gap:6px;align-items:center;margin-bottom:6px';
        row.innerHTML = '<input class="wl-item" list="wlItems" placeholder="کد یا نام کالا" style="flex:2;min-width:150px" /><input class="wl-c" type="number" min="0" step="0.01" value="" placeholder="کارتن" style="width:90px" /><select class="wl-loc" aria-label="جایگاه" style="width:118px;min-height:38px"><option value="">جایگاه</option></select>';
        ov.querySelector('#wlAdd').parentElement.insertBefore(row, ov.querySelector('#wlAdd'));
        row.querySelector('.wl-item').focus();
      };
      ov.addEventListener('input', e => {
        if (!e.target.classList || !e.target.classList.contains('wl-item')) return;
        const row = e.target.closest('.wl');
        const select = row && row.querySelector('.wl-loc');
        if (!select) return;
        const it = state.items.find(i => i.id === itemIdFromLabel(e.target.value));
        const opts = wbLocationOptions_(it);
        const available = opts.filter(o => o.available);
        select.innerHTML = '<option value="">' + (available.length > 1 ? 'جایگاه؟' : 'جایگاه') + '</option>' +
          opts.map(o => '<option value="' + esc(o.code) + '">' + esc(o.code) +
            (o.m2 == null ? '' : ' (' + faNum(o.m2) + ' متر)') + '</option>').join('');
        if (available.length === 1) select.value = available[0].code;
      });
      ov.querySelector('#wlSave').onclick = () => {
        if (waybillHasReturns_(wb) || (wb.trips || []).length || (wb.items || []).some(l => (Number(l.loaded) || 0) > ITEM_STOCK_ZERO_EPSILON)) { toast('ویرایش رد شد؛ حواله دارای برگشتی یا بارگیری است'); return; }
        try { syncCells(); } catch (e) {}
        const newLines = []; let invalidLine = false; let archivedLine = false; let locationError = '';
        const prevLoaded = {};
        (wb.items || []).forEach(l => { prevLoaded[l.itemId] = (prevLoaded[l.itemId] || 0) + (Number(l.loaded) || 0); });
        ov.querySelectorAll('.wl').forEach(row => {
          const id2 = itemIdFromLabel(row.querySelector('.wl-item').value);
          const raw = String(row.querySelector('.wl-c').value || '').trim();
          if (!raw) return;
          const c = parseFloat(toEnNum(raw));
          if (!Number.isFinite(c) || c < 0) { invalidLine = true; return; }
          if (c === 0) return;
          const selected = state.items.find(i => i.id === id2);
          if (!selected || !(Number(selected.m2PerCarton) > 0)) { invalidLine = true; return; }
          // کالای بایگانی‌شده را نمی‌توان به حواله اضافه کرد (موجودی‌اش در
          // فهرست انبار دیده نمی‌شود و ردیابی آن ممکن نیست)
          if (selected.archived) { archivedLine = true; return; }
          if (id2 && c > 0) {
            const keep = Math.min(c, prevLoaded[id2] || 0);
            prevLoaded[id2] = Math.max(0, (prevLoaded[id2] || 0) - keep);
            const it2 = state.items.find(i => i.id === id2) || selected;
            const m2PerCarton = Number(it2.m2PerCarton) || 0;
            const valuePerM2 = Number(it2.valuePerM2) || 0;
            // اندازه و ارزش واحد همان لحظه‌ی ثبت حفظ می‌شود (سند نباید بعد از
            // تغییر کالا بی‌صدا عوض شود) و ارزش ردیف واقعاً حساب می‌شود.
            const locOptions = wbLocationOptions_(it2);
            const locAvailable = locOptions.filter(o => o.available);
            let location = wbCanonicalLocation_(row.querySelector('.wl-loc')?.value || '');
            // جایگاه ردیف قبلیِ همان کالا حفظ می‌شود؛ یک جایگاه موجود خودش می‌نشیند.
            if (!location) {
              const oldLine = (wb.items || []).find(l => l.itemId === id2 && l.location);
              if (oldLine) location = wbCanonicalLocation_(oldLine.location);
            }
            if (!location && locAvailable.length === 1) location = locAvailable[0].code;
            if (!location && locAvailable.length > 1 && !locationError) {
              locationError = 'جایگاه «' + it2.name + '» را انتخاب کنید؛ در چند جایگاه موجود است: ' +
                locAvailable.map(o => o.code).join('، ');
            }
            newLines.push({
              itemId: id2,
              cartons: c,
              loaded: keep,
              location,
              m2PerCarton: m2PerCarton,
              m2: +(c * m2PerCarton).toFixed(4),
              size: it2.size || '',
              valuePerM2: valuePerM2,
              value: Math.round(c * m2PerCarton * valuePerM2 * 100) / 100
            });
          }
        });
        if (locationError) { toast(locationError + '؛ ویرایش انجام نشد'); return; }
        if (archivedLine) { toast('کالای بایگانی‌شده را نمی‌توان به حواله اضافه کرد؛ اول آن را از بایگانی خارج کنید'); return; }
        if (invalidLine) { toast('تعداد یا کالای یکی از ردیف‌ها یا متراژ کارتن معتبر نیست؛ ویرایش انجام نشد'); return; }
        if (!newLines.length) { toast('حداقل یک کالا با تعداد لازم است'); return; }

        if ((wb.items || []).some(l => !(Number(l.m2PerCarton) > 0)) && !confirm('هشدار: نرخ تاریخی بعضی ردیف‌ها ثبت نشده است. بازگردانی با نرخ فعلی کالا محاسبه می‌شود و ممکن است نادرست باشد. فقط پس از بررسی سند ادامه دهید.')) return;

        // اعتبارسنجی موجودی پیش از هر تغییری.
        // پایه = موجودی فعلی + متری که با برگشتِ ردیف‌های قبلی همین حواله آزاد می‌شود.
        // بدون این بررسی، ویرایش حواله می‌توانست موجودی را منفی کند
        // (برگشت اول انجام می‌شد و بعد کسرِ بزرگ‌تر از موجودی اعمال می‌شد).
        const baseStock = {};
        state.items.forEach(it => { baseStock[it.id] = Number(it.stockM2) || 0; });
        (wb.items || []).forEach(l => {
          if (baseStock[l.itemId] != null) baseStock[l.itemId] += lineM2_(l, state.items.find(i => i.id === l.itemId));
        });
        const needM2 = {};
        newLines.forEach(l => { needM2[l.itemId] = (needM2[l.itemId] || 0) + l.cartons * l.m2PerCarton; });
        const shortIds = Object.keys(needM2).filter(id => needM2[id] > baseStock[id] + 0.001);
        if (shortIds.length) {
          const it0 = state.items.find(i => i.id === shortIds[0]);
          toast('موجودی کافی نیست برای: ' + (it0 ? it0.name : '') + ' (نیاز: ' + faNum(needM2[shortIds[0]]) + '، موجود: ' + faNum(baseStock[shortIds[0]] || 0) + ')');
          return; // کادر باز می‌ماند و هیچ تغییری اعمال نمی‌شود
        }

        const baseCell = {};
        state.items.forEach(it => {
          wbLocationOptions_(it).forEach(o => {
            if (o.m2 != null) baseCell[it.id + '|' + o.code] = o.m2;
          });
        });
        (wb.items || []).forEach(l => {
          const it = state.items.find(i => i.id === l.itemId);
          const key = l.itemId + '|' + wbCanonicalLocation_(l.location || '');
          if (baseCell[key] != null) baseCell[key] += lineM2_(l, it);
        });
        const needCell = {};
        newLines.forEach(l => {
          if (!l.location) return;
          const key = l.itemId + '|' + l.location;
          needCell[key] = (needCell[key] || 0) + l.cartons * l.m2PerCarton;
        });
        const shortCell = Object.keys(needCell).find(key =>
          baseCell[key] != null && needCell[key] > baseCell[key] + 0.001);
        if (shortCell) {
          const [shortId, shortLoc] = shortCell.split('|');
          const it0 = state.items.find(i => i.id === shortId);
          toast('موجودی «' + (it0 ? it0.name : '') + '» در جایگاه ' + shortLoc +
            ' کافی نیست (نیاز: ' + faNum(needCell[shortCell]) + '، موجود در این جایگاه: ' +
            faNum(baseCell[shortCell]) + ')؛ ویرایش انجام نشد');
          return;
        }

        (wb.items || []).forEach(l => {
          const it = state.items.find(i => i.id === l.itemId);
          if (!it) return;
          const amount = lineM2_(l, it);
          it.stockM2 = +((Number(it.stockM2) || 0) + amount).toFixed(4);
          adjustCellStock_(it, l.location, amount);
        });
        newLines.forEach(l => {
          const it = state.items.find(i => i.id === l.itemId);
          if (!it) return;
          // ارزش با نرخ همین ردیف محاسبه می‌شود، نه نرخ فعلی کالا
          const rate = Number(l.valuePerM2 != null ? l.valuePerM2 : (it.valuePerM2 || 0)) || 0;
          l.value = Math.round(l.cartons * l.m2PerCarton * rate * 100) / 100;
          const amount = l.cartons * l.m2PerCarton;
          it.stockM2 = +((Number(it.stockM2) || 0) - amount).toFixed(4);
          adjustCellStock_(it, l.location, -amount);
        });
        const revealedEdit = [];
        newLines.forEach(l => { const it = state.items.find(i => i.id === l.itemId); if (it && revealIfStockBack_(it)) revealedEdit.push(it.name || it.code || ''); });
        wb.items = newLines; saveStateWithAudit_({ type: 'waybill-edit', reason: 'ویرایش اقلام حواله', reference: wb.no }); ov.remove(); renderAll();
        toast('کالاهای حواله به‌روز شد' + (revealedEdit.length ? ' — از بایگانی به فهرست برگشت: ' + revealedEdit.join('، ') : ''));
      };
    }

    function openWaybillView(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100003;display:flex;align-items:flex-end;justify-content:center';
      const lines = (wb.items || []).map(l => { const it = state.items.find(i => i.id === l.itemId) || {}; const rate = Number(l.m2PerCarton) || Number(it.m2PerCarton) || 0; const cpp = Number(it.cartonsPerPallet) || 0; return '<div style="padding:6px 0;border-bottom:1px solid var(--surface)">' + esc(it.code || '') + ' · ' + esc(it.name || '') + ' · ' + esc(it.size || '') + ' — ' + fmtC(l.cartons) + ' کارتن' + (rate > 0 ? ' · هر کارتن ' + faNum(rate) + ' متر · جمع ' + faNum(l.cartons * rate) + ' متر' : '') + (cpp > 0 ? ' · هر پالت ' + faNum(cpp, 0) + ' کارتن' : '') + (l.location ? ' · جایگاه ' + esc(l.location) : '') + '</div>'; }).join('');
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:90vh;overflow:auto;direction:rtl">' +
        '<div style="font-weight:700;color:var(--brand-ink);font-size:16px;margin-bottom:8px">حواله ' + esc(wb.no) + '</div>' +
        '<div style="font-size:13px;line-height:1.9">تاریخ: ' + dateTextOf(wb.date) + (wb.time ? ' · ساعت ' + esc(wb.time) : '') + '<br>مشتری: <b>' + esc(wb.customer || '') + '</b> · ' + esc(wb.phone || '') + '<br>شهر: ' + esc(wb.city || '-') + ' · همکار: ' + esc(wb.colleague || '-') + '<br>راننده: ' + esc(wb.driverInfo || '-') + '</div>' +
        '<div style="margin-top:10px">' + lines + '</div>' +
        '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button id="wvEdit" class="btn btn-outline" style="flex:1">ویرایش</button><button id="wvPrint" class="btn btn-primary" style="flex:1">چاپ / PDF</button><button id="wvClose" class="btn btn-outline" style="flex:1">بستن</button></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
      ov.querySelector('#wvClose').onclick = () => ov.remove();
      ov.querySelector('#wvPrint').onclick = () => { ov.remove(); printReceipt(id); };
      ov.querySelector('#wvEdit').onclick = () => { ov.remove(); editWaybillInfo(id); };
      const dupBtn = document.createElement('button'); dupBtn.className = 'btn btn-outline'; dupBtn.style.flex = '1'; dupBtn.textContent = 'حواله تکراری'; dupBtn.onclick = () => { ov.remove(); duplicateWaybill(id); }; ov.querySelector('#wvClose').parentElement.insertBefore(dupBtn, ov.querySelector('#wvClose'));
      const wl = document.createElement('button'); wl.className = 'btn btn-outline'; wl.style.flex = '1'; wl.textContent = 'ویرایش کالاها'; wl.onclick = () => { ov.remove(); editWaybillLines(id); }; ov.querySelector('#wvClose').parentElement.insertBefore(wl, ov.querySelector('#wvClose'));
    }

    // اولین شماره‌ی آزاد «WB-x-Rn» را پیدا می‌کند؛ هر دو دفتر برگشتی لحاظ می‌شوند.
    function nextReturnNo_(baseNo, list) {
      const base = String(baseNo || '');
      const taken = new Set();
      ((list || state.waybills) || []).forEach(w => {
        const no = String(w.no || '');
        if (no.indexOf(base + '-R') === 0) taken.add(no);
      });
      let n = 1;
      while (taken.has(base + '-R' + n)) n++;
      return base + '-R' + n;
    }
    window.nextReturnNo_ = nextReturnNo_;

    function openReturn(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb || (wb.kind || 'sale') !== 'sale') { toast('برگشتی فقط برای حوالهٔ فروش قابل ثبت است'); return; }
      const soldByItem = new Map();
      (wb.items || []).forEach(line => soldByItem.set(line.itemId, (soldByItem.get(line.itemId) || 0) + (Number(line.cartons) || 0)));
      const returnedByItem = waybillReturnTotals_(wb);
      const returnRows = Array.from(soldByItem.entries()).map(([itemId, soldCartons]) => {
        const item = state.items.find(i => i.id === itemId) || {};
        return { itemId, soldCartons, available: Math.max(0, soldCartons - (returnedByItem.get(itemId) || 0)), item };
      });
      const lines = returnRows.map(row => '<div style="display:flex;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--surface)"><div style="flex:1">' + esc(row.item.code || '') + ' · ' + esc(row.item.name || '') + ' · ' + esc(row.item.size || '') + ' (فروش: ' + faNum(row.soldCartons, 2) + '، ماندهٔ قابل برگشت: ' + faNum(row.available, 2) + ' کارتن)</div><input type="number" min="0" max="' + row.available + '" step="0.01" data-item-id="' + esc(row.itemId) + '" value="0" style="width:90px" /></div>').join('');
      const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100004;display:flex;align-items:flex-end;justify-content:center';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));color:var(--text);border-radius:18px 18px 0 0;backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:90vh;overflow:auto;direction:rtl"><div style="font-weight:700;color:var(--brand-ink);font-size:16px">برگشتی از حواله ' + esc(wb.no) + '</div><div style="font-size:12px;color:var(--muted);margin:4px 0 8px">مجموع برگشتی قبلی در هر دو مسیر ثبت، از سقف مقدار فروخته‌شده کسر می‌شود.</div>' + lines + '<label style="margin-top:8px">دلیل برگشت</label><input id="rtReason" placeholder="مثلاً ترک، رنگ متفاوت" /><div style="display:flex;gap:8px;margin-top:12px"><button id="rtSave" class="btn btn-primary" style="flex:1">ثبت برگشتی</button><button id="rtCancel" class="btn btn-outline" style="flex:1">انصراف</button></div></div>';
      document.body.appendChild(ov); ov.querySelector('#rtCancel').onclick = () => ov.remove();
      ov.querySelector('#rtSave').onclick = () => {
        const reason = (ov.querySelector('#rtReason').value || '').trim(), requested = new Map(); let invalid = false;
        ov.querySelectorAll('input[data-item-id]').forEach(input => {
          const raw = String(input.value || '').trim(); if (!raw) return;
          const qty = parseFloat(toEnNum(raw));
          if (!Number.isFinite(qty) || qty < 0) { toast('تعداد برگشتی معتبر نیست'); invalid = true; return; }
          if (qty > 0) requested.set(input.dataset.itemId, (requested.get(input.dataset.itemId) || 0) + qty);
        });
        if (invalid) return;
        if (!requested.size) { toast('تعداد برگشتی را وارد کنید'); return; }
        const freshTotals = waybillReturnTotals_(wb), sold = new Map();
        (wb.items || []).forEach(line => sold.set(line.itemId, (sold.get(line.itemId) || 0) + (Number(line.cartons) || 0)));
        const itemById = new Map((state.items || []).map(item => [item.id, item])), items = [], stockDelta = new Map();
        for (const [itemId, cartons] of requested) {
          const item = itemById.get(itemId), remaining = (sold.get(itemId) || 0) - (freshTotals.get(itemId) || 0);
          if (!item || !(Number(item.m2PerCarton) > 0)) { toast('کالای برگشتی معتبر نیست یا متراژ کارتن آن ثبت نشده'); return; }
          if (cartons > remaining + ITEM_STOCK_ZERO_EPSILON) { toast('برگشتی از مقدار فروش باقی‌مانده بیشتر است: ' + item.name + ' (قابل برگشت: ' + faNum(Math.max(0, remaining), 2) + ')'); return; }
          const m2 = cartons * Number(item.m2PerCarton);
          if (!Number.isFinite(m2) || m2 < 0) { toast('متراژ برگشتی معتبر نیست'); return; }
          const soldLine = (wb.items || []).find(l => l.itemId === itemId && l.location);
          const location = soldLine ? wbCanonicalLocation_(soldLine.location) : '';
          stockDelta.set(itemId + '|' + location, (stockDelta.get(itemId + '|' + location) || 0) + m2);
          items.push({ itemId, cartons: +cartons.toFixed(4), loaded: 0, location, m2PerCarton: Number(item.m2PerCarton), value: 0 });
        }
        // شماره‌ی یکتا: شمارش تعداد برگشتی‌های موجود کافی نبود؛ اگر برگشتی قبلی
        // حذف می‌شد، شماره دوباره تکرار می‌شد و دو سند با یک شماره می‌ماند.
        const ret = { id: uid(), no: nextReturnNo_(wb.no), date: todayISO(), time: nowTime(), customer: wb.customer, phone: wb.phone, city: wb.city, colleague: wb.colleague, driverName: '', driverPhone: '', driverInfo: '', kind: 'return', returnOf: wb.id, reason, items, pickups: [], signCustomer: '', signatures: {} };
        stockDelta.forEach((m2, key) => {
          const sep = key.indexOf('|');
          const item = itemById.get(key.slice(0, sep));
          item.stockM2 = +((Number(item.stockM2) || 0) + m2).toFixed(4);
          adjustCellStock_(item, key.slice(sep + 1), m2);
          revealIfStockBack_(item);
        });
        state.waybills.unshift(ret); saveStateWithAudit_({ type: 'return', reason: reason || 'ثبت برگشتی از مشتری', reference: ret.no }); ov.remove(); renderAll(); toast('برگشتی ثبت شد و به موجودی برگشت');
      };
    }

    function duplicateWaybill(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      switchTab('newwaybill');
      document.getElementById('wbCustomer').value = wb.customer || '';
      document.getElementById('wbPhone').value = wb.phone || '';
      document.getElementById('wbCity').value = wb.city || '';
      document.getElementById('wbColleague').value = wb.colleague || '';
      document.getElementById('wbDriverName').value = wb.driverName || '';
      document.getElementById('wbDriverPhone').value = wb.driverPhone || '';
      document.getElementById('wbDriver').value = wb.driverInfo || '';
      document.getElementById('wbItems').innerHTML = '';
      (wb.items || []).forEach(l => addWaybillItemRow(l.itemId, l.cartons, l.location || ''));
      if (!(wb.items || []).length) addWaybillItemRow();
      updateWbTotals();
      toast('حواله تکراری آماده شد؛ شماره و تعداد را تنظیم و ثبت کنید');
    }

    // صفحه‌بندی فقط برای نمایش است؛ داده‌ها، چاپ و خروجی‌ها کامل باقی می‌مانند.
    let waybillPage_ = 0, waybillFilterKey_ = '';
    const waybillPageSize_ = 50;
    function waybillSearchText_(value) {
      return String(value || '').toLowerCase().replace(/[۰-۹٠-٩]/g, c =>
        String('۰۱۲۳۴۵۶۷۸۹'.includes(c) ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c) : '٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
        .replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
    }
    function changeWaybillPage_(delta) {
      waybillPage_ += delta;
      window.renderWaybills();
    }
    function renderWaybills() {
      const filter = document.getElementById('wbFilterColleague')?.value || '';
      const query = waybillSearchText_(document.getElementById('wbSearch')?.value);
      const key = JSON.stringify([filter, query]);
      if (key !== waybillFilterKey_) { waybillPage_ = 0; waybillFilterKey_ = key; }
      const list = state.waybills.filter(w => (!filter || w.colleague === filter) &&
        (!query || [w.no, w.customer, w.city, w.colleague, w.date].some(v => waybillSearchText_(v).includes(query))));
      const pages = Math.max(1, Math.ceil(list.length / waybillPageSize_));
      waybillPage_ = Math.max(0, Math.min(waybillPage_, pages - 1));
      const container = document.getElementById('waybillsList');
      if (!list.length) {
        container.innerHTML = '<div class="empty">' + (query || filter ? 'حواله‌ای مطابق جستجو پیدا نشد' : 'حواله‌ای ثبت نشده') + '</div>';
        return;
      }
      container.innerHTML = list.slice(waybillPage_ * waybillPageSize_, (waybillPage_ + 1) * waybillPageSize_).map(wb => {
        const t = getWaybillTotals(wb);
        const status = t.remain <= 0 ? '<span class="badge badge-done">تکمیل</span>' :
          t.totalLoaded > 0 ? '<span class="badge badge-pending">ناقص</span>' :
          '<span class="badge badge-ok">ثبت‌شده</span>';
        const typeBadge = wb.kind === 'return' ? '<span class="badge" style="background:var(--accent-bright);color:var(--surface)">برگشتی</span>' : wb.kind === 'breakage' ? '<span class="badge" style="background:var(--accent);color:var(--surface)">شکستگی</span>' : '<span class="badge" style="background:var(--success);color:var(--surface)">خروجی</span>';
        const signed = (wb.signatures?.customer || wb.signatures?.warehouse) ?
          '<span class="badge badge-done">امضا دارد</span>' : '<span class="badge badge-pending">بدون امضا</span>';
        return '<div class="card" style="padding:12px;margin-bottom:10px">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:6px">' +
          '<div><strong style="cursor:pointer;text-decoration:underline" onclick="openWaybillView(\'' + escJsAttr(wb.id) + '\')">#' + esc(wb.no) + '</strong> — ' + esc(wb.customer) +
          '<br><span style="font-size:12px;color:var(--muted)">' + faDate(wb.date) + ' | ' + esc(wb.city) +
          (wb.colleague ? ' | ' + esc(wb.colleague) : '') + '</span></div>' +
          '<div>' + typeBadge + ' ' + status + ' ' + signed + '</div></div>' +
          '<div style="font-size:12px;margin:8px 0">کارتن: ' + faNum(t.totalCartons, 0) +
          ' | بارگیری‌شده: ' + faNum(t.totalLoaded, 0) +
          ' | مانده: ' + faNum(t.remain, 0) +
          ' | وزن: ' + faNum(t.totalWgt) + ' کیلو</div>' +
          '<div class="row" style="margin-top:8px;gap:4px;align-items:center">' +
          '<button class="btn btn-outline btn-sm" onclick="printReceipt(\'' + escJsAttr(wb.id) + '\')">چاپ رسید</button>' +
          '<button class="btn btn-outline btn-sm" onclick="editWaybillInfo(\'' + escJsAttr(wb.id) + '\')">ویرایش</button>' +
          '<button class="btn btn-outline btn-sm" onclick="openSigModal(\'' + escJsAttr(wb.id) + '\')">امضا</button>' +
          '<button class="btn btn-outline btn-sm cm-btn" onclick="if(window.openCustMsg_)window.openCustMsg_(\'' + escJsAttr(wb.id) + '\')">💬 پیام مشتری</button>' +
          '<details class="wb-more"><summary>سایر گزینه‌ها ▾</summary><div class="wb-more-body">' +
          (wb.kind !== 'return' ? '<button class="btn btn-outline btn-sm" onclick="openReturn(\'' + escJsAttr(wb.id) + '\')">برگشتی</button>' : '') +
          '<button class="btn btn-outline btn-sm" onclick="shareWaybillPDF(\'' + escJsAttr(wb.id) + '\')">PDF</button>' +
          '<button class="btn btn-outline btn-sm" onclick="exportWaybillExcel(\'' + escJsAttr(wb.id) + '\')">اکسل</button>' +
          '<button class="btn btn-danger btn-sm" onclick="deleteWaybill(\'' + escJsAttr(wb.id) + '\')">حذف</button>' +
          '</div></details>' +
          '</div></div>';
      }).join('') + (pages > 1 ? '<div class="row" style="justify-content:center;align-items:center;gap:8px;margin:12px 0" aria-label="صفحه‌های حواله">' +
        '<button class="btn btn-outline btn-sm" onclick="changeWaybillPage_(-1)"' + (waybillPage_ === 0 ? ' disabled' : '') + '>صفحه قبل</button>' +
        '<span aria-live="polite">صفحه ' + faNum(waybillPage_ + 1, 0) + ' از ' + faNum(pages, 0) + ' · ' + faNum(list.length, 0) + ' حواله</span>' +
        '<button class="btn btn-outline btn-sm" onclick="changeWaybillPage_(1)"' + (waybillPage_ === pages - 1 ? ' disabled' : '') + '>صفحه بعد</button></div>' : '');
    }

// ==================== LOADING ====================
    function renderLoading() {
      const list = state.waybills.filter(w => getWaybillTotals(w).remain > 0);
      const container = document.getElementById('loadingList');
      if (!list.length) {
        container.innerHTML = '<div class="empty">حواله مانده‌داری وجود ندارد</div>';
        return;
      }
      container.innerHTML = list.map(wb => {
        const t = getWaybillTotals(wb);
        return '<div class="card" style="padding:12px;margin-bottom:8px">' +
          '<strong>#' + esc(wb.no) + '</strong> — ' + esc(wb.customer) +
          '<br><span style="font-size:12px">مانده: ' + faNum(t.remain, 0) + ' کارتن از ' + faNum(t.totalCartons, 0) + '</span>' +
          '<br><button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="openLoadModal(\'' + escJsAttr(wb.id) + '\')">ثبت بارگیری</button>' +
          '</div>';
      }).join('');
    }

    function openLoadModal(id) {
      if (typeof window.openTripModal === 'function') { window.openTripModal(id); return; }
      // جایگزین ساده وقتی فرم مرحله‌ای (addons.js) در دسترس نیست؛
      // قبلاً یک return اضافی این مسیر را به کد مرده تبدیل کرده بود و
      // تب بارگیری کاملاً از کار می‌افتاد.
      currentLoadWaybillId = id;
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      let html = '<p style="font-size:13px">حواله #' + esc(wb.no) + ' — ' + esc(wb.customer) + '</p>';
      wb.items.forEach((l, idx) => {
        const item = state.items.find(i => i.id === l.itemId) || {};
        const remain = l.cartons - (l.loaded || 0);
        if (remain <= 0) return;
        html += '<div style="margin-bottom:10px;padding:8px;background:var(--surface);border-radius:8px;color: var(--text)">' +
          '<div style="font-size:13px">' + esc(item.code) + ' | ' + esc(item.name) + ' | ' + esc(item.size) + '</div>' +
          '<div style="font-size:12px;color:var(--muted)">مانده: ' + faNum(remain, 0) + ' کارتن</div>' +
          '<label>بارگیری امروز</label>' +
          '<input type="number" class="load-input" data-idx="' + idx + '" min="0" max="' + remain + '" value="0" />' +
          '</div>';
      });
      document.getElementById('loadModalBody').innerHTML = html;
      document.getElementById('loadModal').classList.add('show');
    }

    function closeLoadModal() {
      document.getElementById('loadModal').classList.remove('show');
      currentLoadWaybillId = null;
    }

    function confirmLoading() {
      const wb = state.waybills.find(w => w.id === currentLoadWaybillId);
      if (!wb) return;
      document.querySelectorAll('.load-input').forEach(inp => {
        const idx = parseInt(inp.dataset.idx);
        const val = parseInt(inp.value) || 0;
        if (val > 0 && wb.items[idx]) {
          const remain = wb.items[idx].cartons - (wb.items[idx].loaded || 0);
          wb.items[idx].loaded = (wb.items[idx].loaded || 0) + Math.min(val, remain);
        }
      });
      saveState();
      closeLoadModal();
      renderAll();
      toast('بارگیری ثبت شد');
      // offer receipt
      if (confirm('رسید بارگیری چاپ شود؟')) {
        printReceipt(wb.id, true);
      }
    }

    // ==================== KARDEX ====================
    function newWaybillFor(col) {
      switchTab('newwaybill');
      document.getElementById('wbColleague').value = col;
      localStorage.setItem('lastColleague', col);
    }


    function toEnNum(s) {
      if (typeof Calc.toEnNum === 'function') return Calc.toEnNum(s);
      return String(s ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[,،٬]/g, '').trim();
    }
    function loadImportFile(input) {
      const f = input.files && input.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { document.getElementById('impText').value = String(r.result || ''); previewImport(); };
      r.readAsText(f, 'UTF-8');
    }
    // تجزیه یک سطر CSV با پشتیبانی از کوتیشن: ویرگول داخل "..." جزو مقدار است
    // و "" داخل کوتیشن، یک کوتیشن محسوب می‌شود. (سطرهای چندخطی پشتیبانی نمی‌شوند.)
    function splitCsvLine_(line, delim) {
      const cells = [];
      let cur = '', inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQ) {
          if (ch === '"') {
            if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
          } else cur += ch;
        } else if (ch === '"' && cur.trim() === '') {
          inQ = true; cur = '';
        } else if (ch === delim) {
          cells.push(cur); cur = '';
        } else cur += ch;
      }
      cells.push(cur);
      return cells;
    }
    function previewImport() {
      const text = document.getElementById('impText').value || '';
      const out = document.getElementById('impPreview');
      document.getElementById('impGo').style.display = 'none';
      window._impPlan = null;
      const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) { out.innerHTML = '<div class="muted">متن کافی نیست. سطر اول باید عنوان ستون‌ها باشد.</div>'; return; }
      const delim = lines[0].includes('\t') ? '\t' : ',';
      const head = splitCsvLine_(lines[0], delim).map(s => s.trim().toLowerCase());
      const need = ['no', 'customer', 'code', 'qty', 'unit'];
      const miss = need.filter(k => !head.includes(k));
      if (miss.length) { out.innerHTML = '<div style="color:var(--danger-ink)">ستون‌های لازم نیست: ' + miss.join('، ') + '</div>'; return; }
      const errors = [];
      const warnings = [];
      const groups = new Map();
      lines.slice(1).forEach((l, idx) => {
        const cells = splitCsvLine_(l, delim);
        while (cells.length > head.length && cells[cells.length - 1].trim() === '') cells.pop();
        if (cells.length !== head.length) {
          errors.push('سطر ' + (idx + 2) + ': تعداد ستون‌ها با عنوان‌ها نمی‌خواند (' + cells.length + ' به‌جای ' + head.length + ')؛ اگر نام مشتری یا توضیح ویرگول دارد، آن را داخل کوتیشن بگذارید');
          return;
        }
        const o = { line: idx + 2 };
        head.forEach((k, i) => o[k] = (cells[i] || '').trim());
        const key = toEnNum(o.no);
        if (!key) { errors.push('سطر ' + o.line + ': شماره حواله خالی است'); return; }
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(o);
      });
      const plan = [];
      const need2 = {};
      groups.forEach((rows, no) => {
        const first = rows[0];
        if (state.waybills.some(w => String(w.no) === no)) { errors.push('حواله ' + no + ' قبلاً ثبت شده'); return; }
        if (!first.customer) { errors.push('حواله ' + no + ': نام مشتری خالی است'); return; }
        const lines2 = [];
        let ok = true;
        rows.forEach(r => {
          const code = toEnNum(r.code);
          const it = state.items.find(i => String(i.code) === code);
          if (!it) { errors.push('حواله ' + no + ' سطر ' + r.line + ': کد ' + code + ' در موجودی نیست'); ok = false; return; }
          const qty = parseFloat(toEnNum(r.qty));
          if (!(qty > 0)) { errors.push('حواله ' + no + ' سطر ' + r.line + ': تعداد نامعتبر'); ok = false; return; }
          const unit = String(r.unit || '').trim();
          const isSheet = /برگ|sheet/i.test(unit);
          const isM2 = !isSheet && /متر|m2|m²|متراژ/i.test(unit);
          const isCarton = /کارتن|carton/i.test(unit);
          if (!isSheet && !isM2 && !isCarton) { errors.push('حواله ' + no + ' سطر ' + r.line + ': واحد باید کارتن، متراژ یا برگ باشد'); ok = false; return; }
          const m2in = isSheet ? qty * sheetM2(it.size) : (isM2 ? qty : 0);
          const cartons = (isSheet || isM2) ? (it.m2PerCarton > 0 ? +(m2in / it.m2PerCarton).toFixed(4) : 0) : Math.round(qty);
          if (cartons <= 0) { errors.push('حواله ' + no + ' سطر ' + r.line + ': تعداد کارتن صفر شد'); ok = false; return; }
          need2[it.id] = (need2[it.id] || 0) + cartons * (it.m2PerCarton || 0);
          lines2.push({ itemId: it.id, cartons, loaded: 0, value: cartons * (it.m2PerCarton || 0) * (it.valuePerM2 || 0) });
        });
        if (ok && lines2.length) {
          const dateRaw = toEnNum(first.date);
          const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateRaw);
          const dobj = dm ? new Date(Date.UTC(+dm[1], +dm[2] - 1, +dm[3])) : null;
          const dateOk = !!dobj && dobj.getUTCFullYear() === +dm[1] && dobj.getUTCMonth() === +dm[2] - 1 && dobj.getUTCDate() === +dm[3];
          if (!dateOk) {
            if (head.includes('date')) { errors.push('حواله ' + no + ': تاریخ معتبر نیست (' + (dateRaw || 'خالی') + ') در سطر ' + first.line); return; }
            warnings.push('ستون تاریخ در فایل نیست؛ حواله ' + no + ' با تاریخ امروز ثبت می‌شود');
          }
          const dateIso = dateOk ? dateRaw : todayISO();
          plan.push({ no, date: dateIso, time: toEnNum(first.time) || '', customer: first.customer, phone: toEnNum(first.phone) || first.phone || '', city: first.city || '', colleague: first.colleague || '', driverName: first.driver || '', driverPhone: toEnNum(first.driver_phone) || '', driverInfo: first.vehicle || '', lines: lines2 });
        }
      });
      Object.keys(need2).forEach(id => {
        const it = state.items.find(i => i.id === id);
        if (it && need2[id] > it.stockM2 + 1e-9) errors.push('موجودی ' + it.name + ' کافی نیست (لازم ' + need2[id].toFixed(2) + ' متر، موجود ' + it.stockM2 + ' متر)');
      });
      if (errors.length) { plan.length = 0; }
      window._impPlan = plan;
      let html = '';
      if (errors.length) html += '<div style="color:var(--danger-ink);font-size:12px;margin-bottom:6px">' + errors.map(esc).join('<br>') + '</div>';
      if (warnings.length) html += '<div style="color:var(--warn-ink);font-size:12px;margin-bottom:6px">' + warnings.map(esc).join('<br>') + '</div>';
      plan.forEach(p => {
        const tot = p.lines.reduce((s, l) => s + l.cartons, 0);
        html += '<div style="border:1px solid var(--surface);border-radius:8px;padding:8px;margin-bottom:6px"><b>حواله ' + esc(p.no) + '</b> · ' + esc(p.customer) + ' · ' + esc(p.city) + '<br>' + p.lines.length + ' ردیف · ' + faNum(tot, 0) + ' کارتن · ' + dateTextOf(p.date) + '</div>';
      });
      out.innerHTML = html || '<div class="muted">حواله‌ای برای ثبت پیدا نشد.</div>';
      document.getElementById('impGo').style.display = (!errors.length && plan.length) ? 'block' : 'none';
    }
    function commitImport() {
      const plan = window._impPlan || [];
      if (!Array.isArray(plan) || !plan.length) return false;
      if (!confirm(plan.length + ' حواله ثبت شود؟ موجودی کم می‌شود.')) return false;
      const itemById = new Map((state.items || []).map(item => [item.id, item])), requiredM2 = new Map(), numbers = new Set();
      for (const p of plan) {
        const no = String(p && p.no || '').trim();
        if (!no || numbers.has(no) || (state.waybills || []).some(w => String(w.no) === no)) { toast('ثبت واردسازی رد شد؛ شماره حواله خالی یا تکراری است: ' + no); return false; }
        numbers.add(no);
        if (!Array.isArray(p.lines) || !p.lines.length) { toast('ثبت واردسازی رد شد؛ حواله بدون ردیف است'); return false; }
        for (const line of p.lines) {
          const item = itemById.get(line.itemId), cartons = Number(line.cartons);
          if (!item || !(Number(item.m2PerCarton) > 0) || !Number.isFinite(cartons) || cartons <= 0 || item.archived) { toast('ثبت واردسازی رد شد؛ یکی از کالاها یا مقادیر نامعتبر است'); return false; }
          const m2 = cartons * Number(item.m2PerCarton);
          if (!Number.isFinite(m2) || m2 <= 0) { toast('ثبت واردسازی رد شد؛ متراژ یکی از ردیف‌ها نامعتبر است'); return false; }
          requiredM2.set(item.id, (requiredM2.get(item.id) || 0) + m2);
        }
      }
      for (const [itemId, amount] of requiredM2) {
        const item = itemById.get(itemId), available = Number(item.stockM2) || 0;
        if (amount > available + ITEM_STOCK_ZERO_EPSILON) { toast('ثبت واردسازی رد شد؛ موجودی «' + item.name + '» پس از پیش‌نمایش تغییر کرده یا کافی نیست (نیاز: ' + faNum(amount) + '، موجود: ' + faNum(available) + ')'); return false; }
      }
      const created = plan.map(p => ({ id: uid(), no: String(p.no).trim(), date: p.date, time: p.time, customer: p.customer, phone: p.phone, city: p.city, colleague: p.colleague, driverName: p.driverName, driverPhone: p.driverPhone, driverInfo: p.driverInfo, kind: 'sale', reason: '', items: p.lines.map(line => ({ ...line, m2PerCarton: Number(itemById.get(line.itemId).m2PerCarton) })), pickups: [], signCustomer: '', signatures: { customer: null } }));
      requiredM2.forEach((amount, itemId) => { const item = itemById.get(itemId); const next = (Number(item.stockM2) || 0) - amount; item.stockM2 = next <= ITEM_STOCK_ZERO_EPSILON ? 0 : +next.toFixed(4); });
      created.forEach(wb => state.waybills.unshift(wb));
      saveStateWithAudit_({ type: 'outbound', reason: 'ثبت حواله‌های خروجی از فایل', reference: created.map(p => p.no).join('، ') }); renderAll();
      window._impPlan = null; document.getElementById('impGo').style.display = 'none';
      document.getElementById('impPreview').innerHTML = '<div style="color:var(--ok-ink)">' + created.length + ' حواله ثبت شد.</div>';
      toast('حواله‌ها ثبت شدند'); return true;
    }

    function renderPick() {
      const q = (document.getElementById('pickSearch')?.value || '').trim().toLowerCase();
      const prev = new Set(window._pickSel || []);
      const rows = state.items.filter(i => !q || (String(i.code) + ' ' + i.name + ' ' + i.size).toLowerCase().includes(q)).map(i =>
        '<label style="display:flex;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--surface)"><input type="checkbox" class="pk" value="' + esc(i.id) + '" ' + (prev.has(i.id) ? 'checked' : '') + ' onchange="pickSync()" /> ' + esc(String(i.code)) + ' · ' + esc(i.name) + ' · ' + esc(i.size) + '</label>').join('');
      document.getElementById('pickList').innerHTML = rows || '<div class="muted">کالایی نیست</div>';
      pickSync();
    }
    function pickSync() { window._pickSel = [...document.querySelectorAll('.pk:checked')].map(x => x.value); }
    function pickAll(v) { document.querySelectorAll('.pk').forEach(x => x.checked = v); pickSync(); }
    function pickPrint() {
      pickSync();
      const ids = window._pickSel || [];
      if (!ids.length) { toast('حداقل یک کالا را علامت بزنید'); return; }
      const items = state.items.filter(i => ids.includes(i.id));
      const td = 'border:1px solid var(--surface-2);padding:6px;text-align:center';
      let tm = 0, tc = 0;
      const rows = items.map(i => { tm += i.stockM2 || 0; const c = i.m2PerCarton > 0 ? (i.stockM2 || 0) / i.m2PerCarton : 0; tc += c;
        return '<tr><td style="' + td + '">' + esc(String(i.code)) + '</td><td style="' + td + ';text-align:right">' + esc(i.name) + '</td><td style="' + td + '">' + esc(i.size) + '</td><td style="' + td + '">' + esc(gradeShow(i.grade)) + '</td>' +
          '<td style="' + td + ';font-weight:700">' + faNum(i.stockM2 || 0) + '</td><td style="' + td + '">' + fmtC(c) + '</td></tr>'; }).join('');
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      const html = '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--black-gloss);color:var(--warn-bg);padding:12px">' +
        receiptHeaderHtml('موجودی طرح‌های انتخابی', todayISO(), 'تاریخ', null, true) +
        '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:10px"><thead><tr><th style="' + th + '">کد</th><th style="' + th + '">نام طرح</th><th style="' + th + '">سایز</th><th style="' + th + '">گرید</th><th style="' + th + '">موجودی (متر)</th><th style="' + th + '">کارتن (تقریبی)</th></tr></thead>' +
        '<tbody>' + rows + '</tbody><tfoot><tr style="font-weight:700"><td colspan="4" style="' + td + '">جمع</td><td style="' + td + '">' + faNum(tm) + '</td><td style="' + td + '">' + fmtC(tc) + '</td></tr></tfoot></table>' + footLogoHtml() + '</div>';
      printHtmlNow(html);
    }
    // ===== پالایش تنظیمات ورودی (بازیابی فایل و دریافت از سرور) =====
    // فایل پشتیبان یا نسخه‌ی سرور می‌تواند تنظیماتی داشته باشد که در style/img
    // تزریق شود؛ رنگ‌ها فقط هگز، نام فونت بدون نویسه‌ی CSS، تصویر فقط
    // data:image یا https، و webhook هرگز خودکار پذیرفته نمی‌شود.
    function safeHexColor_(v, fallback) {
      const s = String(v == null ? '' : v).trim();
      return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s) ? s : (fallback == null ? '' : fallback);
    }
    function safeFontFamily_(v) {
      const s = String(v == null ? '' : v).trim();
      if (!s || s.length > 120) return '';
      if (/[;{}<>()[\]@\\]/.test(s) || /url\s*\(|expression|javascript:/i.test(s)) return '';
      return s;
    }
    function safeNumClamp_(v, def, min, max) {
      const n = Number(v);
      if (!Number.isFinite(n)) return def;
      return Math.min(max, Math.max(min, n));
    }
    function safeImageSrc_(v) {
      if (typeof v !== 'string') return '';
      const s = v.trim();
      if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(s)) return s.length <= 3000000 ? s : '';
      if (/^https:\/\/[^\s"'<>`]+$/i.test(s) && s.length <= 2048) return s;
      return '';
    }
    function sanitizeSettings_(st) {
      if (!st || typeof st !== 'object' || Array.isArray(st)) return st;
      ['letterBg','letterColor','appHeaderColor','sizeRowBg','sizeRowTx','noteColor','noteBg','dailyColor'].forEach(function (k) {
        if (st[k] !== undefined && st[k] !== '') st[k] = safeHexColor_(st[k]);
      });
      if (st.font && typeof st.font === 'object') {
        st.font.family = safeFontFamily_(st.font.family);
        if (st.font.color) st.font.color = safeHexColor_(st.font.color);
        if (st.font.size !== undefined) st.font.size = safeNumClamp_(st.font.size, 14, 8, 32);
      }
      if (st.tbl && typeof st.tbl === 'object') {
        st.tbl.family = safeFontFamily_(st.tbl.family);
        ['color','headColor','headBg'].forEach(function (k) { if (st.tbl[k]) st.tbl[k] = safeHexColor_(st.tbl[k]); });
        ['weight','headWeight'].forEach(function (k) {
          if (st.tbl[k] !== undefined && !/^(300|400|500|600|700|800|900|normal|bold)$/.test(String(st.tbl[k]))) delete st.tbl[k];
        });
        if (st.tbl.size !== undefined) st.tbl.size = safeNumClamp_(st.tbl.size, 11.5, 8, 24);
      }
      if (st.dStyle && typeof st.dStyle === 'object') {
        ['bandText','sizeBg','sizeText','headText'].forEach(function (k) { if (st.dStyle[k]) st.dStyle[k] = safeHexColor_(st.dStyle[k]); });
      }
      if (st.themeParts && typeof st.themeParts === 'object') {
        Object.keys(st.themeParts).forEach(function (k) {
          if (k === 'footSz') st.themeParts[k] = String(safeNumClamp_(st.themeParts[k], 12, 8, 24));
          else if (st.themeParts[k]) st.themeParts[k] = safeHexColor_(st.themeParts[k]);
        });
      }
      ['footLogo','logoData','prepSig','sigData','warehouseSig'].forEach(function (k) {
        if (st[k]) { const safe = safeImageSrc_(st[k]); if (safe) st[k] = safe; else delete st[k]; }
      });
      if (st.webhookUrl) delete st.webhookUrl;
      return st;
    }
    function footLogoHtml() {
      const footSrc = safeImageSrc_(state.settings.footLogo);
      if (!footSrc) return '';
      const op = Math.max(0.05, Math.min(0.6, (Number(state.settings.footOpacity) || 15) / 100));
      return '<div style="text-align:center;margin-top:26px"><img src="' + footSrc + '" style="width:' + safeNumClamp_(state.settings.footSize, 55, 5, 100) + '%;opacity:' + op + '" /></div>';
    }
    function saveFootLogo(input) {
      const f = input.files && input.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 420 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const px = data.data;
        for (let k = 0; k < px.length; k += 4) {
          const mn = Math.min(px[k], px[k + 1], px[k + 2]);
          px[k + 3] = Math.max(0, Math.min(255, (248 - mn) * 3.2));
        }
        ctx.putImageData(data, 0, 0);
        state.settings.footLogo = c.toDataURL('image/png');
        URL.revokeObjectURL(url); saveState(); input.value = ''; toast('لوگوی پایین صفحه ذخیره شد (پس‌زمینه سفید حذف شد)'); storageInfo();
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast('فایل خوانده نشد'); };
      img.src = url;
    }


    function clearImg(key) {
      if (!confirm('امضا/تصویر حذف شود؟')) return;
      delete state.settings[key];
      saveState(); toast('حذف شد');
    }
    function tblCss() {
      const t = state.settings.tbl || {};
      const fam = safeFontFamily_(t.family) || 'Vazirmatn, Tahoma, sans-serif';
      const size = safeNumClamp_(t.size, 11.5, 8, 24);
      const w = /^(300|400|500|600|700|800|900|normal|bold)$/.test(String(t.weight || '')) ? t.weight : '400';
      const col = safeHexColor_(t.color, 'var(--black-gloss)');
      const hw = /^(300|400|500|600|700|800|900|normal|bold)$/.test(String(t.headWeight || '')) ? t.headWeight : '700';
      const hc = safeHexColor_(t.headColor, 'var(--surface)');
      const hb = safeHexColor_(t.headBg, 'var(--accent-bright)');
      return '#receipt table td, #dailyTableWrap table td, #receipt table th, #dailyTableWrap table th { font-family: ' + fam + ' !important; font-size: ' + size + 'px !important; font-weight: ' + w + ' !important; color: ' + col + ' !important; }' +
        '#receipt table th, #dailyTableWrap table th, #receipt thead th, #dailyTableWrap thead th { font-weight: ' + hw + ' !important; color: ' + hc + ' !important; background-color: ' + hb + ' !important; }';
    }
    function applyFont() {
      const f = state.settings.font || {};
      let st = document.getElementById('userFontStyle');
      if (!st) { st = document.createElement('style'); st.id = 'userFontStyle'; document.head.appendChild(st); }
      const fam = safeFontFamily_(f.family) || 'Vazirmatn, Tahoma, sans-serif';
      const size = safeNumClamp_(f.size, 14, 8, 32);
      const col = safeHexColor_(f.color); // فقط وقتی کاربر رنگ را ذخیره کرده اعمال شود؛ وگرنه تم شب/روز رنگ متن را دارد
      st.textContent = 'body, input, select, textarea, button, label, td, th, div, span { font-family: ' + fam + ' !important;' + (col ? ' color: ' + col + ';' : '') + ' } body { font-size: ' + size + 'px; }';
      st.textContent += tblCss();
      st.textContent += '.lh, .lh > * { color: ' + safeHexColor_(state.settings.letterColor, 'var(--accent-bright)') + ' !important; }';
      st.textContent += ' @media print { #receipt, #receipt .bw, #receipt .bw * { --brand-ink:var(--accent) !important; --ok-ink:var(--success) !important; --danger-ink:var(--accent) !important; --warn-ink:var(--accent-bright) !important; --gold-ink:var(--accent-bright) !important; --muted:var(--muted) !important; --text:var(--muted) !important; --ink:var(--muted) !important; --ink-2:var(--muted) !important; --ink-3:var(--muted) !important; --paper:var(--surface) !important; --surface:var(--surface) !important; --text-2:var(--muted) !important; --card:var(--surface) !important; --bg:var(--surface) !important; --line:var(--surface-2) !important; }' +
        ' #receipt, #receipt .bw, #receipt .bw > div { background:var(--surface) !important; color:var(--muted) !important; }' +
        ' #receipt p, #receipt small, #receipt h1, #receipt h2, #receipt h3, #receipt h4, #receipt h5, #receipt strong,' +
        ' #receipt label, #receipt legend, #receipt .muted, #receipt .empty, #receipt .hint, #receipt .meta, #receipt .lbl,' +
        ' #receipt .section-title, #receipt .card-title { color: inherit !important; } }';
      st.textContent += '.dband span, .dband div { color: inherit !important; }';
      st.textContent += '#sigModal { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; border-radius: 0 !important; overflow: auto !important; background: var(--surface) !important; padding: 12px !important; z-index: 100000 !important; } #sigModal .sig-box { height: 48vh !important; }';
      st.textContent += '.header-title, .header-title * { color: ' + safeHexColor_(state.settings.appHeaderColor, 'var(--surface)') + ' !important; }';
      st.textContent += '.dband, .dband * { color: ' + safeHexColor_((state.settings.dStyle||{}).bandText, 'var(--surface)') + ' !important; } .dsize, .dsize td { background-color: ' + safeHexColor_((state.settings.dStyle||{}).sizeBg, 'var(--danger-bg)') + ' !important; color: ' + safeHexColor_((state.settings.dStyle||{}).sizeText, 'var(--accent)') + ' !important; } .dhead th, .dhead td { color: ' + safeHexColor_((state.settings.dStyle||{}).headText, 'var(--surface)') + ' !important; }';
    }
    function saveFontSettings() {
      state.settings.font = {
        family: document.getElementById('setFontFamily')?.value || 'Vazirmatn, Tahoma, sans-serif',
        size: Number(document.getElementById('setFontSize')?.value) || 14,
        color: document.getElementById('setFontColorAuto')?.checked ? '' : (document.getElementById('setFontColor')?.value || '')
      };
      state.settings.tbl = { family: document.getElementById('setTblFam')?.value || 'Vazirmatn, Tahoma, sans-serif', size: Number(document.getElementById('setTblSize')?.value) || 11.5, weight: document.getElementById('setTblWeight')?.value || '400', color: document.getElementById('setTblColor')?.value || 'var(--black-gloss)', headWeight: document.getElementById('setTblHeadWeight')?.value || '700', headColor: document.getElementById('setTblHeadColor')?.value || 'var(--surface)', headBg: document.getElementById('setTblHeadBg')?.value || 'var(--accent-bright)' };
      state.settings.appHeaderColor = document.getElementById('setAppHeaderColor')?.value || 'var(--surface)';
      state.settings.dStyle = { bandText: document.getElementById('setDBandText')?.value || 'var(--surface)', sizeBg: document.getElementById('setDSizeBg')?.value || 'var(--danger-bg)', sizeText: document.getElementById('setDSizeText')?.value || 'var(--accent)', headText: document.getElementById('setDHeadText')?.value || 'var(--surface)' };
      state.settings.letterColor = document.getElementById('setLetterColor')?.value || 'var(--accent-bright)';
      state.settings.sizeRowBg = document.getElementById('setSizeRowBg')?.value || ''; state.settings.sizeRowTx = document.getElementById('setSizeRowTx')?.value || ''; state.settings.letterBg = document.getElementById('setLetterBg')?.value || '';
      saveState(); applyFont(); applyThemeParts(); toast('تنظیمات فونت ذخیره شد');
    }

    // ===== v5.7.0 — رنگ و فونت بخش‌ها (سربرگ‌ها، کارت‌ها، منو، بارگیری، فوتر) =====
    function applyThemeParts() {
      const tp = state.settings.themeParts || {};
      let st = document.getElementById('themePartsStyle');
      if (!st) { st = document.createElement('style'); st.id = 'themePartsStyle'; document.head.appendChild(st); }
      const set = (k, v) => { const c = safeHexColor_(v); return c ? (k + ':' + c + ' !important') : ''; };
      const footSzPx = tp.footSz ? String(safeNumClamp_(tp.footSz, 12, 8, 24)) : '';
      const rules = [
        ':root{', set('--sec-head-bg', tp.secHeadBg), ';', set('--sec-head-tx', tp.secHeadTx), ';',
          set('--card-bg', tp.cardBg), ';', set('--card-tx', tp.cardTx), ';',
          set('--nav-bg', tp.navBg), ';', set('--nav-tx', tp.navTx), ';', set('--nav-on', tp.navOn), ';',
          set('--bar-bg', tp.barBg), ';', set('--bar-tx', tp.barTx), ';', set('--bar-on', tp.barOn), ';',
          set('--load-bg', tp.loadBg), ';', set('--load-tx', tp.loadTx), ';',
          set('--footer-tx', tp.footTx), ';', set('--footer-bg', tp.footBg), ';', set('--footer-size', footSzPx ? footSzPx + 'px' : ''), ';}',
        footSzPx ? 'body{--footer-size:' + footSzPx + 'px !important}' : ''
      ].join('');
      st.textContent = rules;
    }
    function saveThemeParts() {
      const g = (id) => (document.getElementById(id)?.value || '').trim();
      state.settings.themeParts = {
        secHeadBg: g('secHeadBg'), secHeadTx: g('secHeadTx'),
        cardBg: g('cardBg'), cardTx: g('cardTx'),
        navBg: g('navBg'), navTx: g('navTx'), navOn: g('navOn'),
        barBg: g('barBg'), barTx: g('barTx'), barOn: g('barOn'),
        loadBg: g('loadBg'), loadTx: g('loadTx'),
        footTx: g('footTx'), footBg: g('footBg'), footSz: g('footSz')
      };
      saveState(); applyThemeParts(); toast('رنگ و فونت بخش‌ها اعمال شد');
    }
    function resetThemeParts() {
      delete state.settings.themeParts;
      saveState(); applyThemeParts(); loadThemePartsToForm();
      toast('رنگ‌ها به حالت پیش‌فرض برگشت');
    }
    const TP_DEFS_LIGHT = { secHeadBg:'var(--accent)', secHeadTx:'var(--warn-bg)', cardBg:'var(--warn-bg)', cardTx:'var(--accent)', navBg:'var(--warn-bg)', navTx:'var(--accent)', navOn:'var(--accent)', barBg:'var(--warn-bg)', barTx:'var(--accent)', barOn:'var(--accent)', loadBg:'var(--accent)', loadTx:'var(--warn-bg)', footTx:'var(--muted)', footBg:'var(--warn-bg)', footSz:'12' };
    const TP_DEFS_DARK = { secHeadBg:'var(--black-gloss)', secHeadTx:'var(--accent-bright)', cardBg:'var(--surface-2)', cardTx:'var(--surface)', navBg:'var(--black-gloss)', navTx:'var(--surface)', navOn:'var(--accent-bright)', barBg:'var(--surface-2)', barTx:'var(--surface)', barOn:'var(--accent-bright)', loadBg:'var(--accent-bright)', loadTx:'var(--surface-2)', footTx:'var(--surface-2)', footBg:'var(--black-gloss)', footSz:'12' };
    function loadThemePartsToForm() {
      const tp = state.settings.themeParts || {};
      const defs = document.body.classList.contains('theme-dark') ? TP_DEFS_DARK : TP_DEFS_LIGHT;
      Object.keys(defs).forEach(k => { const el = document.getElementById(k); if (!el) return; let v = tp[k] || defs[k];
        const m = /^var\((--[a-z-]+)\)$/.exec(String(v)); if (m) v = getComputedStyle(document.body).getPropertyValue(m[1]).trim() || v;
        el.value = v; });
    }
    function addReturn() {
      const ref = (document.getElementById('retRef')?.value || '').trim();
      const code = (document.getElementById('retCode')?.value || '').trim();
      const qty = parseFloat(toEnNum(document.getElementById('retQty')?.value || '0'));
      const unit = document.getElementById('retUnit')?.value || 'carton';
      if (!ref) { toast('شماره حواله خروجی را بنویسید'); return false; }
      const matches = (state.waybills || []).filter(w => String(w.no) === ref && (w.kind || 'sale') === 'sale');
      if (matches.length !== 1) { toast(matches.length ? 'شماره حواله تکراری است؛ برگشتی را از فهرست همان حواله ثبت کنید' : 'حواله خروجی با این شماره پیدا نشد'); return false; }
      const out = matches[0];
      if (!(qty > 0) || !Number.isFinite(qty)) { toast('تعداد را وارد کنید'); return false; }
      const candidates = [...new Set((out.items || []).map(line => state.items.find(item => item.id === line.itemId)).filter(item => item && String(item.code) === code).map(item => item.id))];
      if (candidates.length !== 1) { toast(candidates.length ? 'کد کالا در این حواله بین چند گرید مشترک است؛ از فرم برگشتی همان حواله استفاده کنید' : 'این کد کالا در حوالهٔ انتخاب‌شده نیست'); return false; }
      const item = state.items.find(i => i.id === candidates[0]);
      if (!(Number(item.m2PerCarton) > 0)) { toast('متراژ هر کارتن برای این کالا معتبر نیست'); return false; }
      const cartons = unit === 'm2' ? qty / Number(item.m2PerCarton) : unit === 'sheet' ? (qty * sheetM2(item.size)) / Number(item.m2PerCarton) : unit === 'carton' ? qty : NaN;
      const normalizedCartons = +Number(cartons).toFixed(4), m2 = +(normalizedCartons * Number(item.m2PerCarton)).toFixed(4);
      if (!Number.isFinite(normalizedCartons) || normalizedCartons <= 0 || !Number.isFinite(m2)) { toast('واحد یا تعداد برگشتی معتبر نیست'); return false; }
      const sold = (out.items || []).filter(line => line.itemId === item.id).reduce((sum, line) => sum + (Number(line.cartons) || 0), 0);
      const prior = waybillReturnTotals_(out).get(item.id) || 0;
      if (normalizedCartons + prior > sold + ITEM_STOCK_ZERO_EPSILON) { toast('مقدار برگشتی از ماندهٔ قابل‌برگشت بیشتر است (قابل برگشت: ' + faNum(Math.max(0, sold - prior), 2) + ' کارتن)'); return false; }
      const ret = { id: uid(), date: todayISO(), refNo: ref, customer: out.customer || '', itemId: item.id, code: item.code, name: item.name, size: item.size, cartons: normalizedCartons, m2, reason: (document.getElementById('retReason')?.value || '').trim() };
      item.stockM2 = +((Number(item.stockM2) || 0) + m2).toFixed(4);
      revealIfStockBack_(item);
      state.returns = state.returns || []; state.returns.unshift(ret);
      saveStateWithAudit_({ type: 'return', reason: ret.reason || 'ثبت برگشتی از مشتری', reference: ref }); renderReturns(); renderAll(); toast('برگشتی ثبت شد و به موجودی برگشت'); return true;
    }
    function deleteReturn(id) {
      const r = (state.returns || []).find(x => x.id === id); if (!r) return;
      const it = state.items.find(i => i.id === r.itemId);
      if (it) {
        const after = +((Number(it.stockM2) || 0) - (Number(r.m2) || 0)).toFixed(4);
        if (after < -0.001) {
          toast(negativeStockMessage_([{ item: it, after: after }], 'این متراژ قبلاً فروش رفته است؛ اول موجودی را اصلاح کنید.'));
          return;
        }
      }
      if (!confirm('این برگشتی حذف شود؟ موجودی دوباره کم می‌شود.')) return;
      if (it) it.stockM2 = +((Number(it.stockM2) || 0) - (Number(r.m2) || 0)).toFixed(4);
      state.returns = state.returns.filter(x => x.id !== id);
      saveState(); renderReturns(); renderAll();
    }
    function renderReturns() {
      const box = document.getElementById('retList'); if (!box) return;
      const list = state.returns || [];
      box.innerHTML = list.length ? list.map(r => '<div style="border-bottom:1px solid var(--surface);padding:6px 0;font-size:12px">' +
        '<b>برگشتی از حواله ' + esc(r.refNo) + '</b> · ' + esc(r.customer) + ' · ' + esc(r.code) + ' ' + esc(r.name) + ' · ' + fmtC(r.cartons) + ' کارتن (' + faNum(r.m2) + ' متر)' + (r.reason ? ' · ' + esc(r.reason) : '') +
        ' <button class="btn btn-outline btn-sm" onclick="deleteReturn(\'' + escJsAttr(r.id) + '\')">حذف</button></div>').join('') : '<div class="muted">برگشتی ثبت نشده</div>';
    }

    function printBreakage() {
      const month = (prompt('ماه گزارش شکستگی (مثلاً 2026-11)', new Date().toISOString().slice(0, 7)) || '').trim();
      if (!month) return;
      const rowsData = [];
      state.waybills.forEach(w => {
        if (w.kind !== 'breakage' || !(w.date || '').startsWith(month)) return;
        (w.items || []).forEach(l => {
          const it = state.items.find(i => i.id === l.itemId) || {};
          { const m2b = lineM2_(l, it);
            rowsData.push({ date: w.date, no: w.no, code: it.code || '', name: it.name || '', size: it.size || '', cartons: l.cartons, m2: m2b, value: Number(l.value) > 0 ? Number(l.value) : m2b * (it.valuePerM2 || 0), reason: w.reason || '' }); }
        });
      });
      rowsData.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const td = 'border:1px solid var(--surface-2);padding:5px;text-align:center';
      let tc = 0, tm = 0, tv = 0;
      const rows = rowsData.map(r => { tc += r.cartons; tm += r.m2; tv += r.value;
        return '<tr><td style="' + td + '">' + dateTextOf(r.date) + '</td><td style="' + td + '">' + esc(r.no) + '</td><td style="' + td + '">' + esc(r.code) + '</td><td style="' + td + ';text-align:right">' + esc(r.name) + '</td><td style="' + td + '">' + esc(r.size) + '</td>' +
          '<td style="' + td + '">' + fmtC(r.cartons) + '</td><td style="' + td + '">' + faNum(r.m2) + '</td><td style="' + td + '">' + faNum(r.value) + '</td><td style="' + td + ';text-align:right">' + esc(r.reason) + '</td></tr>'; }).join('');
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      const html = '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--black-gloss);color:var(--warn-bg);padding:12px">' +
        receiptHeaderHtml('گزارش شکستگی ماه', null, 'ماه', '', false) +
        '<div style="margin:10px 2px;font-size:13px">ماه: <b>' + esc(month) + '</b></div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr><th style="' + th + '">تاریخ</th><th style="' + th + '">حواله</th><th style="' + th + '">کد</th><th style="' + th + '">نام طرح</th><th style="' + th + '">سایز</th><th style="' + th + '">کارتن</th><th style="' + th + '">متراژ</th><th style="' + th + '">ارزش</th><th style="' + th + '">دلیل</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="9" style="' + td + '">شکستگی ثبت نشده</td></tr>') + '</tbody>' +
        '<tfoot><tr style="font-weight:700"><td colspan="5" style="' + td + '">جمع</td><td style="' + td + '">' + fmtC(tc) + '</td><td style="' + td + '">' + faNum(tm) + '</td><td style="' + td + '">' + faNum(tv) + '</td><td style="' + td + '"></td></tr></tfoot></table></div>';
      printHtmlNow(historicalM2Notice_((state.waybills || []).filter(w => w.kind === 'breakage' && (w.date || '').startsWith(month)).flatMap(w => w.items || [])) + html);
    }

    // ردیف‌های کارتکس همکار. متراژ هر ردیف با نرخ *زمان ثبت همان سطر* حساب می‌شود؛
    // قبلاً از نرخ فعلی کالا استفاده می‌شد و با تغییر «متراژ هر کارتن»،
    // کارتکس گذشته (و جمع آن) غلط چاپ می‌شد.
    function buildKardexRows_(col, month, wbs) {
      const rowsData = [];
      (wbs || state.waybills || []).forEach(w => {
        if ((w.colleague || '') !== col) return;
        if (month && !(w.date || '').startsWith(month)) return;
        (w.items || []).forEach(l => {
          const it = state.items.find(i => i.id === l.itemId) || {};
          rowsData.push({
            date: w.date, no: w.no, customer: w.customer,
            code: it.code || '', name: it.name || '', size: it.size || '', grade: it.grade || '',
            cartons: Number(l.cartons) || 0,
            m2: it.id ? lineM2_(l, it) : 0,
            kg: +((Number(l.cartons) || 0) * (Number(it.weightPerCarton) || 0)).toFixed(4),
            itemId: l.itemId
          });
        });
      });
      return rowsData;
    }

    function printKardex() {
      const col = document.getElementById('kardexColleague')?.value;
      if (!col) { toast('اول همکار را انتخاب کنید'); return; }
      const month = document.getElementById('kardexMonth')?.value || '';
      const rowsData = buildKardexRows_(col, month);
      rowsData.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const td = 'border:1px solid var(--surface-2);padding:5px;text-align:center';
      let tc = 0, tm = 0, tk = 0;
      const rows = rowsData.map(r => { tc += r.cartons; tm += r.m2; tk += r.kg;
        return '<tr><td style="' + td + '">' + dateTextOf(r.date) + '</td><td style="' + td + '">' + esc(r.no) + '</td><td style="' + td + ';text-align:right">' + esc(r.customer) + '</td>' +
          '<td style="' + td + '">' + esc(r.code) + '</td><td style="' + td + ';text-align:right">' + esc(r.name) + '</td><td style="' + td + '">' + esc(r.size) + '</td><td style="' + td + '">' + esc(r.grade) + '</td>' +
          '<td style="' + td + '">' + fmtC(r.cartons) + '</td><td style="' + td + '">' + faNum(r.m2) + '</td><td style="' + td + '">' + faNum(r.kg) + '</td></tr>'; }).join('');
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      const html = '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--black-gloss);color:var(--warn-bg);padding:12px">' +
        receiptHeaderHtml('کارتکس همکار: ' + esc(col), month ? month + '-01' : null, month ? 'ماه گزارش' : 'بازه', '') +
        '<div style="margin:10px 2px;font-size:13px">همکار: <b>' + esc(col) + '</b> · ' + (month ? 'ماه: <b>' + esc(month) + '</b>' : 'همه تاریخ‌ها') + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr><th style="' + th + '">تاریخ</th><th style="' + th + '">حواله</th><th style="' + th + '">مشتری</th><th style="' + th + '">کد</th><th style="' + th + '">نام طرح</th><th style="' + th + '">سایز</th><th style="' + th + '">گرید</th><th style="' + th + '">کارتن</th><th style="' + th + '">متراژ</th><th style="' + th + '">وزن (کیلو)</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="10" style="' + td + '">حواله‌ای نیست</td></tr>') + '</tbody>' +
        '<tfoot><tr style="font-weight:700"><td colspan="7" style="' + td + '">جمع</td><td style="' + td + '">' + fmtC(tc) + '</td><td style="' + td + '">' + faNum(tm) + '</td><td style="' + td + '">' + faNum(tk) + '</td></tr></tfoot></table></div>';
      printHtmlNow(historicalM2Notice_((state.waybills || []).filter(w => (w.colleague || '') === col && (!month || (w.date || '').startsWith(month))).flatMap(w => w.items || [])) + html);
    }

    function renderKardex() {
      const col = document.getElementById('kardexColleague')?.value;
      const container = document.getElementById('kardexTable');
      if (!col) { container.innerHTML = ''; return; }
      const newBtn = '<button class="btn btn-primary btn-sm" style="margin-bottom:8px" onclick="newWaybillFor(\'' + escJsAttr(col) + '\')">+ حواله جدید برای ' + esc(col) + '</button>';
      const map = {};
      const itemsById = new Map(state.items.map(item => [item.id, item]));
      state.waybills.filter(w => w.colleague === col).forEach(wb => {
        wb.items.forEach(l => {
          const item = itemsById.get(l.itemId);
          if (!item) return;
          if (!map[l.itemId]) {
            map[l.itemId] = { item, total: 0, loaded: 0, m2: 0 };
          }
          map[l.itemId].total += l.cartons;
          map[l.itemId].m2 += lineM2_(l, item);
          map[l.itemId].loaded += (l.loaded || 0);
        });
      });
      const rows = Object.values(map);
      if (!rows.length) {
        container.innerHTML = '<div class="empty">داده‌ای نیست</div>';
        return;
      }
      let totalC = 0, totalL = 0, totalM = 0, totalW = 0;
      let html = '<div class="table-wrap"><table><thead><tr><th>کد</th><th>نام</th><th>سایز</th><th>کل کارتن</th><th>بارگیری‌شده</th><th>متراژ</th><th>وزن</th></tr></thead><tbody>';
      rows.forEach(r => {
        const m2 = r.m2;
        const wgt = r.total * (r.item.weightPerCarton || 0);
        totalC += r.total; totalL += r.loaded; totalM += m2; totalW += wgt;
        html += '<tr><td>' + esc(r.item.code) + '</td><td>' + esc(r.item.name) + '</td><td>' + esc(r.item.size) +
          '</td><td>' + faNum(r.total, 0) + '</td><td>' + faNum(r.loaded, 0) + '</td><td>' + faNum(m2) +
          '</td><td>' + faNum(wgt) + '</td></tr>';
      });
      html += '<tr style="font-weight:700;background:var(--warn-bg)"><td colspan="3">جمع</td><td>' + faNum(totalC, 0) +
        '</td><td>' + faNum(totalL, 0) + '</td><td>' + faNum(totalM) + '</td><td>' + faNum(totalW) + '</td></tr>';
      html += '</tbody></table></div>';
      container.innerHTML = newBtn + historicalM2Notice_((state.waybills || []).filter(w => w.colleague === col).flatMap(w => w.items || [])) + html;
    }

    function exportKardexExcel() {
      const col = document.getElementById('kardexColleague')?.value;
      if (!col) { toast('همکار را انتخاب کنید'); return; }
      if (((state.waybills || []).filter(w => w.colleague === col).flatMap(w => w.items || [])).some(historicalM2Missing_) && !confirm('هشدار: نرخ تاریخی برخی ردیف‌ها ثبت نشده است؛ متراژ این ردیف‌ها با نرخ فعلی کالا محاسبه می‌شود. ادامه می‌دهید؟')) return;
      // متراژ از ردیف‌های واقعی (با نرخ زمان ثبت) جمع می‌شود، نه کارتنِ کل × نرخ فعلی
      const map = {};
      buildKardexRows_(col, '').forEach(r => {
        const item = state.items.find(i => i.id === r.itemId);
        if (!item) return;
        if (!map[r.itemId]) map[r.itemId] = { item, total: 0, loaded: 0, m2: 0 };
        map[r.itemId].total += r.cartons;
        map[r.itemId].m2 += r.m2;
      });
      state.waybills.filter(w => w.colleague === col).forEach(wb => {
        (wb.items || []).forEach(l => {
          if (map[l.itemId]) map[l.itemId].loaded += (Number(l.loaded) || 0);
        });
      });
      const data = Object.values(map).map(r => ({
        'اسم طرح': r.item.name,
        'کد': r.item.code,
        'سایز': r.item.size,
        'کل کارتن': r.total,
        'بارگیری‌شده': r.loaded,
        'متراژ': +r.m2.toFixed(4),
        'وزن': +(r.total * (r.item.weightPerCarton || 0)).toFixed(4)
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'کارتکس');
      XLSX.writeFile(wb, 'kardex-' + col + '.xlsx');
    }

    function exportWaybillExcel(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      if ((wb.items || []).some(historicalM2Missing_) && !confirm('هشدار: نرخ تاریخی برخی ردیف‌ها ثبت نشده است؛ متراژ این ردیف‌ها با نرخ فعلی کالا محاسبه می‌شود. ادامه می‌دهید؟')) return;
      const data = [];
      let sumC = 0, sumM = 0, sumW = 0;
      wb.items.forEach(l => {
        const item = state.items.find(i => i.id === l.itemId) || {};
        const m2 = lineM2_(l, item);
        const wgt = (Number(l.cartons) || 0) * (Number(item.weightPerCarton) || 0);
        sumC += l.cartons; sumM += m2; sumW += wgt;
        data.push({
          'اسم طرح': item.name,
          'کد طرح': item.code,
          'سایز': item.size,
          'درجه': item.grade,
          'تعداد کارتن': l.cartons,
          'متراژ': m2
        });
      });
      data.push({ 'اسم طرح': 'جمع', 'کد طرح': '', 'سایز': '', 'درجه': '', 'تعداد کارتن': sumC, 'متراژ': sumM });
      data.push({ 'اسم طرح': 'جمع وزن (کیلو)', 'کد طرح': '', 'سایز': '', 'درجه': '', 'تعداد کارتن': '', 'متراژ': sumW });
      const ws = XLSX.utils.json_to_sheet(data);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, ws, 'حواله');
      XLSX.writeFile(book, 'havaleh-' + wb.no + '.xlsx');
    }

    // ==================== DAILY REPORT ====================
    function setDailyRange(from, to, el) {
      document.getElementById('dailyFrom').value = from != null ? from : '';
      document.getElementById('dailyTo').value = to != null ? to : '';
      document.querySelectorAll('#tab-daily .chip').forEach(c => c.classList.remove('active'));
      if (el) el.classList.add('active');
      renderDaily();
    }

    function savePrepSig(input) {
      const f = input.files && input.files[0];
      if (!f) return;
      input.__done = true; setTimeout(() => { input.value = ''; }, 0);
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 240 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        state.settings.prepSig = c.toDataURL('image/png');
        URL.revokeObjectURL(url);
        saveState(); input.value = ''; toast('امضای تنظیم‌کننده ذخیره شد'); storageInfo();
        const st = document.getElementById('prepSigState'); if (st) st.textContent = 'فایل ذخیره شد';
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast('فایل خوانده نشد'); };
      img.src = url;
    }

    function normSize(s) { return String(s || '').replace(/[*xX]/g, '×').replace(/\s+/g, '').trim(); }

    function gradeShow(g) { return String(g ?? '').replace(/^درجه\s*/, ''); }
    function showOpt(key) { return !(state.settings.show && state.settings.show[key] === false); }

    function sortSizes(list) {
      const order = (state.settings.sizeOrder || []).map(normSize);
      return [...list].sort((a, b) => {
        const ia = order.indexOf(normSize(a)), ib = order.indexOf(normSize(b));
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
        return String(a).localeCompare(String(b));
      });
    }
    function renameSizes() {
      const from = normSize(document.getElementById('setSizeFrom')?.value);
      const to = normSize(document.getElementById('setSizeTo')?.value);
      if (!from || !to) { toast('هر دو سایز را وارد کنید'); return; }
      let n = 0;
      state.items.forEach(i => { if (normSize(i.size) === from) { i.size = to; n++; } });
      saveState(); renderAll();
      toast(n ? faNum(n, 0) + ' کالا به سایز ' + to + ' تغییر کرد' : 'کالایی با این سایز پیدا نشد');
    }


    const DCOLS = [
      { k: 'code', t: 'کد طرح', d: true, cell: i => esc(i.code) },
      { k: 'name', t: 'نام طرح', d: true, always: true, right: true, cell: i => esc(i.name) + ' <span style="font-size:9px;color:var(--muted)">' + esc(i.brand === 'سایر' ? (i.description || '') : i.brand) + '</span>' },
      { k: 'size', t: 'سایز', d: true, cell: i => esc(i.size) },
      { k: 'grade', t: 'گرید', d: true, cell: i => esc(gradeShow(i.grade)) },
      { k: 'loc', t: 'جایگاه', d: false, cell: i => esc(i.location || '') },
      { k: 'm2c', t: 'متراژ هر کارتن', d: true, cell: i => faNum(i.m2PerCarton) },
      { k: 'cpp', t: 'کارتن در پالت', d: false, cell: i => faNum(i.cartonsPerPallet || 0, 0) },
      { k: 'wt', t: 'وزن هر کارتن', d: false, cell: i => faNum(i.weightPerCarton || 0) },
      { k: 'pack', t: 'کارتن/پالت', d: true, cell: (i, c) => c.pack },
      { k: 'val', t: 'ارزش هر متر', d: false, cell: i => faNum(i.valuePerM2 || 0) },
      { k: 'stock', t: 'متراژ', d: true, always: true, bold: true, cell: i => faNum(i.stockM2) },
    ];
    const RCOLS = [
      { k: 'code', t: 'کد', d: true, cell: it => esc(it.code || '') },
      { k: 'name', t: 'نام طرح', d: true, always: true, right: true, cell: it => esc(it.name || '') },
      { k: 'size', t: 'سایز', d: true, cell: it => esc(it.size || '') },
      { k: 'grade', t: 'گرید', d: true, cell: it => esc(gradeShow(it.grade)) },
      { k: 'loc', t: 'جایگاه', d: false, cell: it => esc(it.location || '') },
      { k: 'cartons', t: 'کارتن', d: true, always: true, cell: (it, c) => fmtC(c.cartons) },
      { k: 'm2', t: 'متراژ', d: true, always: true, cell: (it, c) => faNum(c.m2) },
      { k: 'wt', t: 'وزن (کیلو)', d: true, cell: (it, c) => faNum(c.w) },
      { k: 'val', t: 'ارزش', d: true, cell: (it, c) => faNum(c.lv) },
      { k: 'cpp', t: 'کارتن در پالت', d: false, cell: it => faNum(it.cartonsPerPallet || 0, 0) },
      { k: 'm2c', t: 'متراژ هر کارتن', d: false, cell: it => faNum(it.m2PerCarton || 0) },
    ];
    function isOn(set, col) {
      if (col.always) return true;
      const s = state.settings[set];
      return s && typeof s[col.k] === 'boolean' ? s[col.k] : col.d;
    }
    function renderColsBoxes() {
      const box = document.getElementById('colsBoxes');
      if (!box) return;
      const one = (set, cols, title) => '<div style="font-weight:700;margin-top:8px">' + title + '</div>' + cols.filter(c => !c.always).map(c =>
        '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="cb-' + set + '-' + c.k + '" style="width:auto" ' + (isOn(set === 'd' ? 'dCols' : 'rCols', c) ? 'checked' : '') + ' /> ' + c.t + '</label>').join('');
      box.innerHTML = one('d', DCOLS, 'گزارش موجودی روزانه') + one('r', RCOLS, 'حواله و رسید');
    }
    function readColsBox(p, cols) {
      const o = {};
      cols.filter(c => !c.always).forEach(c => { const el = document.getElementById('cb-' + p + '-' + c.k); o[c.k] = el ? !!el.checked : c.d; });
      return o;
    }
    function sizeRefHtml() {
      const sel = document.getElementById('sizeRefSel')?.value || '';
      const sizes = sortSizes([...new Set(state.items.map(i => i.size || 'نامشخص'))]).filter(s => !sel || s === sel);
      const td = 'border-bottom:1px solid var(--surface);padding:5px;text-align:center';
      let html = '';
      sizes.forEach(s => {
        const items = state.items.filter(i => (i.size || 'نامشخص') === s);
        html += '<div style="background:var(--danger-bg);color:var(--accent);font-weight:700;padding:6px 10px;margin-top:10px;border-radius:6px">سایز ' + esc(s) + ' — ' + faNum(items.length, 0) + ' طرح</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:11.5px"><thead><tr style="background:var(--accent);color:var(--surface)"><th style="padding:5px">کد</th><th>نام طرح</th><th>گرید</th><th>کارتن در پالت</th><th>متراژ هر کارتن</th><th>وزن هر کارتن</th></tr></thead><tbody>' +
          items.map(i => '<tr><td style="' + td + '">' + esc(i.code) + '</td><td style="' + td + ';text-align:right">' + esc(i.name) + '</td><td style="' + td + '">' + esc(gradeShow(i.grade)) + '</td><td style="' + td + '">' + faNum(i.cartonsPerPallet || 0, 0) + '</td><td style="' + td + '">' + faNum(i.m2PerCarton || 0) + '</td><td style="' + td + '">' + faNum(i.weightPerCarton || 0) + '</td></tr>').join('') +
          '</tbody></table>';
      });
      return html || '<div class="muted">کالایی نیست</div>';
    }
    function sizeRefRender() {
      const sel = document.getElementById('sizeRefSel');
      if (sel && sel.options.length <= 1) {
        const sizes = sortSizes([...new Set(state.items.map(i => i.size || 'نامشخص'))]);
        sel.innerHTML = '<option value="">همه سایزها</option>' + sizes.map(s => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('');
      }
      document.getElementById('sizeRefOut').innerHTML = sizeRefHtml();
    }
    function sizeRefPrint() {
      printHtmlNow('<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--black-gloss);color:var(--warn-bg);padding:12px">' + receiptHeaderHtml('مشخصات سایزها', null, '', null, false) + sizeRefHtml() + footLogoHtml() + '</div>');
    }

    function saveDayNote() {
      state.dayNotes = state.dayNotes || {};
      state.dayNotes[todayISO()] = (document.getElementById('dayNote')?.value || '');
      saveState();
    }
    function dayNoteHtml() {
      const t = (state.dayNotes || {})[todayISO()] || '';
      return t ? '<div style="margin-top:12px;padding:8px 10px;border:1px solid var(--surface-2);border-radius:8px;font-size:12px;white-space:pre-line"><b>توضیحات این روز:</b><br>' + esc(t) + '</div>' : '';
    }
    // FA-SORT-BEGIN
    const FA_COLLATOR_ = (() => { try { return new Intl.Collator('fa', { numeric: true, sensitivity: 'base' }); } catch (e) { return null; } })();
    function faSortKey_(s) {
      return String(s == null ? '' : s)
        .replace(/[\u200c\u200d\u200e\u200f]/g, '')
        .replace(/\u064A/g, '\u06CC').replace(/\u0643/g, '\u06A9')
        .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
        .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
        .replace(/\s+/g, ' ').trim();
    }
    function compareFa_(a, b) {
      const x = faSortKey_(a), y = faSortKey_(b);
      if (FA_COLLATOR_) return FA_COLLATOR_.compare(x, y);
      return x < y ? -1 : (x > y ? 1 : 0);
    }
    function sortItemsAlpha_(items) {
      return items.slice().sort((p, q) => compareFa_(p.name, q.name) || compareFa_(p.code, q.code) || compareFa_(p.grade, q.grade));
    }
    // FA-SORT-END
    function setDailyAlpha(on) {
      state.settings.dailyAlpha = !!on;
      saveState();
      renderDaily();
    }
    function renderDaily() {
      { const dn = document.getElementById('dayNote'); if (dn) dn.value = (state.dayNotes || {})[todayISO()] || ''; }
      const from = parseFloat(document.getElementById('dailyFrom').value);
      const to = parseFloat(document.getElementById('dailyTo').value);
      const brand = document.getElementById('dailyBrand')?.value || '';
      const dailyQuery = String(document.getElementById('dailyQuery')?.value || '')
        .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[×*]/g, 'x')
        .toLowerCase().trim();
      const pageBreak = document.getElementById('dailyPageBreak')?.checked;
      const alpha = (state.settings || {}).dailyAlpha !== false;
      { const cbA = document.getElementById('dailyAlpha'); if (cbA) cbA.checked = alpha; }
      const BC = {
        'ستاره': { bg: 'var(--accent-bright)', fg: 'var(--surface)', head: 'var(--accent-bright)', z: 'var(--danger-bg)', tx: 'var(--accent)', title: 'کاشی ستاره' },
        'حافظ':  { bg: 'var(--success)', fg: 'var(--surface-2)', head: 'var(--success)', z: 'var(--success-bg)', tx: 'var(--surface-2)', title: 'کاشی حافظ' },
        'سایر':  { bg: 'var(--accent-bright)', fg: 'var(--muted)', head: 'var(--accent-bright)', z: 'var(--gold-soft)', tx: 'var(--muted)', title: 'سایر شرکت‌ها' }
      };
      const keyOf = i => (i.brand === 'ستاره' || i.brand === 'حافظ') ? i.brand : 'سایر';
      const list = state.items.filter(i => {
        if (i.archived) return false;
        if (brand === 'سایر') { if (keyOf(i) !== 'سایر') return false; }
        else if (brand && String(i.brand || '') !== brand) return false;
        if (!isNaN(from) && i.stockM2 < from) return false;
        if (!isNaN(to) && i.stockM2 > to) return false;
        if (dailyQuery) {
          const haystack = [i.code, i.name, i.size, i.brand].join(' ')
            .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[×*]/g, 'x').toLowerCase();
          if (!dailyQuery.split(/\s+/).every(token => haystack.includes(token))) return false;
        }
        return true;
      });
      const totalM2 = list.reduce((s, i) => s + i.stockM2, 0);
      document.getElementById('dailyStats').innerHTML =
        '<div class="stat"><div class="val">' + faNum(list.length, 0) + '</div><div class="lbl">ردیف</div></div>' +
        '<div class="stat"><div class="val">' + faNum(totalM2) + '</div><div class="lbl">متر مربع</div></div>';

      const logos = '<div style="width:64px;flex-shrink:0;text-align:center"><img src="' + safeImageSrc_(logoData_()) + '" style="width:64px;height:auto;display:block" alt="ستاره" /></div>';
      const logos2 = '';
      const reportHeader =
        '<div style="background:var(--accent);color:var(--surface);padding:12px 14px;border-radius:10px;margin-bottom:12px;border-bottom:3px solid var(--accent-bright);display:flex;align-items:center;justify-content:space-between;gap:8px">' +
          logos +
          '<div style="text-align:center;flex:1">' +
            '<div style="font-size:12px;color:var(--gold-ink)">نماینده انحصاری استان یزد</div>' +
            '<div style="font-size:18px;font-weight:700;margin-top:2px">موجودی انبار یزد</div>' +
            '<div style="font-size:11px;margin-top:4px;opacity:0.9">تاریخ تنظیم: ' + faDate(new Date(), true) + '</div>' +
          '</div>' +
          logos2 +
        '</div>';

      let html = '<div style="position:relative">' + watermarkHtml() + '<div style="position:relative;z-index:1">' + reportHeaderHtml() + '<div style="text-align:center;color:var(--text);font-weight:700;font-size:18px;margin:10px 0 6px">موجودی انبار یزد</div>';
      const order = ['ستاره', 'حافظ', 'سایر'].filter(b => list.some(i => keyOf(i) === b));
      order.forEach((b, bi) => {
        const blist = list.filter(i => keyOf(i) === b);
        const bySize = {};
        blist.forEach(i => { const s = i.size || 'نامشخص'; (bySize[s] = bySize[s] || []).push(i); });
        const sizes = sortSizes(Object.keys(bySize));
        const bTotal = blist.reduce((s, i) => s + i.stockM2, 0);
        const brk = pageBreak && bi > 0 ? 'page-break-before:always;' : '';
        const PC = '-webkit-print-color-adjust:exact;print-color-adjust:exact;';
        const cols = DCOLS.filter(c => isOn('dCols', c));
        html += '<div style="' + brk + '">' +
          '<div class="dband" style="background:' + BC[b].bg + ';color:' + BC[b].fg + ';border-radius:8px 8px 0 0;padding:8px 12px;margin-top:10px;display:flex;justify-content:space-between;font-weight:700;' + PC + '"><span>' + BC[b].title + '</span><span>' + faNum(blist.length, 0) + ' قلم · ' + faNum(bTotal) + ' متر</span></div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:11.5px;text-align:center"><thead><tr class="dhead" style="background:' + BC[b].head + ';color:var(--surface);' + PC + '">' +
          '<th style="padding:6px">ردیف</th>' + cols.map(c => '<th>' + c.t + '</th>').join('') + '</tr></thead><tbody>';
        let n = 0;
        sizes.forEach((size) => {
          const items = alpha ? sortItemsAlpha_(bySize[size]) : bySize[size];
          const sizeSum = items.reduce((s, i) => s + i.stockM2, 0);
          html += '<tr class="dsize" style="background:' + BC[b].z + ';color:' + BC[b].tx + ';font-weight:700;' + PC + '"><td colspan="' + (cols.length + 1) + '" style="text-align:right;padding:6px 8px">سایز ' + esc(size) + ' — جمع: ' + faNum(sizeSum) + ' متر</td></tr>';
          items.forEach(i => {
            n++;
            const cartons = calcCartons(i.stockM2, i.m2PerCarton);
            const min = (state.settings.minStock || {})[i.size] || 0;
            const isLow = min > 0 && i.stockM2 <= min;
            const { pallets, remain } = calcPallets(cartons, i.cartonsPerPallet);
            let packStr = faNum(cartons, 0) + 'K';
            if (i.cartonsPerPallet > 0 && pallets > 0) packStr = faNum(pallets, 0) + 'P' + (remain ? ' ' + faNum(remain, 0) + 'K' : '');
            const bd = 'border-bottom:1px solid var(--surface);padding:5px;';
            html += '<tr style="' + (isLow ? 'background:var(--danger-bg);color: var(--danger-ink);font-weight:700;' : '') + PC + '">' +
              '<td style="' + bd + '">' + n + '</td>' +
              cols.map(c => '<td style="' + bd + (c.right ? 'text-align:right;' : '') + (c.bold ? 'font-weight:700' : '') + '">' + c.cell(i, { pack: packStr }) + '</td>').join('') + '</tr>';
          });
        });
        html += '</tbody></table></div></div>';
      });
      if (!list.length) html += '<p style="text-align:center">کالایی پیدا نشد</p>';
      html += '</div></div>';
      const prepSigSrc = safeImageSrc_(state.settings.prepSig);
      const prepWho = prepSigSrc ? '<img src="' + prepSigSrc + '" style="height:46px;width:auto;vertical-align:middle" />' : '<b>' + esc(state.settings.preparer || '-') + '</b>';
      const prepLine = '<div style="font-size:12px;margin:6px 2px;display:flex;justify-content:space-between;align-items:center"><span>تنظیم‌کننده: ' + prepWho + '</span><span>ساعت: ' + nowTime() + '</span></div>';
      html = (state.settings.prepPos === 'bottom') ? html + prepLine : prepLine + html;
      html += dayNoteHtml();
      html += footLogoHtml();
      document.getElementById('dailyTableWrap').innerHTML = html;
    }

    // ==================== SIGNATURE ====================
    function initSigPad(canvasId) {
      const canvas = document.getElementById(canvasId);
      const ctx = canvas.getContext('2d');
      let drawing = false;
      function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width * 2;
        canvas.height = rect.height * 2;
        ctx.scale(2, 2);
        ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--gold').trim() || 'black';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
      resize();
      function pos(e) {
        const rect = canvas.getBoundingClientRect();
        const t = e.touches ? e.touches[0] : e;
        return { x: t.clientX - rect.left, y: t.clientY - rect.top };
      }
      function start(e) { e.preventDefault(); drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); }
      function move(e) { if (!drawing) return; e.preventDefault(); const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      function end() { drawing = false; }
      canvas.addEventListener('pointerdown', start);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointerleave', end);
      canvas.addEventListener('touchstart', start, { passive: false });
      canvas.addEventListener('touchmove', move, { passive: false });
      canvas.addEventListener('touchend', end);
      return { canvas, ctx, clear: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); } };
    }

    function openSigModal(id) {
      currentSigWaybillId = id;
      const wb = state.waybills.find(w => w.id === id);
      document.getElementById('sigInfo').textContent = 'حواله #' + (wb?.no || '') + ' — ' + (wb?.customer || '');
      document.getElementById('sigModal').classList.add('show');
      setTimeout(() => {
        if (!sigPads.customer) sigPads.customer = initSigPad('sigCustomer');
        else sigPads.customer.clear();
        if (!sigPads.warehouse) sigPads.warehouse = initSigPad('sigWarehouse');
        else sigPads.warehouse.clear();
        // restore existing
        if (wb?.signatures?.customer) {
          const img = new Image();
          img.onload = () => sigPads.customer.ctx.drawImage(img, 0, 0, sigPads.customer.canvas.width / 2, sigPads.customer.canvas.height / 2);
          img.src = wb.signatures.customer;
        }
        if (wb?.signatures?.warehouse) {
          const img = new Image();
          img.onload = () => sigPads.warehouse.ctx.drawImage(img, 0, 0, sigPads.warehouse.canvas.width / 2, sigPads.warehouse.canvas.height / 2);
          img.src = wb.signatures.warehouse;
        }
      }, 100);
    }

    function closeSigModal() {
      document.getElementById('sigModal').classList.remove('show');
      currentSigWaybillId = null;
    }

    function clearSig(which) {
      if (sigPads[which]) sigPads[which].clear();
    }

    function editWaybillInfo(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      const customer = prompt('نام مشتری:', wb.customer || '');
      if (customer === null) return;
      const phone = prompt('شماره تماس مشتری:', wb.phone || '');
      if (phone === null) return;
      const city = prompt('شهر مقصد:', wb.city || '');
      if (city === null) return;
      const colleague = prompt('همکار / پخش‌کننده:', wb.colleague || '');
      if (colleague === null) return;
      const driver = prompt('مشخصات راننده و ماشین:', wb.driverInfo || '');
      if (driver === null) return;
      wb.customer = customer.trim(); wb.phone = phone.trim(); wb.city = city.trim();
      wb.colleague = colleague.trim(); wb.driverInfo = driver.trim();
      saveState(); renderWaybills(); toast('مشخصات حواله به‌روز شد');
    }

    function openFullSig(which) {
      const src = document.getElementById(which === 'customer' ? 'sigCustomer' : 'sigWarehouse');
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:var(--card);z-index:100000;display:flex;flex-direction:column;padding:12px;direction:rtl';
      ov.innerHTML = '<div style="font-weight:700;color:var(--brand-ink);margin-bottom:8px">' + (which === 'customer' ? 'امضای تحویل‌گیرنده (مشتری)' : 'امضای مسئول انبار') + '</div>' +
        '<canvas id="sfCanvas" style="flex:1;width:100%;border:1px dashed var(--border);border-radius:10px;touch-action:none"></canvas>' +
        '<div style="display:flex;gap:8px;margin-top:10px"><button id="sfClear" class="btn btn-outline" style="flex:1">پاک کردن</button><button id="sfOk" class="btn btn-primary" style="flex:1">تأیید امضا</button></div>';
      document.body.appendChild(ov);
      const c = document.getElementById('sfCanvas');
      const r = c.getBoundingClientRect();
      const dpr = 2;
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = 'black';
      if (src && src.width > 1) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height);
        img.src = src.toDataURL('image/png');
      }
      let drawing = false;
      const pos = e => { const b = c.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return [p.clientX - b.left, p.clientY - b.top]; };
      c.addEventListener('pointerdown', e => { drawing = true; const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); e.preventDefault(); });
      c.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); e.preventDefault(); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => c.addEventListener(t, () => drawing = false));
      document.getElementById('sfClear').onclick = () => ctx.clearRect(0, 0, r.width, r.height);
      document.getElementById('sfOk').onclick = () => {
        if (src) {
          const sctx = src.getContext('2d');
          const img = new Image();
          img.onload = () => { sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, src.width, src.height); sctx.drawImage(img, 0, 0, src.width, src.height); };
          img.src = c.toDataURL('image/png');
        }
        ov.remove();
      };
    }

    function hideWarehouseSig() {
      const b = document.getElementById('sigWhBox');
      if (b) { b.style.display = 'none'; if (b.previousElementSibling) b.previousElementSibling.style.display = 'none'; }
    }
    function saveSignatures() {
      const wb = state.waybills.find(w => w.id === currentSigWaybillId);
      if (!wb) return;
      wb.signatures = wb.signatures || {};
      try {
        wb.signatures.customer = document.getElementById('sigCustomer').toDataURL('image/png');
        wb.signatures.warehouse = document.getElementById('sigWarehouse').toDataURL('image/png');
      } catch (e) { toast('خطا در ذخیره امضا'); return; }
      saveState();
      renderWaybills();
      toast('امضاها ذخیره شد');
    }

    function printReceiptFromSig() {
      if (currentSigWaybillId) printReceipt(currentSigWaybillId);
    }

    function sharePDFFromSig() {
      if (currentSigWaybillId) shareWaybillPDF(currentSigWaybillId);
    }

    // ==================== RECEIPT / PDF ====================

    function pad2(n) { return String(n).padStart(2, '0'); }
    function nowTime() {
      const d = new Date();
      const t = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      return digitsAreLatin_() ? t : toFaDigits_(t);
    }
    function dateTextOf(iso) {
      const d = iso ? new Date(iso + 'T12:00:00') : new Date();
      return d.toLocaleDateString(calLocale(), { year: 'numeric', month: 'long', day: 'numeric' });
    }
    function watermarkHtml() { return '<img class="wm" src="./setareh-emblem-clear-512.png" alt="" aria-hidden="true" style="position:absolute;top:46%;left:50%;width:56%;transform:translate(-50%,-50%);opacity:.09;pointer-events:none;z-index:0" />'; }
    // رنگ‌های روشن را برای چاپ روی کاغذ سفید تیره می‌کند تا خوانا بماند
    function printInk_(hex) {
      const h = String(hex || '').trim();
      if (!/^#[0-9a-fA-F]{6}$/.test(h)) return 'var(--muted)';
      let c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
      const L = x => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(x[0]) + 0.7152 * f(x[1]) + 0.0722 * f(x[2]); };
      let guard = 0;
      while ((1.05 / (L(c) + 0.05)) < 4.5 && guard++ < 40) c = c.map(v => Math.floor(v * 0.85));
      return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
    }

    // محتوای چاپ را برای کاغذ آماده می‌کند: پس‌زمینه‌ی هر عنصر را می‌شناسد و رنگ متن را
    // با آن هماهنگ می‌کند (رنگ‌های وابسته به تم شب/روز به کاغذ راه ندارند)
    function paperSafeDom_(root) {
      // v6.9.56: چاپ فقط سفید و مشکی و خاکستری چاپی — توکن‌های چاپ در theme.css
      (function walk(el) {
        el.style.setProperty('color', 'black', 'important');
        el.style.setProperty('-webkit-text-fill-color', 'black', 'important');
        el.style.setProperty('background-color', 'transparent', 'important');
        el.style.setProperty('background-image', 'none', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
        Array.from(el.children).forEach(walk);
      })(root);
      root.style.setProperty('background-color', 'white', 'important');
    }

    function reportHeaderHtml() {
      return '<div class="lh" style="background:' + safeHexColor_(state.settings.letterBg, 'var(--accent)') + ';color:var(--surface);border-radius:10px;padding:12px 14px;border-bottom:3px solid var(--accent-bright);display:flex;align-items:center;justify-content:space-between;gap:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact">' +
        '<div style="width:24%;text-align:center"><img src="' + safeImageSrc_(logoData_()) + '" style="height:60px;width:auto;display:block;margin:0 auto" />' +
          '<div style="color:var(--gold-ink);font-weight:700;font-size:11px;letter-spacing:1px;margin-top:3px">' + esc(state.settings.letterLatin || 'SETAREH TILE') + '</div></div>' +
        '<div style="flex:1;text-align:center"><div style="font-size:17px;font-weight:700;color:var(--gold-ink)">' + esc((state.settings.headerMain || 'نماینده انحصاری استان یزد')) + '</div>' +
          '<div style="font-size:11px;color:var(--gold-ink);margin-top:4px">' + esc((state.settings.headerSub || 'استان یزد (خالقیه)')) + '</div></div>' +
        '<div style="width:24%;text-align:center;font-size:11px;line-height:1.8;color:' + printInk_(state.settings.dailyColor || 'var(--accent-bright)') + '"><div>تاریخ: ' + esc(state.settings.dailyDate || dateTextOf(null)) + '</div><div>ساعت: ' + esc(state.settings.dailyTime || nowTime()) + '</div></div>' +
      '</div>';
    }
    function receiptHeaderHtml(title, dateIso, dateLabel, timeStr, showDT, paper) {
      const t = timeStr || nowTime();
      // paper=true (رسید حواله): رنگ ثابت سفید/مشکی، مستقل از تم شب/روز و
      // مستقل از متغیرهای CSS که در رندر SVG/PDF اصلاً وجود ندارند.
      const ink = paper ? '#111111' : 'var(--gold-soft)';
      const titleInk = paper ? '#111111' : 'var(--surface)';
      const bg = paper ? '#ffffff' : safeHexColor_(state.settings.letterBg, 'var(--accent)');
      const right = showDT === false ? '<div style="width:26%"></div>' :
        '<div style="width:26%;text-align:center;font-size:11px;line-height:1.8;color:' + ink + '"><div>' + dateLabel + ': ' + dateTextOf(dateIso) + '</div><div>ساعت: ' + t + '</div></div>';
      return '<div class="lh" style="background:' + bg + ';border:1px solid ' + (paper ? '#cccccc' : 'transparent') + ';border-radius:10px;padding:12px 14px;border-bottom:3px solid ' + (paper ? '#111111' : 'var(--accent-bright)') + ';display:flex;align-items:center;justify-content:space-between;gap:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact">' +
        '<div style="width:26%;text-align:center"><img src="' + safeImageSrc_(logoData_()) + '" style="height:54px;width:auto;display:block;margin:0 auto;background:#ffffff;color:#111111;filter:none" />' +
          '<div style="color:' + ink + ';font-weight:700;font-size:11px;letter-spacing:1px;margin-top:3px">' + esc(state.settings.letterLatin || 'SETAREH TILE') + '</div></div>' +
        '<div style="flex:1;text-align:center"><div style="font-size:19px;font-weight:700;color:' + titleInk + '">' + title + '</div>' +
          '<div style="font-size:11px;color:' + ink + ';letter-spacing:1px;margin-top:3px">' + esc(state.settings.letterSub || 'Yazd Warehouse') + '</div></div>' +
        right +
      '</div>';
    }
    function sigBlock(label, src, name) {
      // امضا همیشه روی سفید و بدون فیلتر تم دیده می‌شود (جوهر مشکی روی شفاف است)
      return '<div style="flex:1;text-align:center;color:#111111"><div style="font-weight:700;font-size:12px;color:#111111">' + label + '</div>' +
        (name ? '<div style="font-size:11px;color:#333333;margin-top:2px">' + esc(name) + '</div>' : '') +
        '<div style="height:60px;display:flex;align-items:center;justify-content:center;background:#ffffff;color:#111111">' + (src ? '<img src="' + src + '" alt="امضا" style="max-height:60px;max-width:100%;background:#ffffff;color:#111111;filter:none' + (window.sigJitterStyle_ ? window.sigJitterStyle_() : '') + '" />' : '') + '</div>' +
        '<div style="border-top:1px solid #666666;margin-top:4px;padding-top:3px;font-size:10px;color:#333333">امضا و تاریخ</div></div>';
    }
    // ===== v2.6: بارگیری‌ها (هر ماشین با راننده، پلاک، اقلام و امضای خودش) در برگه‌ی چاپی و PDF =====
    function tripsPrintHtml_(wb) {
      const trips = wb.trips || [];
      if (!trips.length) return '';
      const td = 'border:1px solid #999999;padding:4px;text-align:center;font-size:11px;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important';
      const rows = trips.map((t, i) => {
        const items = (t.lines || []).map(l => {
          const it = (state.items || []).find(x => x.id === l.itemId) || {};
          return esc(it.name || '') + ' (' + esc(it.size || '') + ') × ' + faNum(l.cartons, 0) + ' کارتن';
        }).join('<br>');
        const total = (t.lines || []).reduce((s, l) => s + (Number(l.cartons) || 0), 0);
        return '<tr><td style="' + td + '">' + faNum(i + 1, 0) + '</td>' +
          '<td style="' + td + '">' + esc(t.date || '') + ' ' + esc(t.time || '') + '</td>' +
          '<td style="' + td + '">' + esc(t.driver || '—') + '<br><span style="font-size:10px">' + esc(t.phone || '') + '</span></td>' +
          '<td style="' + td + '">' + esc(t.vehicle || '—') + '</td>' +
          '<td style="' + td + ';text-align:right">' + items + '</td>' +
          '<td style="' + td + '">' + faNum(total, 0) + '</td>' +
          '<td style="' + td + '">' + (t.sig ? '<img src="' + t.sig + '" alt="امضای راننده" style="height:44px;max-width:120px;background:#ffffff;color:#111111;filter:none">' + (t.driver ? '<div style="font-size:9px;color:#111111;margin-top:1px">' + esc(t.driver) + '</div>' : '') : '—') + '</td></tr>';
      }).join('');
      const totalCartons = (wb.items || []).reduce((s, l) => s + (Number(l.cartons) || 0), 0);
      const loaded = (wb.items || []).reduce((s, l) => s + (Number(l.loaded) || 0), 0);
      const th = 'border:1px solid #999999;padding:5px;background:#eeeeee !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important;font-size:11px';
      return '<div style="margin-top:12px"><div style="font-weight:700;font-size:12px;margin-bottom:4px">بارگیری‌ها: ' + faNum(trips.length, 0) + ' ماشین · بارگیری‌شده ' + faNum(loaded, 0) + ' از ' + faNum(totalCartons, 0) + ' کارتن</div>' +
        '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + '">ردیف</th><th style="' + th + '">تاریخ و ساعت</th><th style="' + th + '">راننده</th><th style="' + th + '">ماشین / پلاک</th><th style="' + th + '">اقلام بارگیری‌شده</th><th style="' + th + '">کارتن</th><th style="' + th + '">امضا</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }

    function buildReceiptHtml(wb, isLoading = false) {
      let c = 0, m = 0, kg = 0, vsum = 0;
      const cols = RCOLS.filter(col => isOn('rCols', col));
      const td = 'border:1px solid #999999;padding:5px;text-align:center;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important';
      const rows = (wb.items || []).map((l, ri) => {
        const it = state.items.find(i => i.id === l.itemId) || {};
        const m2 = lineM2_(l, it);
        const w = (Number(l.cartons) || 0) * (Number(it.weightPerCarton) || 0);
        // ارزش: اگر سطر ارزش ذخیره‌شده دارد همان، وگرنه با نرخ فعلی
        const lv = (Number(l.value) > 0) ? Number(l.value) : m2 * (it.valuePerM2 || 0);
        const remain = l.cartons - (l.loaded || 0);
        c += l.cartons; m += m2; kg += w; vsum += lv;
        const ctx = { cartons: l.cartons, m2, w, lv };
        return '<tr' + (ri % 2 ? ' style="background:#f5f5f5"' : '') + '>' + cols.map(col => '<td style="' + td + (col.right ? ';text-align:right' : '') + '">' + col.cell(it, ctx) + '</td>').join('') +
          (isLoading ? '<td style="' + td + '">' + faNum(remain, 0) + '</td><td style="' + td + '">' + faNum(l.loaded || 0, 0) + '</td>' : '') + '</tr>';
      }).join('');
      const th = 'border:1px solid #999999;padding:6px;background:#eeeeee !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important';
      const foot = cols.map(col => {
        if (col.k === 'cartons') return fmtC(c);
        if (col.k === 'm2') return faNum(m);
        if (col.k === 'wt') return faNum(kg);
        if (col.k === 'val') return faNum(vsum);
        return '';
      });
      const title = isLoading ? 'رسید بارگیری مانده' : 'حواله خروجی';
      // امضای راننده از آخرین بارگیری؛ قبلاً فقط ریز داخل جدول بارگیری بود
      // و در تم شب روی مشکی دیده نمی‌شد.
      const signedTrips = (wb.trips || []).filter(t => t && t.sig);
      const lastTrip = signedTrips[signedTrips.length - 1] || null;
      const driverSig = lastTrip ? lastTrip.sig : '';
      const driverSigName = (lastTrip && lastTrip.driver) || wb.driverName || '';
      const firstCol = cols.findIndex(col => ['cartons','m2','wt','val'].includes(col.k));
      const labelSpan = Math.max(1, firstCol === -1 ? cols.length : firstCol);
      return '<div class="paper-receipt" style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important;padding:12px;position:relative">' +
        watermarkHtml() +
        '<div style="position:relative;z-index:1">' +
        receiptHeaderHtml(title, wb.date, 'تاریخ حواله', wb.time, false, true) +
        historicalM2Notice_(wb.items) +
        '<div style="display:flex;justify-content:space-between;margin:10px 2px;font-size:13px"><span>شماره حواله: <b>' + esc(wb.no) + '</b></span><span>تاریخ حواله: <b>' + dateTextOf(wb.date) + '</b>' + (wb.time ? ' · ساعت: <b>' + esc(wb.time) + '</b>' : '') + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;margin:0 2px 8px;border:1px solid #cccccc;border-radius:8px;padding:7px 9px;background:#ffffff"><span>مشتری: <b>' + esc(wb.customer || '') + '</b> · تماس: ' + esc(wb.phone || wb.customerTel || '-') + ' · شهر مقصد: ' + esc(wb.city || '-') + (wb.colleague ? ' · همکار: ' + esc(wb.colleague) : '') + '</span><span>تاریخ ثبت: <b>' + dateTextOf(todayISO()) + '</b> · ساعت: <b>' + nowTime() + '</b></span></div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:11.5px"><thead><tr>' +
          cols.map(col => '<th style="' + th + '">' + col.t + '</th>').join('') +
          (isLoading ? '<th style="' + th + '">مانده</th><th style="' + th + '">بارگیری</th>' : '') +
          '</tr></thead><tbody>' + rows + '</tbody>' +
          '<tfoot><tr style="font-weight:700;background:#ffffff !important;color:#111111 !important"><td colspan="' + labelSpan + '" style="border:1px solid #999999;padding:5px;text-align:center;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important">جمع</td>' +
          cols.slice(labelSpan).map((col, idx) => '<td style="border:1px solid #999999;padding:5px;text-align:center;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important">' + foot[labelSpan + idx] + '</td>').join('') +
          (isLoading ? '<td colspan="2"></td>' : '') + '</tr></tfoot></table>' +
        // خلاصه‌ی بار برای بیمه‌ی محموله: ارزش تقریبی کل در یک کادر مشخص
        '<div style="margin-top:10px;border:1.5px solid #111111;border-radius:10px;padding:8px 10px;background:#f5f5f5">' +
          '<div style="font-weight:700;color:#111111;font-size:12.5px;margin-bottom:5px">خلاصه‌ی بار — برآورد ارزش (برای بیمه)</div>' +
          '<div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12.5px">' +
            '<span>کارتن: <b>' + fmtC(c) + '</b></span>' +
            '<span>متراژ: <b>' + faNum(m) + '</b></span>' +
            '<span>وزن: <b>' + faNum(kg) + '</b> کیلو</span>' +
            '<span>ارزش تقریبی کل: <b style="font-size:13.5px">' + (vsum > 0 ? faNum(vsum) : 'ثبت نشده') + '</b></span>' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:10px;font-size:12px">راننده: <b>' + esc(wb.driverName || '-') + '</b> · تلفن: ' + esc(wb.driverPhone || '-') + ' · ماشین: ' + esc(wb.driverInfo || '-').replace(/\n/g, ' · ') + '</div>' +
        tripsPrintHtml_(wb) +
        '<div style="display:flex;gap:20px;margin-top:22px;background:#ffffff">' +
          sigBlock('مسئول انبار', (wb.signatures && wb.signatures.warehouse) || state.settings.stockSig || '', state.settings.manager || '') +
          sigBlock('تحویل‌گیرنده (مشتری)', (wb.signatures && wb.signatures.customer) || wb.signCustomer || state.settings.custSig || '', wb.customer || '') +
          sigBlock('راننده / تحویل‌گیرنده بار', driverSig, driverSigName) +
        '</div>' +
        (state.settings.receiptFooter ? '<div style="margin-top:10px;padding:8px 10px;border:1px solid #111111;border-radius:8px;background:#ffffff;color:#111111;font-size:12px;white-space:pre-line">' + esc(state.settings.receiptFooter) + '</div>' : '') +
        '<div style="margin-top:14px;font-size:12px;color:#333333;text-align:center;font-weight:600">آدرس انبار: ' + esc(state.settings.address || '-') + (state.settings.phone ? ' · تلفن مسئول انبار: ' + esc(state.settings.phone) : '') + '</div>' +
        footLogoHtml() + '</div></div>';
    }
    function buildIncomingHtml(rec) {
      let c = 0, m = 0;
      const rows = (rec.items || []).map(l => {
        const it = state.items.find(i => i.id === l.itemId) || {};
        const m2 = (Number(l.m2) > 0) ? Number(l.m2) : lineM2_(l, it);
        c += l.cartons; m += m2;
        const td = 'border:1px solid var(--surface-2);padding:5px;text-align:center';
        return '<tr><td style="' + td + '">' + esc(l.code || it.code || '') + '</td><td style="' + td + ';text-align:right">' + esc(l.name || it.name || '') + '</td>' +
          '<td style="' + td + '">' + esc(l.size || it.size || '') + '</td>' + (showOpt('rGrade') ? '<td style="' + td + '">' + esc(gradeShow(it.grade)) + '</td>' : '') + '' +
          '<td style="' + td + '">' + fmtC(l.cartons) + '</td><td style="' + td + '">' + faNum(m2) + '</td></tr>';
      }).join('');
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      return '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--surface);color:var(--muted);padding:12px;position:relative">' +
        watermarkHtml() +
        '<div style="position:relative;z-index:1">' +
        receiptHeaderHtml('حواله ورودی', rec.date, 'تاریخ حواله', rec.time, false, true) +
        '<div style="display:flex;justify-content:space-between;margin:10px 2px;font-size:13px"><span>شماره حواله: <b>' + esc(rec.no || '-') + '</b></span><span>تاریخ حواله: <b>' + dateTextOf(rec.date) + '</b></span></div>' +
        '<div style="font-size:12px;margin:0 2px 8px">شرکت / تأمین‌کننده: <b>' + esc(rec.supplier || '-') + '</b></div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:11.5px"><thead><tr>' +
          '<th style="' + th + '">کد</th><th style="' + th + '">نام طرح</th><th style="' + th + '">سایز</th>' + (showOpt('rGrade') ? '<th style="' + th + '">گرید</th>' : '') + '<th style="' + th + '">کارتن</th><th style="' + th + '">متراژ</th>' +
          '</tr></thead><tbody>' + rows + '</tbody>' +
          '<tfoot><tr style="font-weight:700"><td colspan="4" style="border:1px solid var(--surface-2);padding:5px;text-align:center">جمع</td><td style="border:1px solid var(--surface-2);padding:5px;text-align:center">' + fmtC(c) + '</td><td style="border:1px solid var(--surface-2);padding:5px;text-align:center">' + faNum(m) + '</td></tr></tfoot></table>' +
        '<div style="margin-top:10px;font-size:12px">راننده و ماشین: ' + esc(rec.driver || '-') + '</div>' +
        (rec.notes ? '<div style="margin-top:4px;font-size:12px">توضیح: ' + esc(rec.notes) + '</div>' : '') +
        '<div style="display:flex;gap:20px;margin-top:22px">' +
          sigBlock('مسئول انبار', state.settings.stockSig || '', state.settings.manager || '') +
          sigBlock('تحویل‌دهنده (شرکت)', '') +
        '</div>' +
        '</div></div>';
    }


    // ==================== گزارش ماهانه (شمسی) ====================
    const PERSIAN_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
    function jalaliYM(iso) {
      // T12:00:00Z (نه نیمه‌شب محلی و نه ظهر محلی) تا در هر منطقه‌ی زمانی
      // تاریخ شمسی همان روز بماند و یک روز جلو/عقب نیفتد.
      const d = new Date(String(iso) + 'T12:00:00Z');
      const p = new Intl.DateTimeFormat('en-u-ca-persian', { year: 'numeric', month: 'numeric', timeZone: 'Asia/Tehran' }).formatToParts(d);
      return { y: Number(p.find(x => x.type === 'year').value), m: Number(p.find(x => x.type === 'month').value) };
    }
    function monthlyMonths_() {
      const set = {};
      const add = iso => { if (iso) { const k = jalaliYM(iso); set[k.y + '-' + k.m] = k; } };
      (state.waybills || []).forEach(w => add(w.date));
      (state.incomings || []).forEach(x => add(x.date));
      // برگشتی‌های جزئی در state.returns تاریخ جدا دارند و باید در فهرست ماه‌ها دیده شوند
      (state.returns || []).forEach(r => add(r.date));
      const now = jalaliYM(todayISO());
      set[now.y + '-' + now.m] = now;
      return Object.values(set).sort((a, b) => (b.y - a.y) || (b.m - a.m));
    }
    function monthlySelectHtml_() {
      return '<select id="mrMonth" class="full" style="width:100%">' + monthlyMonths_().map(k =>
        '<option value="' + k.y + '-' + k.m + '">' + PERSIAN_MONTHS[k.m - 1] + ' ' + faNum(k.y, 0) + '</option>').join('') + '</select>';
    }
    function monthlyPick_() {
      const v = (document.getElementById('mrMonth') || {}).value || '';
      const [y, m] = v.split('-').map(Number);
      return { y: y, m: m };
    }
    function itemOf_(id) { return (state.items || []).find(i => i.id === id) || null; }
    function monthlyOutgoing_(y, m) {
      let missingHistorical = false;
      const rows = {}; let cartons = 0, m2 = 0, value = 0, bills = 0, ret = 0, retM2 = 0, brk = 0, brkM2 = 0;
      const custs = {};
      (state.waybills || []).forEach(w => {
        const k = jalaliYM(w.date); if (k.y !== y || k.m !== m) return;
        if ((w.items || []).some(historicalM2Missing_)) missingHistorical = true;
        if (w.kind === 'return') { (w.items || []).forEach(l => { const it = itemOf_(l.itemId) || {}; ret += Number(l.cartons) || 0; retM2 += lineM2_(l, it); }); return; }
        const isBrk = w.kind === 'breakage';
        bills++;
        (w.items || []).forEach(l => {
          const it = itemOf_(l.itemId) || {};
          const c = Number(l.cartons) || 0, mm = lineM2_(l, it), v = (Number(l.value) > 0 ? Number(l.value) : mm * (Number(it.valuePerM2) || 0));
          if (isBrk) { brk += c; brkM2 += mm; return; }
          const key = (it.name || l.name || '—') + '|' + (it.size || l.size || '') + '|' + (it.grade || '');
          rows[key] = rows[key] || { name: it.name || l.name || '—', size: it.size || l.size || '', grade: it.grade || '', c: 0, m2: 0 };
          rows[key].c += c; rows[key].m2 += mm;
          cartons += c; m2 += mm; value += v;
        });
        if (!isBrk) { const cn = w.customer || '—'; custs[cn] = (custs[cn] || 0) + (w.items || []).reduce((s, l) => { const it = itemOf_(l.itemId) || {}; return s + lineM2_(l, it); }, 0); }
      });
      const billReturnIds = new Set((state.waybills || []).filter(w => w.kind === 'return').map(w => w.id));
      (state.returns || []).forEach(r => {
        if (!r.date || billReturnIds.has(r.id)) return;
        const k = jalaliYM(r.date); if (k.y !== y || k.m !== m) return;
        const it = itemOf_(r.itemId) || {};
        if (!(Number(r.m2) > 0)) missingHistorical = true;
        ret += Number(r.cartons) || 0;
        retM2 += Number(r.m2) > 0 ? Number(r.m2) : (Number(r.cartons) || 0) * (Number(it.m2PerCarton) || 0);
      });
      const list = Object.values(rows).sort((a, b) => b.m2 - a.m2);
      const topCust = Object.keys(custs).sort((a, b) => custs[b] - custs[a]).slice(0, 3);
      return { missingHistorical, list, cartons, m2, value, bills, ret, retM2, brk, brkM2, topCust, customers: Object.keys(custs).length };
    }
    function monthlyIncoming_(y, m) {
      const rows = {}; let cartons = 0, m2 = 0, count = 0; const sup = {};
      (state.incomings || []).forEach(x => {
        const k = jalaliYM(x.date); if (k.y !== y || k.m !== m) return;
        count++;
        if (x.supplier) sup[x.supplier] = (sup[x.supplier] || 0) + 1;
        (x.items || []).forEach(l => {
          const c = Number(l.cartons) || 0, mm = Number(l.m2) || 0;
          const key = (l.name || '—') + '|' + (l.size || '') + '|' + (l.grade || '');
          rows[key] = rows[key] || { name: l.name || '—', size: l.size || '', grade: l.grade || '', c: 0, m2: 0 };
          rows[key].c += c; rows[key].m2 += mm; cartons += c; m2 += mm;
        });
      });
      return { list: Object.values(rows).sort((a, b) => b.m2 - a.m2), cartons, m2, count, suppliers: Object.keys(sup) };
    }
    function monthlyHtml_(kind) {
      const p = monthlyPick_(); if (!p.y || !p.m) return '<div class="muted">ماه را انتخاب کنید</div>';
      const title = (kind === 'out' ? 'گزارش خروجی (فروش)' : 'گزارش ورودی (خرید از شرکت)') + ' — ' + PERSIAN_MONTHS[p.m - 1] + ' ' + faNum(p.y, 0);
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      const td = 'border:1px solid var(--surface-2);padding:5px;text-align:center';
      let body, summary, extra = '';
      if (kind === 'out') {
        const o = monthlyOutgoing_(p.y, p.m);
        if (o.missingHistorical) extra += '<div style="color:var(--accent);background:var(--warn-bg);padding:7px">هشدار: متراژ برخی اسناد قدیمی با نرخ فعلی محاسبه شده؛ با سند اصلی تطبیق دهید.</div>';
        body = o.list.map(r => '<tr><td style="' + td + ';text-align:right">' + esc(r.name) + ' <span style="color:var(--muted);font-size:10px">' + esc(r.size) + (r.grade ? ' · ' + esc(gradeShow(r.grade)) : '') + '</span></td><td style="' + td + '">' + fmtC(Math.round(r.c)) + '</td><td style="' + td + '">' + faNum(r.m2, 2) + '</td></tr>').join('');
        summary = 'حواله‌ها: ' + faNum(o.bills, 0) + ' · جمع کارتن: ' + fmtC(Math.round(o.cartons)) + ' · جمع متراژ: ' + faNum(o.m2, 2) + ' · ارزش: ' + faNum(Math.round(o.value)) + ' · مشتری: ' + faNum(o.customers, 0);
        if (o.list.length) extra += '<div style="margin-top:8px"><b>پرفروش‌ترین طرح‌ها:</b> ' + o.list.slice(0, 3).map(r => esc(r.name) + ' (' + faNum(r.m2, 2) + ' متر)').join('، ') + '</div>';
        if (o.topCust.length) extra += '<div><b>بیشترین خرید از مشتریان:</b> ' + o.topCust.map(c => esc(c)).join('، ') + '</div>';
        if (o.ret || o.brk) extra += '<div><b>برگشتی:</b> ' + fmtC(o.ret) + ' کارتن (' + faNum(o.retM2, 2) + ' متر) · <b>شکستگی:</b> ' + fmtC(o.brk) + ' کارتن (' + faNum(o.brkM2, 2) + ' متر)</div>';
        if (!o.list.length) body = '<tr><td colspan="3" style="' + td + '">در این ماه خروجی ثبت نشده است</td></tr>';
        const net = o.m2 - o.retM2;
        extra += '<div style="margin-top:6px"><b>خالص خروج (بعد از برگشتی):</b> ' + faNum(net, 2) + ' متر</div>';
        return '<div style="font-weight:700;margin:6px 0">' + title + '</div><div style="font-size:12px;margin-bottom:6px">' + summary + '</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="' + th + '">اسم طرح</th><th style="' + th + '">کارتن</th><th style="' + th + '">متراژ خروج</th></tr></thead><tbody>' + body + '</tbody></table>' + extra;
      }
      const inc = monthlyIncoming_(p.y, p.m);
      body = inc.list.map(r => '<tr><td style="' + td + ';text-align:right">' + esc(r.name) + ' <span style="color:var(--muted);font-size:10px">' + esc(r.size) + (r.grade ? ' · ' + esc(gradeShow(r.grade)) : '') + '</span></td><td style="' + td + '">' + fmtC(Math.round(r.c)) + '</td><td style="' + td + '">' + faNum(r.m2, 2) + '</td></tr>').join('');
      if (!inc.list.length) body = '<tr><td colspan="3" style="' + td + '">در این ماه ورودی ثبت نشده است</td></tr>';
      summary = 'رسیدهای ورودی: ' + faNum(inc.count, 0) + ' · جمع کارتن: ' + fmtC(Math.round(inc.cartons)) + ' · جمع متراژ: ' + faNum(inc.m2, 2);
      if (inc.suppliers.length) extra = '<div><b>شرکت‌ها:</b> ' + inc.suppliers.map(s => esc(s)).join('، ') + '</div>';
      return '<div style="font-weight:700;margin:6px 0">' + title + '</div><div style="font-size:12px;margin-bottom:6px">' + summary + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="' + th + '">اسم طرح</th><th style="' + th + '">کارتن</th><th style="' + th + '">متراژ ورود</th></tr></thead><tbody>' + body + '</tbody></table>' + extra;
    }
    function showMonthly(kind) { document.getElementById('monthlyOut').innerHTML = monthlyHtml_(kind); }
    function shareMonthlyPdf(kind) {
      const p = monthlyPick_(); if (!p.y || !p.m) { toast('ماه را انتخاب کنید'); return; }
      const html = '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--black-gloss);color:var(--warn-bg);padding:12px">' + reportHeaderHtml() + monthlyHtml_(kind) + '</div>';
      sharePdfFromHtml_(html, (kind === 'out' ? 'گزارش-خروجی-' : 'گزارش-ورودی-') + p.y + '-' + p.m + '.pdf', 'گزارش ماهانه');
    }
    function renderMonthly() {
      const sel = document.getElementById('mrMonthWrap'); if (sel) sel.innerHTML = monthlySelectHtml_();
      document.getElementById('monthlyOut').innerHTML = '';
    }

    function syncThemeToggle_() {
      const dark = document.body.classList.contains('theme-dark');
      const b = document.getElementById('themeToggle');
      if (b) {
        b.setAttribute('aria-pressed', dark ? 'true' : 'false');
        b.setAttribute('aria-label', dark ? 'تم شب روشن است؛ برای تم روز بزن' : 'تم روز روشن است؛ برای تم شب بزن');
        b.title = dark ? 'تم روز' : 'تم شب';
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? 'var(--black-gloss)' : 'var(--accent)');
    }
    window.syncThemeToggle_ = syncThemeToggle_;
    function toggleTheme() {
      const on = !document.body.classList.contains('theme-dark');
      document.body.classList.toggle('theme-dark', on);
      localStorage.setItem('themeDark', on ? '1' : '0');
      syncThemeToggle_();
      if (typeof loadThemePartsToForm === 'function') loadThemePartsToForm();
    }
    function applyStoredTheme() { const v = localStorage.getItem('themeDark'); document.body.classList.toggle('theme-dark', v === null ? true : v === '1'); if (localStorage.getItem('themeAccent') === 'emerald') document.body.classList.add('emerald'); syncThemeToggle_(); }
    function locationMapHtml() {
      const groups = {};
      (state.items || []).forEach(i => {
        const parts = String(i.location || '').split(/[+,،\/]/).map(s => s.trim()).filter(Boolean);
        (parts.length ? parts : ['بدون جایگاه']).forEach(p => { groups[p] = groups[p] || { n: 0, m2: 0 }; groups[p].n++; groups[p].m2 += (Number(i.stockM2) || 0) / parts.length; });
      });
      const keys = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'fa'));
      if (!keys.length) return '<div class="empty">جایگاهی ثبت نشده است</div>';
      return '<div style="display:flex;flex-wrap:wrap;gap:8px">' + keys.map(k => {
        const g = groups[k]; const hot = g.m2 > 200;
        return '<div style="min-width:92px;padding:10px;border-radius:12px;text-align:center;background:' + (hot ? 'var(--accent-bright)' : 'var(--danger-bg)') + ';color:' + (hot ? 'var(--surface)' : 'var(--accent)') + ';box-shadow:0 2px 6px color-mix(in srgb, var(--black-gloss) 8%, transparent)"><div style="font-weight:700;font-size:15px">' + esc(k) + '</div><div style="font-size:11px;margin-top:4px">' + faNum(g.n, 0) + ' طرح</div><div style="font-size:11px">' + faNum(Math.round(g.m2)) + ' متر</div></div>';
      }).join('') + '</div>';
    }

    // ===== بخش A: پیام فصلی، صدای انبار، وضعیت پشتیبان، شماره حواله هوشمند =====
    function persianParts_() {
      const d = new Date();
      const p = new Intl.DateTimeFormat('en-u-ca-persian', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Tehran' }).formatToParts(d);
      return { y: Number(p.find(x => x.type === 'year').value), m: Number(p.find(x => x.type === 'month').value), d: Number(p.find(x => x.type === 'day').value) };
    }
    function setSeasonBanner() {
      const el = document.getElementById('seasonBanner'); if (!el) return;
      const p = persianParts_();
      let text = '', bg = 'var(--accent-bright)';
      if (p.m === 9 && p.d === 30) { text = 'شب یلدا مبارک! امشب، انار و حافظ را فراموش نکنید.'; bg = 'var(--info)'; }
      else if (p.m === 12 && p.d >= 20) { text = 'نوروز نزدیک است؛ انبار را تمیز و مرتب کنیم تا سال نو با نظم شروع شود.'; bg = 'var(--success)'; }
      else if (p.m >= 1 && p.m <= 3) { text = 'بهار است؛ زمان نوسازی و خانه‌تکانی، فروش را پرانرژی کنیم.'; bg = 'var(--success)'; }
      else if (p.m >= 4 && p.m <= 6) { text = 'تابستان است؛ کاشی‌های خنک و روشن پیشنهاد می‌شوند.'; bg = 'var(--info)'; }
      else if (p.m >= 7 && p.m <= 9) { text = 'پاییز است؛ روزهای خوبی برای فروش و بارگیری.'; bg = 'var(--accent-bright)'; }
      else { text = 'زمستان است؛ گرمای خانه با کاشی‌های گرم‌رنگ.'; bg = 'var(--info)'; }
      el.style.cssText='margin:6px 0 10px;padding:10px 12px;border-radius:12px;color:var(--surface);font-size:13px;background:' + bg + ';box-shadow:0 4px 12px color-mix(in srgb, var(--black-gloss) 12%, transparent)';
      el.textContent = text;
    }
    function playSfx(kind) {
      try {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        const ctx = window.__actx || (window.__actx = new C());
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = 'sine'; o.frequency.value = kind === 'ok' ? 880 : 520;
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (kind === 'ok' ? 0.22 : 0.1));
        o.start(); o.stop(ctx.currentTime + 0.25);
      } catch (e) {}
    }
    function renderBackupStatus() {
      const el = document.getElementById('backupStatus'); if (!el) return;
      const lb = Number(localStorage.getItem('lastBackupAt') || 0), ls = Number(localStorage.getItem('lastServerSendAt') || 0);
      const day = 86400000, now = Date.now();
      const tone = t => t === 0 ? 'var(--accent)' : (now - t < 2 * day ? 'var(--success)' : 'var(--accent-bright)');
      const fmt = t => t ? new Date(t).toLocaleString(calLocale()) : 'هنوز نه';
      el.innerHTML = '<div style="font-weight:700;margin-bottom:6px">وضعیت پشتیبان</div>' +
        '<div style="font-size:13px;color:' + tone(lb) + '">● پشتیبان روی گوشی: ' + fmt(lb) + '</div>' +
        '<div style="font-size:13px;color:' + tone(ls) + ';margin-top:4px">● ارسال به سرور: ' + fmt(ls) + '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin-top:4px">سبز یعنی در دو روز اخیر، نارنجی یعنی قدیمی است.</div>';
    }
    function nextWaybillNo() {
      const nums = (state.waybills || []).map(w => parseInt(String(w.no).replace(/[^0-9]/g, ''), 10)).filter(n => !isNaN(n));
      return String((nums.length ? Math.max.apply(null, nums) : 0) + 1);
    }
    function refreshWaybillHints() {
      const inp = document.getElementById('wbNo');
      if (inp && !inp.value) inp.placeholder = 'پیشنهاد: ' + nextWaybillNo();
    }
    // اتصال به رویدادهای موجود
    const __toastOrig = toast;
    toast = function (m) { __toastOrig(m); if (/ثبت شد|ذخیره شد|منتشر شد|تأیید شد|فرستاده شد/.test(String(m))) playSfx('ok'); };
    const __renderAllOrig = renderAll;
    renderAll = function () { __renderAllOrig(); setSeasonBanner(); renderBackupStatus(); refreshWaybillHints(); const vb = document.getElementById('voiceCfgBox'); if (vb && !vb.dataset.ready) { renderVoiceCfg(); vb.dataset.ready = '1'; } };


    // ===== راهنمای جایگاه + لحن دوستانه =====
    function locationMapHl_(hl) {
      const groups = {};
      (state.items || []).forEach(i => {
        const parts = String(i.location || '').split(/[+,،\/]/).map(s => s.trim()).filter(Boolean);
        (parts.length ? parts : ['بدون جایگاه']).forEach(p => { groups[p] = groups[p] || { n: 0, m2: 0 }; groups[p].n++; groups[p].m2 += (Number(i.stockM2) || 0) / parts.length; });
      });
      const keys = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'fa'));
      if (!keys.length) return '<div class="empty">جایگاهی ثبت نشده است</div>';
      return '<div style="display:flex;flex-wrap:wrap;gap:8px">' + keys.map(k => {
        const g = groups[k]; const on = hl.has(k); const hot = g.m2 > 200;
        const bg = on ? 'var(--accent-bright)' : (hot ? 'var(--accent-bright)' : 'var(--danger-bg)');
        const fg = on ? 'var(--muted)' : (hot ? 'var(--surface)' : 'var(--accent)');
        const ring = on ? 'box-shadow:0 0 0 3px var(--accent-bright),0 6px 16px color-mix(in srgb, var(--accent-bright) 45%, transparent);transform:scale(1.06);' : 'box-shadow:0 2px 6px color-mix(in srgb, var(--black-gloss) 8%, transparent);';
        return '<div style="min-width:92px;padding:10px;border-radius:12px;text-align:center;background:' + bg + ';color:' + fg + ';transition:all .25s ease;' + ring + '"><div style="font-weight:700;font-size:15px">' + (on ? '📍 ' : '') + esc(k) + '</div><div style="font-size:11px;margin-top:4px">' + faNum(g.n, 0) + ' طرح</div><div style="font-size:11px">' + faNum(Math.round(g.m2)) + ' متر</div></div>';
      }).join('') + '</div>';
    }
    function showLocationGuide() {
      const q = (document.getElementById('locSearch').value || '').trim();
      const out = document.getElementById('locGuideOut');
      if (!q) { out.innerHTML = '<div class="empty">اسم یا کد کالا را بنویسید</div>'; return; }
      const found = (state.items || []).filter(i => String(i.name).includes(q) || String(i.code).includes(q));
      if (!found.length) { out.innerHTML = '<div class="empty">چیزی پیدا نشد؛ شاید اسمش را کمی فرق نوشته‌ایم</div>'; return; }
      const hl = new Set();
      const lines = found.map(i => {
        const parts = String(i.location || '').split(/[+,،\/]/).map(s => s.trim()).filter(Boolean);
        parts.forEach(p => hl.add(p));
        return '<div style="padding:8px 10px;border-radius:10px;background:var(--warn-bg);margin-bottom:6px;font-size:13px;color: var(--text)">🔎 <b>' + esc(i.name) + '</b> (' + esc(i.size) + ') ➜ ' + (parts.length ? '<b style="color:var(--warn-ink)">' + esc(parts.join(' و ')) + '</b>' : 'جایگاه ثبت نشده') + '</div>';
      }).join('');
      window.__guideIds = found.map(i => i.id);
      out.innerHTML = lines + '<div style="margin-top:8px">' + locationMapHl_(hl) + '</div><button class="btn btn-outline btn-block" style="margin-top:8px" onclick="whShowFromGuide()">📍 نمایش روی نقشه انبار</button>';
    }
    function toneFriendly_() { return localStorage.getItem('toneFriendly') !== '0'; }
    function toggleTone() {
      localStorage.setItem('toneFriendly', toneFriendly_() ? '0' : '1');
      toast(toneFriendly_() ? 'لحن دوستانه روشن شد 😊' : 'لحن رسمی فعال شد');
    }
    function friendlify_(m) {
      const s = String(m);
      if (/ثبت نشد/.test(s)) return 'حواله ثبت نشد. دل خودت رو خنک نکن، یه بار دیگه امتحان کن 🙏';
      if (/حواله.*ثبت شد/.test(s)) return 'آفرین! حواله ثبت شد، خوشه خو 🎉';
      if (/برگشتی.*ثبت شد/.test(s)) return 'برگشتی ثبت شد، موجودی هم برگشت 🔄 خوشه خو';
      if (/امضا/.test(s) && /(گرفته|ذخیره|ثبت)/.test(s)) return 'امضا گرفته شد، حالا ثبتش کن ✍️';
      if (/ذخیره شد/.test(s)) return 'ذخیره شد، دستت درد نکنه 🙌';
      if (/منتشر شد/.test(s)) return 'موجودی برای دوستان فرستاده شد 📢 خوشه خو';
      if (/کپی شد/.test(s)) return 'کپی شد، بفرما 👍';
      if (/حواله تکراری آماده شد/.test(s)) return 'حواله‌ی تکراری آماده‌ست؛ فقط شماره‌اش رو بزن 😉';
      if (/(ناموفق|خطا)/.test(s)) return 'یه مشکلی خورد... دل خودت رو نگیر، ببینیم چی شده: ' + s;
      return s;
    }
    const __toastTone = toast;
    toast = function (m) { __toastTone(toneFriendly_() ? friendlify_(m) : m); };


    // ===== پیام‌ها و صداهای دلخواه کاربر =====
    const VOICE_EVENTS = [
      { k: 'sig', t: 'وقتی امضا گرفته می‌شود' },
      { k: 'ok', t: 'وقتی حواله ثبت می‌شود' },
      { k: 'ret', t: 'وقتی برگشتی ثبت می‌شود' },
      { k: 'saved', t: 'وقتی چیزی ذخیره می‌شود' },
      { k: 'err', t: 'وقتی خطا یا ثبت‌نشدن پیش می‌آید' }
    ];
    function voiceCfg_() { try { return JSON.parse(localStorage.getItem('voiceMsgs') || '{}'); } catch (e) { return {}; } }
    function saveVoiceCfg_(c) { localStorage.setItem('voiceMsgs', JSON.stringify(c)); }
    function eventOf_(m) {
      const s = String(m);
      if (/امضا/.test(s) && /(گرفته|ذخیره|ثبت)/.test(s)) return 'sig';
      if (/حواله.*ثبت شد/.test(s)) return 'ok';
      if (/برگشتی.*ثبت شد/.test(s)) return 'ret';
      if (/ذخیره شد/.test(s)) return 'saved';
      if (/(ناموفق|خطا|ثبت نشد)/.test(s)) return 'err';
      return null;
    }
    function speakFa_(text) {
      try { if (!('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(text); u.lang = 'fa-IR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
    }
    function playVoiceEvent_(ev) {
      const c = voiceCfg_()[ev]; if (!c) return;
      if (c.audio) { try { new Audio(c.audio).play(); } catch (e) {} }
      else if (c.speak && c.text) speakFa_(c.text);
    }
    function renderVoiceCfg() {
      const box = document.getElementById('voiceCfgBox'); if (!box) return;
      const cfg = voiceCfg_();
      box.innerHTML = VOICE_EVENTS.map(ev => {
        const c = cfg[ev.k] || {};
        return '<div style="border-bottom:1px solid var(--surface);padding:8px 0">' +
          '<div style="font-weight:700;font-size:13px">' + ev.t + '</div>' +
          '<input id="vt-' + ev.k + '" value="' + esc(c.text || '') + '" placeholder="مثلاً: امضا گرفته شد، خوشه خو!" style="margin-top:4px">' +
          '<div style="display:flex;gap:8px;align-items:center;font-size:12px;margin-top:4px"><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="vs-' + ev.k + '" style="width:auto" ' + (c.speak ? 'checked' : '') + '> بخوان</label>' +
          '<input type="file" id="va-' + ev.k + '" accept="audio/*" style="font-size:11px"></div>' +
          '<div style="display:flex;gap:6px;margin-top:6px"><button class="btn btn-outline" style="flex:1" onclick="previewVoice(\'' + escJsAttr(ev.k) + '\')">🔊 پیش‌نمایش</button><button class="btn btn-primary" style="flex:1" onclick="saveVoice(\'' + escJsAttr(ev.k) + '\')">ذخیره</button><button class="btn btn-outline" style="flex:1" onclick="clearVoice(\'' + escJsAttr(ev.k) + '\')">پاک</button></div>' +
          (c.audio ? '<div style="font-size:11px;color:var(--ok-ink);margin-top:4px">● صدای فایل دارد</div>' : '') +
          '</div>';
      }).join('');
    }
    function saveVoice(ev) {
      const cfg = voiceCfg_();
      const cur = cfg[ev] || {};
      const text = (document.getElementById('vt-' + ev).value || '').trim();
      const speak = !!document.getElementById('vs-' + ev).checked;
      const f = document.getElementById('va-' + ev).files[0];
      const finish = audio => { cfg[ev] = { text: text, speak: speak, audio: audio !== undefined ? audio : cur.audio || '' }; saveVoiceCfg_(cfg); renderVoiceCfg(); toast('ذخیره شد، دستت درد نکنه ✨'); };
      if (f) {
        if (f.size > 150 * 1024) { toast('فایل صدا خیلی بزرگ است؛ کمتر از ۱۵۰ کیلوبایت بگذارید'); return; }
        const r = new FileReader(); r.onload = () => finish(String(r.result)); r.readAsDataURL(f);
      } else finish();
    }
    function clearVoice(ev) { const cfg = voiceCfg_(); delete cfg[ev]; saveVoiceCfg_(cfg); renderVoiceCfg(); toast('پاک شد'); }
    function previewVoice(ev) {
      const c = voiceCfg_()[ev] || {};
      const text = (document.getElementById('vt-' + ev).value || '').trim() || (VOICE_EVENTS.find(x => x.k === ev) || {}).t;
      toast(text);
      if (c.audio) { try { new Audio(c.audio).play(); } catch (e) {} }
      else if (document.getElementById('vs-' + ev).checked) speakFa_(text);
    }
    const __toastVoice = toast;
    toast = function (m) {
      const ev = eventOf_(m);
      const c = ev ? (voiceCfg_()[ev] || {}) : {};
      if (ev && c.text) { __toastOrig(c.text); }
      else { __toastVoice(m); }
      if (ev && (c.audio || c.speak)) playVoiceEvent_(ev);
    };


    // ===== PDF داخل برنامه (بدون کتابخانه‌ی خارجی) =====
    async function renderHtmlToJpeg_(html, opts) {
      const paperWhite = !!(opts && opts.paperWhite);
      const W = 794;
      const host = document.createElement('div');
      host.style.cssText='position:fixed;left:-10000px;top:0;width:' + W + 'px;background:' + (paperWhite ? '#ffffff' : 'var(--surface)') + ';color:' + (paperWhite ? '#111111' : 'inherit') + ';direction:rtl;';
      host.innerHTML = html; document.body.appendChild(host);
      await new Promise(r => setTimeout(r, 120));
      const H = Math.max(200, Math.ceil(host.scrollHeight)); document.body.removeChild(host);
      const parsed = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').body.firstElementChild;
      const inner = new XMLSerializer().serializeToString(parsed);
      const xhtml = '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + W + 'px;height:' + H + 'px;background:' + (paperWhite ? '#ffffff' : 'var(--surface)') + ';direction:rtl;font-family:Vazirmatn,Tahoma,Arial,sans-serif;color:' + (paperWhite ? '#111111' : 'var(--black-gloss)') + ';">' + inner + '</div>';
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + xhtml + '</foreignObject></svg>';
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('رندر گزارش ناموفق بود')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
      const S = 2, cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
      const ctx = cv.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.scale(S, S); ctx.drawImage(img, 0, 0, W, H);
      const jpeg = await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('تبدیل تصویر ناموفق بود')), 'image/jpeg', 0.92));
      return { bytes: new Uint8Array(await jpeg.arrayBuffer()), pw: cv.width, ph: cv.height, W: W, H: H };
    }
    function buildPdfFromJpeg_(im) {
      const enc = new TextEncoder(), parts = [], offs = [];
      let len = 0;
      const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
      const wpt = (im.W * 0.75).toFixed(2), hpt = (im.H * 0.75).toFixed(2);
      const content = enc.encode('q ' + wpt + ' 0 0 ' + hpt + ' 0 0 cm /Im0 Do Q');
      push('%PDF-1.4\n');
      const objs = {
        1: '<< /Type /Catalog /Pages 2 0 R >>',
        2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wpt + ' ' + hpt + '] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>'
      };
      for (let n = 1; n <= 5; n++) {
        offs[n] = len;
        if (n === 4) { push('4 0 obj\n<< /Length ' + content.length + ' >>\nstream\n'); push(content); push('\nendstream\nendobj\n'); }
        else if (n === 5) { push('5 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + im.pw + ' /Height ' + im.ph + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n'); push(im.bytes); push('\nendstream\nendobj\n'); }
        else push(n + ' 0 obj\n' + objs[n] + '\nendobj\n');
      }
      const xref = len;
      let x = 'xref\n0 6\n0000000000 65535 f \n';
      for (let n = 1; n <= 5; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
      push(x);
      push('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
      const out = new Uint8Array(len); let p = 0;
      parts.forEach(b => { out.set(b, p); p += b.length; });
      return new Blob([out], { type: 'application/pdf' });
    }
    async function makePdfFromHtml_(html, opts) { return buildPdfFromJpeg_(await renderHtmlToJpeg_(html, opts)); }
    async function sharePdfFromHtml_(html, name, title, onShared, opts) {
      toast('در حال ساخت PDF...');
      try {
        const blob = await makePdfFromHtml_(html, opts);
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        showSendBar(blob, name, title, onShared);
      } catch (e) { toast('ساخت PDF ناموفق: ' + (e.message || e)); }
    }


    // ===== نقشه انبار: ۷۰ متر طول × ۳۰ متر عرض، شش ردیف موازی، هر ردیف ۱۰ قسمت ۷ متری =====
    // عرض (۳۰ متر) = A(3) + راهرو(4) + BR(3) + BL(3) + راهرو(4) + CR(3) + CL(3) + راهرو(4) + D(3)
    const WH_ROWS = [
      { k: 'A', v0: 0, v1: 3 }, { k: 'BR', v0: 7, v1: 10 }, { k: 'BL', v0: 10, v1: 13 },
      { k: 'CR', v0: 17, v1: 20 }, { k: 'CL', v0: 20, v1: 23 }, { k: 'D', v0: 27, v1: 30 }
    ];
    const WH_AISLES = [[3, 7], [13, 17], [23, 27]];
    const WH_LEN = 70, WH_WID = 30, WH_U = 10, WH_PARTS = 10;
    const WH_CODE = /^(BR|BL|CR|CL|A|D)(10|[1-9])$/;
    let whSel = null, whQuery = '', whHlIds = new Set();
    let whView = { scale: 1, x: 0, y: 0 }, whGeom = null, whFocusPending = false, whSuggestOn = false, whSuppressClick = false;
    function whPref() { try { return Object.assign({ orient: 'v', mirror: false }, JSON.parse(localStorage.getItem('whMapPref') || '{}')); } catch (e) { return { orient: 'v', mirror: false }; } }
    function whSetPref(p) { localStorage.setItem('whMapPref', JSON.stringify(Object.assign(whPref(), p))); }
    function whPt(u, v) {
      const p = whPref();
      if (p.orient === 'v') return [(p.mirror ? v : (WH_WID - v)) * WH_U, (WH_LEN - u) * WH_U];
      return [(WH_LEN - u) * WH_U, (p.mirror ? (WH_WID - v) : v) * WH_U];
    }
    function whRect(u0, u1, v0, v1) {
      const a = whPt(u0, v0), b = whPt(u1, v1);
      return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
    }
    function whTokens_(loc) {
      const raw = String(loc || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).toUpperCase().split(/[\s+,،\/;|]+/).filter(Boolean);
      const out = [];
      for (let i = 0; i < raw.length; i++) {
        const t = raw[i].replace(/[-_]/g, '');
        if (/^(BR|BL|CR|CL|A|D)$/.test(t) && i + 1 < raw.length && /^(10|[1-9])$/.test(raw[i + 1])) { out.push(t + raw[i + 1]); i++; }
        else out.push(t);
      }
      return out;
    }
    function whCellsOf_(it) { return Array.from(new Set(whTokens_(it.location).filter(t => WH_CODE.test(t)))); }
    function whIndex_() {
      const map = {}, unplaced = [];
      (state.items || []).forEach(it => {
        const cells = whCellsOf_(it);
        if (!cells.length) unplaced.push(it);
        cells.forEach(c => { (map[c] = map[c] || []).push({ it: it, n: cells.length }); });
      });
      return { map: map, unplaced: unplaced };
    }
    function whMatch_(q, it) {
      if (window.smartScore) return window.smartScore(q, it) > 0;
      const n = s => String(s || '').replace(/\s+/g, '').toLowerCase();
      return n([it.name, it.code, it.size].join(' ')).includes(n(q));
    }
    function whHlCodes_() {
      const set = new Set(); let matched = 0, noCell = 0;
      (state.items || []).forEach(it => {
        if (whHlIds.has(it.id) || (whQuery && whMatch_(whQuery, it))) {
          matched++; const c = whCellsOf_(it); if (!c.length) noCell++; c.forEach(x => set.add(x));
        }
      });
      return { set: set, matched: matched, noCell: noCell };
    }
    function whCore_() { return window.WhMapCore || null; }
    function whCellEntries_(idx, code) {
      return (idx.map[code] || []).map(x => ({
        it: x.it, n: x.n, brand: x.it.brand || 'سایر',
        m2: (x.it.cellStock && x.it.cellStock[code] != null)
          ? (Number(x.it.cellStock[code]) || 0)
          : (Number(x.it.stockM2) || 0) / x.n
      }));
    }
    function whCellM2_(idx, code) { return whCellEntries_(idx, code).reduce((t, e) => t + e.m2, 0); }
    function whAllCells_(idx) {
      const out = [];
      WH_ROWS.forEach(row => { for (let k = 1; k <= WH_PARTS; k++) { const code = row.k + k; out.push({ code, m2: whCellM2_(idx, code), count: (idx.map[code] || []).length }); } });
      return out;
    }
    function whRouteTarget_(hl) {
      if (whSel) return whSel;
      const codes = Array.from(hl.set || []);
      return codes.length ? codes[0] : null;
    }
    function whArrow_(E, e) {
      const B = [E[0] - e[0] * 12, E[1] - e[1] * 12], pr = [-e[1], e[0]];
      return '<polygon points="' + E[0] + ',' + E[1] + ' ' + (B[0] + pr[0] * 6) + ',' + (B[1] + pr[1] * 6) + ' ' + (B[0] - pr[0] * 6) + ',' + (B[1] - pr[1] * 6) + '" style="fill:var(--muted)"/>';
    }
    /* پشته پالت سه‌بعدی ملایم: رویه + دو پهلو + خط لایه‌ها؛ بلندی با متراژ */
    function whStack_(r, entries, m2) {
      const core = whCore_();
      const dom = core ? core.dominantBrand(entries) : { brand: entries.length ? entries[0].brand : '' };
      const col = core ? core.brandColor(dom.brand) : { top: 'var(--accent-bright)', side: 'var(--accent-bright)', dark: 'var(--accent-bright)', text: 'var(--muted)' };
      const layers = core ? core.stackLayers(m2) : (m2 > 0 ? 2 : 0);
      if (!layers) return { svg: '', col, dom, layers: 0, topY: r.y + r.h / 2 };
      const ix = Math.min(7, r.w * 0.2), iy = Math.min(9, r.h * 0.16);
      const x0 = r.x + ix, x1 = r.x + r.w - ix, y0 = r.y + iy, y1 = r.y + r.h - iy;
      const H = 7 + layers * 4, dx = 5, dy = -H;
      const A = [x0, y0], B = [x1, y0], C = [x1, y1], D = [x0, y1];
      const A2 = [A[0] + dx, A[1] + dy], B2 = [B[0] + dx, B[1] + dy], C2 = [C[0] + dx, C[1] + dy], D2 = [D[0] + dx, D[1] + dy];
      const pts = a => a.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
      let g = '<g pointer-events="none">';
      /* پالت چوبی زیر پشته */
      g += '<rect x="' + (x0 - 2) + '" y="' + (y1 - 1) + '" width="' + (x1 - x0 + 4) + '" height="4" rx="1" style="fill:var(--accent-bright)" style="stroke:var(--accent-bright)" stroke-width="0.6"/>';
      g += '<polygon points="' + pts([D, C, C2, D2]) + '" style="fill:\' + col.side + \'" style="stroke:color-mix(in srgb, var(--black-gloss) 25%, transparent)" stroke-width="0.7"/>';
      g += '<polygon points="' + pts([B, C, C2, B2]) + '" style="fill:\' + col.dark + \'" style="stroke:color-mix(in srgb, var(--black-gloss) 25%, transparent)" stroke-width="0.7"/>';
      for (let i = 1; i < layers; i++) {
        const t = i / layers;
        const ly = y1 + dy * t;
        g += '<line x1="' + (x0 + dx * t) + '" y1="' + ly + '" x2="' + (x1 + dx * t) + '" y2="' + ly + '" stroke="color-mix(in srgb, var(--surface) 45%, transparent)" stroke-width="1"/>';
      }
      g += '<polygon points="' + pts([A2, B2, C2, D2]) + '" style="fill:\' + col.top + \'" style="stroke:color-mix(in srgb, var(--black-gloss) 30%, transparent)" stroke-width="0.8"/>';
      g += '</g>';
      return { svg: g, col, dom, layers, topY: (y0 + y1) / 2 + dy, dx };
    }
    function whSvg_(idx, hl) {
      const core = whCore_();
      const p = whPref(), vert = p.orient === 'v';
      const W = vert ? WH_WID * WH_U : WH_LEN * WH_U, H = vert ? WH_LEN * WH_U : WH_WID * WH_U;
      const PX = vert ? 16 : 46, PY = 52;
      whGeom = { W, H, PX, PY, vert, centers: {} };
      let s = '<svg class="wh-svg" viewBox="' + (-PX) + ' ' + (-PY) + ' ' + (W + 2 * PX) + ' ' + (H + 2 * PY) + '" style="' + (vert ? 'width:100%' : 'width:980px') + ';height:auto;direction:ltr;display:block" font-family="inherit" role="img" aria-label="نقشه سه‌بعدی انبار">';
      s += '<defs><linearGradient id="whFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--warn-bg)"/><stop offset="1" style="stop-color:var(--gold-soft)"/></linearGradient></defs>';
      s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="10" fill="url(#whFloor)" style="stroke:var(--surface-2)" stroke-width="2.5"/>';
      WH_AISLES.forEach((a, ai) => {
        const r = whRect(0, WH_LEN, a[0], a[1]); const vm = (a[0] + a[1]) / 2;
        s += '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" style="fill:var(--gold-soft)"/>';
        const P0 = whPt(1.5, vm), P1 = whPt(WH_LEN - 1.5, vm), L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), d = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L];
        s += '<line x1="' + P0[0] + '" y1="' + P0[1] + '" x2="' + P1[0] + '" y2="' + P1[1] + '" style="stroke:var(--border)" stroke-width="2" stroke-dasharray="9 7"/>';
        s += whArrow_(P0, [-d[0], -d[1]]) + whArrow_(P1, d);
        const C = whPt(WH_LEN / 2, vm);
        s += '<text x="' + C[0] + '" y="' + C[1] + '" font-size="9" style="fill:var(--muted)" text-anchor="middle" dy=".35em"' + (vert ? ' transform="rotate(-90 ' + C[0] + ' ' + C[1] + ')"' : '') + '>راهروی ' + ['اول', 'دوم', 'سوم'][ai] + ' ماشین · ' + faNum(a[1] - a[0], 0) + ' متر</text>';
        const G = whPt(0, vm);
        s += '<circle cx="' + G[0] + '" cy="' + G[1] + '" r="5" style="fill:var(--success)" style="stroke:var(--surface)" stroke-width="2" pointer-events="none"/>';
      });
      /* برچسب ردیف‌ها */
      WH_ROWS.forEach(row => {
        const mid = (row.v0 + row.v1) / 2, lp = whPt(WH_LEN + 3, mid);
        s += '<text x="' + lp[0] + '" y="' + lp[1] + '" font-size="15" font-weight="800" style="fill:var(--accent-bright)" text-anchor="middle" dy=".35em">' + row.k + '</text>';
      });
      /* جایگاه‌ها: اول دورترها تا پشته نزدیک روی آن‌ها بیاید */
      const cells = [];
      WH_ROWS.forEach(row => {
        for (let k = 1; k <= WH_PARTS; k++) {
          const code = row.k + k;
          const r = whRect((k - 1) * (WH_LEN / WH_PARTS), k * (WH_LEN / WH_PARTS), row.v0, row.v1);
          cells.push({ code, r });
          whGeom.centers[code] = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
        }
      });
      cells.sort((a, b) => (a.r.y - b.r.y) || (a.r.x - b.r.x));
      cells.forEach(({ code, r }) => {
        const entries = whCellEntries_(idx, code);
        const m2 = entries.reduce((t, e) => t + e.m2, 0);
        const stack = whStack_(r, entries, m2);
        const isHl = hl.set.has(code), isSel = whSel === code;
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        s += '<g data-cell="' + code + '" data-n="' + entries.length + '" data-hl="' + (isHl ? 1 : 0) + '" onclick="whSelect(\'' + escJsAttr(code) + '\')" style="cursor:pointer">';
        s += '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" fill="' + (entries.length ? stack.col.top : 'var(--warn-bg)') + '" fill-opacity="' + (entries.length ? 0.16 : 1) + '" stroke="' + (isSel ? 'var(--accent-bright)' : 'var(--muted)') + '" stroke-width="' + (isSel ? 3 : 1) + '"' + (entries.length ? '' : ' stroke-dasharray="4 3"') + ' rx="3"/>';
        s += stack.svg;
        if (isHl) s += '<rect class="wh-hl-rect" x="' + (r.x + 1) + '" y="' + (r.y + 1) + '" width="' + (r.w - 2) + '" height="' + (r.h - 2) + '" rx="4" fill="none" style="stroke:var(--accent)" stroke-width="3" pointer-events="none"/>';
        if (entries.length) {
          s += '<text x="' + (cx + (stack.dx || 0)) + '" y="' + (stack.topY - 10) + '" font-size="10.5" font-weight="800" style="fill:\' + stack.col.text + \'" text-anchor="middle" dy=".35em" pointer-events="none">' + code + '</text>';
          s += '<text x="' + (cx + (stack.dx || 0)) + '" y="' + (stack.topY + 1) + '" font-size="7.5" font-weight="700" style="fill:\' + stack.col.text + \'" text-anchor="middle" dy=".35em" pointer-events="none">' + faNum(entries.length, 0) + ' کالا</text>';
          s += '<text x="' + (cx + (stack.dx || 0)) + '" y="' + (stack.topY + 11) + '" font-size="7.5" font-weight="700" style="fill:\' + stack.col.text + \'" text-anchor="middle" dy=".35em" pointer-events="none">' + faNum(Math.round(m2), 0) + ' متر</text>';
          /* نوار پر بودن زیر جایگاه */
          const fw = Math.max(0, Math.min(1, core ? core.fullness(m2) : m2 / 900));
          s += '<rect x="' + (r.x + 3) + '" y="' + (r.y + r.h - 5) + '" width="' + (r.w - 6) + '" height="3" rx="1.5" fill="color-mix(in srgb, var(--black-gloss) 14%, transparent)" pointer-events="none"/>' +
               '<rect x="' + (r.x + 3) + '" y="' + (r.y + r.h - 5) + '" width="' + ((r.w - 6) * fw) + '" height="3" rx="1.5" style="fill:\' + stack.col.side + \'" pointer-events="none"/>';
        } else {
          s += '<text x="' + cx + '" y="' + (cy - 4) + '" font-size="10.5" font-weight="800" style="fill:var(--muted)" text-anchor="middle" dy=".35em" pointer-events="none">' + code + '</text>';
          s += '<text x="' + cx + '" y="' + (cy + 8) + '" font-size="7.5" style="fill:var(--muted)" text-anchor="middle" dy=".35em" pointer-events="none">خالی</text>';
        }
        s += '</g>';
      });
      /* مسیر راهنما از ورودی تا مقصد + چهره موبو */
      const target = whRouteTarget_(hl);
      const route = (core && target) ? core.routeFor(target) : null;
      if (route) {
        const pts = route.points.map(q => whPt(q.u, q.v));
        s += '<polyline class="wh-route" points="' + pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ') + '" fill="none" style="stroke:var(--success)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
        const dest = pts[pts.length - 1];
        s += '<g pointer-events="none"><circle cx="' + dest[0] + '" cy="' + (dest[1] - 30) + '" r="19" style="fill:var(--surface)" style="stroke:var(--accent-bright)" stroke-width="2.5"/>' +
             '<image href="./mobo-face.svg" x="' + (dest[0] - 17) + '" y="' + (dest[1] - 47) + '" width="34" height="34"/></g>';
      }
      const ep = whPt(-2, WH_WID / 2);
      s += '<text x="' + ep[0] + '" y="' + ep[1] + '" font-size="10" font-weight="700" style="fill:var(--success)" text-anchor="middle" dy=".35em"' + (vert ? '' : ' transform="rotate(-90 ' + ep[0] + ' ' + ep[1] + ') "') + '>🚪 ورودی ماشین</text>';
      s += '<text x="' + (W / 2) + '" y="' + (H + 40) + '" font-size="9.5" style="fill:var(--muted)" text-anchor="middle">ابعاد زمین: ' + faNum(WH_LEN, 0) + ' × ' + faNum(WH_WID, 0) + ' متر · هر قسمت ' + faNum(WH_LEN / WH_PARTS, 0) + ' × ۳ متر · بلندی پشته یعنی متراژ بیشتر</text>';
      return s + '</svg>';
    }
    function whApplyView_() {
      const stage = document.getElementById('whStage');
      if (stage) stage.style.transform = 'translate(' + whView.x + 'px,' + whView.y + 'px) scale(' + whView.scale + ')';
    }
    function whClampView_() {
      const vp = document.getElementById('whViewport');
      whView.scale = Math.max(1, Math.min(4, whView.scale));
      if (!vp) return;
      const w = vp.clientWidth, h = vp.clientHeight;
      whView.x = Math.min(60, Math.max(w - w * whView.scale - 60, whView.x));
      whView.y = Math.min(60, Math.max(h - h * whView.scale - 60, whView.y));
      if (whView.scale <= 1.01) { whView.x = 0; whView.y = 0; }
    }
    function whZoomBy(f) {
      const vp = document.getElementById('whViewport');
      const cx = vp ? vp.clientWidth / 2 : 0, cy = vp ? vp.clientHeight / 2 : 0;
      const next = Math.max(1, Math.min(4, whView.scale * f));
      const ratio = next / whView.scale;
      whView.x = cx - (cx - whView.x) * ratio;
      whView.y = cy - (cy - whView.y) * ratio;
      whView.scale = next;
      whClampView_(); whApplyView_();
    }
    function whZoomReset() { whView = { scale: 1, x: 0, y: 0 }; whApplyView_(); }
    function whFocusCell(code) {
      const vp = document.getElementById('whViewport');
      const svg = vp ? vp.querySelector('svg') : null;
      if (!vp || !svg || !whGeom || !whGeom.centers[code]) return;
      const c = whGeom.centers[code];
      const totalW = whGeom.W + 2 * whGeom.PX, totalH = whGeom.H + 2 * whGeom.PY;
      const px = (c.x + whGeom.PX) / totalW * svg.clientWidth;
      const py = (c.y + whGeom.PY) / totalH * svg.clientHeight;
      whView.scale = 2.2;
      whView.x = vp.clientWidth / 2 - px * whView.scale;
      whView.y = vp.clientHeight / 2 - py * whView.scale;
      whClampView_(); whApplyView_();
    }
    function whBindViewport_() {
      const vp = document.getElementById('whViewport');
      if (!vp || vp.__whBound) return;
      vp.__whBound = true;
      const pointers = new Map();
      let lastDist = 0, moved = 0;
      vp.addEventListener('pointerdown', e => {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved = 0;
        if (pointers.size === 2) {
          const a = Array.from(pointers.values());
          lastDist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
        }
      });
      vp.addEventListener('pointermove', e => {
        if (!pointers.has(e.pointerId)) return;
        const prev = pointers.get(e.pointerId);
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) {
          const a = Array.from(pointers.values());
          const dist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
          if (lastDist > 0) whZoomBy(dist / lastDist);
          lastDist = dist; moved += Math.abs(dx) + Math.abs(dy);
          e.preventDefault();
        } else if (pointers.size === 1 && whView.scale > 1.01) {
          whView.x += dx; whView.y += dy; moved += Math.abs(dx) + Math.abs(dy);
          whClampView_(); whApplyView_();
          if (moved > 6) e.preventDefault();
        }
      });
      const end = e => {
        if (moved > 8) { whSuppressClick = true; setTimeout(() => { whSuppressClick = false; }, 250); }
        pointers.delete(e.pointerId);
        if (pointers.size < 2) lastDist = 0;
      };
      vp.addEventListener('pointerup', end);
      vp.addEventListener('pointercancel', end);
      vp.addEventListener('click', e => { if (whSuppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
      vp.addEventListener('wheel', e => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        whZoomBy(e.deltaY < 0 ? 1.12 : 0.89);
      }, { passive: false });
    }
    function whToggleSuggest() { whSuggestOn = !whSuggestOn; renderWhMap(); }
    function whSuggestSelect(code) { whSelect(code, { focus: true }); }
    function renderWhSuggest_(idx) {
      const el = document.getElementById('whSuggest');
      if (!el) return;
      if (!whSuggestOn) { el.innerHTML = ''; return; }
      const core = whCore_();
      const list = core ? core.suggestCells(whAllCells_(idx), 5) : [];
      el.innerHTML = '<div class="wh-suggest"><div class="wh-suggest-title"><img src="./mobo-face.svg" alt="" aria-hidden="true"> پیشنهاد موبو برای چیدن بار تازه</div>' +
        '<div class="wh-suggest-note">خالی‌ترین و نزدیک‌ترین جایگاه‌ها به ورودی؛ فقط پیشنهاد است و چیزی خودکار تغییر نمی‌کند.</div>' +
        list.map((c, i) => '<button type="button" class="wh-suggest-item" onclick="whSuggestSelect(\'' + escJsAttr(c.code) + '\')"><b>' + faNum(i + 1, 0) + '. جایگاه ' + c.code + '</b><span>' + (c.empty ? 'کاملاً خالی' : faNum(Math.round(c.m2), 0) + ' متر · ' + faNum(c.count, 0) + ' کالا') + ' · قسمت ' + faNum(c.part, 0) + ' ردیف ' + c.row + '</span></button>').join('') +
        '</div>';
    }
    function renderWhMap() {
      const box = document.getElementById('whMapBox'); if (!box) return;
      const core = whCore_();
      const idx = whIndex_(), hl = whHlCodes_();
      const full = Object.keys(idx.map).length;
      const msg = (whQuery || whHlIds.size) ? ('<div style="font-size:12px;margin:6px 0;color:var(--warn-ink)">' + faNum(hl.matched, 0) + ' کالا پیدا شد، در ' + faNum(hl.set.size, 0) + ' جایگاه' + (hl.noCell ? ' (' + faNum(hl.noCell, 0) + ' کالا هنوز جایگاه معتبر ندارد)' : '') + '</div>') : '';
      const target = whRouteTarget_(hl);
      const route = (core && target) ? core.routeFor(target) : null;
      const routeBar = route ? '<div class="wh-route-bar"><img src="./mobo-face.svg" alt="" aria-hidden="true"><span><b>موبو راهنما:</b> ' + esc(route.text) + '</span></div>' : '';
      const brands = [];
      whAllCells_(idx).forEach(c => {
        if (!c.count) return;
        const dom = core ? core.dominantBrand(whCellEntries_(idx, c.code)) : { brand: '' };
        if (dom.brand && brands.indexOf(dom.brand) < 0) brands.push(dom.brand);
      });
      const legend = brands.map(b => {
        const col = core ? core.brandColor(b) : { top: 'var(--surface-2)' };
        return '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:14px;border-radius:3px;background:' + col.top + ';border:1px solid color-mix(in srgb, var(--black-gloss) 25%, transparent);display:inline-block"></i>برند ' + esc(b) + '</span>';
      }).join('') +
        '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:14px;border-radius:3px;background:var(--warn-bg);color:var(--muted);border:1px dashed var(--muted);display:inline-block"></i>خالی</span>' +
        '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:14px;border-radius:3px;background:var(--surface);color:var(--muted);border:2px solid var(--accent);display:inline-block"></i>نتیجه جستجو</span>' +
        '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:16px;height:4px;border-radius:2px;background:var(--success);display:inline-block"></i>مسیر موبو</span>';
      box.innerHTML = msg + routeBar +
        '<div class="wh-viewport" id="whViewport"><div class="wh-stage" id="whStage">' + whSvg_(idx, hl) + '</div>' +
        '<div class="wh-zoom" role="group" aria-label="زوم نقشه"><button type="button" onclick="whZoomBy(1.35)" aria-label="بزرگ‌نمایی">+</button><button type="button" onclick="whZoomBy(0.74)" aria-label="کوچک‌نمایی">−</button><button type="button" onclick="whZoomReset()" aria-label="بازنشانی نما">⌂</button></div></div>' +
        '<div class="wh-hint">با دو انگشت زوم کن، با یک انگشت نقشه بزرگ‌شده را بکش و روی هر جایگاه بزن تا کالاهایش را ببینی.</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;font-size:11px;margin-top:8px;align-items:center">' + legend + '</div>' +
        '<div style="font-size:12px;margin-top:6px;color:var(--muted)">جایگاه‌های پر: ' + faNum(full, 0) + ' از ' + faNum(WH_ROWS.length * WH_PARTS, 0) + ' · کالای بدون جایگاه معتبر: ' + faNum(idx.unplaced.length, 0) + '</div>';
      whApplyView_(); whBindViewport_();
      if (whFocusPending && target) {
        whFocusPending = false;
        requestAnimationFrame(() => whFocusCell(target));
      }
      renderWhPanel(idx); renderWhUnplaced(idx); renderWhSuggest_(idx);
    }
    function renderWhPanel(idx) {
      const el = document.getElementById('whPanel'); if (!el) return;
      if (!whSel) { el.innerHTML = '<div style="font-size:13px;color:var(--muted);padding:10px;background:var(--card);border:1px dashed var(--line,var(--gold-soft));border-radius:12px">یک قسمت از نقشه را لمس کنید تا کالاهای آن را ببینید و کالا اضافه کنید.</div>'; return; }
      const core = whCore_();
      const key = whSel.replace(/\d+$/, ''), num = Number(whSel.match(/\d+$/)[0]);
      const entries = whCellEntries_(idx, whSel), seg = WH_LEN / WH_PARTS;
      const totalM2 = entries.reduce((t, e) => t + e.m2, 0);
      const dom = core ? core.dominantBrand(entries) : { brand: '' };
      const col = core ? core.brandColor(dom.brand) : { top: 'var(--accent-bright)', side: 'var(--accent-bright)' };
      const route = core ? core.routeFor(whSel) : null;
      const dl = (state.items || []).map(i => '<option value="' + esc(itemLabel(i)) + '"></option>').join('');
      el.innerHTML = '<div class="wh-cell-card" style="border:2px solid ' + col.side + '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="font-weight:800;font-size:20px;color:var(--brand-ink)">جایگاه ' + whSel + '</div><button class="btn btn-outline btn-sm" onclick="whSelect(null)">بستن ✕</button></div>' +
        '<div style="font-size:13px;color:var(--muted);margin:4px 0 8px">ردیف ' + key + ' · قسمت ' + faNum(num, 0) + ' · ' + faNum(seg, 0) + ' متر × ۳ متر · از متر ' + faNum((num - 1) * seg, 0) + ' تا ' + faNum(num * seg, 0) + ' از ورودی</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">' +
          '<span class="wh-chip">مجموع این جایگاه: <b>' + faNum(Math.round(totalM2 * 100) / 100, 2) + ' متر</b></span>' +
          '<span class="wh-chip">' + faNum(entries.length, 0) + ' کالا</span>' +
          (dom.brand ? '<span class="wh-chip"><i style="width:11px;height:11px;border-radius:3px;background:' + col.top + ';display:inline-block"></i> برند غالب: <b>' + esc(dom.brand) + '</b></span>' : '<span class="wh-chip">خالی و آماده چیدن بار</span>') +
        '</div>' +
        (route ? '<div class="wh-route-bar" style="margin-bottom:8px"><img src="./mobo-face.svg" alt="" aria-hidden="true"><span>' + esc(route.text) + '</span></div>' : '') +
        (entries.length ? entries.map(e => '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line,var(--danger-bg))"><div style="flex:1;font-size:14px"><b>' + esc(e.it.name) + '</b> <span style="color:var(--brand-ink)">' + esc(e.it.size || '') + '</span> · گرید ' + esc(gradeShow(e.it.grade)) + '<div style="font-size:12px;color:var(--muted)">کد ' + esc(e.it.code || '') + ' · در این جایگاه ' + faNum(Math.round(e.m2 * 100) / 100, 2) + ' متر · موجودی کل ' + faNum(Math.round((e.it.stockM2 || 0) * 100) / 100, 2) + ' متر' + (e.n > 1 ? ' · در ' + faNum(e.n, 0) + ' جایگاه' : '') + '</div></div><button class="btn btn-outline btn-sm" onclick="whRemove(\'' + escJsAttr(whSel) + '\',\'' + escJsAttr(e.it.id) + '\')">حذف</button></div>').join('') : '<div style="font-size:13px;color:var(--muted);margin-bottom:6px">این جایگاه خالی است.</div>') +
        '<div style="display:flex;gap:6px;margin-top:10px"><input id="whAddIn" list="whItems" placeholder="نام یا کد کالا" style="flex:1"><button class="btn btn-primary" onclick="whAddItem()">افزودن</button></div><datalist id="whItems">' + dl + '</datalist></div>';
    }
    function renderWhUnplaced(idx) {
      const el = document.getElementById('whUnplaced'); if (!el) return;
      if (!idx.unplaced.length) { el.innerHTML = '<div style="font-size:12px;color:var(--ok-ink)">✔ همه کالاها جایگاه معتبر دارند.</div>'; return; }
      const list = idx.unplaced.slice(0, 80);
      el.innerHTML = '<details style="background:var(--warn-bg);border-radius:10px;padding:8px;color: var(--text)"><summary style="cursor:pointer;font-weight:700;font-size:13px">کالاهای بدون جایگاه روی نقشه (' + faNum(idx.unplaced.length, 0) + ')</summary>' +
        '<div style="font-size:11px;color:var(--muted);margin:6px 0">جایگاه را با قالب A1 تا A10، BR، BL، CR، CL و D بنویسید؛ مثلاً «BR3 + BR4».</div>' +
        list.map(it => '<div style="display:flex;gap:6px;align-items:center;padding:5px 0;border-bottom:1px solid var(--surface)"><div style="flex:1;font-size:12px"><b>' + esc(it.name) + '</b> ' + esc(it.size || '') + ' · گرید ' + esc(gradeShow(it.grade)) + '<div style="font-size:11px;color:var(--muted)">جایگاه فعلی: ' + (String(it.location || '').trim() ? esc(it.location) : '—') + '</div></div><button class="btn btn-outline btn-sm" onclick="whFixItem(\'' + escJsAttr(it.id) + '\')">تعیین جایگاه</button></div>').join('') +
        (idx.unplaced.length > list.length ? '<div style="font-size:11px;color:var(--muted);margin-top:6px">و ' + faNum(idx.unplaced.length - list.length, 0) + ' کالای دیگر؛ برای پیدا کردنشان از جستجوی بالا استفاده کنید.</div>' : '') + '</details>';
    }
    function whSelect(code, opts) {
      whSel = code;
      if (code && opts && opts.focus) whFocusPending = true;
      renderWhMap();
      if (code) { const p = document.getElementById('whPanel'); if (p && p.scrollIntoView) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    }
    function whAfterChange_() { saveState(); renderAll(); renderWhMap(); }
    function whAddItem() {
      if (!whSel) return;
      const v = (document.getElementById('whAddIn').value || '').trim(); if (!v) { toast('نام یا کد کالا را بنویسید'); return; }
      let it = (state.items || []).find(i => i.id === itemIdFromLabel(v));
      if (!it) {
        let best = null, bs = 0;
        (state.items || []).forEach(i => { const sc = window.smartScore ? window.smartScore(v, i) : (whMatch_(v, i) ? 1 : 0); if (sc > bs) { bs = sc; best = i; } });
        it = best;
      }
      if (!it) { toast('کالایی با این نام پیدا نشد'); return; }
      if (whCellsOf_(it).indexOf(whSel) >= 0) { toast('این کالا از قبل در جایگاه ' + whSel + ' است'); return; }
      const cur = String(it.location || '').trim();
      it.location = cur ? cur + ' + ' + whSel : whSel;
      whAfterChange_(); toast(it.name + ' به جایگاه ' + whSel + ' اضافه شد');
    }
    function whRemove(code, id) {
      const it = (state.items || []).find(i => i.id === id); if (!it) return;
      it.location = whTokens_(it.location).filter(t => t !== code).join(' + ');
      whAfterChange_(); toast('از جایگاه ' + code + ' حذف شد');
    }
    function whFixItem(id) {
      const it = (state.items || []).find(i => i.id === id); if (!it) return;
      const ans = prompt('جایگاه «' + it.name + '» را بنویسید (مثلاً A3 + A4):', String(it.location || ''));
      if (ans === null) return;
      const toks = whTokens_(ans), ok = Array.from(new Set(toks.filter(t => WH_CODE.test(t)))), bad = toks.filter(t => !WH_CODE.test(t));
      if (!ok.length && toks.length) { toast('جایگاه معتبر نوشته نشد؛ قالب درست مثل A3 یا BR10 است'); return; }
      it.location = ok.join(' + ');
      whAfterChange_();
      toast(bad.length ? 'ذخیره شد؛ این موارد معتبر نبودند: ' + bad.join(' ، ') : 'جایگاه ذخیره شد');
    }
    function whOnSearch() { whQuery = (document.getElementById('whSearch').value || '').trim(); if (whQuery) whFocusPending = true; renderWhMap(); }
    function whClearHl() { whQuery = ''; whHlIds = new Set(); whView = { scale: 1, x: 0, y: 0 }; const i = document.getElementById('whSearch'); if (i) i.value = ''; renderWhMap(); }
    function whToggleOrient() { whSetPref({ orient: whPref().orient === 'v' ? 'h' : 'v' }); whView = { scale: 1, x: 0, y: 0 }; renderWhMap(); }
    function whToggleMirror() { whSetPref({ mirror: !whPref().mirror }); whView = { scale: 1, x: 0, y: 0 }; renderWhMap(); }
    function whShowFromGuide() {
      whQuery = ''; whHlIds = new Set(window.__guideIds || []); whSel = null; whFocusPending = true;
      switchTab('more'); showMore('whmap');
    }


    // ===== v2.5: موجودی هر جایگاه، و بارگیری چندمرحله‌ای با امضا =====
    const WH_EPS = 0.0001;
    function cellsSum_(it) { return Object.values(it.cellStock || {}).reduce((s, v) => s + (Number(v) || 0), 0); }
    function syncCells() {
      (state.items || []).forEach(it => {
        const cells = whCellsOf_(it);
        if (!it.cellStock || typeof it.cellStock !== 'object') it.cellStock = {};
        let orphan = 0;
        Object.keys(it.cellStock).forEach(c => {
          if (cells.indexOf(c) < 0) { orphan += Number(it.cellStock[c]) || 0; delete it.cellStock[c]; }
        });
        if (!cells.length) {
          it.cellStock = {};
          it.stockM2 = +((Number(it.stockM2) || 0)).toFixed(4);
          it._lastTotal = it.stockM2;
          return;
        }
        if (!Object.keys(it.cellStock).length) {
          const each = ((Number(it.stockM2) || 0)) / cells.length;
          cells.forEach(c => { it.cellStock[c] = each; });
        } else {
          if (orphan > WH_EPS) it.cellStock[cells[0]] = (Number(it.cellStock[cells[0]]) || 0) + orphan;
          cells.forEach(c => { if (!(c in it.cellStock)) it.cellStock[c] = 0; });
        }
        const total = Number(it.stockM2) || 0;
        const base = (it._lastTotal === undefined || it._lastTotal === null) ? cellsSum_(it) : Number(it._lastTotal);
        const delta = total - base;
        if (Math.abs(delta) > WH_EPS) {
          if (delta < 0) {
            let need = -delta;
            Object.keys(it.cellStock).sort((a, b) => (Number(it.cellStock[b]) || 0) - (Number(it.cellStock[a]) || 0)).forEach(c => {
              if (need <= WH_EPS) return;
              const take = Math.min(need, Math.max(0, Number(it.cellStock[c]) || 0));
              it.cellStock[c] = (Number(it.cellStock[c]) || 0) - take;
              need -= take;
            });
          } else { it.cellStock[cells[0]] = (Number(it.cellStock[cells[0]]) || 0) + delta; }
        }
        it.stockM2 = +cellsSum_(it).toFixed(4);
        it._lastTotal = it.stockM2;
      });
    }
    (function () {
      const orig = saveState;
      // مقدار بازگشتی حفظ می‌شود؛ قبلاً wrapper همیشه undefined می‌داد و
      // هر جا نتیجه‌ی ذخیره بررسی می‌شد (r !== false) بی‌اثر بود.
      saveState = function () { try { syncCells(); } catch (e) {} return orig(); };
    })();
    function setCellM2(id, code, val, reason) {
      const it = (state.items || []).find(i => i.id === id); if (!it) return;
      syncCells();
      it.cellStock = it.cellStock || {};
      const before = Number(it.cellStock[code]) || 0;
      const next = Math.max(0, Number(val) || 0);
      const reasonText = String(reason || '').trim();
      if (Math.abs(next - before) >= 0.0001 && !reasonText) { toast('برای تغییر موجودی جایگاه، دلیل را وارد کنید'); return; }
      it.cellStock[code] = next;
      it.stockM2 = +cellsSum_(it).toFixed(4); it._lastTotal = it.stockM2;
      saveStateWithAudit_({ type: 'cell-adjustment', reason: reasonText || 'بدون تغییر مقدار موجودی', reference: code }); renderAll(); renderWhMap(); toast('مقدار جایگاه ' + code + ' ذخیره شد');
    }
    function whMoveCellOut_(it, code) {
      const m2 = (it.cellStock && it.cellStock[code]) || 0;
      const rest = whTokens_(it.location).filter(t => t !== code && WH_CODE.test(t));
      if (rest.length && m2 > 0) { it.cellStock = it.cellStock || {}; it.cellStock[rest[0]] = (it.cellStock[rest[0]] || 0) + m2; }
      if (it.cellStock) delete it.cellStock[code];
    }
    // بخش نقشه: مقدار هر جایگاه را جداگانه نشان بده و قابل ویرایش کن
    const __renderWhPanelOrig = renderWhPanel;
    renderWhPanel = function (idx) {
      __renderWhPanelOrig(idx);
      const el = document.getElementById('whPanel'); if (!el || !whSel) return;
      const items = idx.map[whSel] || [];
      if (!items.length) return;
      const rows = items.map(x => '<div style="display:flex;gap:6px;align-items:center;margin:4px 0"><div style="flex:1;font-size:12px">' + esc(x.it.name) + ' (' + esc(x.it.size || '') + ')</div><input type="number" min="0" step="0.01" value="' + ((x.it.cellStock && x.it.cellStock[whSel]) || 0) + '" data-cell-in="' + x.it.id + '" style="width:110px"><span style="font-size:11px">متر</span><input type="text" data-cell-reason="' + x.it.id + '" placeholder="دلیل اصلاح" style="width:120px;font-size:11px"><button class="btn btn-primary btn-sm" onclick="setCellM2(\'' + escJsAttr(x.it.id) + '\',\'' + escJsAttr(whSel) + '\',this.parentElement.querySelector(\'input[type=number]\').value,this.parentElement.querySelector(\'[data-cell-reason]\').value)">ذخیره</button></div>').join('');
      el.insertAdjacentHTML('beforeend', '<div style="margin-top:8px;border-top:1px dashed var(--danger);padding-top:8px"><div style="font-size:12px;font-weight:700;color:var(--brand-ink)">مقدار هر کالا در این جایگاه (متر مربع)</div>' + rows + '</div>');
    };
    // حذف جایگاه: متراژش به جایگاه بعدی منتقل شود (موجودی کل تغییر نکند)
    whRemove = function (code, id) {
      const it = (state.items || []).find(i => i.id === id); if (!it) return;
      syncCells();
      const kept = Number(it.stockM2) || 0;
      whMoveCellOut_(it, code);
      it.location = whTokens_(it.location).filter(t => t !== code).join(' + ');
      if (!whCellsOf_(it).length) {
        it.cellStock = {};
        it.stockM2 = +kept.toFixed(4);
      } else {
        it.stockM2 = +cellsSum_(it).toFixed(4);
      }
      it._lastTotal = it.stockM2;
      whAfterChange_(); toast('از جایگاه ' + code + ' حذف شد');
    };

    // ---------- بارگیری (چند ماشین، هر کدام با امضای خودش) ----------
    function tripRemaining_(wb, lineIdx) { const l = wb.items[lineIdx]; return Math.max(0, (Number(l.cartons) || 0) - (Number(l.loaded) || 0)); }
    function openSigPad_(onOk) {
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:var(--card);z-index:100010;display:flex;flex-direction:column;padding:12px;direction:rtl';
      ov.innerHTML = '<div style="font-weight:700;color:var(--brand-ink);margin-bottom:8px">امضای راننده / تحویل‌گیرنده این بارگیری</div><canvas id="spCanvas" style="flex:1;width:100%;border:1px dashed var(--border);border-radius:10px;touch-action:none"></canvas><div style="display:flex;gap:8px;margin-top:10px"><button id="spClr" class="btn btn-outline" style="flex:1">پاک کردن</button><button id="spOk" class="btn btn-primary" style="flex:1">تأیید امضا</button><button id="spNo" class="btn btn-outline" style="flex:1">انصراف</button></div>';
      document.body.appendChild(ov);
      const c = ov.querySelector('#spCanvas'); const r = c.getBoundingClientRect();
      c.width = Math.max(300, Math.round(r.width * 2)); c.height = Math.max(200, Math.round(r.height * 2));
      const g = c.getContext('2d'); g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = 'black'; let drawing = false, drew = false;
      const pos = e => { const b = c.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return [(p.clientX - b.left) * c.width / b.width, (p.clientY - b.top) * c.height / b.height]; };
      c.addEventListener('pointerdown', e => { drawing = true; const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y); e.preventDefault(); });
      c.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); drew = true; e.preventDefault(); });
      ['pointerup', 'pointerleave'].forEach(ev => c.addEventListener(ev, () => { drawing = false; }));
      ov.querySelector('#spClr').onclick = () => { g.clearRect(0, 0, c.width, c.height); drew = false; };
      ov.querySelector('#spNo').onclick = () => ov.remove();
      ov.querySelector('#spOk').onclick = () => { if (!drew) { toast('اول امضا بکشید'); return; } const data = c.toDataURL('image/png'); ov.remove(); onOk(data); };
    }
    function openTripModal(wbId) {
      const wb = state.waybills.find(w => w.id === wbId); if (!wb) return;
      const lines = (wb.items || []).map((l, idx) => ({ l, idx, rem: tripRemaining_(wb, idx) })).filter(x => x.rem > 0);
      if (!lines.length) { toast('همه کالاهای این حواله بارگیری شده‌اند'); return; }
      const viewOv = (function () { const kids = document.body.children; for (let i = kids.length - 1; i >= 0; i--) { const el = kids[i]; if (el.tagName === 'DIV' && el.style && el.style.position === 'fixed' && el.style.zIndex === '100003') return el; } return null; })();
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100005;display:flex;align-items:flex-end;justify-content:center';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:92vh;overflow:auto;direction:rtl"><div style="font-weight:700;color:var(--brand-ink);font-size:16px">بارگیری ماشین برای حواله ' + esc(wb.no) + '</div>' +
        '<div style="font-size:12px;color:var(--muted);margin:4px 0 8px">فقط تعداد همین ماشین را بنویسید؛ باقی‌مانده برای ماشین بعدی می‌ماند.</div>' +
        '<div class="row"><input id="tpDriver" placeholder="نام راننده" value="' + esc(wb.driverName || '') + '"><input id="tpPhone" placeholder="تلفن راننده" value="' + esc(wb.driverPhone || '') + '"></div>' +
        '<input id="tpVehicle" placeholder="ماشین / پلاک" value="' + esc(wb.driverInfo || '') + '" style="margin-top:6px">' +
        lines.map(x => '<div style="display:flex;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--surface)"><div style="flex:1;font-size:13px">' + esc(((state.items || []).find(i => i.id === x.l.itemId) || {}).name || x.l.name || '') + '<div class="muted">باقی‌مانده: ' + faNum(x.rem, 0) + ' کارتن</div></div><input type="number" min="0" max="' + x.rem + '" step="1" data-li="' + x.idx + '" value="0" style="width:90px"></div>').join('') +
        '<div style="display:flex;gap:8px;margin-top:12px"><button id="tpSave" class="btn btn-primary" style="flex:1">امضا و ثبت بارگیری</button><button id="tpCancel" class="btn btn-outline" style="flex:1">انصراف</button></div></div>';
      document.body.appendChild(ov);
      ov.querySelector('#tpCancel').onclick = () => ov.remove();
      ov.querySelector('#tpSave').onclick = () => {
        const picks = []; let bad = false;
        ov.querySelectorAll('input[data-li]').forEach(inp => {
          const idx = Number(inp.dataset.li), n = Math.floor(Number(inp.value) || 0);
          if (n > 0) { if (n > tripRemaining_(wb, idx)) bad = true; picks.push({ idx: idx, n: n }); }
        });
        if (bad) { toast('تعداد بیشتر از باقی‌مانده است'); return; }
        if (!picks.length) { toast('تعداد بارگیری این ماشین را وارد کنید'); return; }
        const driver = ov.querySelector('#tpDriver').value.trim(), phone = ov.querySelector('#tpPhone').value.trim(), vehicle = ov.querySelector('#tpVehicle').value.trim();
        ov.remove();
        openSigPad_(sig => {
          wb.trips = wb.trips || [];
          const trip = { id: uid(), at: new Date().toISOString(), date: todayISO(), time: nowTime(), driver: driver, phone: phone, vehicle: vehicle, lines: picks.map(p => ({ idx: p.idx, cartons: p.n, itemId: wb.items[p.idx].itemId })), sig: sig };
          picks.forEach(p => { wb.items[p.idx].loaded = (Number(wb.items[p.idx].loaded) || 0) + p.n; });
          wb.trips.push(trip); saveState(); renderAll(); toast('بارگیری ثبت شد؛ خوشه خو 🚚');
          if (viewOv && viewOv.parentNode) viewOv.remove();
          openWaybillView(wb.id);
        });
      };
    }
    function deleteTrip_(wbId, tripId) {
      const wb = state.waybills.find(w => w.id === wbId); if (!wb) return;
      const t = (wb.trips || []).find(x => x.id === tripId); if (!t) return;
      if (!confirm('این بارگیری حذف شود؟ (تعداد به باقی‌مانده برمی‌گردد)')) return;
      t.lines.forEach(l => { const line = wb.items[l.idx]; if (line) line.loaded = Math.max(0, (Number(line.loaded) || 0) - l.cartons); });
      wb.trips = wb.trips.filter(x => x.id !== tripId); saveState(); renderAll(); openWaybillView(wb.id);
    }
    function tripBlockHtml_(wb) {
      const trips = wb.trips || [];
      const rem = (wb.items || []).reduce((s, l) => s + Math.max(0, (Number(l.cartons) || 0) - (Number(l.loaded) || 0)), 0);
      return '<div style="border:1px solid var(--gold-soft);background:var(--warn-bg);border-radius:12px;padding:10px;margin-bottom:10px;color: var(--text)">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><b style="color:var(--warn-ink)">بارگیری‌ها (' + faNum(trips.length, 0) + ' ماشین)</b><button class="btn btn-primary btn-sm" onclick="openTripModal(\'' + escJsAttr(wb.id) + '\')">+ ثبت بارگیری ماشین</button></div>' +
        '<div style="font-size:12px;margin-top:4px">باقی‌مانده برای بارگیری: <b>' + faNum(rem, 0) + '</b> کارتن</div>' +
        (trips.length ? trips.map((t, i) => '<div style="margin-top:8px;padding:8px;background:var(--card);border-radius:10px;border:1px solid var(--gold-soft)"><div style="display:flex;justify-content:space-between;font-size:12px"><b>ماشین ' + faNum(i + 1, 0) + '</b><span>' + esc(t.date || '') + ' ' + esc(t.time || '') + '</span></div><div style="font-size:12px;color:var(--muted)">راننده: ' + esc(t.driver || '—') + ' · ' + esc(t.phone || '') + ' · ' + esc(t.vehicle || '') + '</div><div style="font-size:12px;margin-top:3px">' + t.lines.map(l => esc(((state.items || []).find(i => i.id === l.itemId) || {}).name || '') + ' × ' + faNum(l.cartons, 0)).join('، ') + '</div>' + (t.sig ? '<div style="margin-top:4px"><img src="' + t.sig + '" style="height:50px;background:var(--card);border:1px solid var(--surface);border-radius:6px">' + (t.driver ? '<div style="font-size:11px;color:var(--muted);margin-top:2px">امضای راننده: ' + esc(t.driver) + '</div>' : '') + '</div>' : '') + '<div style="text-align:left"><button class="btn btn-outline btn-sm" onclick="deleteTrip_(\'' + escJsAttr(wb.id) + '\',\'' + escJsAttr(t.id) + '\')">حذف</button></div></div>').join('') : '<div style="font-size:12px;color:var(--muted);margin-top:6px">هنوز بارگیری ثبت نشده است.</div>') +
        '</div>';
    }
    (function () {
      const orig = openWaybillView;
      openWaybillView = function (id) {
        orig(id);
        const ov = document.body.lastElementChild; const wb = state.waybills.find(w => w.id === id); if (!ov || !wb) return;
        const box = ov.firstElementChild; if (!box) return;
        box.insertAdjacentHTML('afterbegin', tripBlockHtml_(wb));
      };
    })();

    function showMore(which) {
      ['recon','cash','shift','book','import','pick','sizeref','returns','monthly','whmap'].forEach(k => { const el = document.getElementById('more-' + k); if (el) el.style.display = k === which ? 'block' : 'none'; });
      if (which === 'cash') renderCash();
      if (which === 'shift') renderShifts();
      if (which === 'pick') renderPick();
      if (which === 'sizeref') sizeRefRender();
      if (which === 'returns') renderReturns();
      if (which === 'monthly') renderMonthly();
      if (which === 'whmap') renderWhMap();
    }
    function saveBookEntry() {
      const type = document.getElementById('bookType').value;
      const name = document.getElementById('bookName').value.trim();
      const phone = document.getElementById('bookPhone').value.trim();
      if (!name) { toast('نام را وارد کنید'); return; }
      state.book = state.book || { drivers: {}, colleagues: {}, customers: {} };
      const key = type === 'customer' ? 'customers' : (type === 'driver' ? 'drivers' : 'colleagues');
      state.book[key] = state.book[key] || {}; state.book[key][name] = { phone };
      saveState(); renderBook();
      document.getElementById('bookName').value = ''; document.getElementById('bookPhone').value = '';
      toast('شماره ذخیره شد');
    }
    function renderBook() {
      const q = (document.getElementById('bookSearch')?.value || '').trim().toLowerCase();
      const book = state.book || { drivers: {}, colleagues: {} };
      const drivers = {}, cols = {};
      state.waybills.forEach(w => {
        if (w.driverName) {
          drivers[w.driverName] = drivers[w.driverName] || { cities: new Set(), phone: '' };
          if (w.city) drivers[w.driverName].cities.add(w.city);
          if (w.driverPhone) drivers[w.driverName].phone = w.driverPhone;
        }
        if (w.colleague) cols[w.colleague] = cols[w.colleague] || { phone: '' };
      });
      Object.keys(book.drivers || {}).forEach(n => { drivers[n] = drivers[n] || { cities: new Set(), phone: '' }; if (book.drivers[n].phone) drivers[n].phone = book.drivers[n].phone; });
      Object.keys(book.colleagues || {}).forEach(n => { cols[n] = cols[n] || { phone: '' }; if (book.colleagues[n].phone) cols[n].phone = book.colleagues[n].phone; });
      const custs = {};
      state.waybills.forEach(w => { if (w.customer) { custs[w.customer] = custs[w.customer] || { phone: '' }; if (w.phone) custs[w.customer].phone = w.phone; } });
      Object.keys(book.customers || {}).forEach(n => { custs[n] = custs[n] || { phone: '' }; if ((book.customers[n] || {}).phone) custs[n].phone = book.customers[n].phone; });
      const hit = (n, extra) => !q || String(n).toLowerCase().includes(q) || String(extra || '').toLowerCase().includes(q);
      const rowHtml = (name, phone, extra) => '<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--surface)"><div><b>' + esc(name) + '</b>' + (extra ? '<div style="font-size:12px;color:var(--muted)">' + esc(extra) + '</div>' : '') + '</div>' +
        '<div style="text-align:left;white-space:nowrap">' + (phone ? '<a href="' + esc(phoneHref_('tel', phone)) + '" style="text-decoration:none;font-weight:700">📱 ' + esc(phone) + '</a>' : '<span style="color:var(--muted)">بدون شماره</span>') + footLogoHtml() + '</div></div>';
      let html = '<h4 style="margin:6px 0;color:var(--brand-ink)">مشتریان</h4>';
      Object.keys(custs).sort().forEach(n => { if (hit(n, custs[n].phone)) html += rowHtml(n, custs[n].phone, ''); });
      html += '<h4 style="margin:12px 0 6px;color:var(--brand-ink)">رانندگان</h4>';
      Object.keys(drivers).sort().forEach(n => {
        const cities = [...drivers[n].cities].join('، ');
        if (hit(n, cities + ' ' + drivers[n].phone)) html += rowHtml(n, drivers[n].phone, cities ? 'شهرهای رفته‌شده: ' + cities : '');
      });
      html += '<h4 style="margin:12px 0 6px;color:var(--brand-ink)">همکاران</h4>';
      Object.keys(cols).sort().forEach(n => { if (hit(n, cols[n].phone)) html += rowHtml(n, cols[n].phone, ''); });
      document.getElementById('bookList').innerHTML = html || '<div class="empty">چیزی پیدا نشد</div>';
    }

    function fillKeepers() {
      const sel = document.getElementById('shiftKeeper'); if (!sel) return;
      const names = [state.settings.keeper1, state.settings.keeper2, state.settings.manager].filter(Boolean);
      sel.innerHTML = names.length ? names.map(n => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join('') : '<option value="">نام انباردارها را در تنظیمات بنویسید</option>';
    }

    /* ---------- مغایرت (فقط متراژ) ---------- */
    function runRecon(input) {
      const f = input.files && input.files[0]; if (!f) return;
      if (typeof XLSX === 'undefined') { toast('کتابخانه اکسل بارگذاری نشد'); return; }
      const reader = new FileReader();
      reader.onload = e => {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
        // find the header row: a row that has a code column and a metre column
        let hr = rows.findIndex(r => r.some(c => /کد/.test(String(c))) && r.some(c => /متر|موجودی/.test(String(c))));
        if (hr < 0) hr = 0;
        const head = rows[hr].map(c => String(c));
        let cCode = head.findIndex(c => /کد/.test(c)); if (cCode < 0) cCode = 0;
        let cM = head.findIndex(c => /متر|موجودی/.test(c));
        if (cM < 0) cM = head.length - 1;
        const byName = !!document.getElementById('reconByName')?.checked;
        const cName = head.findIndex(c => /نام/.test(c));
        const cGrade = head.findIndex(c => /گرید|درجه/.test(c));
        const normK = s => String(s ?? '').replace(/\s+/g, '').trim();
        const sysList = byName ? (() => {
          const g = {};
          state.items.forEach(i => { const k = normK(i.name) + '|' + normK(gradeShow(i.grade)); if (!g[k]) g[k] = { code: k, name: i.name, size: i.size, grade: gradeShow(i.grade), stockM2: 0 }; g[k].stockM2 += i.stockM2; });
          return Object.values(g);
        })() : state.items;
        const acct = {};
        rows.slice(hr + 1).forEach(r => {
          const code = byName ? (normK(r[cName]) + '|' + normK(r[cGrade])) : String(r[cCode] ?? '').trim();
          const val = Number(String(r[cM] ?? '').replace(/,/g, ''));
          if (!code || isNaN(val)) return;
          acct[code] = (acct[code] || 0) + val;
        });
        const diffs = [];
        let sysTotal = 0, acctTotal = 0;
        sysList.forEach(it => {
          const a = acct[it.code] ?? 0; sysTotal += it.stockM2; acctTotal += a;
          const d = +(it.stockM2 - a).toFixed(2);
          if (Math.abs(d) > 0.009) diffs.push({ code: it.code, name: it.name, size: it.size, sys: it.stockM2, acct: a, diff: d });
        });
        const onlyAcct = Object.keys(acct).filter(c => !sysList.some(i => i.code === c));
        window._reconResult = { diffs, onlyAcct, sysTotal, acctTotal, file: f.name };
        const sign = v => (v > 0 ? '+' : '') + faNum(v);
        const rowsHtml = diffs.map(d => '<tr><td>' + esc(d.code) + '</td><td style="text-align:right">' + esc(d.name) + '</td><td>' + faNum(d.sys) + '</td><td>' + faNum(d.acct) + '</td><td style="font-weight:700;color:' + (d.diff < 0 ? 'var(--accent)' : 'var(--success)') + '">' + sign(d.diff) + '</td></tr>').join('');
        document.getElementById('reconOut').innerHTML =
          '<div style="font-size:13px">ستون کد: <b>' + esc(head[cCode]) + '</b> · ستون متراژ: <b>' + esc(head[cM]) + '</b></div>' +
          '<div style="margin:8px 0">اختلاف‌ها: <b>' + faNum(diffs.length, 0) + '</b> کالا · جمع سیستم: <b>' + faNum(sysTotal) + '</b> · جمع حسابداری: <b>' + faNum(acctTotal) + '</b></div>' +
          (diffs.length ? '<div style="overflow-x:auto"><table style="width:100%;font-size:12px;text-align:center"><thead><tr><th>کد</th><th>نام</th><th>سیستم</th><th>حسابداری</th><th>اختلاف</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' : '<div>مغایرتی نیست.</div>') +
          (onlyAcct.length ? '<div style="margin-top:8px;color:var(--danger-ink)">فقط در حسابداری: ' + esc(onlyAcct.join('، ')) + '</div>' : '') +
          '<button class="btn btn-primary btn-block" style="margin-top:10px" onclick="printRecon()">چاپ / PDF گزارش مغایرت</button>';
      };
      reader.readAsArrayBuffer(f);
    }
    function printRecon() {
      const r = window._reconResult; if (!r) return;
      const td = 'border:1px solid var(--surface-2);padding:5px;text-align:center';
      const rows = r.diffs.map(d => '<tr><td style="' + td + '">' + esc(d.code) + '</td><td style="' + td + ';text-align:right">' + esc(d.name) + '</td><td style="' + td + '">' + esc(d.size) + '</td><td style="' + td + '">' + faNum(d.sys) + '</td><td style="' + td + '">' + faNum(d.acct) + '</td><td style="' + td + ';font-weight:700">' + (d.diff > 0 ? '+' : '') + faNum(d.diff) + '</td></tr>').join('');
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      printHtmlNow('<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;padding:10px">' + receiptHeaderHtml('مغایرت متراژ با حسابداری', null, 'تاریخ', '') +
        '<div style="margin:10px 2px;font-size:12px">فایل: ' + esc(r.file) + ' · اختلاف = سیستم − حسابداری</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr><th style="' + th + '">کد</th><th style="' + th + '">نام</th><th style="' + th + '">سایز</th><th style="' + th + '">سیستم</th><th style="' + th + '">حسابداری</th><th style="' + th + '">اختلاف</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6" style="' + td + '">مغایرتی نیست</td></tr>') + '</tbody></table></div>');
    }

    /* ---------- صندوق (تومان) ---------- */
    const CASH_LABEL = { 'in-barbari': 'دریافت از باربری', 'in-pallet': 'فروش پالت خالی', 'in-other': 'سایر دریافت', 'out-forklift': 'پرداخت لیفتراک / چرثقیل', 'out-breakfast': 'صبحانه / هزینه انبار', 'out-other': 'سایر پرداخت' };
    function cashIsIn(t) { return t.startsWith('in-'); }
    function cashTypeChanged() {
      const t = document.getElementById('cashType').value;
      document.getElementById('cashPalletBox').style.display = t === 'in-pallet' ? 'flex' : 'none';
    }
    function addCash() {
      const t = document.getElementById('cashType').value;
      let amount = Number(document.getElementById('cashAmount').value) || 0;
      let note = document.getElementById('cashNote').value.trim();
      if (t === 'in-pallet') {
        const q = Number(document.getElementById('cashPalletQty').value) || 0;
        const pr = Number(document.getElementById('cashPalletPrice').value) || 0;
        if (q > 0 && pr > 0) { amount = q * pr; note = (note ? note + ' — ' : '') + faNum(q, 0) + ' پالت × ' + faNum(pr, 0); }
      }
      if (amount <= 0) { toast('مبلغ را وارد کنید'); return; }
      const date = document.getElementById('cashDate').value || todayISO();
      state.cash = state.cash || [];
      const palQ = t === 'in-pallet' ? (Number(document.getElementById('cashPalletQty').value) || 0) : 0;
      const palP = t === 'in-pallet' ? (Number(document.getElementById('cashPalletPrice').value) || 0) : 0;
      state.cash.push({ id: uid(), date, type: t, amount, note, qty: palQ, price: palP });
      saveState(); renderCash();
      document.getElementById('cashAmount').value = ''; document.getElementById('cashNote').value = '';
      document.getElementById('cashPalletQty').value = ''; document.getElementById('cashPalletPrice').value = '';
      toast('ثبت شد');
    }
    function cashBalanceUntil(month) {
      return (state.cash || []).filter(c => !month || c.date <= month + '-31').reduce((s, c) => s + (cashIsIn(c.type) ? c.amount : -c.amount), 0);
    }
    function renderCash() {
      const month = document.getElementById('cashMonth').value || todayISO().slice(0, 7);
      if (!document.getElementById('cashMonth').value) document.getElementById('cashMonth').value = month;
      if (!document.getElementById('cashDate').value) document.getElementById('cashDate').value = todayISO();
      const inMonth = (state.cash || []).filter(c => c.date.startsWith(month));
      const sumT = t => inMonth.filter(c => c.type === t).reduce((s, c) => s + c.amount, 0);
      const pal = inMonth.filter(c => c.type === 'in-pallet');
      const palQty = pal.reduce((s, c) => { return s + (Number(c.qty) || 0); }, 0);
      const totalIn = inMonth.filter(c => cashIsIn(c.type)).reduce((s, c) => s + c.amount, 0);
      const totalOut = inMonth.filter(c => !cashIsIn(c.type)).reduce((s, c) => s + c.amount, 0);
      document.getElementById('cashSummary').innerHTML =
        '<div style="font-size:13px;line-height:2">دریافت از باربری: <b>' + faNum(sumT('in-barbari')) + '</b><br>' +
        'فروش پالت خالی: <b>' + faNum(sumT('in-pallet')) + '</b> (' + faNum(palQty, 0) + ' پالت)<br>' +
        'پرداخت لیفتراک / چرثقیل: <b>' + faNum(sumT('out-forklift')) + '</b><br>' +
        'صبحانه / هزینه انبار: <b>' + faNum(sumT('out-breakfast')) + '</b><br>' +
        '<span style="color:var(--ok-ink)">جمع دریافتی ماه: <b>' + faNum(totalIn) + '</b></span> · <span style="color:var(--danger-ink)">جمع پرداختی ماه: <b>' + faNum(totalOut) + '</b></span><br>' +
        '<b>موجودی صندوق تا پایان ماه: ' + faNum(cashBalanceUntil(month)) + ' تومان</b></div>';
      const list = (state.cash || []).slice().sort((a, b) => b.date.localeCompare(a.date));
      document.getElementById('cashList').innerHTML = list.length ? list.map(c => '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--surface);font-size:13px"><div>' + dateTextOf(c.date) + ' · ' + esc(CASH_LABEL[c.type] || c.type) + (c.note ? '<div class="muted" style="font-size:11px">' + esc(c.note) + '</div>' : '') + '</div><div style="white-space:nowrap;font-weight:700;color:' + (cashIsIn(c.type) ? 'var(--success)' : 'var(--accent)') + '">' + (cashIsIn(c.type) ? '+' : '−') + faNum(c.amount) + ' <button class="del" onclick="deleteCash(\'' + escJsAttr(c.id) + '\')">✕</button></div></div>').join('') : '<div class="muted">هنوز تراکنشی ثبت نشده</div>';
    }
    function deleteCash(id) {
      if (!confirm('این تراکنش حذف شود؟')) return;
      state.cash = (state.cash || []).filter(c => c.id !== id); saveState(); renderCash();
    }
    function printCashMonth() {
      const month = document.getElementById('cashMonth').value || todayISO().slice(0, 7);
      const inMonth = (state.cash || []).filter(c => c.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
      const td = 'border:1px solid var(--surface-2);padding:5px;text-align:center';
      const rows = inMonth.map(c => '<tr><td style="' + td + '">' + dateTextOf(c.date) + '</td><td style="' + td + '">' + esc(CASH_LABEL[c.type] || c.type) + '</td><td style="' + td + ';text-align:right">' + esc(c.note || '') + '</td><td style="' + td + ';color:' + (cashIsIn(c.type) ? 'var(--success)' : 'var(--accent)') + '">' + (cashIsIn(c.type) ? '+' : '−') + faNum(c.amount) + '</td></tr>').join('');
      const sumT = t => inMonth.filter(c => c.type === t).reduce((s, c) => s + c.amount, 0);
      const totalIn = inMonth.filter(c => cashIsIn(c.type)).reduce((s, c) => s + c.amount, 0);
      const totalOut = inMonth.filter(c => !cashIsIn(c.type)).reduce((s, c) => s + c.amount, 0);
      const th = 'border:1px solid var(--accent);padding:6px;background:var(--accent);color:var(--surface)';
      printHtmlNow('<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;padding:10px">' + receiptHeaderHtml('گزارش ماهانه صندوق', month + '-01', 'ماه', '') +
        '<table style="width:100%;border-collapse:collapse;font-size:11px;margin-top:10px"><thead><tr><th style="' + th + '">تاریخ</th><th style="' + th + '">نوع</th><th style="' + th + '">توضیح</th><th style="' + th + '">مبلغ (تومان)</th></tr></thead><tbody>' + (rows || '<tr><td colspan="4" style="' + td + '">تراکنشی نیست</td></tr>') + '</tbody></table>' +
        '<div style="margin-top:12px;font-size:13px;line-height:2">دریافت از باربری: <b>' + faNum(sumT('in-barbari')) + '</b> · فروش پالت خالی: <b>' + faNum(sumT('in-pallet')) + '</b><br>پرداخت لیفتراک / چرثقیل: <b>' + faNum(sumT('out-forklift')) + '</b> · صبحانه / هزینه انبار: <b>' + faNum(sumT('out-breakfast')) + '</b><br>جمع دریافتی: <b>' + faNum(totalIn) + '</b> · جمع پرداختی: <b>' + faNum(totalOut) + '</b><br><b>موجودی صندوق پایان ماه: ' + faNum(cashBalanceUntil(month)) + ' تومان</b></div></div>');
    }

    /* ---------- ساعت کار انباردارها ---------- */
    function addShift() {
      const keeper = document.getElementById('shiftKeeper').value;
      if (!keeper) { toast('اول نام انباردارها را در تنظیمات بنویسید'); return; }
      const date = document.getElementById('shiftDate').value || todayISO();
      const tin = document.getElementById('shiftIn').value, tout = document.getElementById('shiftOut').value;
      if (!tin || !tout) { toast('ساعت ورود و خروج را وارد کنید'); return; }
      state.shifts = state.shifts || [];
      state.shifts.push({ id: uid(), date, keeper, tin, tout, loads: Number(document.getElementById('shiftLoads').value) || 0 });
      saveState(); renderShifts(); toast('ثبت شد');
    }
    function hoursBetween(a, b) { const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); let m = (h2 * 60 + m2) - (h1 * 60 + m1); if (m < 0) m += 1440; return m; }
    function renderShifts() {
      loadShiftNote();
      fillKeepers();
      if (!document.getElementById('shiftDate').value) document.getElementById('shiftDate').value = todayISO();
      if (!document.getElementById('shiftReportDate').value) document.getElementById('shiftReportDate').value = todayISO();
      const d = document.getElementById('shiftReportDate').value;
      const list = (state.shifts || []).filter(s => s.date === d);
      document.getElementById('shiftList').innerHTML = list.length ? list.map(s => '<div style="padding:6px 0;border-bottom:1px solid var(--surface);font-size:13px"><b>' + esc(s.keeper) + '</b> · ورود ' + esc(s.tin) + ' · خروج ' + esc(s.tout) + ' · ' + faNum(hoursBetween(s.tin, s.tout) / 60) + ' ساعت · بارگیری: ' + faNum(s.loads, 0) + ' <button class="del" onclick="deleteShift(\'' + escJsAttr(s.id) + '\')">✕</button></div>').join('') : '<div class="muted">برای این روز ثبتی نیست</div>';
    }
    function deleteShift(id) { state.shifts = (state.shifts || []).filter(s => s.id !== id); saveState(); renderShifts(); }
    function saveShiftNote() {
      state.shiftNotes = state.shiftNotes || {};
      state.shiftNotes[document.getElementById('shiftReportDate').value || todayISO()] = document.getElementById('shiftNote').value || '';
      saveState();
    }
    function loadShiftNote() {
      const el = document.getElementById('shiftNote'); if (!el) return;
      el.value = (state.shiftNotes || {})[document.getElementById('shiftReportDate').value || todayISO()] || '';
    }
    function printShiftDay() {
      const d = document.getElementById('shiftReportDate').value || todayISO();
      const people = [
        { name: state.settings.keeper1 || 'انباردار ۱', role: 'انباردار' },
        { name: state.settings.keeper2 || 'انباردار ۲', role: 'انباردار' },
        { name: state.settings.manager || 'مسئول انبار', role: 'مسئول انبار' },
      ];
      const td = 'border:1px solid var(--surface-2);padding:7px;text-align:center';
      const rows = people.map((p, idx) => {
        const sh = (state.shifts || []).filter(s => s.date === d && s.keeper === p.name)[0];
        const hrs = sh ? faNum(+(hoursBetween(sh.tin, sh.tout) / 60).toFixed(2)) : '—';
        return '<tr><td style="' + td + '">' + (idx + 1) + '</td><td style="' + td + ';text-align:right">' + esc(p.name) + '</td><td style="' + td + '">' + esc(p.role) + '</td>' +
          '<td style="' + td + '">' + (sh ? esc(sh.tin) : '—') + '</td><td style="' + td + '">' + (sh ? esc(sh.tout) : '—') + '</td>' +
          '<td style="' + td + '">' + hrs + '</td><td style="' + td + '">' + (sh ? faNum(sh.loads || 0, 0) : '—') + '</td></tr>';
      }).join('');
      const th = 'border:1px solid var(--accent-bright);padding:7px;background:var(--accent);color:var(--surface)';
      const note = (state.shiftNotes || {})[d] || '';
      const blank = Array.from({ length: 15 }, (_, k) => '<tr><td style="border:1px solid var(--surface-2);height:26px;width:34px;text-align:center;color:var(--border)">' + faNum(k + 1, 0) + '</td><td style="border:1px solid var(--surface-2)"></td></tr>').join('');
      const html = '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--black-gloss);color:var(--warn-bg);padding:12px">' +
        receiptHeaderHtml('گزارش کار انبار', d, 'تاریخ', '', false) +
        '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:12px"><thead><tr><th style="' + th + '">ردیف</th><th style="' + th + '">نام</th><th style="' + th + '">نقش</th><th style="' + th + '">ساعت ورود</th><th style="' + th + '">ساعت خروج</th><th style="' + th + '">ساعت کار</th><th style="' + th + '">تعداد بارگیری</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        (note ? '<div style="margin-top:12px;padding:8px 10px;border:1px solid var(--surface-2);border-radius:8px;white-space:pre-line;font-size:12px"><b>یادداشت:</b><br>' + esc(note) + '</div>' : '') +
        '<div style="margin-top:14px;font-weight:700;font-size:13px">عملکرد روز (دستی)</div>' +
        '<table style="width:100%;border-collapse:collapse;margin-top:6px">' + blank + '</table>' +
        footLogoHtml() + '</div>';
      printHtmlNow(html);
    }

    function printDigits_(html) {
      // در حالت اعداد انگلیسی، ارقامِ باقی‌مانده در سند چاپ هم لاتین می‌شوند
      return digitsAreLatin_() ? toLatinDigits_(html) : String(html == null ? '' : html);
    }
    window.printDigits_ = printDigits_;

    function printHtmlNow(html, opts) {
      const paperWhite = !!(opts && opts.paperWhite);
      html = printDigits_(html);
      let st = document.getElementById('printCss');
      if (!st) { st = document.createElement('style'); st.id = 'printCss'; document.head.appendChild(st); }
      st.textContent = '@media print { body, #receipt { color: ' + safeHexColor_(state.settings.font && state.settings.font.color, 'var(--black-gloss)') + ' !important; font-family: ' + (safeFontFamily_(state.settings.font && state.settings.font.family) || 'Vazirmatn, Tahoma, sans-serif') + ' !important; font-size: ' + safeNumClamp_(state.settings.font && state.settings.font.size, 14, 8, 32) + 'px !important; }' +
        ' body > *:not(#receipt) { display: none !important; }' +
        ' #receipt { display: block !important; position: static !important; width: 100% !important; background: var(--surface) !important; }' +
        ' #receipt .bw, #receipt .bw > div { background: var(--surface) !important; } #receipt img { background: transparent !important; }' +
                                        ' #receipt img.wm { opacity: 0.13 !important; filter: none !important; -webkit-filter: none !important; mix-blend-mode: normal !important; }' +' @page { size: A4; margin: 10mm; }' +
        ' * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }' +
        ' tr { page-break-inside: avoid; } }';
      st.textContent += tblCss();
      st.textContent += '.lh, .lh > * { color: ' + safeHexColor_(state.settings.letterColor, 'var(--accent-bright)') + ' !important; }';
      st.textContent += ' @media print { #receipt, #receipt .bw, #receipt .bw * { --brand-ink:var(--accent) !important; --ok-ink:var(--success) !important; --danger-ink:var(--accent) !important; --warn-ink:var(--accent-bright) !important; --gold-ink:var(--accent-bright) !important; --muted:var(--muted) !important; --text:var(--muted) !important; --ink:var(--muted) !important; --ink-2:var(--muted) !important; --ink-3:var(--muted) !important; --paper:var(--surface) !important; --surface:var(--surface) !important; --text-2:var(--muted) !important; --card:var(--surface) !important; --bg:var(--surface) !important; --line:var(--surface-2) !important; }' +
        ' #receipt, #receipt .bw, #receipt .bw > div { background:var(--surface) !important; color:var(--muted) !important; }' +
        ' #receipt p, #receipt small, #receipt h1, #receipt h2, #receipt h3, #receipt h4, #receipt h5, #receipt strong,' +
        ' #receipt label, #receipt legend, #receipt .muted, #receipt .empty, #receipt .hint, #receipt .meta, #receipt .lbl,' +
        ' #receipt .section-title, #receipt .card-title { color: inherit !important; } }';
      st.textContent += '.dband span, .dband div { color: inherit !important; }';
      st.textContent += '.header-title, .header-title * { color: ' + safeHexColor_(state.settings.appHeaderColor, 'var(--surface)') + ' !important; }';
      st.textContent += '.dband, .dband * { color: ' + safeHexColor_((state.settings.dStyle||{}).bandText, 'var(--surface)') + ' !important; } .dsize, .dsize td { background-color: ' + safeHexColor_((state.settings.dStyle||{}).sizeBg, 'var(--danger-bg)') + ' !important; color: ' + safeHexColor_((state.settings.dStyle||{}).sizeText, 'var(--accent)') + ' !important; } .dhead th, .dhead td { color: ' + safeHexColor_((state.settings.dStyle||{}).headText, 'var(--surface)') + ' !important; }';
      if (paperWhite) {
        // رسید حواله در چاپ هم همیشه سفید/مشکی است، حتی در تم شب؛
        // specificity بالاتر از tblCss/userFontStyle تا رنگ تم برنگردد.
        st.textContent += ' @media print { body, #receipt, #receipt .bw, #receipt .bw > div { background:#ffffff !important; color:#111111 !important; }' +
          ' #receipt .bw *, #receipt .bw table td, #receipt .bw table th { color:#111111 !important; -webkit-text-fill-color:#111111 !important; }' +
          ' #receipt .bw table th { background-color:#eeeeee !important; }' +
          ' #receipt img { background:#ffffff !important; filter:none !important; -webkit-filter:none !important; } }';
      }
      const el = document.getElementById('receipt');
      el.innerHTML = '<div class="bw">' + html + '</div>';
      paperSafeDom_(el.querySelector('.bw') || el);
      el.style.display = 'block';
      setTimeout(() => {
        window.print();
        setTimeout(() => { el.style.display = 'none'; el.innerHTML = ''; }, 800);
      }, 250);
    }
    function printIncoming(rec) { printHtmlNow(buildIncomingHtml(rec)); }
    function saveCustSig(input) {
      const f = input.files && input.files[0];
      if (!f) return;
      input.__done = true; setTimeout(() => { input.value = ''; }, 0);
      compressImage(f, 260, 0.8).then(url => { state.settings.custSig = url; saveState(); input.value = ''; toast('امضای دیجیتال ذخیره شد'); storageInfo(); }).catch(() => toast('امضا ذخیره نشد'));
    }
    function saveStockSig(input) {
      const f = input.files && input.files[0];
      if (!f) return;
      input.__done = true; setTimeout(() => { input.value = ''; }, 0);
      compressImage(f, 260, 0.8).then(url => {
        state.settings.stockSig = url; saveState(); input.value = ''; toast('امضای مسئول انبار ذخیره شد'); storageInfo();
      }).catch(() => toast('امضا ذخیره نشد'));
    }

    function reviewSummaryText() {
      const items = state.items || [];
      const sale = (state.waybills || []).filter(w => w.kind !== 'return' && w.kind !== 'breakage');
      const brk = (state.waybills || []).filter(w => w.kind === 'breakage');
      const ret = (state.waybills || []).filter(w => w.kind === 'return');
      const totalM2 = items.reduce((s, i) => s + (Number(i.stockM2) || 0), 0);
      const lastW = (state.waybills || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      const lastBk = Number(localStorage.getItem('lastBackupAt') || 0);
      const lines = [
        'خلاصه اطلاعات انبار — ' + new Date().toLocaleString(calLocale()),
        '────────────────',
        'تعداد کالاها: ' + items.length,
        'جمع متراژ موجودی: ' + totalM2.toFixed(2) + ' متر مربع',
        'حواله‌های خروجی: ' + sale.length,
        'حواله‌های شکستگی: ' + brk.length,
        'برگشتی‌ها: ' + ret.length,
        'حواله‌های ورودی از شرکت: ' + (state.incomings || []).length,
        'ردیف‌های صندوق: ' + (state.cash || []).length,
        'ثبت شیفت انباردارها: ' + (state.shifts || []).length,
        'آخرین حواله: ' + (lastW ? ('#' + lastW.no + ' — ' + lastW.date) : '—'),
        'آخرین پشتیبان: ' + (lastBk ? new Date(lastBk).toLocaleString(calLocale()) : 'هنوز پشتیبان گرفته نشده'),
        '────────────────',
        'بعد از بازیابی، همین خلاصه را دوباره بگیرید و مقایسه کنید.'
      ];
      return lines.join('\n');
    }
    function showReviewSummary() {
      document.getElementById('reviewSummary').textContent = reviewSummaryText();
    }
    function copyReviewSummary() {
      const t = reviewSummaryText();
      showReviewSummary();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(() => toast('خلاصه کپی شد'), () => toast('کپی انجام نشد؛ متن را از کادر بالا انتخاب کنید'));
      } else { toast('متن خلاصه را از کادر بالا انتخاب و کپی کنید'); }
    }

    function markBackup() { localStorage.setItem('lastBackupAt', String(Date.now())); hideBackupBanner(); }
    function backupChoice() {
      const data = JSON.stringify(state, null, 2);
      const name = 'backup-setareh-v5-' + todayISO() + '.json';
      const blob = new Blob([data], { type: 'application/json' });
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:14px;padding:16px;width:100%;max-width:340px;direction:rtl;backdrop-filter:none;-webkit-backdrop-filter:none">' +
        '<div style="font-weight:700;color:var(--brand-ink);margin-bottom:10px">پشتیبان کامل</div>' +
        '<button id="bkSave" class="btn btn-primary btn-block">ذخیره روی گوشی</button>' +
        '<button id="bkShare" class="btn btn-outline btn-block" style="margin-top:8px">ارسال به ایمیل / Google Drive / تلگرام</button>' +
        '<button id="bkCancel" class="btn btn-outline btn-block" style="margin-top:8px">انصراف</button></div>';
      document.body.appendChild(ov);
      document.getElementById('bkSave').onclick = () => { downloadBlob(blob, name); markBackup(); ov.remove(); toast('پشتیبان روی گوشی ذخیره شد'); };
      document.getElementById('bkCancel').onclick = () => ov.remove();
      document.getElementById('bkShare').onclick = async () => {
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: 'پشتیبان انبار ستاره' }); markBackup(); ov.remove(); return; }
          catch (e) { if (e && e.name === 'AbortError') return; }
        }
        downloadBlob(blob, name); markBackup(); ov.remove();
        toast('فایل در Downloads ذخیره شد. از آنجا به ایمیل یا Drive بفرستید');
      };
    }

    async function printReceipt(id, isLoading = false) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      await ensureLogoLib();
      printHtmlNow(buildReceiptHtml(wb, isLoading), { paperWhite: true });
    }

    async function generatePDF(htmlContent, filename, opts) {
      await ensureLogoLib();
      if (typeof html2pdf === "undefined" && typeof window.__loadScript === "function") {
        try { await window.__loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'); } catch (e) {}
      }
      if (typeof html2pdf === "undefined") { toast("کتابخانه PDF هنوز آماده نیست"); return; }
      const temp = document.getElementById('pdf-temp');
      if (!temp) { toast('خطای داخلی PDF'); return null; }

      // Visible-but-offscreen container (z-index:-1 often causes blank canvas)
      temp.innerHTML = htmlContent;
      temp.setAttribute('dir', 'rtl');
      Object.assign(temp.style, {
        position: 'fixed',
        left: '0',
        top: '0',
        width: '794px',
        minHeight: '100px',
        background: (opts && opts.paperWhite) ? '#ffffff' : 'var(--surface)',
        color: (opts && opts.paperWhite) ? '#111111' : 'var(--muted)',
        zIndex: '2147483000',
        opacity: '1',
        pointerEvents: 'none',
        overflow: 'visible',
        padding: '0',
        margin: '0'
      });

      temp.style.inset = '0'; temp.style.width = '100%'; temp.style.height = 'auto';
      // Wait for images (logo) to load
      const imgs = Array.from(temp.querySelectorAll('img'));
      await Promise.all(imgs.map(img => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise(resolve => {
          img.onload = resolve;
          img.onerror = resolve;
          setTimeout(resolve, 1500);
        });
      }));
      // Give layout/fonts a moment
      await new Promise(r => setTimeout(r, 200));

      const opt = {
        margin: [10, 10, 10, 10],
        filename: filename || 'report.pdf',
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: (opts && opts.paperWhite) ? '#ffffff' : 'var(--surface)',
          windowWidth: 794,
          scrollX: 0,
          scrollY: 0,
          logging: false,
          onclone: function(doc) {
            const el = doc.getElementById('pdf-temp');
            if (el) {
              el.style.opacity = '1';
              el.style.position = 'static';
              el.style.background = 'var(--surface)';
              el.style.color = 'var(--muted)';
            }
            // Force solid colors (no gradient issues)
            doc.querySelectorAll('*').forEach(node => {
              if (node.style) {
                const bg = node.style.background || '';
                if (bg.includes('gradient')) node.style.background = 'var(--accent-bright)';
              }
            });
          }
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
      };

      try {
        if (typeof html2pdf === 'undefined') {
          toast('کتابخانه PDF لود نشده — اینترنت را چک کنید');
          temp.innerHTML = '';
          temp.style.opacity = '0';
          return null;
        }
        const blob = await html2pdf().set(opt).from(temp).outputPdf('blob');
        temp.innerHTML = '';
        temp.style.opacity = '0';
        temp.style.zIndex = '-1';
        temp.style.inset = '';
        if (!blob || blob.size < 500) {
          toast('PDF خالی ساخته شد — دوباره تلاش کنید');
          return null;
        }
        return blob;
      } catch (e) {
        console.error('PDF error', e);
        temp.innerHTML = '';
        temp.style.opacity = '0';
        temp.style.zIndex = '-1';
        toast('خطا در ساخت PDF: ' + (e.message || ''));
        return null;
      }
    }

        async function shareWaybillPDF(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) { toast('حواله پیدا نشد'); return; }
      await ensureLogoLib();
      sharePdfFromHtml_(buildReceiptHtml(wb, false), 'حواله-' + wb.no + '.pdf', 'حواله ' + wb.no, () => setTimeout(() => { try { if (window.openCustMsg_) window.openCustMsg_(id); } catch (e) {} }, 400), { paperWhite: true });
    }

    function showSendBar(blob, name, title, onShared) {
      const old = document.getElementById('sendBar'); if (old) old.remove();
      const bar = document.createElement('div');
      bar.id = 'sendBar';
      bar.style.cssText='position:fixed;left:12px;right:12px;bottom:86px;z-index:9999;background:var(--accent);color:var(--surface);border-radius:12px;padding:12px;box-shadow:0 4px 16px color-mix(in srgb, var(--black-gloss) 30%, transparent);display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap';
      const txt = document.createElement('span'); txt.textContent = 'PDF ذخیره شد';
      const btn = document.createElement('button'); btn.textContent = 'ارسال فایل';
      btn.style.cssText='background:var(--gold-soft);color:var(--muted);border:0;border-radius:8px;padding:10px 14px;font-weight:700';
      const close = document.createElement('button'); close.textContent = '✕';
      close.style.cssText='background:none;border:0;color:var(--surface);font-size:18px';
      close.onclick = () => bar.remove();
      btn.onclick = async () => {
        const file = new File([blob], name, { type: 'application/pdf' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: title }); bar.remove(); if (typeof onShared === 'function') { try { onShared(); } catch (e) {} } }
          catch (e) { if (!e || e.name !== 'AbortError') toast('ارسال انجام نشد. فایل در Downloads است'); }
        } else {
          toast('این مرورگر ارسال مستقیم ندارد. فایل را از Downloads بفرستید');
        }
      };
      let msgBtn = null;
      if (typeof onShared === 'function') {
        msgBtn = document.createElement('button'); msgBtn.textContent = '💬 پیام مشتری';
        msgBtn.style.cssText='background:var(--surface);color: var(--brand-ink);border:0;border-radius:8px;padding:10px 12px;font-weight:700';
        msgBtn.onclick = () => { bar.remove(); try { onShared(); } catch (e) {} };
      }
      bar.append(txt, btn); if (msgBtn) bar.append(msgBtn); bar.append(close);
      document.body.appendChild(bar);
    }

    function downloadBlob(blob, name) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    }

        function shareDailyPDF() {
      const wrap = document.getElementById('dailyTableWrap');
      if (!wrap || !wrap.innerHTML.trim()) { toast('ابتدا موجودی روزانه را نمایش دهید'); return; }
      const html = '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--surface);color:var(--black-gloss);padding:8px">' + wrap.innerHTML + '</div>';
      sharePdfFromHtml_(html, 'موجودی-روزانه-' + todayISO() + '.pdf', 'موجودی روزانه');
    }

        function printDaily() {
      const wrap = document.getElementById('dailyTableWrap').innerHTML;
      printHtmlNow('<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:var(--surface);color:var(--black-gloss);padding:8px">' + wrap + '</div>');
    }

    // ==================== SMS / SHARE ====================
    function sendSMS(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb || !wb.phone) { toast('شماره تماس ثبت نشده'); return; }
      let text = state.settings.smsTemplate || DEFAULT_SETTINGS.smsTemplate;
      text = text
        .replace(/\{customer\}/g, wb.customer || '')
        .replace(/\{no\}/g, wb.no || '')
        .replace(/\{address\}/g, state.settings.address || '')
        .replace(/\{map\}/g, state.settings.mapLink || '');
      const smsBase = phoneHref_('sms', wb.phone);
      if (!smsBase) { toast('شماره‌ی معتبر برای پیام‌رسانی ثبت نشده است'); return; }
      const url = smsBase + '?body=' + encodeURIComponent(text);
      window.location.href = url;
    }

    async function shareText(id) {
      const wb = state.waybills.find(w => w.id === id);
      if (!wb) return;
      let text = state.settings.smsTemplate || DEFAULT_SETTINGS.smsTemplate;
      text = text
        .replace(/\{customer\}/g, wb.customer || '')
        .replace(/\{no\}/g, wb.no || '')
        .replace(/\{address\}/g, state.settings.address || '')
        .replace(/\{map\}/g, state.settings.mapLink || '');
      if (navigator.share) {
        try { await navigator.share({ text }); } catch (e) { /* abort */ }
      } else {
        try {
          await navigator.clipboard.writeText(text);
          toast('متن کپی شد');
        } catch {
          toast('کپی پشتیبانی نمی‌شود');
        }
      }
    }

    // ==================== SETTINGS ====================
    function saveSettings() {
      state.settings.digits = document.getElementById('setDigits')?.value || 'en';
      try { digitsLatin_(); } catch (e) {}
      state.settings.calendar = document.getElementById('setCalendar')?.value || 'shamsi';
      state.settings.headerMain = (document.getElementById('setHeaderMain')?.value || '').trim();
      state.settings.headerSub = (document.getElementById('setHeaderSub')?.value || '').trim();
      state.settings.manager = (document.getElementById('setManager')?.value || '').trim();
      state.settings.auditActor = (document.getElementById('setAuditActor')?.value || '').trim();
      state.settings.keeper1 = (document.getElementById('setKeeper1')?.value || '').trim();
      state.settings.keeper2 = (document.getElementById('setKeeper2')?.value || '').trim();
      state.settings.mapLink = document.getElementById('setMap').value.trim();
      state.settings.address = document.getElementById('setAddress').value.trim();
      state.settings.preparer = document.getElementById('setPreparer').value.trim() || 'Parsaeian';
      state.settings.phone = document.getElementById('setPhone')?.value.trim() || '';
      state.settings.receiptFooter = document.getElementById('setFooter')?.value.trim() || '';
      state.settings.noteColor = document.getElementById('setNoteColor')?.value || 'var(--black-gloss)';
      state.settings.noteBg = document.getElementById('setNoteBg')?.value || 'var(--surface)';
      state.settings.letterLatin = document.getElementById('setLetterLatin')?.value.trim() || '';
      state.settings.letterSub = document.getElementById('setLetterSub')?.value.trim() || '';
      state.settings.dailyDate = document.getElementById('setDailyDate')?.value.trim() || '';
      state.settings.dailyTime = document.getElementById('setDailyTime')?.value.trim() || '';
      state.settings.dailyColor = document.getElementById('setDailyColor')?.value || 'var(--accent-bright)';
      state.settings.prepPos = document.getElementById('setPrepPos')?.value || 'top';
      state.settings.footOpacity = Number(document.getElementById('setFootOpacity')?.value) || 15;
      state.settings.footSize = Number(document.getElementById('setFootSize')?.value) || 55;

      applyFont(); applyThemeParts();
      state.settings.sizeOrder = (document.getElementById('setSizeOrder')?.value || '').split('\n').map(normSize).filter(Boolean);
      state.settings.dCols = readColsBox('d', DCOLS); state.settings.rCols = readColsBox('r', RCOLS);
      state.settings.smsTemplate = document.getElementById('setSms').value;
      state.settings.webhookUrl = document.getElementById('setWebhook')?.value.trim() || '';
      // min stock
      const min = {};
      document.querySelectorAll('.min-stock-row').forEach(row => {
        const size = row.querySelector('.min-size').value.trim();
        const val = parseFloat(row.querySelector('.min-val').value);
        if (size && !isNaN(val)) min[size] = val;
      });
      state.settings.minStock = min;
      saveState();
      toast('تنظیمات ذخیره شد');
      renderDaily();
    }

    function loadSettingsToForm() {
      { const sd = document.getElementById('setDigits'); if (sd) sd.value = (state.settings && state.settings.digits) || 'en'; }
      { const sc = document.getElementById('setCalendar'); if (sc) sc.value = (state.settings && state.settings.calendar) || 'shamsi'; }
      { const sm = document.getElementById('setManager'); if (sm) sm.value = state.settings.manager || ''; const sa = document.getElementById('setAuditActor'); if (sa) sa.value = state.settings.auditActor || ''; const k1 = document.getElementById('setKeeper1'); if (k1) k1.value = state.settings.keeper1 || ''; const k2 = document.getElementById('setKeeper2'); if (k2) k2.value = state.settings.keeper2 || ''; }
      { const hm = document.getElementById('setHeaderMain'); if (hm) hm.value = state.settings.headerMain || ''; const hs = document.getElementById('setHeaderSub'); if (hs) hs.value = state.settings.headerSub || ''; }
      document.getElementById('setMap').value = state.settings.mapLink || '';
      { const sw = document.getElementById('setWebhook'); if (sw) sw.value = state.settings.webhookUrl || ''; }
      document.getElementById('setAddress').value = state.settings.address || '';
      document.getElementById('setPreparer').value = state.settings.preparer || 'Parsaeian';
      const sp = document.getElementById('setPhone'); if (sp) sp.value = state.settings.phone || '';
      const sf = document.getElementById('setFooter'); if (sf) sf.value = state.settings.receiptFooter || DEFAULT_SETTINGS.receiptFooter || '';
      { const nc = document.getElementById('setNoteColor'); if (nc) nc.value = state.settings.noteColor || 'var(--black-gloss)'; const nb = document.getElementById('setNoteBg'); if (nb) nb.value = state.settings.noteBg || 'var(--surface)'; const ll = document.getElementById('setLetterLatin'); if (ll) ll.value = state.settings.letterLatin || ''; const ls = document.getElementById('setLetterSub'); if (ls) ls.value = state.settings.letterSub || ''; const dd = document.getElementById('setDailyDate'); if (dd) dd.value = state.settings.dailyDate || ''; const dt = document.getElementById('setDailyTime'); if (dt) dt.value = state.settings.dailyTime || ''; const dc = document.getElementById('setDailyColor'); if (dc) dc.value = state.settings.dailyColor || 'var(--accent-bright)'; const lcol = document.getElementById('setLetterColor'); if (lcol) lcol.value = state.settings.letterColor || 'var(--accent-bright)'; const srb = document.getElementById('setSizeRowBg'); if (srb) srb.value = state.settings.sizeRowBg || 'var(--danger-bg)'; const srt = document.getElementById('setSizeRowTx'); if (srt) srt.value = state.settings.sizeRowTx || 'var(--accent)'; const lbg = document.getElementById('setLetterBg'); if (lbg) lbg.value = state.settings.letterBg || 'var(--accent)'; const ahc = document.getElementById('setAppHeaderColor'); if (ahc) ahc.value = state.settings.appHeaderColor || 'var(--surface)'; const ds = state.settings.dStyle || {}; const db = document.getElementById('setDBandText'); if (db) db.value = ds.bandText || 'var(--surface)'; const dsb = document.getElementById('setDSizeBg'); if (dsb) dsb.value = ds.sizeBg || 'var(--danger-bg)'; const dst = document.getElementById('setDSizeText'); if (dst) dst.value = ds.sizeText || 'var(--accent)'; const dh = document.getElementById('setDHeadText'); if (dh) dh.value = ds.headText || 'var(--surface)'; const pp = document.getElementById('setPrepPos'); if (pp) pp.value = state.settings.prepPos || 'top'; const fo = document.getElementById('setFootOpacity'); if (fo) fo.value = state.settings.footOpacity || 15; const fsz = document.getElementById('setFootSize'); if (fsz) fsz.value = state.settings.footSize || 55; storageInfo(); const so = document.getElementById('setSizeOrder'); if (so) so.value = (state.settings.sizeOrder || []).join('\n'); loadThemePartsToForm(); renderColsBoxes(); { const f = state.settings.font || {}; const ff = document.getElementById('setFontFamily'); if (ff) ff.value = f.family || 'Vazirmatn, Tahoma, sans-serif'; const fs = document.getElementById('setFontSize'); if (fs) fs.value = f.size || 14; const fc = document.getElementById('setFontColor'); if (fc) fc.value = f.color || 'var(--black-gloss)'; const fca = document.getElementById('setFontColorAuto'); if (fca) fca.checked = !f.color; } }
      document.getElementById('setSms').value = state.settings.smsTemplate || DEFAULT_SETTINGS.smsTemplate;
      renderMinStock();
    }

    function renderMinStock() {
      const container = document.getElementById('minStockList');
      const entries = Object.entries(state.settings.minStock || {});
      if (!entries.length) {
        container.innerHTML = '<p style="font-size:12px;color:var(--muted)">هنوز حداقل تعریف نشده</p>';
        return;
      }
      container.innerHTML = entries.map(([size, val]) =>
        '<div class="min-stock-row row" style="margin-bottom:6px">' +
        '<div><input class="min-size" value="' + esc(size) + '" placeholder="سایز" /></div>' +
        '<div><input class="min-val" type="number" value="' + val + '" placeholder="حداقل متر" /></div>' +
        '<button class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">×</button></div>'
      ).join('');
    }

    function addMinStockRow() {
      const container = document.getElementById('minStockList');
      if (container.querySelector('p')) container.innerHTML = '';
      const div = document.createElement('div');
      div.className = 'min-stock-row row';
      div.style.marginBottom = '6px';
      div.innerHTML = '<div><input class="min-size" placeholder="سایز مثلاً 60×60" /></div>' +
        '<div><input class="min-val" type="number" placeholder="حداقل متر" /></div>' +
        '<button class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">×</button>';
      container.appendChild(div);
    }

    // ==================== BACKUP ====================

    function compressImage(file, maxSide, quality) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const sc = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
        img.src = url;
      });
    }

    function voiceInput(targetId, after) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { toast('ورود صوتی در این مرورگر پشتیبانی نمی‌شود'); return; }
      const rec = new SR();
      rec.lang = 'fa-IR'; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const t = e.results[0][0].transcript.trim();
        const el = document.getElementById(targetId);
        if (el) el.value = t;
        if (after) after();
        if (typeof renderInventory === 'function' && targetId === 'invSearch') renderInventory();
      };
      rec.onerror = () => toast('صدا شنیده نشد، دوباره تلاش کنید');
      toast('بگویید...');
      rec.start();
    }

    function runUniSearch() {
      const q = (document.getElementById('uniSearch')?.value || '').trim().toLowerCase();
      const box = document.getElementById('uniResults');
      if (!box) return;
      if (!q) { box.innerHTML = ''; return; }
      const hit = s => String(s || '').toLowerCase().includes(q);
      const items = state.items.filter(i => hit(i.code) || hit(i.name) || hit(i.size) || hit(i.location)).slice(0, 8);
      const wbs = state.waybills.filter(w => hit(w.no) || hit(w.customer) || hit(w.colleague) || hit(w.city)).slice(0, 8);
      const cols = [...new Set(state.waybills.map(w => w.colleague).filter(Boolean))].filter(c => hit(c)).slice(0, 5);
      let html = '';
      items.forEach(i => { html += '<div class="wb-item" style="padding:6px;border-bottom:1px solid var(--surface);cursor:pointer" onclick="goItem(\'' + escJsAttr(i.code) + '\')">کالا: ' + esc(i.code) + ' · ' + esc(i.name) + ' · ' + esc(i.size) + ' · ' + faNum(i.stockM2) + ' متر</div>'; });
      wbs.forEach(w => { html += '<div style="padding:6px;border-bottom:1px solid var(--surface);cursor:pointer" onclick="switchTab(\'waybills\')">حواله ' + esc(w.no) + ' · ' + esc(w.customer) + '</div>'; });
      cols.forEach(c => { html += '<div style="padding:6px;border-bottom:1px solid var(--surface);cursor:pointer" onclick="goColleague(\'' + escJsAttr(c) + '\')">همکار: ' + esc(c) + '</div>'; });
      box.innerHTML = html || '<div class="muted">چیزی پیدا نشد</div>';
    }
    function goItem(code) {
      switchTab('inventory');
      const s = document.getElementById('invSearch'); if (s) { s.value = code; renderInventory(); }
    }
    function goColleague(c) {
      switchTab('waybills');
      const sel = document.getElementById('kardexColleague');
      if (sel) { sel.value = c; renderKardex(); }
    }

    function hideBackupBanner() { const b = document.getElementById('backupBanner'); if (b) b.style.display = 'none'; }
    function checkBackupReminder() {
      const last = parseInt(localStorage.getItem('lastBackupAt') || '0', 10);
      const b = document.getElementById('backupBanner');
      if (!b) return;
      if (!last || Date.now() - last > 7 * 24 * 3600 * 1000) {
        b.style.display = 'block';
      } else {
        // پشتیبان تازه است: بنر نباید گیر کند (مثلاً اگر کاربر پشتیبان را
        // روی گوشی دیگری گرفته و همان کلید با پشتیبان بازیابی شده باشد).
        b.style.display = 'none';
      }
    }

    function vehicleFor(kg) {
      if (kg <= 1000) return 'وانت (تا ۱۰۰۰ کیلو)';
      if (kg <= 3000) return 'کامیونت / کامیون کوچک (تا ۳۰۰۰ کیلو)';
      if (kg <= 8000) return 'کامیون متوسط (تا ۸۰۰۰ کیلو)';
      return 'کامیون بزرگ یا بیش از یک ماشین';
    }


    function buildStockText(minM2) {
      const min = Number(minM2) || 0;
      const items = (state.items || []).filter(i => (Number(i.stockM2) || 0) >= min);
      const now = new Date().toLocaleString(calLocale());
      const brandName = (state.settings && (state.settings.headerMain || '')) || 'موجودی انبار';
      const bySize = {};
      items.forEach(i => { const s = i.size || 'نامشخص'; (bySize[s] = bySize[s] || { n: 0, m2: 0 }); bySize[s].n++; bySize[s].m2 += Number(i.stockM2) || 0; });
      const total = items.reduce((s, i) => s + (Number(i.stockM2) || 0), 0);
      const lines = [brandName, 'موجودی به تاریخ ' + now, '────────────────'];
      Object.keys(bySize).sort((a, b) => { const p = x => x.split('×').reduce((m, v) => m * (parseFloat(v) || 1), 1); return p(a) - p(b); })
        .forEach(s => lines.push('سایز ' + s + ': ' + bySize[s].n + ' قلم — ' + bySize[s].m2.toFixed(2) + ' متر'));
      lines.push('────────────────');
      lines.push('جمع کل: ' + items.length + ' قلم — ' + total.toFixed(2) + ' متر مربع');
      if (min > 0) lines.push('(فقط کالاهای با متراژ ' + min + ' متر به بالا)');
      return lines.join('\n');
    }
    function sendStockReport() {
      const url = state.settings && state.settings.webhookUrl;
      if (!url) { toast('ابتدا آدرس کانال (webhook) را در تنظیمات بگذارید'); return; }
      const ans = prompt('حداقل متراژ هر کالا برای ارسال (خالی = همه کالاها):', '');
      if (ans === null) return;
      const minM2 = parseFloat(String(ans).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))) || 0;
      sendToChannel({ type: 'stock', text: buildStockText(minM2) });
      toast('گزارش موجودی به کانال فرستاده شد');
    }

    function sendToChannel(payload) {
      // فقط https: آدرس http یا اسکیمه‌های دیگر (javascript:، data:، file:) پذیرفته نمی‌شوند
      const raw = String((state.settings && state.settings.webhookUrl) || '').trim();
      if (!raw) return;
      let url = null;
      try { url = new URL(raw, location.href); } catch (e) { url = null; }
      if (!url || url.protocol !== 'https:') {
        try { if (typeof toast === 'function') toast('آدرس وب‌هوک باید با https شروع شود؛ ارسال انجام نشد'); } catch (e) {}
        return;
      }
      fetch(url.href, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload) }).catch(() => {});
    }

        function backupJSON() { backupChoice(); }

    function restoreJSON(e) {
      const file = e.target.files[0];
      if (!file) return;
      const curItems = Array.isArray(state.items) ? state.items.length : 0;
      const curWbs = Array.isArray(state.waybills) ? state.waybills.length : 0;
      if (!confirm('بازیابی، تمام داده‌های فعلی را جایگزین می‌کند. ادامه؟\n\n' +
        'فعلی: ' + curItems + ' کالا و ' + curWbs + ' حواله')) {
        e.target.value = '';
        return;
      }
      // ورودی فایل در همه‌ی مسیرها (موفق، نامعتبر، انصراف بعدی) پاک می‌شود
      const resetInput = () => { try { e.target.value = ''; } catch (_) {} };
      const reader = new FileReader();
      reader.onerror = function () { resetInput(); toast('خواندن فایل ناموفق بود'); };
      reader.onload = function (ev) {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.waybills)) {
            toast('فایل نامعتبر است');
            resetInput();
            return;
          }
          const fixed = Object.assign({ items: [], waybills: [], incomings: [], stockMovements: [], shifts: [], dayNotes: {}, shiftNotes: {} }, parsed);
          fixed.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
          fixed.settings.minStock = Object.assign({}, (DEFAULT_SETTINGS && DEFAULT_SETTINGS.minStock) || {}, fixed.settings.minStock || {});
          if (fixed.settings.letterBg === 'var(--info)' || fixed.settings.letterBg === 'var(--info)') fixed.settings.letterBg = 'var(--accent)';
          if (fixed.settings.sizeRowBg === 'var(--info-bg)') delete fixed.settings.sizeRowBg;
          ['var(--accent)', 'var(--accent)', 'var(--accent)', 'var(--accent)', 'var(--accent)', 'var(--accent)'].forEach(function (old) {
            if (String(fixed.settings.letterBg || '').toLowerCase() === old) fixed.settings.letterBg = 'var(--accent)';
            if (String(fixed.settings.sizeRowTx || '').toLowerCase() === old) fixed.settings.sizeRowTx = 'var(--accent)';
          });
          if (fixed.settings.sizeRowTx === 'var(--accent)') fixed.settings.sizeRowTx = 'var(--accent)';
          // پالایش امنیتی: رنگ/فونت/تصویر نامعتبر حذف و webhook خودکار پذیرفته نمی‌شود
          const hadExternalWebhook_ = !!fixed.settings.webhookUrl;
          sanitizeSettings_(fixed.settings);

          // فایلی که هم کالا و هم حواله‌اش خالی است، احتمالاً فایل اشتباه است
          // (یا پشتیبان یک گوشی خالی). با یک confirm دوباره و صریح رد می‌شود.
          const newItems = fixed.items.length;
          const newWbs = fixed.waybills.length;
          if (newItems === 0 && newWbs === 0 && (curItems > 0 || curWbs > 0)) {
            if (!confirm('این فایل هیچ کالا و هیچ حواله‌ای ندارد، ولی الان ' + curItems + ' کالا و ' + curWbs + ' حواله دارید.\n\n' +
              'اگر ادامه دهی همه‌چیز پاک می‌شود. مطمئنی فایل درست را انتخاب کردی؟')) {
              resetInput();
              return;
            }
          }

          // نسخه‌ی ایمنی از وضعیت فعلی، پیش از هر تغییری — مثل مسیرهای دیگر
          // بازیابی. بدون این، فایل اشتباه/قدیمی داده را برای همیشه عوض می‌کرد.
          try {
            const backKey = 'setareh_backup_before_file_restore_' + new Date().toISOString().replace(/[:.]/g, '-');
            pruneSafetyBackups_(2);
            localStorage.setItem(backKey, JSON.stringify(state));
          } catch (e) {
            toast('پشتیبان از وضعیت فعلی ساخته نشد؛ بازیابی لغو شد: ' + e.message);
            resetInput();
            return;
          }
          state = fixed;
          purgeLegacyPhotos_(state);
          reconcileItemRates_(state);
          // بازه‌ی مقایسه‌ی گردش موجودی باید به وضعیت جدید برگردد،
          // وگرنه برای هر کالا یک «تغییر موجودی» جعلی ثبت می‌شد (تا سقف ۵۰۰۰ ردیف)
          stockAuditBaseline_ = stockSnapshot_();
          saveState();
          renderAll();
          loadSettingsToForm();
          toast(hadExternalWebhook_ ? 'بازیابی موفق؛ آدرس کانال (webhook) فایل برای امنیت پاک شد و باید دوباره وارد شود' : 'بازیابی موفق');
        } catch (err) {
          toast('خطا در خواندن فایل');
        }
        resetInput();
      };
      reader.readAsText(file);
    }

    // ------------------------------------------------------------
    // بازیابی پشتیبان‌های خودکار محلی
    // برنامه پیش از «دریافت از سرور» و پیش از «بازیابی ابری» خودش یک نسخه‌ی
    // کامل از وضعیت گوشی در localStorage ذخیره می‌کند (setareh_backup_before_*).
    // تا امروز هیچ راهی برای برگشتن به آن نسخه‌ها وجود نداشت و اگر دریافت
    // اشتباه انجام می‌شد، کاربر عملاً گیر می‌کرد. این بخش همان نقطه‌ی
    // بازگشت را می‌دهد.
    // ------------------------------------------------------------
    const SAFETY_PREFIX_ = 'setareh_backup_before_';
    const SAFETY_LABELS_ = {
      'setareh_backup_before_pull_': 'قبل از دریافت از سرور',
      'setareh_backup_before_restore': 'قبل از بازیابی ابری',
      'setareh_backup_before_file_restore_': 'قبل از بازیابی از فایل'
    };

    function listSafetyBackups_() {
      const out = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || key.indexOf(SAFETY_PREFIX_) !== 0) continue;
          const raw = localStorage.getItem(key) || '';
          let when = null;
          const m = key.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})/);
          if (m) {
            try {
              when = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
              if (isNaN(when.getTime())) when = null;
            } catch (e) { when = null; }
          }
          let label = 'پشتیبان خودکار';
          Object.keys(SAFETY_LABELS_).some(function (p) {
            if (key.indexOf(p) === 0) { label = SAFETY_LABELS_[p]; return true; }
            return false;
          });
          out.push({ key: key, label: label, when: when, bytes: raw.length });
        }
      } catch (e) { return []; }
      // تازه‌ترین اول؛ پشتیبان‌های بدون تاریخ آخر
      out.sort(function (a, b) { return (b.when ? b.when.getTime() : 0) - (a.when ? a.when.getTime() : 0); });
      return out;
    }

    function restoreSafetyBackup_(key) {
      if (!key || String(key).indexOf(SAFETY_PREFIX_) !== 0) { toast('پشتیبان نامعتبر است'); return false; }
      if (!confirm('وضعیت فعلی گوشی با این پشتیبان خودکار جایگزین می‌شود.\nاز وضعیت فعلی هم یک نسخه ساخته می‌شود. ادامه؟')) return false;
      let raw;
      try { raw = localStorage.getItem(key); } catch (e) { toast('خواندن پشتیبان ناموفق: ' + e.message); return false; }
      if (!raw) { toast('این پشتیبان دیگر موجود نیست'); return false; }
      let parsed;
      try { parsed = JSON.parse(raw); } catch (e) { toast('محتوای پشتیبان خراب است؛ هیچ داده‌ای تغییر نکرد'); return false; }
      if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.waybills)) {
        toast('ساختار این پشتیبان با برنامه سازگار نیست؛ هیچ داده‌ای تغییر نکرد');
        return false;
      }
      // همان پشتیبانی که پیش از «بازیابی ابری» گرفته می‌شود؛ پس بازگشت
      // از بازگشت هم ممکن است.
      try {
        const backKey = 'setareh_backup_before_restore_' + new Date().toISOString().replace(/[:.]/g, '-');
        pruneSafetyBackups_(2);
        localStorage.setItem(backKey, JSON.stringify(state));
      } catch (e) {
        toast('پشتیبان از وضعیت فعلی ساخته نشد؛ بازیابی لغو شد: ' + e.message);
        return false;
      }
      const fixed = Object.assign({ items: [], waybills: [], incomings: [], returns: [], stockMovements: [], shifts: [], dayNotes: {}, shiftNotes: {} }, parsed);
      fixed.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
      fixed.settings.minStock = Object.assign({}, (DEFAULT_SETTINGS && DEFAULT_SETTINGS.minStock) || {}, fixed.settings.minStock || {});
      state = fixed;
      try { purgeLegacyPhotos_(state); } catch (e) {}
      // مثل restoreJSON: مبنا باید همگام شود، وگرنه برای هر کالا یک
      // «تغییر موجودی» جعلی ثبت می‌شود.
      stockAuditBaseline_ = stockSnapshot_();
      saveState();
      renderAll();
      try { loadSettingsToForm(); } catch (e) {}
      try { if (typeof refreshItemList === 'function') refreshItemList(); } catch (e) {}
      toast('بازیابی پشتیبان خودکار انجام شد ✅');
      return true;
    }

    function openSafetyBackups_() {
      const rows = listSafetyBackups_();
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 48%, transparent);z-index:100040;display:flex;align-items:flex-end;justify-content:center';
      const list = rows.length
        ? rows.map(function (r) {
            let when = 'تاریخ نامشخص';
            try { if (r.when) when = r.when.toLocaleString(calLocale()); } catch (e) {}
            const kb = Math.max(1, Math.round(r.bytes / 1024));
            return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--muted);padding:10px 0">' +
              '<div style="font-size:13px;line-height:1.7"><b>' + esc(r.label) + '</b><br>' +
              '<span style="font-size:11.5px;color:var(--muted)">' + esc(when) + ' · ' + faNum(kb, 0) + ' کیلوبایت</span></div>' +
              '<button type="button" class="btn btn-outline btn-sm" data-safety="' + escJsAttr(r.key) + '">بازیابی</button></div>';
          }).join('')
        : '<div style="padding:18px;text-align:center;color:var(--muted);font-size:13px;line-height:1.9">' +
          'هنوز پشتیبان خودکاری ساخته نشده است.<br>' +
          '<span style="font-size:12px">این پشتیبان‌ها خودکار ساخته می‌شوند، قبل از «دریافت از سرور» و «بازیابی ابری».</span></div>';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:14px;width:100%;max-width:640px;max-height:92vh;overflow:auto;direction:rtl">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
        '<strong style="color:var(--brand-ink);font-size:16px">بازیابی پشتیبان خودکار</strong>' +
        '<button type="button" class="btn btn-outline btn-sm" id="safetyClose">بستن</button></div>' +
        '<div style="font-size:11.5px;color:var(--muted);margin:6px 0 10px;line-height:1.8">' +
        'نسخه‌هایی که برنامه خودش قبل از دریافت از سرور یا بازیابی ابری ساخته است. ' +
        'پیش از هر بازیابی، از وضعیت فعلی هم یک نسخه ساخته می‌شود.</div>' +
        list + '</div>';
      document.body.appendChild(ov);
      const close = function () { ov.remove(); };
      const btn = ov.querySelector('#safetyClose');
      if (btn) btn.onclick = close;
      ov.addEventListener('click', function (e) {
        if (e.target === ov) { close(); return; }
        const b = e.target && e.target.getAttribute ? e.target.getAttribute('data-safety') : null;
        if (b) {
          const ok = restoreSafetyBackup_(b);
          if (ok) close();
        }
      });
    }

    // onclick در HTML به همین نام‌های سراسری نیاز دارد. (این توابع در سطح
    // بالای اسکریپت هستند، ولی صریح می‌نویسیم تا اگر روزی داخل یک IIFE
    // منتقل شدند، دکمه بی‌صدا از کار نیفتد.)
    try {
      window.openSafetyBackups_ = openSafetyBackups_;
      window.restoreSafetyBackup_ = restoreSafetyBackup_;
      window.listSafetyBackups_ = listSafetyBackups_;
    } catch (e) {}

    function clearAllData() {
      if (!confirm('همه داده‌ها پاک شود؟ این عمل غیرقابل بازگشت است.')) return;
      if (!confirm('مطمئن هستید؟')) return;
      state = { items: [], waybills: [], incomings: [], returns: [], stockMovements: [], settings: { ...DEFAULT_SETTINGS } };
      stockAuditBaseline_ = stockSnapshot_();
      // رمز قفل با پاک شدن داده هم پاک می‌شود؛ «شروع تازه» نباید رمز قدیمی را
      // روی گوشی باقی بگذارد (و کاربر نتواند رمزش را به یاد بیاورد).
      try { if (typeof window.__forgetOpsPin === 'function') window.__forgetOpsPin(); } catch (e) {}
      saveState();
      renderAll();
      loadSettingsToForm();
      toast('همه داده‌ها پاک شد');
    }

    // ==================== NAV & RENDER ====================
    function switchTab(tab) {
      document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
      document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
      const tabEl = document.getElementById('tab-' + tab);
      if (tabEl) tabEl.classList.add('active');
      const navBtn = document.querySelector('.nav-btn[data-tab="' + tab + '"]');
      if (navBtn) navBtn.classList.add('active');
      if (tab === 'more') { fillKeepers(); }
      if (tab === 'inventory') {
        renderInventory();
        renderIncomings();
      }
      if (tab === 'incoming') {
        renderIncomings();
        const inDate = document.getElementById('inDate');
        if (inDate && !inDate.value) { inDate.value = todayISO(); updateInDateLabel(); }
        if (document.getElementById('inItems') && !document.querySelector('#inItems .item-row')) addIncomingItemRow();
      }
      if (tab === 'newwaybill') { if (!document.querySelector('#wbItems .item-row')) addWaybillItemRow(); }
      if (tab === 'loading') renderLoading();
      if (tab === 'waybills') { updateColleagueFilters(); renderWaybills(); renderKardex(); }
      if (tab === 'daily') { updateBrandFilters(); renderDaily(); }
      if (tab === 'settings') loadSettingsToForm();
      try { digitsLatin_(); } catch (e) {}
    }

    let colleagueFilterKey_ = null;
    function updateColleagueFilters() {
      const colleagues = [...new Set(state.waybills.map(w => w.colleague).filter(Boolean))].sort();
      const key = colleagues.join('\u0001');
      if (key === colleagueFilterKey_) return; // بازسازی بی‌دلیل DOM در هر renderAll
      colleagueFilterKey_ = key;
      const sel1 = document.getElementById('wbFilterColleague');
      const sel2 = document.getElementById('kardexColleague');
      const dl = document.getElementById('colleagueList');
      const cur1 = sel1.value, cur2 = sel2.value;
      sel1.innerHTML = '<option value="">همه</option>' + colleagues.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
      sel2.innerHTML = '<option value="">انتخاب همکار...</option>' + colleagues.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
      dl.innerHTML = colleagues.map(c => '<option value="' + esc(c) + '">').join('');
      if (cur1) sel1.value = cur1;
      if (cur2) sel2.value = cur2;
    }

    let brandFilterKey_ = null;
    function updateBrandFilters() {
      const brands = [...new Set([...state.items.map(i => i.brand || 'سایر'), 'ستاره', 'حافظ', 'سایر'])].sort();
      const key = brands.join('\u0001');
      if (key === brandFilterKey_) return;
      brandFilterKey_ = key;
      const sel = document.getElementById('dailyBrand');
      const cur = sel.value;
      sel.innerHTML = '<option value="">همه</option>' + brands.map(b => '<option value="' + esc(b) + '">' + esc(b) + '</option>').join('');
      if (cur) sel.value = cur;
    }

    // تب فعال است؟ رندر فهرست‌های سنگین فقط وقتی معنا دارد که دیده شوند.
    function tabIsActive_(name) {
      const el = document.getElementById('tab-' + name);
      return !el || el.classList.contains('active');
    }

    function renderAll() {
      try { if (typeof renderSyncGuard_ === 'function') renderSyncGuard_(); } catch (e) {}
      // هر تب هنگام باز شدن در switchTab هم رندر می‌شود؛ رندرِ تب‌های پنهان کارِ
      // تکراری و گران است (با ۲۰۰۰ حواله ~۱.۵ ثانیه). پس فقط تب فعال رندر می‌شود.
      if (tabIsActive_('inventory')) { renderInventory(); renderIncomings(); }
      updateColleagueFilters();
      if (tabIsActive_('waybills')) renderWaybills();
      updateBrandFilters();
      if (tabIsActive_('daily')) renderDaily();
      if (tabIsActive_('loading')) renderLoading();
      if (window.renderGoalTools_) { try { window.renderGoalTools_(); } catch (e) {} }
      try { digitsLatin_(); } catch (e) {}
    }


    // ==================== SUPABASE CLOUD BRIDGE (MANAGER TEST) ====================
    const CLOUD_WAREHOUSE_ID = "setareh";
    let cloudClient = null;
    let cloudUser = null;
    // پل محدود برای دستیار موبو: فقط خواندن state فعلی، ناوبری موجود و
    // دسترسی به نشست مدیر برای endpoint هوشمند؛ موبو داده انبار را تغییر نمی‌دهد.
    window.MoboBridge = {
      getState: function () { return state; },
      switchTab: function (tab) { switchTab(tab); },
      showMore: function (which) { showMore(which); },
      getCloudClient: function () { return cloudClient; },
      initCloud: function () { return cloudInit(); }
    };
    function cloudStatus(msg, bad=false){
      const el=document.getElementById('cloudStatus');
      if(el){el.textContent=msg;el.dataset.state=bad?'bad':(/در حال|بررسی|آماده/.test(String(msg))?'pending':'ok');el.style.color=bad?'var(--accent)':'var(--muted)';}
    }
    function cloudInit(){
      const cfg=window.WAREHOUSE_CLOUD_CONFIG||{};
      // fail-closed: کلاس مدیر فقط در حالت کاملاً محلی (بدون پیکربندی ابر) یا پس از
      // تأیید عضویت اضافه می‌شود؛ تا پیش از آن فقط پنل ورود و موجودی عمومی دیده می‌شود.
      if(!cfg.url || !cfg.anonKey || /PASTE_/.test(cfg.anonKey)){
        document.body.classList.add('manager-authenticated');
        cloudStatus('اتصال ابری تنظیم نشده است؛ برنامه به‌صورت محلی کار می‌کند.',true);
        return false;
      }
      if(!window.supabase){
        // کتابخانه ابر هنوز نیامده: موقتاً حالت محلی؛ با آمدن کتابخانه،
        // cloudInit دوباره اجرا و نشست بررسی می‌شود.
        document.body.classList.add('manager-authenticated');
        cloudStatus('در حال آماده‌سازی اتصال ابری…');
        return false;
      }
      if(!cloudClient){
        cloudClient=(typeof supabase!=="undefined"?supabase:window.supabase).createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      }
      cloudClient.auth.getSession().then(({data,error})=>{
        if(error){document.body.classList.remove('manager-authenticated','inventory-viewer-mode');cloudStatus('خطای بررسی نشست: '+error.message,true);return;}
        if(data && data.session) cloudVerifyMembership();
        else { document.body.classList.remove('manager-authenticated','inventory-viewer-mode'); cloudStatus('اتصال ابری آماده است. برای همگام‌سازی، ایمیل و رمز مدیر را وارد کن.'); }
      }).catch((e)=>{ document.body.classList.remove('manager-authenticated','inventory-viewer-mode'); cloudStatus('اتصال ابری برقرار نشد: '+(e&&e.message?e.message:e), true); });
      return true;
    }
    function bootCloud(){
      try { cloudInit(); } catch (e) {}
      const kick = () => {
        const p = (typeof loadCloudLib === 'function') ? loadCloudLib() : Promise.resolve();
        Promise.resolve(p).then(() => { try { if (window.supabase) cloudInit(); } catch (e) {} });
      };
      if (document.readyState === 'complete') kick();
      else window.addEventListener('load', kick);
    }
    async function cloudLogin(){
      await ensureCloudLibs();
      if (typeof supabase === "undefined" && typeof window.supabase === "undefined") { toast("کتابخانه ابر آماده نیست"); return; }
      if(!cloudClient && !cloudInit()) return;
      const email=document.getElementById('cloudEmail').value.trim();
      const password=document.getElementById('cloudPassword').value;
      if(!email||!password){cloudStatus('ایمیل و رمز عبور را وارد کن.',true);return;}
      cloudStatus('در حال ورود...');
      const {data,error}=await cloudClient.auth.signInWithPassword({email,password});
      if(error){cloudStatus('ورود ناموفق: '+error.message,true);return;}
      // رمز بعد از ورود موفق نباید در فیلد بماند (افشا در نگاه/عکس صفحه)
      try { const pf=document.getElementById('cloudPassword'); if(pf) pf.value=''; } catch (e) {}
      await cloudVerifyMembership();
    }
    let cloudRole = null;
    let cloudInventoryRows = [];
    // نقش کاربر برای دسترسی آفلاین کش می‌شود. بدون آن، هر بار که اینترنت قطع
    // می‌شد cloudVerifyMembership شکست می‌خورد و نقش null می‌شد: دکمه‌ی ارسال
    // ناپدید و «فقط‌خواندنی» فعال می‌شد، در حالی که مدیر روی همان گوشی بود.
    const CLOUD_ROLE_CACHE_KEY = 'setareh_cloud_role_v1';
    function saveCachedRole_(role, userId) {
      if (!role) return;
      try { localStorage.setItem(CLOUD_ROLE_CACHE_KEY, JSON.stringify({ role: role, userId: userId || '', at: Date.now() })); } catch (e) {}
    }
    // کش نقش فقط ۷ روز اعتبار دارد؛ بعد از آن باید دوباره از سرور تأیید شود
    // تا حسابِ لغوشده/تنزل‌یافته برای همیشه مدیر آفلاین نماند.
    const CLOUD_ROLE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
    function readCachedRole_() {
      try {
        const raw = localStorage.getItem(CLOUD_ROLE_CACHE_KEY);
        if (!raw) return null;
        const o = JSON.parse(raw);
        const at = Number(o && o.at) || 0;
        const now = Date.now();
        if (!o || !o.role || !at || at > now + CLOUD_ROLE_TTL_MS || now - at > CLOUD_ROLE_TTL_MS) {
          clearCachedRole_();
          return null;
        }
        return o;
      } catch (e) { return null; }
    }
    function clearCachedRole_() {
      try { localStorage.removeItem(CLOUD_ROLE_CACHE_KEY); } catch (e) {}
    }
    function applyRoleUi_(role) {
      try {
        if (role === 'manager') {
          document.body.classList.remove('inventory-viewer-mode');
          document.body.classList.add('manager-authenticated');
          if (document.getElementById('inventoryViewer')) document.getElementById('inventoryViewer').style.display = 'none';
          if (document.getElementById('cloudPushBtn')) document.getElementById('cloudPushBtn').style.display = 'inline-block';
        }
      } catch (e) {}
    }
    function renderCloudInventory(){
      const body=document.getElementById('viewerInventoryRows');
      if(!body)return;
      const q=(document.getElementById('viewerSearch')?.value||'').trim().toLowerCase();
      const rows=cloudInventoryRows.filter(x=>[x.code,x.name,x.size,x.grade,x.brand].some(v=>String(v||'').toLowerCase().includes(q)));
      if(!rows.length){
        body.innerHTML='<tr><td colspan="6" style="padding:18px;text-align:center">موردی پیدا نشد.</td></tr>';
        return;
      }
      body.innerHTML=rows.map(x=>'<tr style="border-top:1px solid var(--surface);text-align:center">'+
        '<td style="padding:9px">'+esc(x.code||'')+'</td><td style="padding:9px;text-align:right">'+esc(x.name||'')+'</td>'+
        '<td style="padding:9px">'+esc(x.size||'')+'</td><td style="padding:9px">'+esc(x.grade||'')+'</td>'+
        '<td style="padding:9px">'+esc(x.brand||'')+'</td><td style="padding:9px;font-weight:700">'+
        esc(faNum(Number(x.stock_m2||0), 2))+'</td></tr>').join('');
    }
    function showInventoryOnly(){
      document.body.classList.add('inventory-viewer-mode');
      document.getElementById('inventoryViewer').style.display='block';
      document.getElementById('cloudPullBtn').style.display='inline-block';
      document.getElementById('cloudPushBtn').style.display='none';
      document.getElementById('cloudStatus').textContent='دسترسی فقط‌خواندنی فعال است؛ فقط موجودی کالاها نمایش داده می‌شود.';
    }
    async function cloudPullInventory(){
      if(!cloudClient||!cloudUser){cloudStatus('ابتدا وارد حساب خودت شو.',true);return;}
      cloudStatus('در حال دریافت فهرست موجودی...');
      const {data,error}=await cloudClient.from('warehouse_inventory')
        .select('code,name,size,grade,brand,stock_m2').eq('warehouse_id',CLOUD_WAREHOUSE_ID)
        .order('name',{ascending:true});
      if(error){cloudStatus('دریافت موجودی ناموفق: '+error.message,true);return;}
      cloudInventoryRows=data||[];
      renderCloudInventory();
      const stamp=new Date().toLocaleString(calLocale());
      document.getElementById('viewerUpdated').textContent='آخرین دریافت: '+stamp+' — تعداد ردیف کالا: '+cloudInventoryRows.length;
      try{localStorage.setItem('setareh_public_inventory_v1',JSON.stringify({rows:cloudInventoryRows,updatedAt:stamp}));}catch(e){}
      cloudStatus('موجودی با موفقیت دریافت شد. فقط اطلاعات موجودی در دسترس این حساب است.');
    }
    async function cloudVerifyMembership(){
      if(!cloudClient)return;
      cloudStatus('در حال بررسی دسترسی این حساب...');
      const {data:{user},error:authError}=await cloudClient.auth.getUser();
      if(authError||!user){
        document.body.classList.remove('manager-authenticated','inventory-viewer-mode');
        document.getElementById('cloudLoginFields').style.display='flex';
        document.getElementById('cloudActions').style.display='none';
        cloudStatus('حساب واردشده معتبر نیست؛ دوباره وارد شو.',true);return;
      }
      const {data:membership,error}=await cloudClient.from('warehouse_memberships')
        .select('role').eq('warehouse_id',CLOUD_WAREHOUSE_ID).eq('user_id',user.id).maybeSingle();
      if(error){
        // آفلاین یا خطای شبکه: از نقش کش‌شده‌ی همین کاربر استفاده می‌شود تا
        // مدیر در حالت بی‌اینترنت هم بتواند کار کند.
        const cached=readCachedRole_();
        const offline=!navigator.onLine || /fetch|network|load failed/i.test(String(error.message||''));
        if(cached && cached.role && (!cached.userId || cached.userId===user.id) && offline){
          cloudRole=cached.role; cloudUser=user;
          applyRoleUi_(cached.role);
          cloudStatus('اینترنت در دسترس نیست؛ با نقش ذخیره‌شده‌ی همین گوشی ('+(cached.role==='manager'?'مدیر':'فقط‌خواندنی')+') کار می‌کنی.',true);
          return;
        }
        document.body.classList.remove('manager-authenticated','inventory-viewer-mode');
        cloudStatus('خطا در بررسی عضویت: '+error.message,true);return;
      }
      if(!membership){
        document.body.classList.remove('manager-authenticated','inventory-viewer-mode');
        document.getElementById('cloudLoginFields').style.display='flex';
        document.getElementById('cloudActions').style.display='none';
        cloudStatus('برای این انبار عضویت فعالی پیدا نشد.',true);return;
      }
      cloudRole=membership.role;
      cloudUser=user;
      saveCachedRole_(membership.role, user.id);
      document.getElementById('cloudLoginFields').style.display='none';
      document.getElementById('cloudActions').style.display='flex';
      if(cloudRole==='manager'){
        document.body.classList.remove('inventory-viewer-mode');
        document.body.classList.add('manager-authenticated');
        document.getElementById('inventoryViewer').style.display='none';
        document.getElementById('cloudPushBtn').style.display='inline-block';
        document.getElementById('cloudPullBtn').textContent='دریافت نسخه کامل روی گوشی مدیر';
        cloudStatus('ورود مدیر تأیید شد. ارسال موجودی برای دوستان فقط با دکمه ارسال انجام می‌شود.');
        try { runAutoBackup_(); } catch (e) {}
        try { refreshCloudCounts_(); } catch (e) {}
      }else{
        document.body.classList.remove('manager-authenticated');
        showInventoryOnly();
        document.getElementById('cloudPullBtn').textContent='دریافت موجودی کالاها';
        await cloudPullInventory();
      }
    }
    // نسخه‌های اضطراری محلی (قبل از دریافت/بازیابی) هر کدام یک کپی کامل از state هستند.
    // بدون سقف، حافظه‌ی localStorage پر می‌شود؛ فقط تازه‌ترین‌ها در هر دسته نگه داشته می‌شوند.
    function pruneSafetyBackups_(keepPerGroup) {
      try {
        const groups = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || k.indexOf('setareh_backup_before_') !== 0) continue;
          const g = k.replace(/_\d{4}-.*$/, '');
          (groups[g] = groups[g] || []).push(k);
        }
        Object.keys(groups).forEach(function (g) {
          const keys = groups[g].sort();
          keys.slice(0, Math.max(0, keys.length - keepPerGroup)).forEach(function (k) { localStorage.removeItem(k); });
        });
      } catch (e) {}
    }


    // ===== v6.9.56: نگهبان همگام‌سازی — ارسال از دستگاه خالی/کوچک بسته است =====
    let cloudLatestCounts_ = null; // {itemCount, waybillCount, at} آخرین پشتیبان ابری
    function localCounts_(){ return { itemCount:(state.items||[]).length, waybillCount:(state.waybills||[]).length }; }
    function countsText_(c){ return faNum(c.itemCount,0)+' کالا و '+faNum(c.waybillCount,0)+' حواله'; }
    function renderSyncGuard_(){
      try{
        const box=document.getElementById('cloudCounts');
        const push=document.getElementById('cloudPushBtn');
        if(!box||!push) return;
        const local=localCounts_();
        const guard=(window.Backup&&window.Backup.pushGuard)?window.Backup.pushGuard(local,cloudLatestCounts_):{allowed:true};
        box.style.display='block';
        box.innerHTML='📱 این دستگاه: <b>'+countsText_(local)+'</b>'+
          (cloudLatestCounts_ ? '<br>☁️ نسخه سرور: <b>'+countsText_(cloudLatestCounts_)+'</b>'+(cloudLatestCounts_.at?' ('+esc(cloudLatestCounts_.at)+')':'') : '<br>☁️ نسخه سرور: هنوز خوانده نشده')+
          (guard.allowed ? '' : '<br><b>⛔ ارسال بسته است:</b> '+(guard.reason==='empty'
            ? 'این دستگاه خالی است؛ اول «دریافت نسخه کامل» را بزن تا موجودی سرور بیاید اینجا.'
            : 'داده این دستگاه خیلی کمتر از سرور است؛ اول «دریافت نسخه کامل» را بزن.'));
        box.classList.toggle('cloud-counts-blocked', !guard.allowed);
        if(cloudRole==='manager'){
          push.disabled=!guard.allowed;
          push.title=guard.allowed?'':'ارسال بسته است؛ اول نسخه کامل را از سرور دریافت کن';
          push.textContent=guard.allowed?'ارسال نسخه فعلی به سرور':'⛔ ارسال بسته است (دستگاه خالی/کم‌داده)';
        }
      }catch(e){}
    }
    async function refreshCloudCounts_(){
      try{
        if(!cloudClient||cloudRole!=='manager'){renderSyncGuard_();return;}
        const {data,error}=await cloudClient.from('warehouse_state_backups')
          .select('created_at,item_count,waybill_count').eq('warehouse_id',CLOUD_WAREHOUSE_ID)
          .order('created_at',{ascending:false}).limit(1);
        if(!error&&data&&data.length){
          cloudLatestCounts_={itemCount:Number(data[0].item_count)||0,waybillCount:Number(data[0].waybill_count)||0,
            at:new Date(data[0].created_at).toLocaleString(calLocale())};
        }
      }catch(e){}
      renderSyncGuard_();
    }
    async function cloudPull(){
      await ensureCloudLibs();
      if(cloudRole!=='manager'){await cloudPullInventory();return;}
      if(!cloudClient||!cloudUser){cloudStatus('ابتدا وارد حساب مدیر شو.',true);return;}
      if(!confirm('اطلاعات فعلی این گوشی با نسخه سرور جایگزین می‌شود. قبل از ادامه از اطلاعات فعلی پشتیبان بگیر. ادامه می‌دهی؟'))return;
      cloudStatus('در حال دریافت اطلاعات از سرور...');
      const {data,error}=await cloudClient.from('warehouse_private_state').select('state,updated_at').eq('warehouse_id',CLOUD_WAREHOUSE_ID).maybeSingle();
      if(error){cloudStatus('دریافت ناموفق: '+error.message,true);return;}
      if(!data){cloudStatus('هنوز اطلاعاتی برای این انبار روی سرور ثبت نشده است. برای انتقال اطلاعات این گوشی از «ارسال نسخه فعلی» استفاده کن.',true);return;}
      const remote=data.state;
      if(!remote||!Array.isArray(remote.items)||!Array.isArray(remote.waybills)){
        cloudStatus('ساختار اطلاعات سرور با برنامه سازگار نیست؛ هیچ داده‌ای تغییر نکرد.',true);return;
      }
      try{
        const backupKey='setareh_backup_before_pull_'+new Date().toISOString().replace(/[:.]/g,'-');
        pruneSafetyBackups_(2);
        localStorage.setItem(backupKey,JSON.stringify(state));
      }catch(e){cloudStatus('پشتیبان محلی ساخته نشد؛ دریافت لغو شد: '+e.message,true);return;}
      const fixedRemote=Object.assign({items:[],waybills:[],incomings:[],cash:[],shifts:[],dayNotes:{},shiftNotes:{}},remote);
      fixedRemote.settings=Object.assign({},DEFAULT_SETTINGS,remote.settings||{});
      fixedRemote.settings.minStock=Object.assign({},(DEFAULT_SETTINGS&&DEFAULT_SETTINGS.minStock)||{},fixedRemote.settings.minStock||{});
      const hadRemoteWebhook_=!!fixedRemote.settings.webhookUrl;
      sanitizeSettings_(fixedRemote.settings);
      state=fixedRemote;
      purgeLegacyPhotos_(state);
      reconcileItemRates_(state);
      saveStateWithAudit_({ type: 'cloud-sync', reason: 'دریافت نسخه کامل از سرور' });
      // مبنای ارسال بعدی همین نسخه‌ی دریافت‌شده است؛ وگرنه گوشی مدیر تازه‌وارد
      // (lastSeen=0) هنگام ارسال بعدی روی تغییر دستگاه دیگر بی‌خبر می‌نوشت.
      try { const pulledAt = Date.parse(data.updated_at) || 0; if (pulledAt) localStorage.setItem('lastServerPushBaseAt', String(pulledAt)); } catch (e) {}
      renderAll();
      if(typeof refreshItemList==='function')refreshItemList();
      if(typeof loadSettingsToForm==='function')loadSettingsToForm();
      renderSyncGuard_();
      cloudStatus('دریافت موفق بود. آخرین به‌روزرسانی سرور: '+new Date(data.updated_at).toLocaleString(calLocale())+(hadRemoteWebhook_?' آدرس کانال (webhook) نسخه سرور برای امنیت پاک شد؛ در تنظیمات دوباره وارد کنید.':''));
    }
    let cloudPushBusy_ = false;
    async function cloudPush(){
      // کنترل هم‌زمانی: دو دستگاه/دو کلیک هم‌زمان نباید نسخه‌ی همدیگر را بی‌صدا بازنویسی کنند.
      if(cloudPushBusy_){cloudStatus('ارسال قبلی هنوز در حال انجام است؛ تا پایان آن صبر کن.',true);return false;}
      cloudPushBusy_ = true;
      try {
      await ensureCloudLibs();
      if(!cloudClient||!cloudUser){cloudStatus('ابتدا وارد حساب مدیر شو.',true);return false;}
      // فقط نقش manager اجازه‌ی بازنویسی نسخه‌ی سرور را دارد (RLS هم باید همین را تضمین کند)
      if(cloudRole!=='manager'){cloudStatus('این حساب اجازه‌ی ارسال اطلاعات را ندارد؛ فقط مدیر انبار می‌تواند.',true);return false;}
      await refreshCloudCounts_();
      const localC_=localCounts_();
      const guard_=(window.Backup&&window.Backup.pushGuard)?window.Backup.pushGuard(localC_,cloudLatestCounts_):{allowed:true};
      if(!guard_.allowed){
        cloudStatus(guard_.reason==='empty'
          ? '⛔ ارسال بسته است: این دستگاه خالی است (۰ کالا و ۰ حواله) و ارسال، نسخه سالم سرور را پاک می‌کند. اول «دریافت نسخه کامل روی گوشی مدیر» را بزن.'
          : '⛔ ارسال بسته است: داده این دستگاه ('+countsText_(localC_)+') خیلی کمتر از نسخه سرور ('+countsText_(cloudLatestCounts_)+') است. اول «دریافت نسخه کامل» را بزن.',true);
        renderSyncGuard_(); return false;
      }
      if(!confirm('⚠️ ارسال به سرور\n\nاز این دستگاه ارسال می‌شود: '+countsText_(localC_)+
        (cloudLatestCounts_?'\nنسخه فعلی سرور که جایگزین می‌شود: '+countsText_(cloudLatestCounts_):'')+
        '\n\nفقط اگر مطمئنی داده این دستگاه کامل و درست است ادامه بده.'))return false;
      cloudStatus('در حال ارسال اطلاعات به سرور...');
      const payload=JSON.parse(JSON.stringify(state));
      // updated_at سرور خوانده می‌شود تا معلوم شود بعد از آخرین دریافت/ارسال،
      // دستگاه دیگری نسخه را عوض کرده یا نه (جلوگیری از نوشتن روی کار دیگران).
      const {data:existing,error:readError}=await cloudClient.from('warehouse_private_state')
        .select('warehouse_id,updated_at').eq('warehouse_id',CLOUD_WAREHOUSE_ID).maybeSingle();
      if(readError){cloudStatus('بررسی وضعیت سرور ناموفق: '+readError.message,true);return false;}
      const lastSeen = Number(localStorage.getItem('lastServerPushBaseAt') || 0) || 0;
      if(existing && existing.updated_at){
        const remoteAt = Date.parse(existing.updated_at) || 0;
        if(remoteAt && lastSeen && remoteAt > lastSeen + 1000){
          const when = new Date(remoteAt).toLocaleString(calLocale());
          const ok = confirm('نسخه‌ی سرور بعد از آخرین ارسال این گوشی تغییر کرده است (' + when + ').\n' +
            'اگر ادامه بدهی، تغییرات دستگاه دیگر بازنویسی می‌شود.\n\nادامه می‌دهی؟');
          if(!ok){cloudStatus('ارسال لغو شد؛ اول نسخه‌ی سرور را دریافت کن.',true);return false;}
        } else if(remoteAt && !lastSeen){
          // این گوشی هیچ‌وقت نسخه‌ی سرور را دریافت/ارسال نکرده (مثلاً گوشی مدیر
          // تازه) و مبنای مقایسه ندارد؛ هشدار اختصاصی می‌گیرد، نه فقط تأیید عمومی.
          const when = new Date(remoteAt).toLocaleString(calLocale());
          const ok = confirm('این گوشی هنوز هیچ‌وقت نسخه‌ی سرور را دریافت یا ارسال نکرده است (آخرین نسخه‌ی سرور: ' + when + ').\n' +
            'اگر ادامه بدهی، نسخه‌ی فعلی این گوشی روی سرور نوشته می‌شود و ممکن است تغییرات دستگاه دیگری را بازنویسی کند.\n\nادامه می‌دهی؟');
          if(!ok){cloudStatus('ارسال لغو شد؛ اول نسخه‌ی سرور را دریافت کن.',true);return false;}
        }
      }
      const nowIso = new Date().toISOString();
      let result;
      if(existing){
        // فقط اگر نسخه‌ی سرور همان چیزی است که دیدیم به‌روزرسانی می‌شود.
        // select() باید باشد: بدون آن PostgREST فهرست خالی برمی‌گرداند و
        // بررسی «چند ردیف عوض شد» همیشه بی‌معنی می‌شد (خطای خاموش).
        let q = cloudClient.from('warehouse_private_state')
          .update({state:payload,updated_at:nowIso})
          .eq('warehouse_id',CLOUD_WAREHOUSE_ID)
          .select('warehouse_id');
        if(existing.updated_at) q = q.eq('updated_at', existing.updated_at);
        result = await q;
        // صفر ردیف یعنی شرط updated_at جور نشد: دستگاه دیگری در همین فاصله
        // نوشته است. (سیاست SELECT مدیر برگرداندن ردیف را مجاز می‌کند.)
        if(!result.error && Array.isArray(result.data) && !result.data.length){
          cloudStatus('ارسال انجام نشد: نسخه‌ی سرور همین لحظه توسط دستگاه دیگری تغییر کرد. اول دریافت کن، بعد ارسال.',true);
          return false;
        }
      }else{
        result=await cloudClient.from('warehouse_private_state').insert({warehouse_id:CLOUD_WAREHOUSE_ID,state:payload,updated_at:nowIso});
      }
      if(result.error){cloudStatus('ارسال ناموفق: '+result.error.message,true);return false;}
      // نسخه خصوصی ذخیره شد؛ مبنا همین‌جا ثبت می‌شود تا خطای انتشار موجودی
      // عمومی، در تلاش بعدی هشدار کاذب «نسخه سرور عوض شده» ندهد.
      try { localStorage.setItem('lastServerPushBaseAt', String(Date.parse(nowIso) || Date.now())); } catch (e) {}
      const inventoryRows=(state.items||[]).map(item=>({
        warehouse_id:CLOUD_WAREHOUSE_ID,
        item_id:String(item.id||item.code||''),
        code:String(item.code||''),
        name:String(item.name||''),
        size:String(item.size||''),
        grade:String(item.grade||''),
        stock_m2:Number(item.stockM2||0),
        brand:String(item.brand||''),
        m2_per_carton:Number(item.m2PerCarton||0),
        cartons_per_pallet:Number(item.cartonsPerPallet||0),
        weight_per_carton:Number(item.weightPerCarton||0),
        location:String(item.location||''),
        description:String(item.description||''),
        updated_at:new Date().toISOString()
      }));
      const {error:publishError}=await cloudClient.rpc('publish_inventory',{p_warehouse_id:CLOUD_WAREHOUSE_ID,p_rows:inventoryRows});
      if(publishError){cloudStatus('نسخه کامل مدیر ذخیره شد، اما ارسال موجودی برای دوستان ناموفق بود (دوباره «ارسال» بزن): '+publishError.message,true);return;}
      localStorage.setItem('lastServerSendAt', String(Date.now()));
      cloudLatestCounts_=localCounts_(); renderSyncGuard_();
      cloudStatus('موجودی کالاها برای دوستان منتشر شد؛ نسخه کامل و خصوصی مدیر نیز ذخیره شد. دوستان فقط موجودی را می‌بینند.');
      return true;
      } finally {
        cloudPushBusy_ = false;
      }
    }
    async function cloudLogout(){
      if(cloudClient) await cloudClient.auth.signOut();
      cloudUser=null;
      cloudRole=null;
      clearCachedRole_();
      document.body.classList.remove('inventory-viewer-mode','manager-authenticated');
      document.getElementById('inventoryViewer').style.display='none';
      document.getElementById('cloudLoginFields').style.display='flex';
      document.getElementById('cloudActions').style.display='none';
      cloudStatus('از حساب آنلاین خارج شدی. اطلاعات محلی گوشی تغییر نکرد.');
    }
    bootCloud();

    // ==================== پشتیبان خودکار ابری ====================
    // هدف: پاک شدن حافظه‌ی مرورگر نباید یعنی از دست رفتن حواله‌ها.
    // منطق تصمیم‌گیری در lib/backup.js است و تست دارد (test/backup.test.js).
    var AUTO_BACKUP_INTERVAL_MS = 30 * 60 * 1000;    // حداقل ۳۰ دقیقه بین دو پشتیبان خودکار
    var AUTO_BACKUP_DEBOUNCE_MS = 3000;
    var autoBackupBusy_ = false;
    var autoBackupTimer_ = null;

    function autoBackupStatusText_(msg, bad) {
      const el = document.getElementById('autoBackupStatus');
      if (!el) return;
      el.textContent = msg || '';
      el.style.color = bad ? 'var(--accent)' : 'var(--muted)';
    }
    function autoBackupReady_() {
      return !!(typeof cloudClient !== 'undefined' && cloudClient && cloudRole === 'manager' && window.Backup && state);
    }
    function buildAutoBackupPayload_() {
      const stripped = window.Backup.stripForBackup(state);
      const c = window.Backup.counts(stripped.snapshot);
      return {
        snapshot: stripped.snapshot,
        omitted: stripped.omitted,
        itemCount: c.itemCount,
        waybillCount: c.waybillCount,
        byteSize: JSON.stringify(stripped.snapshot).length,
        signature: window.Backup.signatureOf(state)
      };
    }
    // force: دکمه‌ی دستی — فاصله‌ی زمانی و «بدون تغییر» را نادیده می‌گیرد
    // skipInterval: پشتیبان هنگام بسته‌شدن برنامه — فاصله‌ی زمانی را نادیده می‌گیرد
    async function runAutoBackup_(force, skipInterval) {
      if (autoBackupBusy_ || !autoBackupReady_()) return false;

      // اثر انگشت و شمارش ارزان‌اند؛ کپی کامل state فقط وقتی ساخته می‌شود که لازم است
      const now = Date.now();
      const lastAt = Number(localStorage.getItem('setareh_auto_backup_at') || 0);
      let signature, counts;
      try {
        signature = window.Backup.signatureOf(state);
        counts = window.Backup.counts(state);
      } catch (e) { return false; }

      let decision;
      try {
        decision = window.Backup.shouldAutoBackup({
          now: now,
          lastAt: lastAt,
          minIntervalMs: (force || skipInterval) ? 0 : AUTO_BACKUP_INTERVAL_MS,
          signature: signature,
          lastSignature: localStorage.getItem('setareh_auto_backup_sig') || '',
          itemCount: counts.itemCount,
          waybillCount: counts.waybillCount,
          force: !!force
        });
      } catch (e) { return false; }
      if (!decision.take) {
        if (decision.reason === 'empty') autoBackupStatusText_('داده‌ای برای پشتیبان‌گیری نیست.');
        // تغییر در فاصله‌ی کم از پشتیبان قبلی رخ داده: همان موقع دوباره بررسی شود،
        // وگرنه تا تغییر بعدی بی‌پشتیبان می‌ماند
        if (decision.reason === 'too-soon' && !autoBackupTimer_) {
          scheduleAutoBackupIn_(decision.waitMs + 1000);
        }
        return false;
      }

      let payload;
      try { payload = buildAutoBackupPayload_(); }
      catch (e) { return false; }

      autoBackupBusy_ = true;
      autoBackupStatusText_('در حال پشتیبان‌گیری از داده‌ها…');
      try {
        const { error } = await cloudClient.from('warehouse_state_backups').insert({
          warehouse_id: CLOUD_WAREHOUSE_ID,
          snapshot: payload.snapshot,
          item_count: payload.itemCount,
          waybill_count: payload.waybillCount,
          byte_size: payload.byteSize
        });
        if (error) { autoBackupStatusText_('پشتیبان‌گیری خودکار ناموفق: ' + error.message, true); return false; }
        localStorage.setItem('setareh_auto_backup_at', String(now));
        localStorage.setItem('setareh_auto_backup_sig', payload.signature);
        const omitted = window.Backup.describeOmitted(payload.omitted);
        autoBackupStatusText_('پشتیبان خودکار ثبت شد — ' + new Date(now).toLocaleString(calLocale()) + (omitted ? ' · ' + omitted : ''));
        return true;
      } catch (e) {
        autoBackupStatusText_('پشتیبان‌گیری خودکار ناموفق: ' + (e && e.message ? e.message : e), true);
        return false;
      } finally {
        autoBackupBusy_ = false;
      }
    }
    // بعد از هر تغییر، یک‌بار (با تأخیر کوتاه) پشتیبان‌گیری را بررسی کن
    function scheduleAutoBackupIn_(ms) {
      if (autoBackupTimer_) clearTimeout(autoBackupTimer_);
      autoBackupTimer_ = setTimeout(function () {
        autoBackupTimer_ = null;
        try { runAutoBackup_(); } catch (e) {}
        try { refreshCloudCounts_(); } catch (e) {}
      }, ms);
    }
    function scheduleAutoBackup_() {
      if (autoBackupTimer_) return;
      scheduleAutoBackupIn_(AUTO_BACKUP_DEBOUNCE_MS);
    }
    async function listAutoBackups_() {
      if (!cloudClient || cloudRole !== 'manager') { toast('ابتدا با حساب مدیر وارد شو.'); return []; }
      const { data, error } = await cloudClient.from('warehouse_state_backups')
        .select('id,created_at,item_count,waybill_count,byte_size')
        .eq('warehouse_id', CLOUD_WAREHOUSE_ID)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) { toast('دریافت فهرست پشتیبان‌ها ناموفق: ' + error.message); return []; }
      return data || [];
    }
    async function openBackupsModal_() {
      const rows = await listAutoBackups_();
      const ov = document.createElement('div');
      ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 48%, transparent);z-index:100030;display:flex;align-items:flex-end;justify-content:center';
      const items = rows.length
        ? rows.map(function (r) {
            let when = '—';
            try { when = new Date(r.created_at).toLocaleString(calLocale()); } catch (e) {}
            const kb = Math.max(1, Math.round((Number(r.byte_size) || 0) / 1024));
            return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--muted);padding:10px 0">' +
              '<div style="font-size:13px;line-height:1.7"><b>' + esc(when) + '</b><br>' +
              '<span style="font-size:11.5px;color:var(--muted)">' + faNum(r.item_count || 0, 0) + ' کالا · ' +
              faNum(r.waybill_count || 0, 0) + ' حواله · ' + faNum(kb, 0) + ' کیلوبایت</span></div>' +
              '<button type="button" class="btn btn-outline btn-sm" data-restore="' + esc(r.id) + '">بازیابی</button></div>';
          }).join('')
        : '<div style="padding:18px;text-align:center;color:var(--muted);font-size:13px">هنوز پشتیبانی ثبت نشده است. بعد از هر تغییر مهم، خودکار ساخته می‌شود.</div>';
      ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;border:1px solid var(--line);color:var(--text);backdrop-filter:none;-webkit-backdrop-filter:none;padding:14px;width:100%;max-width:640px;max-height:92vh;overflow:auto;direction:rtl">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
        '<strong style="color:var(--brand-ink);font-size:16px">پشتیبان‌های ابری (۳۰ نسخه‌ی آخر)</strong>' +
        '<button id="bkClose" class="btn btn-outline btn-sm">بستن</button></div>' +
        '<div style="font-size:11.5px;color:var(--muted);margin:6px 0 4px">هر پشتیبان شامل کالاها، حواله‌ها و تنظیمات است. امضاها فقط در فایل پشتیبان دستی (JSON) هستند.</div>' +
        '<div id="bkRows">' + items + '</div>' +
        '<button id="bkNow" class="btn btn-primary" style="width:100%;margin-top:10px">همین حالا پشتیبان بگیر</button></div>';
      document.body.appendChild(ov);
      const close = function () { ov.remove(); };
      ov.querySelector('#bkClose').onclick = close;
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      ov.querySelector('#bkNow').onclick = async function () {
        const ok = await runAutoBackup_(true);
        if (ok) { close(); openBackupsModal_(); }
      };
      ov.querySelectorAll('[data-restore]').forEach(function (btn) {
        btn.onclick = async function () {
          const id = btn.dataset.restore;
          close();
          await restoreAutoBackup_(id);
        };
      });
    }
    async function restoreAutoBackup_(id) {
      if (!cloudClient || cloudRole !== 'manager') { toast('ابتدا با حساب مدیر وارد شو.'); return; }
      if (!confirm('وضعیت فعلی این گوشی با نسخه‌ی انتخاب‌شده جایگزین می‌شود. یک پشتیبان محلی هم از وضعیت فعلی ساخته می‌شود. ادامه؟')) return;
      autoBackupStatusText_('در حال دریافت نسخه‌ی پشتیبان…');
      const { data, error } = await cloudClient.from('warehouse_state_backups')
        .select('id,created_at,snapshot').eq('id', id).maybeSingle();
      if (error || !data) { autoBackupStatusText_('دریافت پشتیبان ناموفق: ' + (error ? error.message : 'پیدا نشد'), true); return; }
      const snap = data.snapshot;
      if (!snap || !Array.isArray(snap.items) || !Array.isArray(snap.waybills)) {
        autoBackupStatusText_('ساختار این پشتیبان با برنامه سازگار نیست؛ هیچ داده‌ای تغییر نکرد.', true);
        return;
      }
      try {
        const key = 'setareh_backup_before_restore_' + new Date().toISOString().replace(/[:.]/g, '-');
        pruneSafetyBackups_(2);
        localStorage.setItem(key, JSON.stringify(state));
      } catch (e) {
        autoBackupStatusText_('پشتیبان محلی ساخته نشد؛ بازیابی لغو شد: ' + e.message, true);
        return;
      }
      const merged = window.Backup.mergeLocalBlobs(snap, state);
      const fixed = Object.assign({ items: [], waybills: [], incomings: [], stockMovements: [] }, merged);
      fixed.settings = Object.assign({}, DEFAULT_SETTINGS, merged.settings || {});
      fixed.settings.minStock = Object.assign({}, (DEFAULT_SETTINGS && DEFAULT_SETTINGS.minStock) || {}, fixed.settings.minStock || {});
      state = fixed;
      purgeLegacyPhotos_(state);
      stockAuditBaseline_ = stockSnapshot_();
      saveStateWithAudit_({ type: 'cloud-sync', reason: 'بازیابی از پشتیبان ابری' });
      renderAll();
      if (typeof refreshItemList === 'function') refreshItemList();
      if (typeof loadSettingsToForm === 'function') loadSettingsToForm();
      try { localStorage.setItem('setareh_auto_backup_sig', window.Backup.signatureOf(state)); } catch (e) {}
      autoBackupStatusText_('بازیابی انجام شد — ' + new Date(data.created_at).toLocaleString(calLocale()), false);
      toast('بازیابی انجام شد: ' + faNum(fixed.items.length, 0) + ' کالا و ' + faNum(fixed.waybills.length, 0) + ' حواله');
    }
    // پشتیبان‌گیری هنگام بستن/پنهان شدن برنامه (آخرین فرصت)
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { try { runAutoBackup_(false, true); } catch (e) {} }
    });
    window.addEventListener('pagehide', function () { try { runAutoBackup_(); } catch (e) {} });

    // ==================== INIT ====================
    document.getElementById('wbDate').value = todayISO();
    updateWbDateLabel();
    (function(){
      const cfg = window.WAREHOUSE_CLOUD_CONFIG || {};
      const hasKey = typeof cfg.anonKey === 'string' && cfg.anonKey.trim() !== '' && !/PASTE_/.test(cfg.anonKey);
      if (!hasKey) {
        document.body.classList.add('manager-authenticated');
        const p = document.getElementById('cloudPanel'); if (p) p.style.display = 'none';
      }
    })();
    loadState();
    // هر تغییری در صفحه (مودال، لیست تازه، رندر مجدد) ارقام را با تنظیم هماهنگ می‌کند
    if (typeof MutationObserver === 'function' && document.body) {
      let queued_ = false;
      const obs_ = new MutationObserver((muts) => {
        if (queued_ || !digitsAreLatin_()) return;
        // ردیف‌های موجودی با faNum درست رندر می‌شوند؛ اسکن کل صفحه لازم نیست
        if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return;
        queued_ = true;
        // تغییر داخل یک بخش فقط همان بخش اسکن می‌شود، نه کل صفحه
        const invOnly_ = muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#tab-inventory'));
        setTimeout(() => { queued_ = false; try { digitsLatin_(invOnly_ ? document.getElementById('tab-inventory') : undefined); } catch (e) {} }, 0);
      });
      try { obs_.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    }
    if (document.getElementById('wbDate') && document.getElementById('wbDate').value) updateWbDateLabel();
    if (document.getElementById('inDate') && document.getElementById('inDate').value) updateInDateLabel();
    renderAll();
    applyFont();
    applyThemeParts();
    applyStoredTheme();
    if (typeof loadThemePartsToForm === 'function') loadThemePartsToForm();
    applyFont();
    hideWarehouseSig();
    checkBackupReminder();
    // هشدار پشتیبان فقط یک بار در شروع برنامه کافی نیست: کاربر ممکن است
    // «بعداً» بزند و برنامه را ساعت‌ها باز نگه دارد، یا از حالت sleep
    // برگردد. پس هنگام برگشتن به برنامه دوباره بررسی می‌شود (تابع خودش
    // ارزان است و فقط یک کلید localStorage را می‌خواند).
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') checkBackupReminder();
      });
      window.addEventListener('focus', function () { checkBackupReminder(); });
    } catch (e) {}

    // ثبت خطاهای اجرایی: بی‌صدا، فقط روی همین گوشی. اگر خطایی رخ دهد،
    // کاربر یک نوار کوچک می‌بیند و در «بررسی سلامت» متن کامل را دارد.
    // چیزی به سرور فرستاده نمی‌شود.
    try {
      if (window.Errors && typeof window.Errors.install === 'function') {
        window.Errors.install(window, function () {
          // فقط یک بار در هر نشست هشدار می‌دهیم تا گوشی شلوغ نشود.
          if (window.__errNoticeShown) return;
          window.__errNoticeShown = true;
          setTimeout(function () {
            try {
              toast('یک خطای اجرایی ثبت شد — «بررسی سلامت داده» را ببین', 4200);
            } catch (e) {}
          }, 400);
        });
      }
    } catch (e) {}
    { const lc = localStorage.getItem('lastColleague'); const wc = document.getElementById('wbColleague'); if (wc && lc && !wc.value) wc.value = lc; }
    refreshItemList();
    loadSettingsToForm();

    // Service Worker (basic offline)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then((reg) => {
            console.log('SW registered', reg.scope);
            // Check for updates periodically
            setInterval(() => reg.update(), 60 * 60 * 1000);
          })
          .catch((err) => console.log('SW registration failed', err));
      });
    }

    // Remove Netlify floating badge if injected
    function hideNetlifyBadge() {
      document.querySelectorAll('[data-netlify-deploy-id], .netlify-badge, #netlify-badge').forEach(el => el.remove());
      document.querySelectorAll('a[href*="netlify.com"]').forEach(a => {
        const style = window.getComputedStyle(a);
        if (style.position === 'fixed' || (a.parentElement && window.getComputedStyle(a.parentElement).position === 'fixed')) {
          a.remove();
        }
      });
    }
    hideNetlifyBadge();
    setTimeout(hideNetlifyBadge, 500);
    setTimeout(hideNetlifyBadge, 2000);
    // Observe DOM for late injection
    if (typeof MutationObserver !== 'undefined') {
      let badgeChecks = 0;
      const badgeObserver = new MutationObserver(() => {
        hideNetlifyBadge();
        if (++badgeChecks > 40) badgeObserver.disconnect();   // بج نتفلیفی فقط در ثانیه‌های اول ظاهر می‌شود
      });
      badgeObserver.observe(document.body, { childList: true, subtree: true });
    }

    // ===== v5.6.5 — تم زمردی-طلایی + شمارنده‌ی اعداد =====
    function toggleAccent() {
      var on = document.body.classList.toggle('emerald');
      localStorage.setItem('themeAccent', on ? 'emerald' : 'classic');
      toast(on ? 'تم زمردی-طلایی فعال شد' : 'تم عنابی کلاسیک فعال شد');
    }
    function countUpStats_() {
      try {
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var FA = '۰۱۲۳۴۵۶۷۸۹';
        function toEn(s) { return String(s).replace(/[۰-۹]/g, function (d) { return FA.indexOf(d); }).replace(/[^\d.\-]/g, ''); }
        function toFa(s) { return String(s).replace(/\d/g, function (d) { return FA[+d]; }).replace(/\./g, '٫').replace(/\B(?=(\d{3})+(?!\d))/g, '٬'); }
        document.querySelectorAll('.ds-cell .v, .stat .val').forEach(function (el) {
          var txt = (el.textContent || '').trim();
          if (!txt) return;
          var num = parseFloat(toEn(txt));
          if (!isFinite(num)) return;
          if (el.dataset.prevCount === txt) return;
          el.dataset.prevCount = txt;
          var isInt = toEn(txt).indexOf('.') === -1;
          var t0 = performance.now(), dur = 700;
          function step(now) {
            var k = Math.min(1, (now - t0) / dur);
            var eased = 1 - Math.pow(1 - k, 3);
            var cur = num * eased;
            el.textContent = isInt ? toFa(String(Math.round(cur))) : toFa(cur.toFixed(2));
            if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
          }
          requestAnimationFrame(step);
        });
      } catch (e) {}
    }
    (function () {
      function start() {
        countUpStats_();
        var t = null;
        new MutationObserver(function (muts) {
          if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return;
          clearTimeout(t); t = setTimeout(countUpStats_, 120);
        })
          .observe(document.body, { childList: true, subtree: true });
      }
      if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    })();

/* ===== v5.6.4 — دفتر حساب مشتریان (Customer Ledger) ===== */
    function ensurePayments_() { if (!Array.isArray(state.payments)) state.payments = []; return state.payments; }
    function faDigitsToEn_(s) {
      const FA_ = '۰۱۲۳۴۵۶۷۸۹', AR_ = '٠١٢٣٤٥٦٧٨٩';
      return String(s == null ? '' : s).replace(/[۰-۹]/g, d => FA_.indexOf(d)).replace(/[٠-٩]/g, d => AR_.indexOf(d));
    }
    function normPhone_(p) {
      let d = faDigitsToEn_(p).replace(/\D/g, '');
      if (d.indexOf('0098') === 0) d = d.slice(4);
      else if (d.indexOf('98') === 0 && d.length >= 12) d = d.slice(2);
      else if (d.indexOf('0') === 0 && d.length >= 10) d = d.slice(1);
      return d;
    }
    function normName_(s) {
      return String(s || '').replace(/[\u200c\u200f]/g, ' ').trim().toLowerCase()
        .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ');
    }
    function custKeyOf_(name, phone) {
      const p = normPhone_(phone);
      if (p) return 'p:' + p;
      const n = normName_(name);
      return n ? 'n:' + n : '';
    }
    function wTotals_(w) {
      let val = 0, cartons = 0, m2 = 0;
      (w.items || []).forEach(l => {
        const it = (state.items || []).find(i => i.id === l.itemId);
        const c = Number(l.cartons) || 0;
        cartons += c;
        const m2c = it ? (it.m2PerCarton || 0) : 0;
        m2 += c * m2c;
        const v = Number(l.value);
        val += (isFinite(v) && v > 0) ? v : c * m2c * (it ? (it.valuePerM2 || 0) : 0);
      });
      return { val: val, cartons: cartons, m2: m2 };
    }
    function ledgerData_() {
      ensurePayments_();
      const map = new Map();
      const get = key => {
        if (!map.has(key)) map.set(key, { key: key, name: 'بی‌نام', phone: '', count: 0, cartons: 0, m2: 0, amount: 0, paid: 0, balance: 0, last: '' });
        return map.get(key);
      };
      (state.waybills || []).forEach(w => {
        const key = custKeyOf_(w.customer, w.phone);
        if (!key) return;
        const c = get(key);
        if ((w.customer || '').trim()) c.name = w.customer.trim();
        if ((w.phone || '').trim()) c.phone = w.phone.trim();
        const t = wTotals_(w);
        c.count += 1; c.cartons += t.cartons; c.m2 += t.m2;
        c.amount += (w.kind === 'return') ? -t.val : t.val;
        if ((w.date || '') > c.last) c.last = w.date || '';
      });
      state.payments.forEach(p => {
        const key = custKeyOf_(p.customer, p.phone);
        if (!key) return;
        const c = get(key);
        if ((p.customer || '').trim() && c.name === 'بی‌نام') c.name = p.customer.trim();
        c.paid += Number(p.amount) || 0;
      });
      const list = Array.from(map.values());
      list.forEach(c => { c.balance = Math.round((c.amount - c.paid) * 100) / 100; });
      list.sort((a, b) => (b.balance - a.balance) || a.name.localeCompare(b.name, 'fa'));
      return list;
    }

    let ledgerOpenKey_ = null, ledgerQuery_ = '';
    function openLedger(key) {
      ensurePayments_();
      ledgerOpenKey_ = key || null; ledgerQuery_ = '';
      let ov = document.getElementById('ledgerOverlay');
      if (!ov) {
        ov = document.createElement('div');
        ov.className = 'modal-overlay'; ov.id = 'ledgerOverlay';
        ov.innerHTML = '<div class="modal ledger-modal"><button type="button" class="close-modal" onclick="closeLedger()">✕</button><div id="ledgerBody"></div></div>';
        ov.addEventListener('click', e => { if (e.target === ov) closeLedger(); });
        document.body.appendChild(ov);
      }
      ov.classList.add('show');
      renderLedger_();
    }
    function closeLedger() { const ov = document.getElementById('ledgerOverlay'); if (ov) ov.classList.remove('show'); }
    function ledgerQuerySet_(v) { ledgerQuery_ = v; const box = document.getElementById('ledgerListBody'); if (box) box.innerHTML = ledgerRows_(ledgerFilter_()); }
    function ledgerFilter_() {
      const list = ledgerData_();
      const q = ledgerQuery_.trim().toLowerCase();
      return q ? list.filter(c => (c.name + ' ' + c.phone).toLowerCase().indexOf(q) >= 0) : list;
    }
    function ledgerBack_() { ledgerOpenKey_ = null; renderLedger_(); }
    function ledgerOpen_(key) { ledgerOpenKey_ = key; renderLedger_(); }

    function ledgerListHtml_() {
      const list = ledgerData_();
      const debt = list.reduce((s, c) => s + (c.balance > 0.5 ? c.balance : 0), 0);
      const paidSum = list.reduce((s, c) => s + c.paid, 0);
      return '<h3 style="margin:0 0 4px">💰 دفتر حساب مشتریان</h3>' +
        '<div class="lg-sum">' +
          '<div class="lg-chip"><b>' + faNum(list.length) + '</b><small>مشتری</small></div>' +
          '<div class="lg-chip"><b style="color:var(--danger-ink)">' + (debt ? faNum(debt) : '۰') + '</b><small>جمع بدهی (تومان)</small></div>' +
          '<div class="lg-chip"><b style="color:var(--ok-ink)">' + (paidSum ? faNum(paidSum) : '۰') + '</b><small>جمع دریافتی</small></div>' +
        '</div>' +
        '<input id="ledgerSearch" type="search" placeholder="جستجو: نام مشتری یا موبایل…" value="' + esc(ledgerQuery_) + '" oninput="ledgerQuerySet_(this.value)" style="width:100%;margin-bottom:10px" />' +
        '<div id="ledgerListBody">' + ledgerRows_(ledgerFilter_()) + '</div>';
    }
    function ledgerRows_(shown) {
      if (!shown.length) return '<div class="muted" style="text-align:center;padding:18px">مشتری‌ای پیدا نشد — با ثبت حواله، حساب مشتری خودکار ساخته می‌شود.</div>';
      return shown.map(c => {
        const owed = c.balance > 0.5, cred = c.balance < -0.5;
        const balCls = owed ? 'owed' : (cred ? 'cred' : 'ok');
        const balTxt = owed ? faNum(c.balance) : (cred ? faNum(-c.balance) : 'تسویه');
        const balLbl = owed ? 'بدهکار (تومان)' : (cred ? 'اعتبار (تومان)' : '✓ تسویه');
        return '<div class="lg-row" data-key="' + esc(c.key) + '" onclick="ledgerOpen_(this.dataset.key)">' +
          '<div><b>' + esc(c.name) + '</b><small>' + (c.phone ? esc(c.phone) + ' · ' : '') + (c.count ? faNum(c.count) + ' حواله' : 'بدون حواله') + (c.last ? ' · ' + faDate(c.last) : '') + '</small></div>' +
          '<div class="lg-bal ' + balCls + '">' + balTxt + '<small>' + balLbl + '</small></div>' +
        '</div>';
      }).join('');
    }

    function renderLedger_() {
      const body = document.getElementById('ledgerBody');
      if (!body) return;
      if (!ledgerOpenKey_) { body.innerHTML = ledgerListHtml_(); return; }
      const list = ledgerData_();
      const c = list.find(x => x.key === ledgerOpenKey_);
      if (!c) { ledgerOpenKey_ = null; renderLedger_(); return; }
      const wbs = (state.waybills || []).filter(w => custKeyOf_(w.customer, w.phone) === c.key);
      const pays = ensurePayments_().filter(p => custKeyOf_(p.customer, p.phone) === c.key).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const owed = c.balance > 0.5;
      let html =
        '<button type="button" class="btn btn-outline btn-sm" onclick="ledgerBack_()" style="margin-bottom:8px">→ بازگشت</button>' +
        '<h3 style="margin:0 0 2px">' + esc(c.name) + '</h3>' +
        (c.phone ? '<div class="muted" style="font-size:12px;margin-bottom:6px">' + esc(c.phone) + '</div>' : '<div style="height:8px"></div>') +
        '<div class="lg-stats">' +
          '<div class="lg-stat"><b>' + faNum(c.count) + '</b><small>حواله</small></div>' +
          '<div class="lg-stat"><b>' + faNum(c.cartons) + '</b><small>کارتن</small></div>' +
          '<div class="lg-stat"><b>' + faNum(c.m2) + '</b><small>متر مربع</small></div>' +
          '<div class="lg-stat"><b>' + faNum(c.amount) + '</b><small>مبلغ کل</small></div>' +
          '<div class="lg-stat"><b style="color:var(--ok-ink)">' + faNum(c.paid) + '</b><small>دریافتی</small></div>' +
          '<div class="lg-stat"><b style="color:' + (owed ? 'var(--accent)' : 'var(--success)') + '">' + faNum(Math.abs(c.balance)) + '</b><small>' + (owed ? 'بدهکاری' : 'اعتبار') + '</small></div>' +
        '</div>';
      if (wbs.length) {
        html += '<div style="font-weight:700;margin:10px 0 4px">حواله‌ها</div>';
        wbs.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).forEach(w => {
          const t = wTotals_(w);
          const kindTag = w.kind === 'return' ? ' <span class="badge-pending" style="font-size:10px">برگشتی</span>' : (w.kind === 'breakage' ? ' <span class="badge-pending" style="font-size:10px">شکستگی</span>' : '');
          html += '<div class="lg-wb"><span>' + faDate(w.date) + ' · حواله ' + esc(w.no || '') + kindTag + '</span><span>' + faNum(t.cartons) + ' کارتن · ' + faNum(t.val) + ' تومان</span></div>';
        });
      }
      html += '<div class="lg-form"><div style="font-weight:700">💵 ثبت دریافت</div>' +
        '<div class="row2"><input id="lpAmount" type="text" inputmode="numeric" placeholder="مبلغ (تومان)" /><input id="lpDate" type="date" value="' + todayISO() + '" /></div>' +
        '<div class="row2"><input id="lpNote" type="text" placeholder="توضیح (اختیاری)" /><button type="button" class="btn btn-primary btn-sm" onclick="addLedgerPayment_()">ثبت</button></div></div>';
      if (pays.length) {
        html += '<div style="font-weight:700;margin:10px 0 4px">دریافت‌ها</div>';
        pays.forEach(p => {
          html += '<div class="lg-pay"><span>' + faDate(p.date) + (p.note ? ' · ' + esc(p.note) : '') + '</span><span><b style="color:var(--ok-ink)">' + faNum(p.amount) + '</b> <button type="button" class="lg-del" onclick="delLedgerPayment_(\'' + escJsAttr(p.id) + '\')" title="حذف">✕</button></span></div>';
        });
      }
      body.innerHTML = html;
    }

    function addLedgerPayment_() {
      ensurePayments_();
      const amt = parseFloat(faDigitsToEn_(document.getElementById('lpAmount').value || '').replace(/[,\s]/g, ''));
      if (!(amt > 0)) { toast('مبلغ دریافت را وارد کنید'); return; }
      const c = ledgerData_().find(x => x.key === ledgerOpenKey_) || { name: '', phone: '' };
      state.payments.push({
        id: 'p' + Date.now() + '' + Math.floor(Math.random() * 1000),
        customer: c.name, phone: c.phone, amount: amt,
        date: document.getElementById('lpDate').value || todayISO(),
        note: (document.getElementById('lpNote').value || '').trim(),
        createdAt: new Date().toISOString()
      });
      saveState();
      renderLedger_();
      toast('دریافت ثبت شد ✅');
    }
    function delLedgerPayment_(id) {
      if (!confirm('این دریافت حذف شود؟')) return;
      ensurePayments_();
      state.payments = state.payments.filter(p => p.id !== id);
      saveState();
      renderLedger_();
      toast('دریافت حذف شد');
    }
/* ===== v5.6.5 — میکروراکشن: ریپل طلایی + هپتیک سبک ===== */
(function () {
  function ripple_(e) {
    try {
      var el = (e.target && e.target.closest) ? e.target.closest('.btn, .chip, .ds-cell, .quick-tool-btn, .lg-row') : null;
      if (!el || el.disabled) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var r = el.getBoundingClientRect();
      var s = Math.max(r.width, r.height) * 2.1;
      var cx = e.clientX || 0, cy = e.clientY || 0;
      if (!cx && !cy) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
      var span = document.createElement('span');
      span.className = 'ripple-ink';
      span.style.width = span.style.height = s + 'px';
      span.style.left = (cx - r.left - s / 2) + 'px';
      span.style.top = (cy - r.top - s / 2) + 'px';
      try { if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; } catch (e2) {}
      el.appendChild(span);
      setTimeout(function () { try { span.remove(); } catch (e3) {} }, 620);
      if (el.classList.contains('btn-primary') || el.classList.contains('btn-danger')) {
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e4) {} }
      }
    } catch (err) { /* بی‌صدا */ }
  }
  document.addEventListener('pointerdown', ripple_, { passive: true });
})();
/* ===== v5.6.7 — آیکون‌های سریع (هدف ماه + کمبودها + نقشه انبار) به‌شکل مودال؛ صفحه‌ی اصلی پاک ===== */
(function () {
  'use strict';

  function digitsEn_(s) {
    const FA_ = '۰۱۲۳۴۵۶۷۸۹', AR_ = '٠١٢٣٤٥٦٧٨٩';
    return String(s == null ? '' : s).replace(/[۰-۹]/g, d => FA_.indexOf(d)).replace(/[٠-٩]/g, d => AR_.indexOf(d));
  }
  function fa0_(n) { return (typeof faNum === 'function') ? faNum(Math.round(n), 0) : String(Math.round(n)); }
  function prevYM_(y, m) { return m === 1 ? { y: y - 1, m: 12 } : { y: y, m: m - 1 }; }

  function monthSales_(y, m) {
    let sum = 0;
    (state.waybills || []).forEach(w => {
      if (w.kind === 'breakage' || !w.date) return;
      let k; try { k = jalaliYM(w.date); } catch (e) { return; }
      if (k.y !== y || k.m !== m) return;
      (w.items || []).forEach(l => {
        const it = (state.items || []).find(i => i.id === l.itemId);
        const v = Number(l.value);
        const c = Number(l.cartons) || 0;
        const m2c = it ? (it.m2PerCarton || 0) : 0;
        const rowVal = (isFinite(v) && v > 0) ? v : c * m2c * (it ? (it.valuePerM2 || 0) : 0);
        sum += (w.kind === 'return') ? -rowVal : rowVal;
      });
    });
    return sum;
  }

  function minForItem_(it) {
    const ms = (state.settings && state.settings.minStock) || {};
    const bySize = Number(ms[it.size]) || 0;
    const byCode = Number(ms['#' + (it.code || '')]) || 0;
    return Math.max(bySize, byCode);
  }
  function lowItems_() {
    return (state.items || [])
      .filter(it => { const mn = minForItem_(it); return mn > 0 && (Number(it.stockM2) || 0) < mn; })
      .sort((a, b) => (Number(a.stockM2) || 0) - (Number(b.stockM2) || 0));
  }
  function hasAnyThreshold_() {
    const ms = (state.settings && state.settings.minStock) || {};
    return Object.keys(ms).some(k => Number(ms[k]) > 0);
  }

  /* ---------- ردیف آیکون‌ها روی کارت داشبورد ---------- */
  function buildTools_(card) {
    let tools = card.querySelector('.ds-tools');
    if (tools) return tools;
    card.style.position = 'relative';
    tools = document.createElement('div');
    tools.className = 'ds-tools';
    const svgGoal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none"/></svg>';
    const svgLow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 22 20H2Z"/><line x1="12" y1="10" x2="12" y2="14.5"/><circle cx="12" cy="17.3" r="0.8" fill="currentColor" stroke="none"/></svg>';
    const svgMap = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><line x1="9" y1="4" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="20"/></svg>';
    tools.innerHTML =
      '<button type="button" class="ds-tool" id="goalToolBtn" title="هدف ماه" aria-label="هدف ماه">' + svgGoal + '</button>' +
      '<button type="button" class="ds-tool" id="lowToolBtn" title="موجودی رو به اتمام" aria-label="موجودی رو به اتمام">' + svgLow + '<span class="ds-tool-badge" id="lowToolBadge" style="display:none"></span></button>' +
      '<button type="button" class="ds-tool" id="mapToolBtn" title="نقشه انبار" aria-label="نقشه انبار">' + svgMap + '</button>';
    card.appendChild(tools);
    tools.querySelector('#goalToolBtn').addEventListener('click', function (e) { e.stopPropagation(); openGoalModal_(); });
    tools.querySelector('#lowToolBtn').addEventListener('click', function (e) { e.stopPropagation(); openLowModal_(); });
    tools.querySelector('#mapToolBtn').addEventListener('click', function (e) { e.stopPropagation(); switchTab('more'); showMore('whmap'); });
    return tools;
  }
  function ensureTools_() {
    const grid = document.querySelector('.ds-grid');
    if (!grid) return;
    const card = grid.closest('.card') || grid.parentElement;
    if (!card) return;
    const tools = buildTools_(card);
    const lows = lowItems_();
    const badge = tools.querySelector('#lowToolBadge');
    const lowBtn = tools.querySelector('#lowToolBtn');
    const lowDisp = (lows.length || hasAnyThreshold_()) ? 'inline-flex' : 'none';
    if (lowBtn.style.display !== lowDisp) lowBtn.style.display = lowDisp;
    if (lows.length) {
      if (badge.style.display !== 'inline-flex') badge.style.display = 'inline-flex';
      const txt = fa0_(lows.length);
      if (badge.textContent !== txt) badge.textContent = txt;  // فقط در تغییر، تا حلقه‌ی observer نشود
    } else if (badge.style.display !== 'none') { badge.style.display = 'none'; }
  }

  /* ---------- مودال هدف ماه ---------- */
  function ensureGoalOverlay_() {
    let ov = document.getElementById('goalOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.className = 'modal-overlay'; ov.id = 'goalOverlay';
    ov.innerHTML = '<div class="modal goal-modal"><button type="button" class="close-modal" aria-label="بستن">✕</button><div id="goalModalBody"></div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.remove('show'); });
    ov.querySelector('.close-modal').addEventListener('click', function () { ov.classList.remove('show'); });
    document.body.appendChild(ov);
    return ov;
  }
  function openGoalModal_() {
    ensureGoalOverlay_();
    document.getElementById('goalOverlay').classList.add('show');
    renderGoalModal_();
  }
  function renderGoalModal_() {
    const body = document.getElementById('goalModalBody');
    if (!body) return;
    const now = jalaliYM(todayISO());
    const prev = prevYM_(now.y, now.m);
    const cur = monthSales_(now.y, now.m);
    const last = monthSales_(prev.y, prev.m);
    const goal = Number((state.settings || {}).monthlyGoal) || 0;
    const pct = goal > 0 ? Math.round(cur / goal * 100) : 0;
    const C = 2 * Math.PI * 36;
    let html =
      '<div class="goal-head"><h3 style="margin:0">🎯 هدف ماه</h3><span class="goal-note">فروش حواله‌های این ماه — برگشتی‌ها کم می‌شود</span></div>' +
      '<div class="goal-body">' +
        '<div class="goal-ring">' +
          '<svg viewBox="0 0 84 84" aria-hidden="true">' +
            '<defs><linearGradient id="goalGrad" x1="0" y1="0" x2="1" y2="1">' +
              '<stop offset="0" style="stop-color:var(--accent-bright)"/><stop offset="1" style="stop-color:var(--accent-bright)"/>' +
            '</linearGradient></defs>' +
            '<circle class="gr-track" cx="42" cy="42" r="36"/>' +
            '<circle class="gr-bar" cx="42" cy="42" r="36" transform="rotate(-90 42 42)" style="stroke-dasharray:' + C + ';stroke-dashoffset:' + (C * (1 - Math.min(1, Math.max(0, pct / 100)))) + '"/>' +
          '</svg>' +
          '<div class="gr-center"><b>' + (goal > 0 ? (fa0_(pct) + '٪') : '—') + '</b><small>از هدف</small></div>' +
        '</div>' +
        '<div class="goal-stats">' +
          '<div class="goal-line"><span>فروش این ماه</span><b>' + fa0_(cur) + ' تومان</b></div>' +
          '<div class="goal-line"><span>هدف (تومان)</span><input id="goalInput" type="text" inputmode="numeric" placeholder="مثلاً 500000000" value="' + (goal > 0 ? goal : '') + '" /></div>' +
          '<div id="goalCmp">' +
            (goal <= 0
              ? '<span class="goal-chip warn">اول هدف ماه را وارد کنید</span>'
              : (last > 0
                ? (function () { const diff = Math.round((cur - last) / last * 100); const up = diff >= 0; return '<span class="goal-chip ' + (up ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + ' ' + fa0_(Math.abs(diff)) + '٪ نسبت به ماه قبل (' + fa0_(last) + ')</span>'; })()
                : '<span class="goal-chip">ماه قبل حرکتی ثبت نشده</span>')) +
          '</div>' +
        '</div>' +
      '</div>';
    body.innerHTML = html;
    const inp = body.querySelector('#goalInput');
    inp.addEventListener('change', function () {
      const raw = digitsEn_(inp.value).replace(/[,\s٬٫]/g, '');
      const val = parseInt(raw, 10);
      if (!isFinite(val) || val < 0) { toast('هدف را با عدد وارد کنید'); return; }
      if (!state.settings) state.settings = {};
      state.settings.monthlyGoal = val;
      saveState();
      renderGoalModal_();
      toast('هدف ماه ثبت شد 🎯');
    });
  }

  /* ---------- مودال کمبودها ---------- */
  function ensureLowOverlay_() {
    let ov = document.getElementById('lowOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.className = 'modal-overlay'; ov.id = 'lowOverlay';
    ov.innerHTML = '<div class="modal low-modal"><button type="button" class="close-modal" aria-label="بستن">✕</button><div id="lowModalBody"></div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.remove('show'); });
    ov.querySelector('.close-modal').addEventListener('click', function () { ov.classList.remove('show'); });
    document.body.appendChild(ov);
    return ov;
  }
  function openLowModal_() {
    ensureLowOverlay_();
    document.getElementById('lowOverlay').classList.add('show');
    renderLowModal_();
  }
  function renderLowModal_() {
    const body = document.getElementById('lowModalBody');
    if (!body) return;
    const lows = lowItems_();
    if (!lows.length) {
      const ms = (state.settings || {}).minStock || {};
      const n = Object.keys(ms).filter(k => Number(ms[k]) > 0).length;
      body.innerHTML = '<h3 style="margin:0 0 6px">⚠️ موجودی رو به اتمام</h3><div class="muted" style="font-size:12.5px">موجودی‌ها سالم است ✓ — حد هشدار برای ' + fa0_(n) + ' سایز/کد فعال است.</div>' +
        '<div style="margin-top:10px"><button type="button" class="btn btn-outline btn-sm" id="lowGoSettings">تنظیم حد موجودی</button></div>';
      body.querySelector('#lowGoSettings').addEventListener('click', function () {
        document.getElementById('lowOverlay').classList.remove('show');
        switchTab('settings');
      });
      return;
    }
    let html = '<div class="goal-head"><h3 style="margin:0;color:var(--danger-ink)">⚠️ موجودی رو به اتمام</h3><span class="goal-note">' + fa0_(lows.length) + ' قلم زیر حد هشدار</span></div>';
    lows.slice(0, 12).forEach(it => {
      const mn = minForItem_(it);
      const st = (typeof faNum === 'function') ? faNum(Number(it.stockM2) || 0) : String(it.stockM2);
      html += '<div class="lg-wb low-row"><span><b>' + esc(it.code || '') + '</b> · ' + esc(it.name || '') + (it.size ? ' · ' + esc(it.size) : '') + '</span><span class="low-vals">' + st + ' از ' + fa0_(mn) + ' متر</span></div>';
    });
    if (lows.length > 12) html += '<div class="muted" style="font-size:11px;padding:4px">…و ' + fa0_(lows.length - 12) + ' قلم دیگر</div>';
    html += '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline btn-sm" id="lowSeeList">دیدن در فهرست</button>' +
      '<button type="button" class="btn btn-outline btn-sm" id="lowGoSettings">تنظیم حد موجودی</button></div>';
    body.innerHTML = html;
    body.querySelector('#lowSeeList').addEventListener('click', function () {
      document.getElementById('lowOverlay').classList.remove('show');
      if (window.showLowStockFilter) showLowStockFilter();
    });
    body.querySelector('#lowGoSettings').addEventListener('click', function () {
      document.getElementById('lowOverlay').classList.remove('show');
      switchTab('settings');
    });
  }

  function renderGoalTools_() { try { ensureTools_(); } catch (e) { /* بی‌صدا */ } }
  window.renderGoalTools_ = renderGoalTools_;
  window.openGoalModal_ = openGoalModal_;
  window.openLowModal_ = openLowModal_;
  setTimeout(renderGoalTools_, 100);
  setTimeout(renderGoalTools_, 800);
  try {
    /* v6.9.56: ناظر بدون مهار روی هر تغییر صفحه کل موجودی را اسکن
       می‌کرد؛ حالا در هر فریم حداکثر یک بار */
    let toolsSch_ = false;
    new MutationObserver(function (muts) {
      if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return;
      if (toolsSch_) return; toolsSch_ = true;
      requestAnimationFrame(function () {
        toolsSch_ = false;
        try { ensureTools_(); } catch (e) {}
      });
    }).observe(document.body, { childList: true, subtree: true });
  } catch (e) { /* بی‌صدا */ }
})();
/* ===== v5.6.8 — تم خودکار + صفحه پیام مشتری + دفترچه گروهی + پیشنهاد شماره + کمکی نقشه ===== */
(function () {
  'use strict';

  function digitsEn_(s) {
    const FA_ = '۰۱۲۳۴۵۶۷۸۹', AR_ = '٠١٢٣٤٥٦٧٨٩';
    return String(s == null ? '' : s).replace(/[۰-۹]/g, d => FA_.indexOf(d)).replace(/[٠-٩]/g, d => AR_.indexOf(d));
  }
  function fa0_(n) { return (typeof faNum === 'function') ? faNum(n, 0) : String(n); }
  // یک پیاده‌سازی مشترک: تک‌کوتیشن هم escape می‌شود تا در attribute امن باشد
  function esc_(s) {
    if (typeof window.esc === 'function') return window.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- ۱) تم خودکار: از ۱۸ تا ۶ صبح حالت شب ---------- */
  function syncAutoBtn_() {
    const b = document.getElementById('autoThemeBtn'); if (!b) return;
    const on = localStorage.getItem('themeAuto') === '1';
    b.textContent = on ? '🌙 تم خودکار: روشن' : '🌙 تم خودکار: خاموش';
    b.style.borderColor = on ? 'var(--accent-bright)' : '';
    b.style.color = on ? 'var(--accent-bright)' : '';
  }
  function autoThemeApply_(forceHour) {
    const on = localStorage.getItem('themeAuto') === '1';
    if (!on && forceHour == null) { syncAutoBtn_(); return document.body.classList.contains('theme-dark'); }
    const h = forceHour != null ? forceHour : new Date().getHours();
    const dark = (h >= 18 || h < 6);
    document.body.classList.toggle('theme-dark', dark);
    if (typeof window.syncThemeToggle_ === 'function') window.syncThemeToggle_();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? 'var(--black-gloss)' : 'var(--accent)');
    const b = document.getElementById('themeBtn');
    if (b) b.textContent = dark ? 'حالت روز' : 'حالت شب';
    syncAutoBtn_();
    return dark;
  }
  function mountAutoThemeBtn_() {
    const tb = document.getElementById('themeBtn');
    if (!tb || !tb.parentElement || document.getElementById('autoThemeBtn')) return;
    const b = document.createElement('button');
    b.id = 'autoThemeBtn';
    b.className = 'btn btn-outline btn-block';
    b.style.marginTop = '8px';
    b.onclick = function () {
      const on = localStorage.getItem('themeAuto') === '1';
      if (on) { localStorage.setItem('themeAuto', '0'); syncAutoBtn_(); toast('تم خودکار خاموش شد'); }
      else {
        localStorage.setItem('themeAuto', '1');
        const d = autoThemeApply_();
        toast(d ? 'تم خودکار روشن — الان ساعت شب است، حالت شب فعال شد' : 'تم خودکار روشن — از ۱۸ تا ۶ شب خودش حالت شب می‌شود');
      }
    };
    tb.parentElement.appendChild(b);
    syncAutoBtn_();
  }
  const __ttOrig = window.toggleTheme;
  window.toggleTheme = function () {
    if (localStorage.getItem('themeAuto') === '1') {
      localStorage.setItem('themeAuto', '0');
      syncAutoBtn_();
      try { toast('تم خودکار خاموش شد'); } catch (e) {}
    }
    if (__ttOrig) __ttOrig();
  };
  window.__autoThemeApply_ = autoThemeApply_;

  /* ---------- ۲) صفحه پیام مشتری ---------- */
  function cmText_(wb) {
    let text = (state.settings && state.settings.smsTemplate) || (typeof DEFAULT_SETTINGS !== 'undefined' && DEFAULT_SETTINGS.smsTemplate) || '';
    return String(text)
      .replace(/\{customer\}/g, wb.customer || '')
      .replace(/\{no\}/g, wb.no || '')
      .replace(/\{address\}/g, (state.settings && state.settings.address) || '')
      .replace(/\{map\}/g, (state.settings && state.settings.mapLink) || '');
  }
  function waLink_(phone, text) {
    let p = digitsEn_(phone || '').replace(/\D/g, '');
    if (!p) return '';
    if (p.indexOf('00') === 0) p = p.slice(2);
    if (p.indexOf('98') !== 0) {
      if (p.indexOf('0') === 0) p = '98' + p.slice(1);
      else if (/^9\d{9}$/.test(p)) p = '98' + p;
    }
    return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text || '');
  }
  window.__waLink_ = waLink_;
  window.__cmText_ = cmText_;

  var __cmWb_ = null;
  function cmCurrentText_() { const t = document.getElementById('cmText'); return t ? t.value : ''; }
  function saveCmEdits_(wb) {
    const n = document.getElementById('cmName').value.trim();
    const p = document.getElementById('cmPhone').value.trim();
    let changed = false;
    if (n && n !== wb.customer) { wb.customer = n; changed = true; }
    if (p !== (wb.phone || '')) { wb.phone = p; changed = true; }
    if (changed) {
      saveState();
      try { saveContact_('customer', wb.customer, wb.phone); } catch (e) {}
      try { renderAll(); } catch (e) {}
    }
  }
  function ensureCustMsgOverlay_() {
    let ov = document.getElementById('custMsgOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.className = 'modal-overlay'; ov.id = 'custMsgOverlay';
    ov.innerHTML =
      '<div class="modal cust-modal"><button type="button" class="close-modal" aria-label="بستن">✕</button>' +
      '<div class="cm-head"><h3 style="margin:0">💬 پیام مشتری</h3><span class="cm-note">متن از قالب پیامک ساخته شده — ویرایش کن و هرطور خواستی بفرست</span></div>' +
      '<div class="cm-row"><input id="cmName" placeholder="نام مشتری" /><input id="cmPhone" type="tel" placeholder="09…" /></div>' +
      '<textarea id="cmText" rows="6"></textarea>' +
      '<div class="cm-actions">' +
      '<button type="button" class="btn" id="cmWa">واتساپ</button>' +
      '<button type="button" class="btn btn-outline" id="cmSms">پیامک</button>' +
      '<button type="button" class="btn btn-outline" id="cmCopy">کپی متن</button>' +
      '<button type="button" class="btn btn-outline" id="cmShare">اشتراک</button>' +
      '</div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.remove('show'); });
    ov.querySelector('.close-modal').addEventListener('click', function () { ov.classList.remove('show'); });
    ov.querySelector('#cmWa').addEventListener('click', function () {
      const wb = __cmWb_; if (!wb) return;
      saveCmEdits_(wb);
      const link = waLink_(document.getElementById('cmPhone').value, cmCurrentText_());
      if (!link) { toast('شماره مشتری ثبت نیست — شماره را بالا بنویس'); document.getElementById('cmPhone').focus(); return; }
      window.open(link, '_blank');
    });
    ov.querySelector('#cmSms').addEventListener('click', function () {
      const wb = __cmWb_; if (!wb) return;
      saveCmEdits_(wb);
      const ph = digitsEn_(document.getElementById('cmPhone').value).replace(/\D/g, '');
      if (!ph) { toast('شماره مشتری ثبت نیست'); document.getElementById('cmPhone').focus(); return; }
      const smsBase = phoneHref_('sms', ph);
      if (!smsBase) { toast('شماره‌ی معتبر برای پیام‌رسانی ثبت نشده است'); return; }
      window.location.href = smsBase + '?body=' + encodeURIComponent(cmCurrentText_());
    });
    ov.querySelector('#cmCopy').addEventListener('click', function () {
      const t = cmCurrentText_();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { toast('متن کپی شد'); }, function () { toast('کپی پشتیبانی نمی‌شود'); });
      } else toast('کپی پشتیبانی نمی‌شود');
    });
    ov.querySelector('#cmShare').addEventListener('click', function () {
      const wb = __cmWb_; if (!wb) return;
      saveCmEdits_(wb);
      const t = cmCurrentText_();
      if (navigator.share) { try { navigator.share({ text: t }).catch(function () {}); } catch (e) {} }
      else if (navigator.clipboard) { navigator.clipboard.writeText(t).then(function () { toast('متن کپی شد'); }); }
    });
    document.body.appendChild(ov);
    return ov;
  }
  function openCustMsg_(id) {
    const wb = (state.waybills || []).find(w => w.id === id);
    if (!wb) { toast('حواله پیدا نشد'); return; }
    __cmWb_ = wb;
    const ov = ensureCustMsgOverlay_();
    document.getElementById('cmName').value = wb.customer || '';
    document.getElementById('cmPhone').value = wb.phone || '';
    document.getElementById('cmText').value = cmText_(wb);
    ov.classList.add('show');
  }
  window.openCustMsg_ = openCustMsg_;

  /* ---------- ۳) دفترچه تلفن: ذخیره خودکار + ورود گروهی ---------- */
  function saveContact_(type, name, phone) {
    name = String(name || '').trim(); if (!name) return;
    state.book = state.book || { drivers: {}, colleagues: {} };
    const key = type === 'customer' ? 'customers' : (type === 'driver' ? 'drivers' : 'colleagues');
    state.book[key] = state.book[key] || {};
    const old = state.book[key][name] || {};
    state.book[key][name] = { phone: String(phone || old.phone || ''), at: Date.now() };
  }
  window.saveContact_ = saveContact_;

  window.saveBookBulk_ = function () {
    const ta = document.getElementById('bookBulk');
    if (!ta) return;
    const typeSel = document.getElementById('bookType');
    const type = (typeSel && typeSel.value) || 'customer';
    const key = type === 'customer' ? 'customers' : (type === 'driver' ? 'drivers' : 'colleagues');
    state.book = state.book || {};
    state.book[key] = state.book[key] || {};
    let ok = 0, skip = 0;
    String(ta.value || '').split(/\n+/).forEach(function (line) {
      const L = digitsEn_(line);
      const cands = L.match(/\+?\d[\d\s\-()]{7,18}\d/g) || [];
      let phoneRaw = '', best = 0;
      cands.forEach(function (c) {
        const d = c.replace(/\D/g, '');
        let score = 0;
        if (/^00989\d{9}$/.test(d) || /^989\d{9}$/.test(d)) score = 100;
        else if (/^09\d{9}$/.test(d)) score = 90;
        else if (/^9\d{9}$/.test(d)) score = 80;
        else if (d.length >= 10 && d.length <= 13) score = 40;
        if (score > best) { best = score; phoneRaw = c.trim(); }
      });
      if (!phoneRaw) { skip++; return; }
      const name = L.replace(phoneRaw, ' ').replace(/[،,;:–\-()]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!name) { skip++; return; }
      state.book[key][name] = { phone: phoneRaw, at: Date.now() };
      ok++;
    });
    saveState();
    try { renderBook(); } catch (e) {}
    ta.value = '';
    toast(fa0_(ok) + ' شماره ذخیره شد' + (skip ? ' — ' + fa0_(skip) + ' خط بدون شماره رد شد' : ''));
  };

  /* ---------- پیشنهاد شماره روی فرم حواله ---------- */
  function wbContacts_() {
    const book = state.book || {};
    const cust = {}, custPhone = {};
    (state.waybills || []).forEach(function (w) {
      if (w.customer && !(w.customer in cust)) { cust[w.customer] = 1; custPhone[w.customer] = w.phone || ''; }
    });
    Object.keys(book.customers || {}).forEach(function (n) {
      if (!(n in cust)) { cust[n] = 1; custPhone[n] = ''; }
      const bp = (book.customers[n] || {}).phone;
      if (bp) custPhone[n] = bp;
    });
    const drv = {}, drvPhone = {};
    (state.waybills || []).forEach(function (w) {
      if (w.driverName && !(w.driverName in drv)) { drv[w.driverName] = 1; drvPhone[w.driverName] = w.driverPhone || ''; }
    });
    Object.keys(book.drivers || {}).forEach(function (n) {
      if (!(n in drv)) { drv[n] = 1; drvPhone[n] = ''; }
      const bp = (book.drivers[n] || {}).phone;
      if (bp) drvPhone[n] = bp;
    });
    return {
      cust: Object.keys(cust).slice(0, 8).map(n => ({ n: n, p: custPhone[n] || '' })),
      drv: Object.keys(drv).slice(0, 8).map(n => ({ n: n, p: drvPhone[n] || '' }))
    };
  }
  function ensureChips_() {
    const cIn = document.getElementById('wbCustomer');
    if (cIn && cIn.closest('.row') && !document.getElementById('wbCustChips')) {
      const box = document.createElement('div');
      box.id = 'wbCustChips'; box.className = 'wb-chips';
      cIn.closest('.row').insertAdjacentElement('afterend', box);
    }
    const dIn = document.getElementById('wbDriverPhone');
    if (dIn && !document.getElementById('wbDrvChips')) {
      const box = document.createElement('div');
      box.id = 'wbDrvChips'; box.className = 'wb-chips';
      dIn.insertAdjacentElement('afterend', box);
    }
  }
  function chipHtml_(c, kind) {
    return '<button type="button" class="wb-chip" data-kind="' + kind + '" data-name="' + esc_(c.n) + '" data-phone="' + esc_(c.p) + '">' + esc_(c.n) + (c.p ? ' <span class="wb-chip-ph">' + esc_(c.p) + '</span>' : '') + '</button>';
  }
  var wbChipsOpen_ = { cust: false, drv: false };
  function wbChipsToggle_(kind) { wbChipsOpen_[kind] = !wbChipsOpen_[kind]; renderWbChips_(); }
  window.wbChipsToggle_ = wbChipsToggle_;
  function renderWbChips_() {
    ensureChips_();
    const c = wbContacts_();
    const body = (kind, list) => '<span class="wb-chips-body' + (wbChipsOpen_[kind] ? '' : ' closed') + '">' + list.map(x => chipHtml_(x, kind)).join('') + '</span>';
    const cb = document.getElementById('wbCustChips');
    const db = document.getElementById('wbDrvChips');
    if (cb) cb.innerHTML = c.cust.length ? '<button type="button" class="wb-chips-toggle" onclick="wbChipsToggle_(\'cust\')">👥 مشتری‌های اخیر (' + faNum(c.cust.length, 0) + ')</button>' + body('cust', c.cust) : '';
    if (db) db.innerHTML = c.drv.length ? '<button type="button" class="wb-chips-toggle" onclick="wbChipsToggle_(\'drv\')">🚚 راننده‌های اخیر (' + faNum(c.drv.length, 0) + ')</button>' + body('drv', c.drv) : '';
  }
  document.addEventListener('click', function (e) {
    const b = (e.target && e.target.closest) ? e.target.closest('.wb-chip') : null;
    if (!b) return;
    const name = b.getAttribute('data-name') || '', phone = b.getAttribute('data-phone') || '';
    if (b.getAttribute('data-kind') === 'cust') {
      const a = document.getElementById('wbCustomer'), p = document.getElementById('wbPhone');
      if (a) a.value = name; if (p && phone) p.value = phone;
    } else {
      const a = document.getElementById('wbDriverName'), p = document.getElementById('wbDriverPhone');
      if (a) a.value = name; if (p && phone) p.value = phone;
    }
    try { if (typeof updateWbTotals === 'function') updateWbTotals(); } catch (e2) {}
  });
  const __stw = window.switchTab;
  window.switchTab = function (t) {
    if (__stw) __stw(t);
    if (t === 'newwaybill') { try { renderWbChips_(); } catch (e) {} }
  };
  const __sww = window.saveWaybill;
  // ==================== بررسی سلامت داده ====================
  // روی داده‌ی واقعی همین گوشی اجرا می‌شود و فقط گزارش می‌دهد؛ هیچ چیزی را تغییر نمی‌دهد.
  window.runHealthCheck_ = function () {
    if (!window.Health || typeof window.Health.checkState !== 'function') {
      toast('ابزار بررسی آماده نیست؛ صفحه را یک بار ببندید و باز کنید');
      return;
    }
    let issues = [];
    try { issues = window.Health.checkState(state) || []; }
    catch (e) { toast('بررسی انجام نشد: ' + e.message); return; }

    // بررسی وضعیت پشتیبان‌گیری هم به همین گزارش اضافه می‌شود.
    // جدا از checkState است چون ورودی‌اش state نیست. اگر این تابع در
    // نسخه‌ای از lib/health.js نبود، بررسی داده باید همچنان کار کند.
    try {
      if (typeof window.Health.checkBackup === 'function') {
        let saveFailed = false;
        try { saveFailed = !!localStorage.getItem('setareh_last_save_failed'); } catch (e) {}
        issues = issues.concat(window.Health.checkBackup({
          lastBackupAt: localStorage.getItem('lastBackupAt'),
          lastServerSendAt: localStorage.getItem('lastServerSendAt'),
          saveFailed: saveFailed,
          nowMs: Date.now()
        }) || []);
      }
    } catch (e) { /* گزارش پشتیبان نباید کل بررسی را بشکند */ }

    // خطاهای اجرایی ثبت‌شده هم در همین گزارش دیده می‌شوند؛ ولی به‌صورت
    // جداگانه، چون «درستی داده» نیستند و شمردنشان در کنار ایرادهای داده
    // می‌تواند گمراه‌کننده باشد.
    let runtimeErrors = '';
    try {
      if (window.Errors && typeof window.Errors.count === 'function' && window.Errors.count() > 0) {
        // رنگ متن صریح (color:var(--warn-ink)) لازم است: تست تم بررسی می‌کند که
        // هیچ پس‌زمینه‌ی روشنی بدون رنگ متن نماند، وگرنه در تم شب ناخوانا می‌شود.
        runtimeErrors = '<div style="margin-top:12px;padding:10px;border-radius:10px;background:var(--warn-bg);color:var(--warn-ink);border:1px solid var(--gold-soft)">' +
          '<div style="font-size:12.5px;color:var(--warn-ink);margin-bottom:6px"><b>' +
          faNum(window.Errors.count(), 0) + ' خطای اجرایی</b> روی این گوشی ثبت شده است. ' +
          'این‌ها ایراد داده نیستند؛ یعنی برنامه جایی خطا داده. برای پیگیری، متن زیر را بفرست:</div>' +
          '<pre id="hcErrText" style="white-space:pre-wrap;font-size:10.5px;line-height:1.7;max-height:150px;overflow:auto;margin:0;color:var(--muted);direction:ltr;text-align:left">' +
          esc(window.Errors.format()) + '</pre>' +
          '<div style="display:flex;gap:6px;margin-top:8px">' +
          '<button type="button" class="btn btn-outline btn-sm" id="hcErrCopy">کپی متن خطاها</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="hcErrClear">پاک کردن فهرست</button>' +
          '</div></div>';
      }
    } catch (e) { /* گزارش خطا نباید کل بررسی را بشکند */ }

    const sum = window.Health.summarize(issues);
    const errors = issues.filter(i => i.level === 'error');
    const warns = issues.filter(i => i.level === 'warn');

    const rowHtml = it => '<div style="padding:7px 9px;border-radius:8px;margin-bottom:6px;font-size:12px;' +
      (it.level === 'error' ? 'background:var(--danger-bg);border:1px solid var(--danger-bg);color: var(--danger-ink)' : 'background:var(--warn-bg);border:1px solid var(--gold-soft);color: var(--warn-ink)') +
      '">' + (it.level === 'error' ? '⛔ ' : '⚠️ ') + esc(it.message) + '</div>';

    const body = sum.ok
      ? '<div style="background:var(--success-bg);border:1px solid var(--success);color: var(--ok-ink);border-radius:10px;padding:12px;font-size:13px;text-align:center">' +
        '✅ هیچ ایرادی پیدا نشد.<br><span style="font-size:12px">' + faNum((state.items || []).length, 0) + ' کالا · ' +
        faNum((state.waybills || []).length, 0) + ' حواله · ' + faNum((state.incomings || []).length, 0) + ' رسید ورودی · ' +
        faNum((state.returns || []).length, 0) + ' برگشتی · پشتیبان‌گیری بررسی شد.</span></div>' + runtimeErrors
      : '<div style="font-size:13px;margin-bottom:8px">' +
        (errors.length ? '<b style="color:var(--danger-ink)">' + faNum(errors.length, 0) + ' خطا</b>' : '') +
        (errors.length && warns.length ? ' · ' : '') +
        (warns.length ? '<b style="color:var(--warn-ink)">' + faNum(warns.length, 0) + ' هشدار</b>' : '') + '</div>' +
        errors.map(rowHtml).join('') + warns.map(rowHtml).join('') + runtimeErrors;

    const ov = document.createElement('div');
    ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100010;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:88vh;overflow:auto;direction:rtl">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
        '<b style="font-size:15px;color:var(--brand-ink)">🩺 بررسی سلامت داده</b>' +
        '<button id="hcClose" class="btn btn-outline btn-sm">بستن</button></div>' +
      '<div style="font-size:11px;color:var(--muted);margin-bottom:10px">فقط گزارش است — هیچ داده‌ای تغییر نکرد.</div>' +
      body + '</div>';
    document.body.appendChild(ov);
    ov.querySelector('#hcClose').onclick = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });

    // دکمه‌های بخش خطاهای اجرایی (اگر آن بخش ساخته شده باشد)
    const copyBtn = ov.querySelector('#hcErrCopy');
    if (copyBtn) copyBtn.onclick = async () => {
      const txt = (window.Errors && window.Errors.format) ? window.Errors.format() : '';
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
        toast('متن خطاها کپی شد ✅');
      } catch (e) {
        // روی بعضی مرورگرها/حالت‌ها clipboard در دسترس نیست؛ انتخاب متن
        // به کاربر اجازه می‌دهد دستی کپی کند.
        try {
          const pre = ov.querySelector('#hcErrText');
          const r = document.createRange();
          r.selectNodeContents(pre);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(r);
          toast('متن انتخاب شد — با نگه‌داشتن انگشت کپی کن');
        } catch (e2) { toast('کپی ممکن نشد'); }
      }
    };
    const clearBtn = ov.querySelector('#hcErrClear');
    if (clearBtn) clearBtn.onclick = () => {
      if (!confirm('فهرست خطاهای ثبت‌شده پاک شود؟ (اطلاعات انبار دست نمی‌خورد)')) return;
      try { if (window.Errors && window.Errors.clear) window.Errors.clear(); } catch (e) {}
      toast('فهرست خطاها پاک شد');
      ov.remove();
    };
  };

  window.saveWaybill = function () {
    const r = __sww ? __sww.apply(this, arguments) : undefined;
    setTimeout(function () { try { renderWbChips_(); } catch (e) {} }, 250);
    return r;
  };

  /* ---------- ۴) کمکی نقشه برای addon تمام‌صفحه ---------- */
  try { window.whMapHelpers_ = { pref: whPref, setPref: whSetPref, render: renderWhMap }; } catch (e) {}

  /* ---------- init ---------- */
  function initAll_() {
    try { mountAutoThemeBtn_(); } catch (e) {}
    try { autoThemeApply_(); } catch (e) {}
    try { renderWbChips_(); } catch (e) {}
  }
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(initAll_, 60);
    setTimeout(initAll_, 900);
  });
  setInterval(function () { try { if (localStorage.getItem('themeAuto') === '1') autoThemeApply_(); } catch (e) {} }, 60000);
  document.addEventListener('visibilitychange', function () { try { if (!document.hidden && localStorage.getItem('themeAuto') === '1') autoThemeApply_(); } catch (e) {} });
})();
/* ===== v5.6.9 — همراه ویرایش رسید: تغییر طبیعی امضا + پله‌ی تعداد و واحد ===== */
(function () {
  'use strict';
  window.sigJitterStyle_ = function () {
    const r = (a, b) => (Math.random() * (b - a) + a).toFixed(2);
    return ';transform:rotate(' + r(-1.6, 1.6) + 'deg) translate(' + r(-2, 2) + 'px,' + r(-1.5, 1.5) + 'px) scale(' + r(0.975, 1.025) + ') skewX(' + r(-1.2, 1.2) + 'deg);transform-origin:center';
  };
  document.addEventListener('click', function (e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const st = t.closest('.wb-step');
    if (st) {
      const row = st.closest('.item-row'); const inp = row && row.querySelector('.wb-item-cartons');
      if (inp) {
        const FA_ = '۰۱۲۳۴۵۶۷۸۹';
        let v = parseFloat(String(inp.value).replace(/[۰-۹]/g, d => FA_.indexOf(d)).replace(',', '.')) || 0;
        v = Math.max(0, Math.round((v + Number(st.dataset.d || 0)) * 100) / 100);
        inp.value = v;
        try { if (typeof updateWbTotals === 'function') updateWbTotals(); } catch (e2) {}
      }
      return;
    }
    const uc = t.closest('.wb-unit-chip');
    if (uc) {
      const row = uc.closest('.item-row');
      const sel = row && row.querySelector('.wb-unit');
      if (sel) {
        sel.value = uc.dataset.u;
        row.querySelectorAll('.wb-unit-chip').forEach(b => b.classList.toggle('active', b === uc));
        try { if (typeof updateWbTotals === 'function') updateWbTotals(); } catch (e2) {}
      }
    }
  });
})();
