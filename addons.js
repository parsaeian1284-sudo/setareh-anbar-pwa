/* --- addon block --- */
/* ===== بهبودهای رابط: تنظیمات مرتب‌تر، سربرگ جدا، فونت‌ها، ابر فشرده، جستجوی هوشمند ===== */
(function () {
  const $ = id => document.getElementById(id);
  const fold = c => { if (!c || c.dataset.folded) return; c.dataset.folded = '1'; c.classList.add('fold');
    const h = c.querySelector(':scope > h3'); if (h) bindFoldHead(c, h); };
  // یک شنونده‌ی واحد برای هر عنوان: باز کردن یک بخش، بقیه را می‌بندد؛ دوباره لمس = بستن
  function bindFoldHead(c, h) {
    h.classList.add('foldHead');
    if (h.dataset.tog) return;
    h.dataset.tog = '1';
    h.addEventListener('click', () => {
      const willOpen = !c.classList.contains('open');
      const tab = c.parentElement;
      if (tab) tab.querySelectorAll(':scope > .card.fold.open').forEach(x => { if (x !== c) x.classList.remove('open'); });
      c.classList.toggle('open', willOpen);
    });
  }

  window.bindFoldHead = bindFoldHead;
  // 1) همه کارت‌های تنظیمات جمع‌شو هستند: فقط عنوان دیده می‌شود، با لمس باز می‌شود
  function foldSettings() {
    const t = $('tab-settings'); if (!t) return;
    t.querySelectorAll(':scope > .card').forEach(fold);
  }

  // 2) کارت جدا «سربرگ و لوگو» با همه‌ی تنظیمات سربرگ (به‌جای پخش شدن در تنظیمات)
  function buildLetterheadCard() {
    const t = $('tab-settings'); if (!t || $('letterCard')) return;
    const card = document.createElement('div'); card.className = 'card'; card.id = 'letterCard';
    card.innerHTML = '<h3>🖼️ سربرگ و لوگو</h3><div style="font-size:11px;color:var(--muted);margin-bottom:6px">رنگ، فونت، لوگو و متن‌های سربرگ اصلی برنامه، جدول‌ها و گزارش‌ها.</div>';
    // فونت برنامه، فونت چاپ و دو رنگ کاربردی در جدول تنظیمات خودشان قرار دارند؛
    // نباید هنگام ساخت کارت سربرگ از جدول جدا شوند.
    const ids = ['setLetterLatin','setLetterSub','setHeaderMain','setHeaderSub','setFootLogo','setFootOpacity','setFootSize','setPrepSig','setStockSig'];
    ids.forEach(id => {
      const el = $(id); if (!el) return;
      const wrap = el.closest('label') ? el.closest('label') : el;
      let node = wrap; const prev = wrap.previousElementSibling;
      if (prev && prev.tagName === 'LABEL' && !prev.querySelector('input,select,textarea')) { card.appendChild(prev); }
      card.appendChild(wrap);
    });
    const logoRow = document.createElement('div');
    logoRow.innerHTML = '<label style="margin-top:8px">لوگوی اصلی سربرگ (عکس PNG یا JPG، کوچک)</label><input type="file" id="setMainLogo" accept="image/*">';
    card.appendChild(logoRow);
    const anchor = t.querySelector(':scope > .card');
    t.insertBefore(card, anchor || t.firstChild);
    fold(card);
    $('setMainLogo').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); const sc = Math.min(1, 260 / Math.max(img.width, img.height));
          c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          state.settings.logoData = c.toDataURL('image/png');
          LOGO_DATA = state.settings.logoData; saveState(); renderAll(); toast('لوگوی سربرگ ذخیره شد'); e.target.value = '';
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
  }

  // 3) فونت‌های بیشتر (روی گوشی‌هایی که فونت را دارند نمایش داده می‌شود؛ وگرنه فونت پیش‌فرض)
  const FONTS = [
    ['Vazirmatn (پیش‌فرض)', 'Vazirmatn, Tahoma, sans-serif'],
    ['Tahoma', 'Tahoma, Arial, sans-serif'],
    ['Noto Naskh Arabic (کلاسیک)', "'Noto Naskh Arabic', Tahoma, serif"],
    ['Noto Kufi Arabic (مدرن)', "'Noto Kufi Arabic', Tahoma, sans-serif"],
    ['Lalezar (تیتر)', "Lalezar, Tahoma, sans-serif"],
    ['Shabnam (ساده و شیک)', "Shabnam, Tahoma, sans-serif"],
    ['Samim (گرد و نرم)', "Samim, Tahoma, sans-serif"],
    ['Arial', 'Arial, sans-serif'],
    ['Times New Roman (رسمی)', "'Times New Roman', serif"],
    ['Georgia (کتابی)', 'Georgia, serif'],
    ['Verdana', 'Verdana, sans-serif'],
    ['Courier New (ماشینی)', "'Courier New', monospace"]
  ];
  function addFonts() {
    ['setFontFamily', 'setTblFam'].forEach(id => {
      const s = $(id); if (!s || s.dataset.ext) return; s.dataset.ext = '1';
      s.innerHTML = FONTS.map(f => '<option value="' + f[1].replace(/"/g, '&quot;') + '">' + f[0] + '</option>').join('');
    });
  }

  // 4) کادر آنلاین فشرده‌تر
  function compactCloud() {
    const st = document.createElement('style');
    st.textContent = '#cloudPanel{max-width:560px!important;margin:8px auto!important;padding:10px 12px!important;border-radius:14px!important} #cloudPanel strong{font-size:14px!important} #cloudPanel button{padding:7px 10px!important;font-size:12px!important;border-radius:9px!important} #cloudStatus{font-size:11px!important;line-height:1.6!important}' +
      '.fold>*:not(.foldHead){display:none} .fold.open>*:not(.foldHead){display:block} .foldHead{cursor:pointer;user-select:none;display:flex;justify-content:space-between;align-items:center} .foldHead::after{content:"▾";color: var(--brand-ink);transition:transform .2s} .fold.open>.foldHead::after{transform:rotate(180deg)}' +
      '#smartSug{position:absolute;z-index:99999;background:var(--surface);border:1px solid var(--surface-2);border-radius:10px;box-shadow:0 8px 20px color-mix(in srgb, var(--black-gloss) 12%, transparent);max-height:260px;overflow:auto;font-size:13px;direction:rtl} #smartSug div{padding:8px 10px;border-bottom:1px solid var(--warn-bg);cursor:pointer} #smartSug div:hover,#smartSug div.on{background:var(--warn-bg)} #smartSug small{color: var(--muted);display:block}';
    document.head.appendChild(st);
  }

  // 5) جستجوی هوشمند در فرم حواله: غلط املایی، ترتیب کلمات، کد، سایز
  const norm = s => String(s || '').replace(/[يى]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[\u200c\u200f\u200e]/g, '').replace(/[*xX]/g, '×').replace(/\s+/g, '').toLowerCase();
  function lev(a, b) { if (a === b) return 0; const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
  function scoreItem(q, it) {
    const raw = [it.name, it.code, it.size, it.grade, it.brand, it.description].join(' ');
    const hay = norm(raw);
    const hw = raw.split(/[\s|()·,،\-\/]+/).map(norm).filter(Boolean);
    const words = String(q).trim().split(/\s+/).map(norm).filter(Boolean);
    if (!words.length) return 0;
    let score = 0;
    for (const w of words) {
      if (hay.includes(w)) { score += 3; continue; }
      const near = hw.some(x => w.length >= 4 && lev(w, x) <= 1);
      if (near) { score += 1.5; continue; }
      return 0;
    }
    return score;
  }
  window.smartScore = scoreItem;
  let sugBox = null, sugTarget = null;
  function showSug(input) {
    const q = input.value.trim();
    if (!sugBox) { sugBox = document.createElement('div'); sugBox.id = 'smartSug'; document.body.appendChild(sugBox); }
    if (!q) { sugBox.style.display = 'none'; return; }
    const list = (state.items || []).map(it => ({ it, s: scoreItem(q, it) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);
    if (!list.length) { sugBox.style.display = 'none'; return; }
    const r = input.getBoundingClientRect();
    sugBox.style.display = 'block'; sugBox.style.left = (r.left + window.scrollX) + 'px'; sugBox.style.top = (r.bottom + window.scrollY + 2) + 'px'; sugBox.style.width = r.width + 'px';
    sugBox.innerHTML = list.map((x, i) => '<div data-i="' + i + '" class="' + (i === 0 ? 'on' : '') + '">' + esc(x.it.name) + ' <span style="color:var(--brand-ink)">' + esc(x.it.size || '') + '</span> · گرید ' + esc(gradeShow(x.it.grade)) + '<small>کد ' + esc(x.it.code || '') + ' · موجودی ' + faNum(Math.round((x.it.stockM2 || 0) * 100) / 100, 2) + ' متر</small></div>').join('');
    sugTarget = { input, list };
    sugBox.querySelectorAll('div[data-i]').forEach(d => d.addEventListener('mousedown', ev => { ev.preventDefault(); pick(Number(d.dataset.i)); }));
  }
  function pick(i) { if (!sugTarget) return; const it = sugTarget.list[i].it; sugTarget.input.value = itemLabel(it); sugBox.style.display = 'none'; sugTarget.input.dispatchEvent(new Event('change', { bubbles: true })); if (typeof updateWbTotals === 'function') updateWbTotals(); }
  function wireSmartSearch() {
    document.addEventListener('input', e => { if (e.target && e.target.classList && e.target.classList.contains('wb-item-select')) showSug(e.target); });
    document.addEventListener('keydown', e => {
      if (!sugBox || sugBox.style.display !== 'block' || !sugTarget || e.target !== sugTarget.input) return;
      if (e.key === 'Enter') { e.preventDefault(); pick(0); }
      if (e.key === 'Escape') sugBox.style.display = 'none';
    });
    document.addEventListener('focusout', e => { if (e.target && e.target.classList && e.target.classList.contains('wb-item-select')) setTimeout(() => { if (sugBox) sugBox.style.display = 'none'; }, 150); });
  }


  // انتقال پنل اتصال به تنظیمات بعد از ورود؛ صفحهٔ اصلی کاملاً خلوت می‌ماند
  function relocateCloudPanel() {
    const panel = $('cloudPanel');
    const settings = $('tab-settings');
    if (!panel || !settings) return;
    const authenticated = document.body.classList.contains('manager-authenticated') || document.body.classList.contains('inventory-viewer-mode');
    let card = $('cloudSettingsCloudCard');
    if (authenticated) {
      if (!card) {
        card = document.createElement('div');
        card.id = 'cloudSettingsCloudCard';
        card.className = 'card cloud-settings-card';
        const title = document.createElement('h3');
        title.textContent = 'اتصال آنلاین و پشتیبان‌گیری';
        card.appendChild(title);
        settings.appendChild(card);
      }
      if (panel.parentElement !== card) card.appendChild(panel);
    } else {
      if (panel.parentElement !== document.body) document.body.insertBefore(panel, document.body.firstElementChild);
      if (card) card.remove();
    }
  }
  function watchCloudPanelLocation() {
    relocateCloudPanel();
    const observer = new MutationObserver(relocateCloudPanel);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }


  function wireCloudNetworkIndicator() {
    window.addEventListener('offline', () => {
      if (typeof cloudStatus === 'function') cloudStatus('اینترنت قطع است؛ برنامه همچنان با اطلاعات محلی کار می‌کند.', true);
    });
    window.addEventListener('online', () => {
      if (typeof cloudStatus === 'function') cloudStatus('اینترنت برقرار شد؛ وضعیت اتصال آنلاین در حال بررسی است.');
    });
  }

  // 6) لوگوی سربرگ ذخیره‌شده را هنگام شروع بارگذاری کن
  function loadMainLogo() { const safeLogo = (state && state.settings && typeof safeImageSrc_ === 'function') ? safeImageSrc_(state.settings.logoData) : ''; if (safeLogo) LOGO_DATA = safeLogo; }

  document.addEventListener('DOMContentLoaded', () => {
    compactCloud(); loadMainLogo(); addFonts(); foldSettings(); buildLetterheadCard(); wireSmartSearch(); watchCloudPanelLocation(); wireCloudNetworkIndicator();
    const tabBtn = document.querySelector('[onclick*="settings"]');
    if (tabBtn) tabBtn.addEventListener('click', () => { setTimeout(() => { foldSettings(); buildLetterheadCard(); addFonts(); }, 0); });
  });
})();

/* --- addon block --- */
/* ===== v2.7: مرحله‌ی ۱ — بارگیری کامل‌تر، برگه‌ی جدا برای هر ماشین، وضعیت، جلوگیری از تکرار، حواله بدون راننده ===== */
(function () {
  const escJ = escJsAttrGlobal; // امن‌سازی مقدار درون on*="..." این بلوک
  const VEH = [
    { k: 'وانت بار', i: '🛻' }, { k: 'نیسان', i: '🚐' }, { k: 'تک محور', i: '🚚' },
    { k: 'دو محور', i: '🚛' }, { k: 'تریلی', i: '🚚' }, { k: 'نیمه‌تریلی', i: '🚛' }
  ];
  const vIcon = name => { const f = VEH.find(v => v.k === name); return f ? f.i : '🚚'; };
  const wbStatus = wb => {
    const total = (wb.items || []).reduce((s, l) => s + (Number(l.cartons) || 0), 0);
    const loaded = (wb.items || []).reduce((s, l) => s + (Number(l.loaded) || 0), 0);
    if (loaded <= 0) return { k: 'بارگیری‌نشده', c: 'var(--muted)' };
    if (loaded >= total) return { k: 'کامل‌بارگیری', c: 'var(--success)' };
    return { k: 'نیمه‌بارگیری', c: 'var(--accent-bright)' };
  };
  const sameTrip = (a, b) => a.plate && b.plate && a.plate === b.plate && a.driver === b.driver && a.date === b.date && a.time === b.time;

  // ---- برگه‌ی جدا برای هر بارگیری ----
  window.loadingReceiptHtml_ = function (wb, trip) {
    const idx = (wb.trips || []).indexOf(trip);
    const td = 'border:1px solid #999999;padding:5px;text-align:center;font-size:12px;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important';
    const th = 'border:1px solid #999999;padding:6px;background:#eeeeee !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important;font-size:12px';
    let missingTripRate = false;
    const rows = (trip.lines || []).map(l => {
      const it = (state.items || []).find(x => x.id === l.itemId) || {};
      const source = l.idx != null && Number.isInteger(Number(l.idx)) && (wb.items || [])[Number(l.idx)]?.itemId === l.itemId ? wb.items[Number(l.idx)] : null;
      const recordedRate = Number(source?.m2PerCarton) > 0 ? Number(source.m2PerCarton) : (Number(source?.m2) > 0 && Number(source?.cartons) > 0 ? Number(source.m2) / Number(source.cartons) : 0);
      if (!recordedRate) missingTripRate = true;
      const rate = recordedRate || (Number(it.m2PerCarton) || 0);
      const remain = l.remainingAfter == null ? '—' : faNum(l.remainingAfter, 0) + ' کارتن' + (l.reason ? ' · ' + esc(l.reason) : '');
      return '<tr><td style="' + td + '">' + esc(it.code || '') + '</td><td style="' + td + ';text-align:right">' + esc(it.name || '') + '</td><td style="' + td + '">' + esc(it.size || '') + '</td><td style="' + td + '">' + esc(gradeShow(it.grade)) + '</td><td style="' + td + '">' + faNum(l.cartons, 0) + '</td><td style="' + td + '">' + faNum(Math.round((Number(l.cartons) || 0) * rate * 100) / 100, 2) + '</td><td style="' + td + '">' + remain + '</td></tr>';
    }).join('');
    const cnt = (trip.lines || []).reduce((s, l) => s + (Number(l.cartons) || 0), 0);
    const cumul = (wb.trips || []).slice(0, idx + 1).reduce((s, t) => s + (t.lines || []).reduce((a, l) => a + (Number(l.cartons) || 0), 0), 0);
    const total = (wb.items || []).reduce((s, l) => s + (Number(l.cartons) || 0), 0);
    const loadedAll = (wb.items || []).reduce((s, l) => s + (Number(l.loaded) || 0), 0);
    const st = wbStatus(wb);
    const info = (k, v) => '<div style="font-size:12px"><span style="color:#333333">' + k + ':</span> <b>' + esc(v || '—') + '</b></div>';
    return '<div class="paper-receipt" style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:#ffffff !important;color:#111111 !important;-webkit-text-fill-color:#111111 !important;padding:10px">' +
      receiptHeaderHtml('برگه بارگیری', trip.date, 'تاریخ بارگیری', trip.time, false, true) +
      (missingTripRate ? '<div style="color:#eeeeee;background:#f5f5f5;padding:7px">هشدار: نرخ تاریخی برخی ردیف‌ها مشخص نیست؛ متراژ با نرخ فعلی محاسبه شده است.</div>' : '') +
      '<div style="display:flex;justify-content:space-between;margin:10px 2px;font-size:13px"><span>شماره حواله اصلی: <b>' + esc(wb.no) + '</b></span><span>برگه بارگیری: <b>' + esc(wb.no) + '-B' + faNum(idx + 1, 0) + '</b></span></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;border:1px solid #ffffff;border-radius:10px;padding:8px;margin-bottom:8px">' +
        info('مشتری', wb.customer) + info('تلفن مشتری', wb.phone) + info('شهر مقصد', wb.city) + info('همکار', wb.colleague) +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;border:1px solid #ffffff;border-radius:10px;padding:8px;margin-bottom:8px">' +
        info('راننده', trip.driver) + info('تلفن راننده', trip.phone) + info('شهر', trip.city) + info('نوع ماشین', trip.vt ? (vIcon(trip.vt) + ' ' + trip.vt) : '') +
        info('پلاک', trip.plate) + info('تحویل‌گیرنده', trip.receiver) + info('تاریخ و ساعت بارگیری', (trip.date || '') + ' ' + (trip.time || '')) + info('وضعیت حواله', st.k) +
      '</div>' +
      '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + '">کد</th><th style="' + th + '">نام طرح</th><th style="' + th + '">سایز</th><th style="' + th + '">گرید</th><th style="' + th + '">کارتن این بارگیری</th><th style="' + th + '">متراژ این بارگیری</th><th style="' + th + '">مانده / دلیل</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr style="font-weight:700"><td colspan="4" style="' + td + '">جمع این بارگیری</td><td style="' + td + '">' + faNum(cnt, 0) + '</td><td style="' + td + '"></td><td style="' + td + '"></td></tr></tfoot></table>' +
      '<div style="margin-top:8px;font-size:12px;display:flex;gap:14px;flex-wrap:wrap"><span>جمع تا این ماشین: <b>' + faNum(cumul, 0) + '</b> از <b>' + faNum(total, 0) + '</b> کارتن</span><span>بارگیری‌شده کل: <b>' + faNum(loadedAll, 0) + '</b></span><span>باقی‌مانده: <b>' + faNum(Math.max(0, total - loadedAll), 0) + '</b> کارتن</span></div>' +
      '<div style="margin-top:22px;display:flex;justify-content:flex-start"><div style="width:260px;text-align:center"><div style="font-size:12px;font-weight:700">Driver / Receiver Signature</div>' +
        (trip.sig ? '<img src="' + trip.sig + '" alt="امضای راننده" style="height:70px;max-width:240px;margin-top:4px;background:#ffffff;color:#111111;filter:none">' + (trip.driver ? '<div style="font-size:12px;font-weight:700;margin-top:2px">' + esc(trip.driver) + '</div>' : '') : '<div style="height:70px"></div>') +
        '<div style="border-top:1px solid #111111;margin-top:4px;font-size:11px;padding-top:2px">امضای راننده / تحویل‌گیرنده</div></div></div>' +
      footLogoHtml() + '</div>';
  };
  window.printLoadingReceipt = async function (wbId, tripId) {
    const wb = state.waybills.find(w => w.id === wbId), t = wb && (wb.trips || []).find(x => x.id === tripId); if (!t) return;
    if (typeof loadLogoLib === 'function') await loadLogoLib();
    printHtmlNow(loadingReceiptHtml_(wb, t), { paperWhite: true });
  };
  window.pdfLoadingReceipt = async function (wbId, tripId) {
    const wb = state.waybills.find(w => w.id === wbId), t = wb && (wb.trips || []).find(x => x.id === tripId); if (!t) return;
    if (typeof loadLogoLib === 'function') await loadLogoLib();
    const idx = wb.trips.indexOf(t);
    sharePdfFromHtml_(loadingReceiptHtml_(wb, t), 'برگه-بارگیری-' + wb.no + '-B' + (idx + 1) + '.pdf', 'برگه بارگیری ' + wb.no, null, { paperWhite: true });
  };

  // ---- بلوک بارگیری‌ها در نمایش حواله: وضعیت، برگه‌ی جدا، و اطلاعات کامل‌تر ----
  function tripLinesSummaryHtml_(trip) {
    return (trip.lines || []).map(l => {
      const item = (state.items || []).find(i => i.id === l.itemId) || {};
      const pending = l.remainingBefore != null ? Math.max(0, Number(l.remainingBefore) - Number(l.cartons || 0)) : 0;
      return '<div>' + esc(item.name || item.code || '') + ' × ' + faNum(l.cartons, 0) + ' کارتن' +
        (pending > 0 ? '<div style="font-size:11px;color:var(--warn-ink)">مانده ' + faNum(pending, 0) + ' — ' + esc(l.reason || 'برای مرحله بعد') + '</div>' : '') + '</div>';
    }).join('');
  }
  window.tripBlockHtml_ = function (wb) {
    const trips = wb.trips || [];
    const rem = (wb.items || []).reduce((s, l) => s + Math.max(0, (Number(l.cartons) || 0) - (Number(l.loaded) || 0)), 0);
    const st = wbStatus(wb);
    return '<div style="border:1px solid var(--gold-soft);background:var(--warn-bg);border-radius:12px;padding:10px;margin-bottom:10px;color: var(--text)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><b style="color:var(--warn-ink)">🚚 بارگیری‌ها (' + faNum(trips.length, 0) + ' ماشین)</b><span style="font-size:11px;padding:3px 8px;border-radius:99px;background:' + st.c + ';color:var(--surface)">' + st.k + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span style="font-size:12px">باقی‌مانده برای بارگیری: <b>' + faNum(rem, 0) + '</b> کارتن</span><button class="btn btn-primary btn-sm" onclick="openTripModal(\'' + escJ(wb.id) + '\')">+ ثبت بارگیری ماشین</button></div>' +
      (trips.length ? trips.map((t, i) => '<div style="margin-top:8px;padding:8px;background:var(--card);border-radius:10px;border:1px solid var(--gold-soft)">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px"><b>' + vIcon(t.vt) + ' ماشین ' + faNum(i + 1, 0) + (t.vt ? ' · ' + esc(t.vt) : '') + '</b><span>' + esc(t.date || '') + ' ' + esc(t.time || '') + '</span></div>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:2px">راننده: ' + esc(t.driver || '—') + (t.phone ? ' · ' + esc(t.phone) : '') + ' · پلاک: ' + esc(t.plate || t.vehicle || '—') + (t.city ? ' · شهر: ' + esc(t.city) : '') + (t.receiver ? ' · تحویل‌گیرنده: ' + esc(t.receiver) : '') + '</div>' +
        '<div style="font-size:12px;margin-top:3px">' + tripLinesSummaryHtml_(t) + '</div>' +
        (t.sig ? '<div style="margin-top:4px"><img src="' + t.sig + '" style="height:44px;background:var(--card);border:1px solid var(--surface);border-radius:6px">' + (t.driver ? '<div style="font-size:11px;color:var(--muted);margin-top:2px">امضای راننده: ' + esc(t.driver) + '</div>' : '') + '</div>' : '') +
        '<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px"><button class="btn btn-outline btn-sm" onclick="printLoadingReceipt(\'' + escJ(wb.id) + '\',\'' + escJ(t.id) + '\')">🖨️ چاپ برگه</button><button class="btn btn-outline btn-sm" onclick="pdfLoadingReceipt(\'' + escJ(wb.id) + '\',\'' + escJ(t.id) + '\')">PDF و ارسال</button><button class="btn btn-outline btn-sm" onclick="deleteTrip_(\'' + escJ(wb.id) + '\',\'' + escJ(t.id) + '\')">حذف</button></div></div>').join('') : '<div style="font-size:12px;color:var(--muted);margin-top:6px">هنوز بارگیری ثبت نشده است.</div>') +
      '</div>';
  };

  // ---- حواله‌ی جدید بدون فیلد راننده ----
  function hideDriverFields() {
    ['wbDriverName', 'wbDriverPhone', 'wbDriver'].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      const wrap = el.closest('label') || el;
      const prev = wrap.previousElementSibling;
      if (prev && prev.tagName === 'LABEL') prev.style.display = 'none';
      wrap.style.display = 'none';
    });
  }
  document.addEventListener('DOMContentLoaded', () => { hideDriverFields(); });
})();

/* --- addon block --- */
/* ===== v2.8: مرحله‌های ۲ تا ۴ — دفترچه‌ی رانندگان با فیلتر، ورودی با پالت/وزن/ارزش و ویرایش، رسیدها با آرشیو ماهانه، نقشه‌ی تمام‌صفحه ===== */
(function () {
  const escJ = escJsAttrGlobal; // امن‌سازی مقدار درون on*="..." این بلوک
  const $ = id => document.getElementById(id);
  const VEH = [{ k: 'وانت بار', i: '🛻' }, { k: 'نیسان', i: '🚐' }, { k: 'تک محور', i: '🚚' }, { k: 'دو محور', i: '🚛' }, { k: 'تریلی', i: '🚚' }, { k: 'نیمه‌تریلی', i: '🚛' }];
  const vIcon = n => (VEH.find(v => v.k === n) || { i: '🚚' }).i;
  const vOpts = (sel, all) => (all ? '<option value="">همه</option>' : '<option value="">نوع ماشین</option>') + VEH.map(v => '<option value="' + v.k + '"' + (sel === v.k ? ' selected' : '') + '>' + v.i + ' ' + v.k + '</option>').join('');
  const cityOpts = (sel, all) => (all ? '<option value="">همه شهرها</option>' : '<option value="">شهر</option>') + uniqCities_().map(c => '<option value="' + esc(c) + '"' + (sel === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  function uniqCities_() { const s = new Set(); (state.drivers || []).forEach(d => d.city && s.add(d.city)); (state.waybills || []).forEach(w => w.city && s.add(w.city)); return Array.from(s).sort((a, b) => a.localeCompare(b, 'fa')); }
  function drivers_() { return state.drivers || (state.drivers = []); }

  /* ---------- ۲) دفترچه‌ی رانندگان با فیلتر شهر و نوع ماشین ---------- */
  function renderDriverRegistry() {
    const box = $('drvRegBox'); if (!box) return;
    const q = ($('drvQ') ? $('drvQ').value : '').trim().toLowerCase();
    const fc = $('drvCity') ? $('drvCity').value : '', fv = $('drvVt') ? $('drvVt').value : '';
    const list = drivers_().filter(d => (!fc || d.city === fc) && (!fv || d.vt === fv) && (!q || [d.name, d.phone, d.plate, d.city].join(' ').toLowerCase().includes(q)));
    box.innerHTML = '<div class="row"><input id="drvQ" placeholder="جستجوی راننده، تلفن یا پلاک" value="' + esc(q) + '"></div>' +
      '<div class="row" style="margin-top:6px"><select id="drvCity">' + cityOpts(fc, true) + '</select><select id="drvVt">' + vOpts(fv, true) + '</select></div>' +
      '<div style="font-size:12px;color:var(--muted);margin:6px 0">' + faNum(list.length, 0) + ' راننده' + (fc || fv ? ' (با فیلتر)' : '') + '</div>' +
      (list.length ? list.map(d => '<div style="display:flex;gap:6px;align-items:center;padding:8px;margin-bottom:6px;background:var(--card);border-radius:10px;border:1px solid var(--surface)"><div style="flex:1"><b>' + esc(d.name) + '</b> <span style="color:var(--muted);font-size:12px">' + esc(d.phone || '') + '</span><div style="font-size:12px">' + vIcon(d.vt) + ' ' + esc(d.vt || '—') + ' · پلاک ' + esc(d.plate || '—') + ' · ' + esc(d.city || '—') + '</div></div><button class="btn btn-outline btn-sm" onclick="drvEdit(\'' + escJ(d.id) + '\')">ویرایش</button><button class="btn btn-outline btn-sm" onclick="drvDelete(\'' + escJ(d.id) + '\')">حذف</button></div>').join('') : '<div class="empty">راننده‌ای با این فیلتر پیدا نشد</div>');
    ['drvQ', 'drvCity', 'drvVt'].forEach(id => { const el = $(id); if (el) el.addEventListener('input', renderDriverRegistry); });
  }
  function drvForm(d) {
    d = d || {};
    return '<div style="font-weight:700;margin-bottom:6px">' + (d.id ? 'ویرایش راننده' : 'راننده جدید') + '</div>' +
      '<input id="dfName" placeholder="نام کامل راننده" value="' + esc(d.name || '') + '">' +
      '<div class="row" style="margin-top:6px"><input id="dfPhone" placeholder="تلفن" value="' + esc(d.phone || '') + '"><input id="dfCity" placeholder="شهر" list="dfCityList" value="' + esc(d.city || '') + '"></div>' +
      '<datalist id="dfCityList">' + uniqCities_().map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' +
      '<div class="row" style="margin-top:6px"><select id="dfVt">' + vOpts(d.vt, false) + '</select><input id="dfPlate" placeholder="پلاک" value="' + esc(d.plate || '') + '"></div>';
  }
  window.drvNew = function () { openModal_(drvForm({}), 'ثبت راننده', (ov) => { const d = readDrvForm_(); if (!d) return; drivers_().push(Object.assign({ id: uid() }, d)); saveState(); renderAll(); renderDriverRegistry(); toast('راننده ثبت شد'); return true; }); };
  window.drvEdit = function (id) { const d = drivers_().find(x => x.id === id); if (!d) return; openModal_(drvForm(d), 'ذخیره', () => { const v = readDrvForm_(); if (!v) return; Object.assign(d, v); saveState(); renderAll(); renderDriverRegistry(); toast('ذخیره شد'); return true; }); };
  window.drvDelete = function (id) { if (!confirm('این راننده از دفترچه حذف شود؟ (بارگیری‌های قبلی دست‌نخورده می‌مانند)')) return; state.drivers = drivers_().filter(d => d.id !== id); saveState(); renderAll(); renderDriverRegistry(); toast('حذف شد'); };
  function readDrvForm_() {
    const name = ($('dfName').value || '').trim(); if (!name) { toast('نام راننده را بنویسید'); return null; }
    return { name: name, phone: ($('dfPhone').value || '').trim(), city: ($('dfCity').value || '').trim(), vt: $('dfVt').value, plate: ($('dfPlate').value || '').trim() };
  }
  function openModal_(html, okLabel, onOk) {
    const ov = document.createElement('div');
    ov.style.cssText='position:fixed;inset:0;background:color-mix(in srgb, var(--black-gloss) 45%, transparent);z-index:100006;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:var(--ds-sheet,var(--surface));border-radius:18px 18px 0 0;backdrop-filter:none;-webkit-backdrop-filter:none;padding:16px;width:100%;max-width:560px;max-height:92vh;overflow:auto;direction:rtl">' + html + '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" id="mOk" style="flex:1">' + okLabel + '</button><button class="btn btn-outline" id="mNo" style="flex:1">انصراف</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#mNo').onclick = () => ov.remove();
    ov.querySelector('#mOk').onclick = () => { if (onOk(ov) !== false) ov.remove(); };
    return ov;
  }
  function addRegistryCard_() {
    const sec = $('more-book'); if (!sec || $('drvRegCard')) return;
    const c = document.createElement('div'); c.className = 'card'; c.id = 'drvRegCard';
    c.innerHTML = '<h3>🚚 رانندگان (فیلتر شهر و نوع ماشین)</h3><div id="drvRegBox"></div><button class="btn btn-primary btn-block" style="margin-top:8px" onclick="drvNew()">+ ثبت راننده جدید</button>';
    sec.insertBefore(c, sec.firstChild);
    renderDriverRegistry();
  }

  /* فرم بارگیری: انتخاب راننده‌ی ثبت‌شده یا ثبت راننده‌ی جدید از همان فرم */
  window.openTripModal = function (wbId) {
    const wb = state.waybills.find(w => w.id === wbId); if (!wb) return;
    const lines = (wb.items || []).map((l, idx) => ({ l, idx, rem: tripRemaining_(wb, idx) })).filter(x => x.rem > 0);
    if (!lines.length) { toast('همه کالاهای این حواله بارگیری شده‌اند'); return; }
    const __viewOv = (function () { const kids = document.body.children; for (let i = kids.length - 1; i >= 0; i--) { const el = kids[i]; if (el.tagName === 'DIV' && el.style && el.style.position === 'fixed' && (el.style.zIndex === '100003' || el.style.zIndex === '100005')) return el; } return null; })();
    const viewOv = __viewOv;
    const dOpts = '<option value="">— انتخاب راننده —</option>' + drivers_().map(d => '<option value="' + d.id + '">' + esc(d.name) + ' · ' + esc(d.plate || '') + ' · ' + esc(d.city || '') + '</option>').join('') + '<option value="__new">+ راننده جدید</option>';
    const ov = openModal_('<div style="font-weight:700;color:var(--brand-ink);font-size:16px">بارگیری ماشین — حواله ' + esc(wb.no) + '</div>' +
      '<select id="tpPick" style="margin-top:8px">' + dOpts + '</select>' +
      '<div id="tpNewBox" style="display:none;margin-top:8px;padding:8px;border:1px dashed var(--surface-2);border-radius:10px">' + drvForm({}) + '<label style="font-size:12px;display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="tpSaveDrv" checked style="width:auto"> در دفترچه هم ذخیره شود</label></div>' +
      '<div id="tpInfo" style="font-size:12px;color:var(--muted);margin-top:6px"></div>' +
      '<input id="tpReceiver" placeholder="نام تحویل‌گیرنده (اختیاری)" style="width:100%;margin-top:8px">' +
      '<div style="margin-top:8px;font-size:12px;color:var(--muted)">تعداد بارگیری این ماشین را برای هر کالا بنویسید:</div>' +
      lines.map(x => '<div class="tp-line" data-li="' + x.idx + '" style="padding:7px 0;border-bottom:1px solid var(--surface)"><div style="display:flex;gap:6px;align-items:center"><div style="flex:1;font-size:13px">' + esc(((state.items || []).find(i => i.id === x.l.itemId) || {}).name || x.l.name || '') + '<div class="muted">باقی‌مانده: ' + faNum(x.rem, 0) + ' کارتن</div></div><input class="tp-qty" type="number" min="0" max="' + x.rem + '" step="1" value="0" style="width:90px"></div><label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-top:4px"><input class="tp-check" type="checkbox" style="width:auto"> این ردیف را با حواله تطبیق کردم</label><input class="tp-reason" placeholder="دلیل مانده/بارگیری کمتر (الزامی در صورت ناقص بودن)" style="width:100%;margin-top:3px;font-size:11px"></div>').join(''), 'امضا و ثبت بارگیری', (ovx) => {
      const rows = Array.from(ovx.querySelectorAll('.tp-line'));
      if (rows.some(row => (Number(row.querySelector('.tp-qty').value) || 0) > 0 && !row.querySelector('.tp-check').checked)) { toast('ردیف‌هایی که بار می‌شوند را تیک تأیید بزنید'); return false; }
      const picks = []; let bad = false; let badInteger = false; let missingReason = false; const partial = [];
      rows.forEach(row => {
        const idx = Number(row.dataset.li), raw = Number(row.querySelector('.tp-qty').value);
        if (!Number.isFinite(raw) || raw < 0) { badInteger = true; return; }
        const item = (state.items || []).find(i => i.id === wb.items[idx].itemId) || {};
        const unit = (row.querySelector('.tp-unit') || {}).value || 'carton';
        const n = unitToCartons_(item, raw, unit);
        const remain = tripRemaining_(wb, idx);
        if (n > remain + 0.0005) { bad = true; return; }
        const reason = (row.querySelector('.tp-reason').value || '').trim();
        if (n > 0 && n + 0.0005 < remain) {
          partial.push((item.name || item.code || 'کالا') + ': ' + n + ' از ' + remain + ' کارتن — ' + reason);
          if (!reason) missingReason = true;
        }
        picks.push({ idx: idx, n: n, before: remain, after: remain - n, reason: reason });
      });
      if (badInteger) { toast('تعداد هر ردیف باید عدد معتبر و غیرمنفی باشد'); return false; }
      if (bad) { toast('تعداد بیشتر از باقی‌مانده است'); return false; }
      if (missingReason) { toast('برای هر ردیف ناقص، دلیل مانده را وارد کنید'); return false; }
      if (!picks.some(p => p.n > 0)) { toast('تعداد بارگیری این ماشین را وارد کنید'); return false; }
      if (partial.length && !confirm('این موارد در این خودرو کامل بارگیری نمی‌شوند:\n\n' + partial.join('\n') + '\n\nبارگیری مرحله‌ای با ثبت مانده ادامه یابد؟')) return false;
      let d; const sel = ovx.querySelector('#tpPick').value;
      if (sel === '__new' || !sel) { d = readDrvForm_(); if (!d) return false; if (ovx.querySelector('#tpSaveDrv').checked) drivers_().push(Object.assign({ id: uid() }, d)); }
      else { d = drivers_().find(x => x.id === sel); if (!d) { toast('راننده را انتخاب کنید'); return false; } }
      const probe = { plate: d.plate, driver: d.name, date: todayISO(), time: nowTime() };
      if ((wb.trips || []).some(t => t.plate && t.plate === probe.plate && t.driver === probe.driver && t.date === probe.date && t.time === probe.time)) { toast('این بارگیری همین الان ثبت شده است'); return false; }
      const receiverName = String(((ovx.querySelector('#tpReceiver') || {}).value || '') || (window.__recvName || '') || '').trim();
      const trip = { id: uid(), at: new Date().toISOString(), date: probe.date, time: probe.time, driver: d.name, phone: d.phone, city: d.city, vt: d.vt, plate: d.plate, vehicle: d.plate, receiver: '', lines: picks.map(p => ({ idx: p.idx, cartons: p.n, itemId: wb.items[p.idx].itemId, checked: true, remainingBefore: p.before, remainingAfter: p.after, reason: p.reason })), sig: '' };
      ovx.remove();
      openSigPad_(sig => {
        // نام تحویل‌گیرنده واقعاً روی خود بارگیری ذخیره می‌شود؛ مقدار از فیلد
        // tpReceiver پیش از بسته‌شدن فرم خوانده شده (receiverName) و __recvName
        // فقط fallback مسیرهای قدیمی است. ارجاع مستقیم به receiver حذف شد چون
        // چنین متغیری در این محدوده وجود ندارد و ReferenceError می‌داد.
        trip.sig = sig;
        const recvName = String(receiverName || (window.__recvName || '') || '').trim();
        trip.receiver = recvName;
        window.__recvName = '';
        wb.trips = wb.trips || [];
        picks.forEach(p => { wb.items[p.idx].loaded = (Number(wb.items[p.idx].loaded) || 0) + p.n; });
        wb.trips.push(trip); saveState(); renderAll(); toast('بارگیری ثبت شد؛ خوشه خو 🚚');
        if (viewOv && viewOv.parentNode) viewOv.remove(); openWaybillView(wb.id);
      });
      return false;
    });
    const pick = ov.querySelector('#tpPick');
    pick.addEventListener('change', () => {
      const v = pick.value; ov.querySelector('#tpNewBox').style.display = v === '__new' ? 'block' : 'none';
      const d = drivers_().find(x => x.id === v); ov.querySelector('#tpInfo').textContent = d ? ('ماشین: ' + vIcon(d.vt) + ' ' + (d.vt || '—') + ' · پلاک ' + (d.plate || '—') + ' · شهر ' + (d.city || '—')) : '';
    });
  };

  /* ---------- ۳) حواله‌ی ورودی: پالت، وزن، ارزش و قیمت + ویرایش همان رسید ---------- */
  function addIncomingFields_() {
    const notes = $('inNotes'); if (!notes || $('inExtra')) return;
    const wrap = document.createElement('div'); wrap.id = 'inExtra';
    wrap.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0';
    wrap.innerHTML = '<div><label>تعداد پالت</label><input id="inPallets" type="number" min="0" step="1" placeholder="۰"></div>' +
      '<div><label>وزن کل (کیلوگرم)</label><input id="inWeight" type="number" min="0" step="0.1" placeholder="۰"></div>' +
      '<div><label>قیمت هر متر مربع (تومان)</label><input id="inPrice" type="number" min="0" step="1000" placeholder="۰"></div>' +
      '<div><label>ارزش کل خرید (تومان)</label><input id="inValue" type="number" min="0" step="1000" placeholder="محاسبه خودکار اگر خالی باشد"></div>';
    notes.parentElement.insertBefore(wrap, notes);
  }
  let editingIncId = null;
  function fillIncomingForm_(rec) {
    $('inNo').value = rec.no || ''; $('inDate').value = rec.date || todayISO(); $('inSupplier').value = rec.supplier || ''; $('inNotes').value = rec.notes || ''; $('inDriver').value = rec.driver || '';
    $('inPallets').value = rec.pallets || ''; $('inWeight').value = rec.weight || ''; $('inPrice').value = rec.price || ''; $('inValue').value = rec.value || '';
    $('inItems').innerHTML = ''; (rec.items || []).forEach(l => { addIncomingItemRow(); const row = $('inItems').lastElementChild; const sel = row.querySelector('.in-item-select'); if (sel) sel.value = l.itemId; row.querySelector('.in-cartons').value = l.cartons; const g = row.querySelector('.in-grade'); if (g) g.value = l.grade || ''; });
  }
  window.incEdit = function (id) {
    const rec = (state.incomings || []).find(r => r.id === id); if (!rec) return;
    editingIncId = id;
    // فرم رسید ورودی در تب اختصاصی «حواله ورودی» است
    switchTab('incoming');
    try { fillIncomingForm_(rec); } catch (e) {}
    try {
      const panel = $('inItems') && $('inItems').closest('.card, section, details');
      if (panel) { panel.style.display = ''; panel.open = true; }
      const inNo = $('inNo');
      if (inNo) {
        const sec = inNo.closest('.card, section');
        if (sec) sec.style.display = '';
      }
    } catch (e) {}
    try { renderEditIncBanner_(rec); } catch (e) {}
    toast('ویرایش رسید #' + (rec.no || '') + ' — بعد از تغییر دوباره «ثبت» را بزنید');
  };

  // بنر «در حال ویرایش» با دکمه‌ی لغو؛ بدون آن کاربر نمی‌دانست فرم در حالت ویرایش است
  function renderEditIncBanner_(rec) {
    const host = $('inItems') ? $('inItems').parentElement : $('tab-inventory');
    if (!host) return;
    let bar = $('incEditBanner');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'incEditBanner';
      bar.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;background:var(--warn-bg);border:1px solid var(--gold-soft);color:var(--accent);border-radius:10px;padding:8px;margin:6px 0;font-size:12px';
      host.insertBefore(bar, host.firstChild);
    }
    bar.textContent = '';
    const txt = document.createElement('span');
    txt.textContent = '✏️ در حال ویرایش رسید ' + (rec && rec.no ? '#' + rec.no : '') + ' — پس از تغییر «ثبت» را بزنید.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline btn-sm';
    btn.textContent = 'لغو ویرایش';
    btn.onclick = () => { if (typeof window.cancelIncEdit === 'function') window.cancelIncEdit(); };
    bar.appendChild(txt);
    bar.appendChild(btn);
    bar.style.display = 'flex';
  }
  function removeEditIncBanner_() {
    const bar = $('incEditBanner');
    if (bar) bar.style.display = 'none';
  }
  // لغو ویرایش: فرم به حالت «ثبت رسید تازه» برمی‌گردد و بنر پاک می‌شود
  window.cancelIncEdit = function () {
    editingIncId = null;
    removeEditIncBanner_();
    try {
      if ($('inNo')) $('inNo').value = '';
      if ($('inSupplier')) $('inSupplier').value = '';
      if ($('inNotes')) $('inNotes').value = '';
      if ($('inItems')) $('inItems').innerHTML = '';
      if (typeof addIncomingItemRow === 'function') addIncomingItemRow();
    } catch (e) {}
    toast('ویرایش رسید لغو شد');
  };
  const __saveIncOrig = window.saveIncoming;
  window.saveIncoming = function () {
    const extra = { pallets: Number($('inPallets')?.value) || 0, weight: Number($('inWeight')?.value) || 0, price: Number($('inPrice')?.value) || 0, value: Number($('inValue')?.value) || 0 };
    if (editingIncId) {
      const old = (state.incomings || []).find(r => r.id === editingIncId);
      if (!old) { editingIncId = null; return __saveIncOrig(); }
      const snap = JSON.parse(JSON.stringify({ items: state.items, incomings: state.incomings || [] }));
      // کسر واقعی (نه بریدن به صفر): اختلاف باید آشکار شود، نه پنهان
      (old.items || []).forEach(l => { const it = (state.items || []).find(x => x.id === l.itemId); if (it) it.stockM2 = +((Number(it.stockM2) || 0) - (Number(l.m2) || 0)).toFixed(4); });
      state.incomings = state.incomings.filter(r => r.id !== editingIncId);
      const before = state.incomings.length, createdAt = old.createdAt;
      let ok;
      try { ok = __saveIncOrig(); } catch (e) { ok = undefined; }
      if ((state.incomings || []).length === before) {
        state.items = snap.items; state.incomings = snap.incomings;
        toast('ثبت ویرایش ناموفق؛ رسید قبلی حفظ شد');
        return ok;
      }
      // اگر ویرایش موجودی را منفی کرده باشد، کل تغییر برگشت داده می‌شود
      const negs = (state.items || []).filter(i => (Number(i.stockM2) || 0) < -0.001);
      if (negs.length) {
        state.items = snap.items; state.incomings = snap.incomings;
        saveState(); renderAll();
        if (typeof incomingBlockMessage_ === 'function') {
          toast(incomingBlockMessage_(negs.map(i => ({ item: i, after: Number(i.stockM2) || 0 }))));
        } else {
          toast('موجودی کافی نیست؛ تغییر اعمال نشد');
        }
        return ok; // editingIncId دست‌نخورده می‌ماند تا کاربر مقدار درست را وارد کند
      }
      const rec = state.incomings[0];
      rec.id = old.id; rec.createdAt = createdAt; Object.assign(rec, extra);
      editingIncId = null; removeEditIncBanner_(); saveState(); renderAll(); toast('رسید ورودی ویرایش شد (بدون تکرار)');
      return ok;
    }
    const ok = __saveIncOrig();
    const rec = state.incomings && state.incomings[0];
    if (rec && rec.id) Object.assign(rec, extra);
    saveState(); return ok;
  };
  function incomingRowsHtml_() {
    return (state.incomings || []).filter(r => !r.archived).slice(0, 40).map(r => {
      const c = (r.items || []).reduce((s, i) => s + (i.cartons || 0), 0), m = (r.items || []).reduce((s, i) => s + (i.m2 || 0), 0);
      return '<div style="padding:8px;background:var(--success-bg);border-radius:10px;margin-bottom:6px;border:1px solid var(--success);font-size:12px;color: var(--text)"><b>#' + esc(r.no) + '</b> · ' + faDate(r.date) + (r.supplier ? ' · ' + esc(r.supplier) : '') + '<div>کارتن ' + faNum(c, 0) + ' · متراژ ' + faNum(m, 2) + (r.pallets ? ' · پالت ' + faNum(r.pallets, 0) : '') + (r.weight ? ' · وزن ' + faNum(r.weight, 0) + ' کیلو' : '') + (r.value ? ' · ارزش ' + faNum(r.value, 0) + ' ت' : '') + '</div><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-top:4px"><button class="btn btn-outline btn-sm" onclick="incView(\'' + escJ(r.id) + '\')">مشاهده/چاپ</button><button class="btn btn-outline btn-sm" onclick="incEdit(\'' + escJ(r.id) + '\')">ویرایش</button><button class="btn btn-outline btn-sm" onclick="archiveIncoming(\'' + escJ(r.id) + '\')">📁 به آرشیو</button><button class="btn btn-danger btn-sm" onclick="deleteIncoming(\'' + escJ(r.id) + '\')">حذف</button></div></div>';
    }).join('');
  }
  window.incView = function (id) { const r = (state.incomings || []).find(x => x.id === id); if (r) printIncoming(r); };

  /* ---------- ۴) رسیدها: دو تب خروجی/ورودی + آرشیو ماهانه (پوشه‌ی هر ماه) ---------- */
  let recView = 'out';
  const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  function recEntries_() {
    const q = ($('recSearch') ? $('recSearch').value : '').trim().toLowerCase();
    const arr = recView === 'out'
      ? (state.waybills || []).filter(w => w.kind !== 'return' && w.archived).map(w => ({ id: w.id, date: w.date, no: w.no, who: w.customer || '', sub: w.kind === 'breakage' ? 'شکستگی' : 'خروجی', kind: 'out' }))
      : (state.incomings || []).filter(r => r.archived).map(r => ({ id: r.id, date: r.date, no: r.no, who: r.supplier || '', sub: 'ورودی', kind: 'in' }));
    return arr.filter(e => !q || [e.no, e.who, e.date].join(' ').toLowerCase().includes(q));
  }
  function renderArchive() {
    const box = $('recArchive'); if (!box) return;
    // نود جستجو حفظ می‌شود؛ اگر هر بار innerHTML بازنویسی شود، فوکوس و
    // مکان‌نما هنگام تایپ می‌پرد و کاربر عملاً نمی‌تواند جستجو کند.
    const prevSearch = $('recSearch');
    const prevValue = prevSearch ? prevSearch.value : '';
    const hadFocus = !!(prevSearch && document.activeElement === prevSearch);
    const caret = hadFocus && typeof prevSearch.selectionStart === 'number' ? prevSearch.selectionStart : null;
    if (prevSearch) prevSearch.remove();
    const list = recEntries_(); const groups = {};
    list.forEach(e => { const k = jalaliYM(e.date); const key = k.y + '-' + String(k.m).padStart(2, '0'); (groups[key] = groups[key] || { y: k.y, m: k.m, items: [] }).items.push(e); });
    const keys = Object.keys(groups).sort().reverse();
    const tabs = '<div class="row" style="margin-bottom:8px"><button class="btn ' + (recView === 'out' ? 'btn-primary' : 'btn-outline') + '" onclick="recSwitch(\'out\')">📦 خروجی</button><button class="btn ' + (recView === 'in' ? 'btn-primary' : 'btn-outline') + '" onclick="recSwitch(\'in\')">📥 ورودی</button></div>' +
      '<input id="recSearch" placeholder="جستجوی شماره، مشتری یا شرکت" value="' + esc(prevValue) + '" style="margin-bottom:8px">';
    box.innerHTML = tabs + (keys.length ? keys.map((k, i) => {
      const g = groups[k];
      return '<details' + (i === 0 ? ' open' : '') + ' style="background:var(--card);border:1px solid var(--surface);border-radius:12px;margin-bottom:8px;padding:8px"><summary style="cursor:pointer;font-weight:700;color:var(--brand-ink)">📁 ' + MONTHS[g.m - 1] + ' ' + faNum(g.y, 0) + ' <span style="font-weight:400;color:var(--muted);font-size:12px">(' + faNum(g.items.length, 0) + ' رسید)</span></summary>' +
        g.items.map(e => '<div style="display:flex;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--warn-bg);font-size:13px"><div style="flex:1"><b>#' + esc(e.no) + '</b> · ' + esc(e.who) + '<div style="font-size:11px;color:var(--muted)">' + faDate(e.date) + ' · ' + e.sub + '</div></div><button class="btn btn-outline btn-sm" onclick="recOpen(\'' + escJ(e.kind) + '\',\'' + escJ(e.id) + '\')">باز کردن</button></div>').join('') + '</details>';
    }).join('') : '<div class="empty">رسیدی پیدا نشد</div>');
    const s = $('recSearch');
    if (s) {
      s.addEventListener('input', renderArchive);
      if (hadFocus) {
        try {
          s.focus({ preventScroll: true });
          if (caret != null) s.setSelectionRange(caret, caret);
        } catch (e) { try { s.focus(); } catch (e2) {} }
      }
    }
  }
  window.recSwitch = function (v) { recView = v; renderArchive(); };
  window.recOpen = function (kind, id) { if (kind === 'out') openWaybillView(id); else incView(id); };
  function mountArchive_() {
    const tab = $('tab-waybills'); if (!tab || $('recArchive')) return;
    const box = document.createElement('div'); box.id = 'recArchive'; box.style.marginBottom = '10px';
    tab.appendChild(box);
    const incL = $('incomingsList'); if (incL) incL.style.display = '';
    const inc = document.createElement('div'); inc.id = 'incEditList'; tab.appendChild(inc);
    renderArchive();
  }

  /* ---------- ۴) نقشه‌ی تمام‌صفحه ---------- */
  window.whFullToggle = function () {
    const on = !document.body.classList.contains('whFullMode');
    const H = window.whMapHelpers_;
    if (on) {
      try {
        if (H) {
          const cur = H.pref().orient;
          window.__whPrevOrient_ = cur === 'v' ? null : cur;
          if (cur !== 'v') { H.setPref({ orient: 'v' }); H.render(); }
        }
      } catch (e) {}
    } else if (window.__whPrevOrient_) {
      try { if (H) { H.setPref({ orient: window.__whPrevOrient_ }); H.render(); } } catch (e) {}
      window.__whPrevOrient_ = null;
    }
    document.body.classList.toggle('whFullMode', on);
    const bar = $('whFullBar'); if (bar) bar.style.display = on ? 'flex' : 'none';
    const host = document.getElementById('whMapBox');
    if (on) { if (document.documentElement.requestFullscreen) { try { document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} } }
    else if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen().catch(() => {}); } catch (e) {} }
    if (host) host.scrollIntoView && host.scrollIntoView({ block: 'start' });
  };
  function mountFull_() {
    const sec = $('more-whmap'); if (!sec || $('whFullBtn')) return;
    try { const kids = sec.querySelectorAll('.card > div'); for (let i = 0; i < kids.length; i++) { const kd = kids[i]; if (kd.id !== 'whPanel' && kd.id !== 'whMapBox' && kd.id !== 'whUnplaced' && kd.querySelector('input,button,select')) kd.classList.add('wh-keep'); } } catch (e) {}
    const b = document.createElement('button'); b.id = 'whFullBtn'; b.className = 'btn btn-primary btn-block'; b.style.marginTop = '8px'; b.textContent = '⛶ نمایش تمام‌صفحه نقشه';
    b.onclick = window.whFullToggle; sec.querySelector('.card').appendChild(b);
    const bar = document.createElement('div'); bar.id = 'whFullBar';
    bar.style.cssText='display:none;position:fixed;top:0;left:0;right:0;z-index:100020;background:var(--accent-bright);color:var(--surface);padding:8px 12px;justify-content:space-between;align-items:center';
    bar.innerHTML = '<b>نقشه انبار</b><button class="btn btn-outline btn-sm" style="background:var(--card)" onclick="whFullToggle()">خروج از تمام‌صفحه ✕</button>';
    document.body.appendChild(bar);
    const st = document.createElement('style');
    st.textContent = 'body.whFullMode header,body.whFullMode nav,body.whFullMode .bottom-nav,body.whFullMode #cloudPanel,body.whFullMode .tabs,body.whFullMode #toast-wrap{display:none!important}' +
      'body.whFullMode #tab-more{display:block!important}' +
      'body.whFullMode #more-whmap{display:block!important;position:fixed;inset:0;z-index:100015;background:var(--surface);overflow:auto;padding:52px 6px 10px}' +
      'body.whFullMode #more-whmap .card{box-shadow:none;border:0}' +
      'body.whFullMode #more-whmap .card > h3,body.whFullMode #more-whmap .card > div:not(#whMapBox):not(#whPanel):not(.wh-keep){display:none}' +
      'body.whFullMode #whMapBox{display:block}' +
      'body.whFullMode #whMapBox .wh-viewport{max-height:calc(100vh - 170px)}' +
      'body.whFullMode #whMapBox svg{width:100%!important;height:auto!important;display:block;margin:0 auto}' +
      'body.whFullMode #whMapBox{scroll-margin-top:64px}' +
      'body.whFullMode #whFullBtn{display:none!important}' +
      'body.whFullMode #whPanel{display:block!important;position:fixed;left:8px;right:8px;bottom:8px;z-index:100016;background:var(--surface);color:var(--accent);border:1px solid var(--surface-2);border-radius:12px;padding:10px;margin:0;max-height:36vh;overflow:auto;box-shadow:0 -6px 20px color-mix(in srgb, var(--black-gloss) 18%, transparent)}' +
      'body.whFullMode #whUnplaced{display:none!important}';
    document.head.appendChild(st);
  }

  window.renderDriverRegistry = renderDriverRegistry; window.renderArchive = renderArchive;
  document.addEventListener('DOMContentLoaded', () => {
    addRegistryCard_(); addIncomingFields_(); mountArchive_(); mountFull_();
    const oldLoad = window.renderAll;
    window.renderAll = function () { oldLoad(); try { renderDriverRegistry(); if ($('recArchive')) renderArchive(); } catch (e) {} };
    const tabs = document.querySelectorAll('[onclick*="switchTab"]');
    tabs.forEach(t => t.addEventListener('click', () => setTimeout(() => { mountArchive_(); addIncomingFields_(); }, 0)));
  });
  // نمایش رسیدهای ورودی قابل ویرایش در تب رسیدها
  const __renderIncOrig = window.renderIncomings;
  window.renderIncomings = function () { try { __renderIncOrig(); } catch (e) {} const box = $('incEditList'); if (box) box.innerHTML = '<h4 style="margin:8px 0;font-size:13px;color:var(--brand-ink)">رسیدهای ورودی (مشاهده و ویرایش)</h4>' + (incomingRowsHtml_() || '<div class="empty">رسید ورودی نیست</div>'); };
})();

/* --- addon block --- */
/* ===== v2.9: حذف کامل حواله (از نمایش حواله و از آرشیو)، متراژ به موجودی برمی‌گردد ===== */
(function () {
  // حذف کامل حواله: خودِ همین تابع پشت قفل رمز است، پس deleteWaybill را بدون
  // پرسش دوباره صدا می‌زند (قبلاً کاربر برای یک حذف دو بار رمز می‌داد).
  function removeWaybillCompletely(id, after) {
    if (!(state.waybills || []).some(w => w.id === id)) return false;
    if (typeof window.deleteWaybill !== 'function') { toast('مسیر امن حذف حواله در دسترس نیست'); return false; }
    const doDelete = () => window.deleteWaybill(id);
    if (typeof window.__withoutPinPrompt === 'function') window.__withoutPinPrompt('deleteWaybill', doDelete);
    else doDelete();
    const removed = !(state.waybills || []).some(w => w.id === id);
    if (removed && after) after();
    return removed;
  }
  // بررسی ارزان پیش از پرسیدن رمز: حذف چیزی که وجود ندارد نباید جعبه‌ی رمز باز کند
  removeWaybillCompletely.__pinPrecheck = function (id) {
    return (state.waybills || []).some(w => w.id === id);
  };

  window.removeWaybillCompletely = removeWaybillCompletely;

  // در نمایش حواله (هم از بایگانی هم از فهرست) دکمه‌ی حذف کامل
  const __open = window.openWaybillView;
  window.openWaybillView = function (id) {
    __open(id);
    let ov = null; { const kids = document.body.children; for (let i = kids.length - 1; i >= 0; i--) { const el = kids[i]; if (el.tagName === 'DIV' && el.style && el.style.position === 'fixed' && el.style.zIndex === '100003' && el.querySelector('#wvClose')) { ov = el; break; } } } if (!ov || ov.querySelector('#wvDelete')) return;
    const close = ov.querySelector('#wvClose'); if (!close) return;
    const del = document.createElement('button'); del.id = 'wvDelete'; del.className = 'btn btn-outline'; del.style.cssText='flex:1;color:var(--danger-ink);border-color:var(--danger)'; del.textContent = '🗑️ حذف حواله';
    del.onclick = () => removeWaybillCompletely(id, () => ov.remove());
    close.parentElement.insertBefore(del, close);
  };

  // در بایگانی: کنار هر حواله‌ی خروجی، دکمه‌ی حذف
  function decorateArchive() {
    document.querySelectorAll('#recArchive button').forEach(b => {
      const oc = b.getAttribute('onclick') || '';
      const m = oc.match(/recOpen\('out','([^']+)'\)/);
      if (!m || b.nextElementSibling && b.nextElementSibling.dataset && b.nextElementSibling.dataset.del) return;
      const d = document.createElement('button'); d.className = 'btn btn-outline btn-sm'; d.dataset.del = '1'; d.style.cssText='color:var(--danger-ink);border-color:var(--danger);margin-right:4px'; d.textContent = 'حذف';
      d.onclick = () => removeWaybillCompletely(m[1], () => { if (window.renderArchive) window.renderArchive(); });
      b.parentElement.insertBefore(d, b.nextSibling);
    });
  }
  document.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('recArchive'); if (!box) return;
    new MutationObserver(decorateArchive).observe(box, { childList: true, subtree: true });
    decorateArchive();
  });
})();

/* --- addon block --- */
/* ===== v3.0: حواله‌ی خروجی مثل قبل (فهرست کامل با ویرایش/ارسال/امضا) + انتقال دستی به آرشیو ===== */
(function () {
  const $ = id => document.getElementById(id);
  window.archiveWaybill = function (id) {
    const wb = (state.waybills || []).find(w => w.id === id); if (!wb) return;
    wb.archived = true; saveState(); renderAll(); toast('حواله به آرشیو منتقل شد');
  };
  window.restoreWaybill = function (id) {
    const wb = (state.waybills || []).find(w => w.id === id); if (!wb) return;
    wb.archived = false; saveState(); renderAll(); toast('حواله به فهرست برگشت');
  };
  // فهرست خروجی فقط حواله‌های غیرآرشیوی را نشان بدهد؛ بقیه‌ی منطق همان قبلی است
  const __rw = window.renderWaybills;
  window.renderWaybills = function () {
    const all = state.waybills;
    state.waybills = all.filter(w => !w.archived);
    try { __rw(); } finally { state.waybills = all; }
    const box = $('waybillsList'); if (!box) return;
    box.querySelectorAll('button').forEach(b => {
      const oc = b.getAttribute('onclick') || '';
      const m = oc.match(/deleteWaybill\('([^']+)'\)/);
      if (!m || b.previousElementSibling && b.previousElementSibling.dataset && b.previousElementSibling.dataset.arch) return;
      const a = document.createElement('button'); a.className = 'btn btn-outline btn-sm'; a.dataset.arch = '1'; a.textContent = '📁 به آرشیو';
      a.onclick = () => archiveWaybill(m[1]);
      b.parentElement.insertBefore(a, b);
    });
  };
  // آرشیو: فقط حواله‌های منتقل‌شده را نشان بدهد (منبع داده در متن نسخه‌ی ۲٫۸ اصلاح شده)
  // و کنار هر آرشیوی دکمه‌ی برگرداندن به فهرست
  function decorateArchive() {
    document.querySelectorAll('#recArchive button').forEach(b => {
      const m = (b.getAttribute('onclick') || '').match(/recOpen\('out','([^']+)'\)/);
      if (!m || b.dataset.backDone) return;
      b.dataset.backDone = '1';
      const r = document.createElement('button'); r.className = 'btn btn-outline btn-sm'; r.dataset.back = '1'; r.style.marginRight = '4px'; r.textContent = 'به فهرست';
      r.onclick = () => restoreWaybill(m[1]);
      b.parentElement.insertBefore(r, b.nextSibling);
    });
  }
  document.addEventListener('DOMContentLoaded', () => {
    // آرشیو زیر فهرست و بسته؛ با یک دکمه باز می‌شود
    const tab = $('tab-waybills'), box = $('recArchive');
    if (tab && box && !$('arcToggle')) {
      box.style.display = 'none';
      const t = document.createElement('button'); t.id = 'arcToggle'; t.className = 'btn btn-outline btn-block'; t.style.margin = '10px 0';
      t.textContent = '📁 باز کردن آرشیو ماهانه';
      t.onclick = () => { const open = box.style.display === 'none'; box.style.display = open ? 'block' : 'none'; t.textContent = open ? '📁 بستن آرشیو ماهانه' : '📁 باز کردن آرشیو ماهانه'; };
      tab.appendChild(t); tab.appendChild(box);
    }
    if (box) new MutationObserver(decorateArchive).observe(box, { childList: true, subtree: true });
    const inc = $('incomingsList'); if (inc) inc.style.display = '';
    const wl = $('waybillsList'); if (wl) wl.style.display = '';
    if (window.renderAll) window.renderAll();
  });
})();

/* --- addon: حواله ورودی مثل خروجی — فهرست فعال + آرشیو دستی --- */
(function () {
  const $ = id => document.getElementById(id);

  window.archiveIncoming = function (id) {
    const rec = (state.incomings || []).find(r => r.id === id);
    if (!rec) return;
    rec.archived = true;
    saveState();
    if (typeof renderIncomings === 'function') renderIncomings();
    if (typeof renderArchive === 'function') renderArchive();
    if (typeof renderAll === 'function') renderAll();
    toast('حواله ورودی به آرشیو منتقل شد');
  };

  window.restoreIncoming = function (id) {
    const rec = (state.incomings || []).find(r => r.id === id);
    if (!rec) return;
    rec.archived = false;
    saveState();
    if (typeof renderIncomings === 'function') renderIncomings();
    if (typeof renderArchive === 'function') renderArchive();
    if (typeof renderAll === 'function') renderAll();
    toast('حواله ورودی به فهرست برگشت');
  };

  // دکمه «به فهرست» کنار حواله‌های ورودی آرشیو شده
  function decorateIncomingArchive() {
    document.querySelectorAll('#recArchive button').forEach(b => {
      const oc = b.getAttribute('onclick') || '';
      const m = oc.match(/recOpen\('in','([^']+)'\)/);
      if (!m || b.dataset.backInDone) return;
      b.dataset.backInDone = '1';
      const r = document.createElement('button');
      r.className = 'btn btn-outline btn-sm';
      r.style.marginRight = '4px';
      r.textContent = 'به فهرست';
      r.onclick = () => restoreIncoming(m[1]);
      b.parentElement.insertBefore(r, b);
    });
  }

  function ensureIncomingListVisible() {
    const inc = $('incomingsList');
    if (inc) inc.style.display = '';
    const edit = $('incEditList');
    if (edit) edit.style.display = '';
  }

  document.addEventListener('DOMContentLoaded', () => {
    ensureIncomingListVisible();
    const box = $('recArchive');
    if (box) new MutationObserver(decorateIncomingArchive).observe(box, { childList: true, subtree: true });
    setTimeout(() => {
      ensureIncomingListVisible();
      if (typeof renderIncomings === 'function') renderIncomings();
      if (typeof renderArchive === 'function') renderArchive();
    }, 0);
  });
})();

/* --- addon: progress bar + voice pro + public share + theme/touch --- */
(function () {
  const $ = id => document.getElementById(id);

  /* ========== ۴) نوار پیشرفت بارگیری ========== */
  function loadProgressHtml(wb) {
    const items = wb.items || [];
    const total = items.reduce((s, l) => s + (Number(l.cartons) || 0), 0);
    const loaded = items.reduce((s, l) => s + (Number(l.loaded) || 0), 0);
    if (total <= 0) return '';
    const pct = Math.min(100, Math.round((loaded / total) * 100));
    const cls = loaded <= 0 ? 'empty' : loaded >= total ? 'done' : 'partial';
    const label = loaded <= 0 ? 'بارگیری‌نشده' : loaded >= total ? 'کامل بارگیری شد' : 'در حال بارگیری';
    const numTxt = (typeof window.digitText_ === 'function') ? window.digitText_ : (v => String(v));
    return '<div class="load-bar-meta"><span>' + label + '</span><span>' + numTxt(loaded) + ' / ' + numTxt(total) + ' کارتن (' + numTxt(pct) + '%)</span></div>' +
      '<div class="load-bar ' + cls + '"><span style="width:' + pct + '%"></span></div>';
  }

  function injectProgressIntoList(containerId) {
    const box = $(containerId);
    if (!box) return;
    box.querySelectorAll('.card').forEach(card => {
      if (card.dataset.progDone) return;
      const strong = card.querySelector('strong');
      if (!strong) return;
      const m = (strong.textContent || '').match(/#\s*(.+)/);
      const no = m ? m[1].trim() : '';
      const wb = (state.waybills || []).find(w => String(w.no) === no || strong.getAttribute('onclick') && strong.getAttribute('onclick').includes(w.id));
      // better: parse id from onclick on buttons
      let id = null;
      card.querySelectorAll('button[onclick], strong[onclick]').forEach(el => {
        const oc = el.getAttribute('onclick') || '';
        const mm = oc.match(/'(w?[^']+)'/);
        if (!id && /openWaybillView|openLoadModal|editWaybillInfo|openReturn|deleteWaybill|archiveWaybill/.test(oc)) {
          const m2 = oc.match(/\('([^']+)'\)/);
          if (m2) id = m2[1];
        }
      });
      const found = id ? (state.waybills || []).find(w => w.id === id) : (state.waybills || []).find(w => String(w.no) === no);
      if (!found || found.kind === 'return') return;
      card.dataset.progDone = '1';
      const bar = document.createElement('div');
      bar.innerHTML = loadProgressHtml(found);
      // insert after first stats line if possible
      const firstBlock = card.children[1] || card.firstElementChild;
      if (firstBlock && firstBlock.nextSibling) card.insertBefore(bar, firstBlock.nextSibling);
      else card.appendChild(bar);
    });
  }

  function wrapRenderWithProgress() {
    const wrap = (name) => {
      const orig = window[name];
      if (typeof orig !== 'function' || orig.__progressWrapped) return;
      const fn = function () {
        const r = orig.apply(this, arguments);
        try {
          injectProgressIntoList('waybillsList');
          injectProgressIntoList('loadingList');
        } catch (e) {}
        return r;
      };
      fn.__progressWrapped = true;
      window[name] = fn;
    };
    wrap('renderWaybills');
    wrap('renderLoading');
    wrap('renderAll');
  }

  /* ========== ۵) ورود صوتی قوی‌تر ========== */
  let voiceRec = null;
  let voiceListening = false;

  function showVoiceHint(text) {
    let h = $('voiceHint');
    if (!h) {
      h = document.createElement('div');
      h.id = 'voiceHint';
      h.className = 'voice-hint';
      document.body.appendChild(h);
    }
    h.textContent = text;
    h.classList.add('show');
  }
  function hideVoiceHint() {
    const h = $('voiceHint');
    if (h) h.classList.remove('show');
  }

  function parseVoiceCommand(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    // الگوها: «مشتری احمد»، «شماره ۱۲۳»، «شهر یزد»، «جستجو کاشی»
    const rules = [
      { re: /(?:مشتری|خریدار)\s+(.+)/i, id: 'wbCustomer' },
      { re: /(?:شماره|شماره حواله)\s+(.+)/i, id: 'wbNo' },
      { re: /(?:شهر)\s+(.+)/i, id: 'wbCity' },
      { re: /(?:همکار|ویزیتور)\s+(.+)/i, id: 'wbColleague' },
      { re: /(?:تأمین|شرکت|فروشنده)\s+(.+)/i, id: 'inSupplier' },
      { re: /(?:جستجو|پیدا کن)\s+(.+)/i, id: 'uniSearch', after: () => { if (window.runUniSearch) runUniSearch(); } },
      { re: /(?:کالا|طرح)\s+(.+)/i, id: 'invSearch', after: () => { if (window.renderInventory) renderInventory(); } }
    ];
    for (const r of rules) {
      const m = t.match(r.re);
      if (m) return { id: r.id, value: m[1].trim(), after: r.after };
    }
    // اگر تب حواله جدید باز است، متن را در فیلد خالی مشتری بگذار
    const activeNew = document.getElementById('tab-newwaybill');
    if (activeNew && activeNew.classList.contains('active')) {
      const cust = $('wbCustomer');
      if (cust && !cust.value) return { id: 'wbCustomer', value: t };
      const no = $('wbNo');
      if (no && !no.value) return { id: 'wbNo', value: t };
    }
    // پیش‌فرض: جستجوی سراسری
    return { id: 'uniSearch', value: t, after: () => { if (window.runUniSearch) runUniSearch(); } };
  }

  window.voiceCommand = function () {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('ورود صوتی در این مرورگر پشتیبانی نمی‌شود (Chrome/Edge بهتر است)'); return; }
    if (voiceListening && voiceRec) {
      try { voiceRec.stop(); } catch (e) {}
      voiceListening = false;
      const fab = $('voiceFab'); if (fab) fab.classList.remove('listening');
      hideVoiceHint();
      return;
    }
    voiceRec = new SR();
    voiceRec.lang = 'fa-IR';
    voiceRec.interimResults = true;
    voiceRec.maxAlternatives = 3;
    voiceRec.continuous = false;
    voiceListening = true;
    const fab = $('voiceFab'); if (fab) fab.classList.add('listening');
    showVoiceHint('🎤 گوش می‌دهم… بگویید مثلاً: «مشتری رضایی» یا «جستجو ۶۰ در ۶۰»');
    voiceRec.onresult = (e) => {
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else showVoiceHint('🎤 ' + e.results[i][0].transcript);
      }
      if (!final) return;
      const cmd = parseVoiceCommand(final);
      if (cmd) {
        const el = $(cmd.id);
        if (el) {
          el.value = cmd.value;
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (cmd.after) cmd.after();
        toast('ثبت شد: ' + final);
        showVoiceHint('✅ ' + final);
        setTimeout(hideVoiceHint, 1800);
      }
    };
    voiceRec.onerror = () => {
      voiceListening = false;
      if (fab) fab.classList.remove('listening');
      showVoiceHint('صدا شنیده نشد. دوباره میکروفون را بزنید.');
      setTimeout(hideVoiceHint, 2000);
    };
    voiceRec.onend = () => {
      voiceListening = false;
      if (fab) fab.classList.remove('listening');
    };
    try { voiceRec.start(); } catch (e) { toast('میکروفون در دسترس نیست'); }
  };

  // تقویت voiceInput قبلی: اگر after نداشت هم input event بفرستد
  const __voiceInput = window.voiceInput;
  window.voiceInput = function (targetId, after) {
    if (typeof __voiceInput === 'function') {
      __voiceInput(targetId, function () {
        const el = document.getElementById(targetId);
        if (el) el.dispatchEvent(new Event('input', { bubbles: true }));
        if (after) after();
      });
      return;
    }
    window.voiceCommand();
  };

  function mountVoiceFab() {
    if ($('voiceFab')) return;
    const b = document.createElement('button');
    b.id = 'voiceFab';
    b.className = 'voice-fab';
    b.type = 'button';
    b.title = 'فرمان صوتی';
    b.textContent = '🎤';
    b.onclick = () => voiceCommand();
    document.body.appendChild(b);
  }

  /* ========== ۱۳) لینک عمومی موجودی با انقضا ========== */
  function buildPublicPayload(hours) {
    const exp = Date.now() + hours * 3600 * 1000;
    // کالاهای بایگانی‌شده در خروجی عمومی نمی‌آیند؛ لینک عمومی نباید موجودی
    // کالاهای حذف‌شده/بایگانی را به بیرون نشان بدهد.
    const rows = (state.items || [])
      .filter(i => !i.archived && Number(i.stockM2) > 0)
      .map(i => ({
        c: String(i.code || ''),
        n: String(i.name || ''),
        s: String(i.size || ''),
        g: String(i.grade || ''),
        b: String(i.brand || ''),
        m: Number(i.stockM2) || 0
      }));
    return {
      title: 'موجودی انبار ستاره یزد',
      exp,
      rows
    };
  }

  function encodeShare(obj) {
    const json = JSON.stringify(obj);
    // base64 ایمن برای یونیکد. unescape() منقضی و غیرقابل‌اعتماد است؛
    // TextEncoder مسیر استاندارد و سریع‌تر است (فالبک برای مرورگر قدیمی).
    let b64;
    try {
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      const CHUNK = 0x8000;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
      }
      b64 = btoa(bin);
    } catch (e) {
      b64 = btoa(encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, p) => String.fromCharCode(parseInt(p, 16))));
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  window.createPublicInventoryLink = function (hours) {
    hours = Number(hours) || 24;
    const payload = buildPublicPayload(hours);
    if (!payload.rows.length) {
      toast('موجودی مثبتی برای اشتراک نیست');
      return;
    }
    const hash = encodeShare(payload);
    const url = new URL('share.html', location.href).href + '#' + hash;
    const box = $('shareLinkBox');
    if (box) {
      box.style.display = 'block';
      box.innerHTML =
        '<div style="font-weight:700;margin-bottom:6px">لینک عمومی موجودی</div>' +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">اعتبار: ' + hours + ' ساعت — فقط‌خواندنی — ' + payload.rows.length + ' کالا</div>' +
        '<input id="shareUrlOut" readonly value="' + url.replace(/"/g, '&quot;') + '" style="width:100%;font-size:11px;direction:ltr;text-align:left" />' +
        '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">' +
        '<button class="btn btn-primary btn-sm" type="button" onclick="copyShareLink()">کپی لینک</button>' +
        '<button class="btn btn-outline btn-sm" type="button" onclick="sharePublicLink()">اشتراک‌گذاری</button>' +
        '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin-top:8px">توجه: اگر موجودی خیلی زیاد باشد لینک طولانی می‌شود. برای مخاطب دائمی از صفحه viewer با لاگین استفاده کنید.</div>';
    }
    // store last link meta
    try {
      localStorage.setItem('setareh_last_share', JSON.stringify({ exp: payload.exp, hours, n: payload.rows.length, at: Date.now() }));
    } catch (e) {}
    toast('لینک ' + hours + ' ساعته ساخته شد');
    return url;
  };

  window.copyShareLink = async function () {
    const el = $('shareUrlOut');
    if (!el || !el.value) return;
    try {
      await navigator.clipboard.writeText(el.value);
      toast('لینک کپی شد');
    } catch (e) {
      el.select();
      document.execCommand('copy');
      toast('لینک کپی شد');
    }
  };

  window.sharePublicLink = async function () {
    const el = $('shareUrlOut');
    if (!el || !el.value) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'موجودی انبار ستاره', text: 'مشاهده موجودی انبار', url: el.value });
      } catch (e) {}
    } else {
      copyShareLink();
    }
  };

  function mountShareCard() {
    const tab = $('tab-settings') || $('tab-inventory');
    if (!tab || $('sharePublicCard')) return;
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'sharePublicCard';
    card.innerHTML =
      '<h3>لینک عمومی موجودی</h3>' +
      '<p style="font-size:12px;color:var(--muted);margin:0 0 8px">برای مشتری یا همکار، لینک فقط‌خواندنی با مهلت مشخص بسازید. نیاز به رمز ندارد و بعد از انقضا کار نمی‌کند.</p>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button class="btn btn-outline btn-sm" type="button" onclick="createPublicInventoryLink(24)">۲۴ ساعت</button>' +
      '<button class="btn btn-outline btn-sm" type="button" onclick="createPublicInventoryLink(48)">۴۸ ساعت</button>' +
      '<button class="btn btn-outline btn-sm" type="button" onclick="createPublicInventoryLink(168)">۷ روز</button>' +
      '</div>' +
      '<div id="shareLinkBox" class="share-box" style="display:none"></div>';
    // prefer settings tab
    const settings = $('tab-settings');
    if (settings) {
      const displayCard = settings.querySelector('.card');
      if (displayCard) settings.insertBefore(card, displayCard.nextSibling);
      else settings.appendChild(card);
    } else {
      tab.appendChild(card);
    }
  }

  /* ========== ۱۴) تم شب بهتر + حالت لمس بزرگ ========== */
  window.toggleTouchMode = function () {
    const on = !document.body.classList.contains('touch-large');
    document.body.classList.toggle('touch-large', on);
    localStorage.setItem('touchLarge', on ? '1' : '0');
    toast(on ? 'حالت لمس بزرگ فعال شد' : 'حالت لمس عادی');
    const b = $('touchModeBtn');
    if (b) b.textContent = on ? 'لمس بزرگ: روشن' : 'لمس بزرگ: خاموش';
  };

  const __toggleTheme = window.toggleTheme;
  window.toggleTheme = function () {
    if (typeof __toggleTheme === 'function') __toggleTheme();
    else {
      const on = !document.body.classList.contains('theme-dark');
      document.body.classList.toggle('theme-dark', on);
      localStorage.setItem('themeDark', on ? '1' : '0');
    }
    const dark = document.body.classList.contains('theme-dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? 'var(--black-gloss)' : 'var(--accent)');
    if (typeof window.syncThemeToggle_ === 'function') window.syncThemeToggle_();
    const b = $('themeBtn');
    if (b) b.textContent = dark ? 'حالت روز' : 'حالت شب';
    toast(dark ? 'حالت شب فعال شد' : 'حالت روز فعال شد');
  };

  function enhanceDisplayCard() {
    const btn = $('themeBtn');
    if (!btn) return;
    const parent = btn.parentElement;
    if (!parent || $('touchModeBtn')) return;
    if (localStorage.getItem('themeDark') === '1') btn.textContent = 'حالت روز';
    const t = document.createElement('button');
    t.id = 'touchModeBtn';
    t.className = 'btn btn-outline btn-block';
    t.style.marginTop = '8px';
    t.textContent = localStorage.getItem('touchLarge') === '1' ? 'لمس بزرگ: روشن' : 'لمس بزرگ: خاموش';
    t.onclick = () => toggleTouchMode();
    parent.appendChild(t);
    const tip = document.createElement('p');
    tip.style.cssText='font-size:12px;color:var(--muted);margin:8px 0 0';
    tip.textContent = 'حالت شب برای کار در انبار مناسب است. لمس بزرگ برای تبلت یا دستکش بهتر عمل می‌کند.';
    parent.appendChild(tip);
  }

  function applyUiPrefs() {
    const v = localStorage.getItem('themeDark');
    document.body.classList.toggle('theme-dark', v === null ? true : v === '1');
    if (document.body.classList.contains('theme-dark')) {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', 'var(--accent)');
    }
    if (localStorage.getItem('touchLarge') === '1') document.body.classList.add('touch-large');
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyUiPrefs();
    wrapRenderWithProgress();
    mountVoiceFab();
    mountShareCard();
    enhanceDisplayCard();
    setTimeout(() => {
      try {
        injectProgressIntoList('waybillsList');
        injectProgressIntoList('loadingList');
      } catch (e) {}
    }, 400);
  });
})();

/* --- addon: today queue + low stock + customer suggest + sensitive PIN --- */
(function () {
  const escJ = escJsAttrGlobal; // امن‌سازی مقدار درون on*="..." این بلوک
  const $ = id => document.getElementById(id);

  /* ---------- helpers ---------- */
  function totalsOf(wb) {
    if (typeof getWaybillTotals === 'function') return getWaybillTotals(wb);
    const items = wb.items || [];
    const totalCartons = items.reduce((s, l) => s + (Number(l.cartons) || 0), 0);
    const totalLoaded = items.reduce((s, l) => s + (Number(l.loaded) || 0), 0);
    return { totalCartons, totalLoaded, remain: totalCartons - totalLoaded };
  }

  function minFor(item) {
    const ms = (state.settings && state.settings.minStock) || {};
    // min by size key; also allow item-level later
    const bySize = Number(ms[item.size]) || 0;
    const byCode = Number(ms['#' + (item.code || '')]) || 0;
    return Math.max(bySize, byCode);
  }

  function isLowStock(item) {
    const min = minFor(item);
    if (min <= 0) return false;
    return (Number(item.stockM2) || 0) < min;
  }

  function activeOutWaybills() {
    return (state.waybills || []).filter(w => w.kind !== 'return' && !w.archived);
  }

  function pendingLoads() {
    return activeOutWaybills().filter(w => totalsOf(w).remain > 0)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

  function todayISO_() {
    if (typeof todayISO === 'function') return todayISO();
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function lowStockItems() {
    return (state.items || []).filter(isLowStock)
      .sort((a, b) => (Number(a.stockM2) || 0) - (Number(b.stockM2) || 0));
  }

  function todayIncomings() {
    const t = todayISO_();
    return (state.incomings || []).filter(r => !r.archived && String(r.date) === t);
  }

  function unsignedOpen() {
    return activeOutWaybills().filter(w => {
      const hasSig = w.signatures && (w.signatures.customer || w.signatures.warehouse);
      const trips = w.trips || [];
      const tripSig = trips.some(tr => tr.sig);
      return totalsOf(w).remain > 0 && !hasSig && !tripSig;
    });
  }

  /* ---------- ۱) صف کار امروز ---------- */
  function renderTodayQueue() {
    const box = $('todayQueue');
    if (!box) return;
    const loads = pendingLoads();
    const lows = lowStockItems();
    const ins = todayIncomings();
    const openWb = activeOutWaybills();
    const unsigned = unsignedOpen();

    const listHtml = (arr, emptyMsg, rowFn) => {
      if (!arr.length) return '<div class="empty" style="padding:8px;font-size:12px">' + emptyMsg + '</div>';
      return '<div class="tq-list">' + arr.slice(0, 8).map(rowFn).join('') +
        (arr.length > 8 ? '<div class="meta" style="padding:6px 0;color:var(--muted)">و ' + (arr.length - 8) + ' مورد دیگر…</div>' : '') +
        '</div>';
    };

    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<h3 style="margin:0">📋 کار امروز</h3>' +
      '<button type="button" class="btn btn-outline btn-sm" onclick="renderTodayQueue()">بروزرسانی</button>' +
      '</div>' +
      '<p style="font-size:12px;color:var(--muted);margin:6px 0 0">خلاصه اقدام‌های باز انبار — برای شروع روز</p>' +
      '<div class="tq-grid">' +
      '<div class="tq-card ' + (loads.length ? 'warn' : 'ok') + '" onclick="switchTab(\'loading\')">' +
      '<div class="n">' + loads.length + '</div><div class="l">مانده بارگیری</div></div>' +
      '<div class="tq-card" onclick="switchTab(\'waybills\')">' +
      '<div class="n">' + openWb.length + '</div><div class="l">حواله فعال</div></div>' +
      '<div class="tq-card ' + (lows.length ? 'danger' : 'ok') + '" onclick="showLowStockFilter()">' +
      '<div class="n">' + lows.length + '</div><div class="l">کمبود موجودی</div></div>' +
      '<div class="tq-card" onclick="switchTab(\'inventory\')">' +
      '<div class="n">' + ins.length + '</div><div class="l">ورودی امروز</div></div>' +
      '</div>' +
      (loads.length ? (
        '<div style="margin-top:12px;font-weight:700;font-size:13px;color:var(--brand-ink)">اولویت بارگیری</div>' +
        listHtml(loads, '', wb => {
          const t = totalsOf(wb);
          const pct = t.totalCartons ? Math.round(t.totalLoaded / t.totalCartons * 100) : 0;
          return '<div class="tq-item">' +
            '<div><b>#' + esc(wb.no) + '</b> — ' + esc(wb.customer || '') +
            '<div class="meta">' + (typeof faDate === 'function' ? faDate(wb.date) : wb.date) +
            ' · مانده ' + t.remain + ' کارتن از ' + t.totalCartons + ' (' + pct + '%)</div></div>' +
            '<button class="btn btn-primary btn-sm" type="button" onclick="event.stopPropagation();switchTab(\'loading\');setTimeout(function(){ if(window.openLoadModal) openLoadModal(\'' + escJ(wb.id) + '\'); else if(window.openTripModal) openTripModal(\'' + escJ(wb.id) + '\'); }, 50)">بارگیری</button>' +
            '</div>';
        })
      ) : '<div style="margin-top:10px;font-size:13px;color:var(--ok-ink)">✓ حواله مانده‌داری برای بارگیری نیست</div>') +
      (lows.length ? (
        '<div style="margin-top:12px;font-weight:700;font-size:13px;color:var(--danger-ink)">کمبود موجودی</div>' +
        listHtml(lows, '', it => {
          const min = minFor(it);
          return '<div class="tq-item">' +
            '<div><b>' + esc(it.name) + '</b> <span class="meta">' + esc(it.code) + ' · ' + esc(it.size) + '</span>' +
            '<div class="meta">موجود ' + (typeof faNum === 'function' ? faNum(it.stockM2) : it.stockM2) +
            ' متر — حداقل ' + min + '</div></div>' +
            '<button class="btn btn-outline btn-sm" type="button" onclick="event.stopPropagation();goItem && goItem(\'' + escJ(it.code) + '\')">برو</button>' +
            '</div>';
        })
      ) : '') +
      (unsigned.length ? (
        '<div style="margin-top:12px;font-size:12px;color:var(--warn-ink)">⚠ ' + unsigned.length + ' حواله باز بدون امضا</div>'
      ) : '');
  }
  window.renderTodayQueue = renderTodayQueue;

  function mountTodayQueue() {
    const tab = $('tab-inventory');
    if (!tab || $('todayQueue')) return;
    const card = document.createElement('div');
    card.className = 'card today-queue';
    card.id = 'todayQueue';
    // insert near top of inventory tab (after season banner if any)
    const season = $('seasonBanner');
    if (season && season.parentNode === tab) tab.insertBefore(card, season.nextSibling);
    else tab.insertBefore(card, tab.firstChild);
    renderTodayQueue();
  }

  /* ---------- ۲) هشدار موجودی کم ---------- */
  let lowOnly = false;
  window.showLowStockFilter = function () {
    lowOnly = true;
    switchTab('inventory');
    const chip = $('lowStockChip');
    if (chip) {
      document.querySelectorAll('#brandFilters .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    }
    setTimeout(() => {
      if (typeof renderInventory === 'function') renderInventory();
      highlightLowStockRows();
    }, 80);
  };

  function ensureLowStockChip() {
    const bf = $('brandFilters');
    if (!bf || $('lowStockChip')) return;
    const chip = document.createElement('button');
    chip.id = 'lowStockChip';
    chip.className = 'chip danger';
    chip.type = 'button';
    chip.textContent = 'کمبودها';
    chip.onclick = function () {
      lowOnly = !lowOnly;
      document.querySelectorAll('#brandFilters .chip').forEach(c => c.classList.remove('active'));
      if (lowOnly) chip.classList.add('active');
      else {
        const all = bf.querySelector('.chip');
        if (all) all.classList.add('active');
        bf.dataset.active = '';
      }
      if (typeof renderInventory === 'function') renderInventory();
      setTimeout(highlightLowStockRows, 30);
    };
    bf.appendChild(chip);
  }

  function highlightLowStockRows() {
    const tbody = $('invBody');
    if (!tbody) return;
    /* v6.9.56: قبلاً برای هر ردیف کل موجودی جستجو می‌شد (۲۲۵×۲۲۵)
       و display همه ردیف‌ها هر بار نوشته می‌شد؛ حالا نقشه بر اساس
       شناسه و فقط تغییر واقعی نوشته می‌شود. */
    const byId = new Map((state.items || []).map(i => [String(i.id), i]));
    tbody.querySelectorAll('tr[data-item-id]').forEach(tr => {
      const it = byId.get(tr.getAttribute('data-item-id'));
      const low = !!(it && isLowStock(it));
      if (tr.classList.contains('low-stock') !== low) tr.classList.toggle('low-stock', low);
      const disp = (lowOnly && !low) ? 'none' : '';
      if (tr.style.display !== disp) tr.style.display = disp;
    });
  }
  window.__invAfterAppend_ = highlightLowStockRows;

  // wrap renderInventory
  function wrapInventory() {
    const orig = window.renderInventory;
    if (typeof orig !== 'function' || orig.__lowWrapped) return;
    window.renderInventory = function () {
      const r = orig.apply(this, arguments);
      try {
        ensureLowStockChip();
        highlightLowStockRows();
        // badge on stats
        const lows = lowStockItems().length;
        const stats = $('invStats');
        if (stats && lows && !stats.querySelector('.low-stat')) {
          stats.insertAdjacentHTML('beforeend',
            '<div class="stat low-stat" style="cursor:pointer" onclick="showLowStockFilter()"><div class="val" style="color:var(--danger-ink)">' + lows + '</div><div class="lbl">کمبود</div></div>');
        }
      } catch (e) {}
      return r;
    };
    window.renderInventory.__lowWrapped = true;
  }

  /* ---------- ۳) پیشنهاد مشتری ---------- */
  function customerIndex() {
    const map = {};
    (state.waybills || []).forEach(w => {
      const name = String(w.customer || '').trim();
      if (!name) return;
      if (!map[name]) map[name] = { name, city: w.city || '', colleague: w.colleague || '', count: 0, last: w.date || '', lastId: w.id };
      map[name].count++;
      if (String(w.date || '') >= String(map[name].last || '')) {
        map[name].last = w.date;
        map[name].lastId = w.id;
        map[name].city = w.city || map[name].city;
        map[name].colleague = w.colleague || map[name].colleague;
      }
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }

  function mountCustomerSuggest() {
    const input = $('wbCustomer');
    if (!input || input.dataset.suggestBound) return;
    input.dataset.suggestBound = '1';
    const wrap = input.parentElement;
    if (wrap) wrap.style.position = 'relative';
    let box = document.createElement('div');
    box.className = 'cust-suggest';
    box.id = 'custSuggestBox';
    box.style.display = 'none';
    (wrap || input.parentElement).appendChild(box);

    const renderSug = () => {
      const q = (input.value || '').trim().toLowerCase();
      const all = customerIndex();
      const list = (q ? all.filter(c => c.name.toLowerCase().includes(q)) : all).slice(0, 8);
      if (!list.length) { box.style.display = 'none'; return; }
      box.style.display = 'block';
      box.innerHTML = list.map(c =>
        '<div data-name="' + esc(c.name) + '" data-city="' + esc(c.city || '') + '" data-col="' + esc(c.colleague || '') + '" data-last="' + esc(c.lastId || '') + '">' +
        '<b>' + esc(c.name) + '</b>' +
        '<div style="font-size:11px;color:var(--muted)">' + (c.city ? esc(c.city) + ' · ' : '') +
        c.count + ' حواله' + (c.colleague ? ' · ' + esc(c.colleague) : '') + '</div></div>'
      ).join('');
    };

    input.addEventListener('input', renderSug);
    input.addEventListener('focus', renderSug);
    box.addEventListener('click', e => {
      const row = e.target.closest('div[data-name]');
      if (!row) return;
      input.value = row.dataset.name || '';
      const city = $('wbCity'); if (city && row.dataset.city) city.value = row.dataset.city;
      const col = $('wbColleague'); if (col && row.dataset.col) col.value = row.dataset.col;
      box.style.display = 'none';
      // optional: offer duplicate last waybill
      if (row.dataset.last && typeof duplicateWaybill === 'function') {
        const lastId = row.dataset.last;
        setTimeout(() => {
          if (confirm('آخرین حواله این مشتری کپی شود؟ (کالاها با تاریخ امروز)')) {
            try { duplicateWaybill(lastId); } catch (err) {}
          }
        }, 100);
      }
    });
    document.addEventListener('click', e => {
      if (!box.contains(e.target) && e.target !== input) box.style.display = 'none';
    });
  }

  /* ---------- ۵) قفل عملیات حساس ----------
     رمز هرگز به‌صورت متن ذخیره نمی‌شود: فقط «نمک + هش SHA-256» در localStorage
     می‌ماند. رمز متنی نسخه‌های قدیمی هنگام اولین استفاده به‌طور خودکار مهاجرت
     می‌کند. مقایسه با زمان ثابت انجام می‌شود و ورودی فارسی/عربی هم پذیرفته است. */
  const PIN_KEY = 'setareh_ops_pin';
  const PIN_SALT_KEY = 'setareh_ops_pin_salt';
  const PIN_FAIL_KEY = 'setareh_ops_pin_fails_v1';
  const PIN_MAX_FAILS = 5;
  const PIN_LOCK_MS = 60000;
  const PIN_STRETCH_ = 4096;
  const PIN_HASH_RE = /^sha256\$[0-9a-f]{32}\$[0-9a-f]{64}$/; // قالب قدیمی تک‌مرحله‌ای (فقط برای تأیید)
  const PIN_V2_RE = /^v2\$(\d+)\$([0-9a-f]{32})\$([0-9a-f]{64})$/; // قالب فعلی: هش کشیده‌شده

  // ارقام فارسی/عربی → لاتین؛ همان چیزی که کاربر روی صفحه‌کلید گوشی می‌بیند
  function pinDigits_(v) {
    const FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
    return String(v == null ? '' : v)
      .replace(/[۰-۹]/g, ch => String(FA.indexOf(ch)))
      .replace(/[٠-٩]/g, ch => String(AR.indexOf(ch)))
      .replace(/[\s\u200c\u200f\u200e]/g, '');
  }
  function pinValid_(v) { return /^\d{4,8}$/.test(pinDigits_(v)); }
  window.pinDigits_ = pinDigits_;

  function pinToHex_(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), b => ('0' + b.toString(16)).slice(-2)).join('');
  }
  // SHA-256 همگام (بدون WebCrypto) — برای دستگاه‌های قدیمی و زمان‌هایی که
  // subtle در دسترس نیست. الگوریتم استاندارد FIPS 180-4 است.
  const SHA256_K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  function sha256HexSync_(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c < 0xd800 || c >= 0xe000) { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
      else {
        c = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(++i) & 0x3ff));
        bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    // طول پیام به‌صورت ۶۴ بیتی (بایت‌های بالا صفر)
    bytes.push(0, 0, 0, 0, (bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);

    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w = new Array(64);
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < bytes.length; off += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = (rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
        const s1 = (rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) >>> 0;
        const ch = ((e & f) ^ (~e & g)) >>> 0;
        const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) >>> 0;
        const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(x => ('00000000' + (x >>> 0).toString(16)).slice(-8)).join('');
  }
  function randomSalt_() {
    try {
      const buf = new Uint8Array(16);
      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
      else for (let i = 0; i < 16; i++) buf[i] = Math.floor(Math.random() * 256);
      return pinToHex_(buf.buffer);
    } catch (e) {
      return String(Date.now()) + Math.random().toString(16).slice(2);
    }
  }
  // قالب قدیمی: sha256$<salt>$<hash> — فقط برای تأیید رمزهای ذخیره‌شده قبلی
  function hashPin_(pin, salt) {
    return 'sha256$' + salt + '$' + sha256HexSync_(salt + '$' + pinDigits_(pin));
  }
  // قالب v2$: تکرار هش (stretching) تا جست‌وجوی کامل فضای رمز گران شود.
  // همگام است چون verifyPin در مسیرهای همگام برنامه صدا زده می‌شود.
  function stretchPin_(pin, salt, iterations) {
    let h = sha256HexSync_(salt + '$' + pinDigits_(pin));
    for (let i = 1; i < iterations; i++) h = sha256HexSync_(h + '$' + salt);
    return h;
  }
  function hashPinV2_(pin, salt, iterations) {
    const iters = Math.min(20000, Math.max(1, parseInt(iterations, 10) || PIN_STRETCH_));
    return 'v2$' + iters + '$' + salt + '$' + stretchPin_(pin, salt, iters);
  }
  function safeEqual_(a, b) {
    const x = String(a || ''), y = String(b || '');
    if (x.length !== y.length) return false;
    let diff = 0;
    for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return diff === 0;
  }

  // وضعیت: '' (خاموش) یا قالب هش. متن قدیمی فقط تا مهاجرت می‌ماند.
  function getPinRecord() {
    try { return localStorage.getItem(PIN_KEY) || ''; } catch (e) { return ''; }
  }
  function hasPin() { return !!getPinRecord(); }
  function getPin() { return getPinRecord(); } // سازگاری با کد قدیمی
  function getSalt() {
    try { return localStorage.getItem(PIN_SALT_KEY) || ''; } catch (e) { return ''; }
  }
  function setPin(pin) {
    try {
      if (!pin) {
        localStorage.removeItem(PIN_KEY);
        localStorage.removeItem(PIN_SALT_KEY);
        return;
      }
      const salt = randomSalt_();
      localStorage.setItem(PIN_SALT_KEY, salt);
      localStorage.setItem(PIN_KEY, hashPinV2_(pin, salt));
    } catch (e) { /* حافظه در دسترس نیست */ }
  }
  function isLegacyPin_(rec) { return !!rec && !PIN_HASH_RE.test(rec) && !PIN_V2_RE.test(rec); }
  // رمز متنی قدیمی → هش. بدون این، کاربری که رمز داشت یک‌بار رمزش را
  // از دست می‌داد و قفل باز می‌شد.
  function migrateLegacyPin_(legacyPlain) {
    try {
      if (!pinValid_(legacyPlain)) { localStorage.removeItem(PIN_KEY); return ''; }
      setPin(legacyPlain);
      return getPinRecord();
    } catch (e) { return ''; }
  }
  function recordFor_(plainPin) {
    let rec = getPinRecord();
    if (isLegacyPin_(rec)) rec = migrateLegacyPin_(rec);
    return rec;
  }
  // قفل موقت پس از PIN_MAX_FAILS تلاش ناموفق پیاپی (جلوگیری از حدس‌زدن پشت سر هم)
  function pinFailsState_() {
    try {
      const o = JSON.parse(localStorage.getItem(PIN_FAIL_KEY) || 'null');
      if (o && Number.isFinite(o.n)) return { n: o.n, until: Number(o.until) || 0 };
    } catch (e) {}
    return { n: 0, until: 0 };
  }
  function pinLockedRemainingMs_() {
    const st = pinFailsState_();
    const remain = st.until - Date.now();
    if (remain <= 0) {
      if (st.until) { try { localStorage.removeItem(PIN_FAIL_KEY); } catch (e) {} }
      return 0;
    }
    return remain;
  }
  function recordPinFail_() {
    const st = pinFailsState_();
    const now = Date.now();
    let n = (st.until && st.until < now) ? 0 : (st.n || 0);
    n += 1;
    const locked = n >= PIN_MAX_FAILS;
    try { localStorage.setItem(PIN_FAIL_KEY, JSON.stringify({ n: locked ? 0 : n, until: locked ? now + PIN_LOCK_MS : 0 })); } catch (e) {}
  }
  function clearPinFails_() { try { localStorage.removeItem(PIN_FAIL_KEY); } catch (e) {} }
  function verifyPin(entered) {
    let rec = getPinRecord();
    if (!rec) return true;                        // قفل خاموش است
    if (pinLockedRemainingMs_() > 0) return false; // قفل موقت فعال است
    if (!pinValid_(entered)) { recordPinFail_(); return false; }
    const pin = pinDigits_(entered);
    if (isLegacyPin_(rec)) {
      // مهاجرت خودکار: رمز درست، متنی بود → همان لحظه با هش کشیده‌شده ذخیره می‌شود
      if (safeEqual_(pin, pinDigits_(rec))) { setPin(pin); clearPinFails_(); return true; }
      recordPinFail_();
      return false;
    }
    const v2 = PIN_V2_RE.exec(rec);
    if (v2) {
      const ok = safeEqual_(hashPinV2_(pin, v2[2], parseInt(v2[1], 10) || PIN_STRETCH_), rec);
      if (ok) clearPinFails_(); else recordPinFail_();
      return ok;
    }
    const parts = rec.split('$');
    const ok = safeEqual_(hashPin_(pin, parts[1]), rec);
    if (!ok) { recordPinFail_(); return false; }
    // هش قدیمی تک‌مرحله‌ای → ارتقا به قالب کشیده‌شده در اولین ورود موفق
    setPin(pin);
    clearPinFails_();
    return true;
  }
  window.verifyPin = verifyPin;
  window.hasPin = hasPin;

  function askOpsPin(title, onOk) {
    if (!hasPin() && !isLegacyPin_(getPinRecord())) { onOk(); return; } // رمزی تنظیم نشده → آزاد
    // فقط یک جعبه‌ی رمز در صفحه: جعبه‌ی قبلی (اگر باز مانده) بسته می‌شود تا
    // شناسه‌های تکراری و تمرکز گم‌شده پیش نیاید.
    document.querySelectorAll('.pin-overlay').forEach(el => el.remove());
    const ov = document.createElement('div');
    ov.className = 'pin-overlay';
    ov.innerHTML = '<div class="pin-box" dir="rtl">' +
      '<div class="pin-title" style="font-weight:700;color:var(--brand-ink);margin-bottom:8px"></div>' +
      '<p style="font-size:13px;color:var(--muted);margin:0 0 10px">برای ادامه، رمز کوتاه انبار را وارد کنید. رمز فقط روی همین گوشی بررسی می‌شود.</p>' +
      '<input id="opsPinInput" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="رمز ۴ تا ۸ رقمی" style="width:100%;padding:12px;font-size:18px;letter-spacing:4px;text-align:center" />' +
      '<div class="pin-err" id="opsPinErr" style="color:var(--danger-ink);font-size:12px;min-height:16px;margin-top:6px"></div>' +
      '<div style="display:flex;gap:8px;margin-top:6px">' +
      '<button class="btn btn-primary" style="flex:1" id="opsPinOk">تأیید</button>' +
      '<button class="btn btn-outline" style="flex:1" id="opsPinCancel">انصراف</button></div></div>';
    document.body.appendChild(ov);
    // عنوان از داده/فراخوان می‌آید؛ با textContent می‌نشیند تا HTML تفسیر نشود
    const titleEl = ov.querySelector('.pin-title');
    if (titleEl) titleEl.textContent = String(title || 'تأیید عملیات');
    const input = ov.querySelector('#opsPinInput');
    const errEl = ov.querySelector('#opsPinErr');
    if (!ov.querySelector('#opsPinCancel') || !ov.querySelector('#opsPinOk') || !input) {
      console.warn('[opsPin] pin box could not be built', ov.innerHTML.slice(0, 120));
    }
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 50);
    const done = ok => { ov.remove(); if (ok) onOk(); };
    ov.querySelector('#opsPinCancel').onclick = () => done(false);
    const submit = () => {
      const lockedMs = pinLockedRemainingMs_();
      if (lockedMs > 0) {
        if (errEl) errEl.textContent = 'چند بار رمز اشتباه وارد شد؛ ' + Math.ceil(lockedMs / 1000) + ' ثانیه دیگر تلاش کن.';
        input.value = '';
        return;
      }
      if (verifyPin(input.value)) { done(true); return; }
      if (errEl) errEl.textContent = 'رمز اشتباه است';
      input.value = ''; input.focus();
    };
    ov.querySelector('#opsPinOk').onclick = submit;
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    ov.addEventListener('click', e => { if (e.target === ov) done(false); });
  }
  window.askOpsPin = askOpsPin;

  // فهرست توابعی که قفل عملیات روی آن‌ها می‌نشیند (حذف، بازیابی، ایمپورت و ارسال به سرور)
  // PIN_KEY و هم‌نوع‌هایش در همین اسکوپ تعریف شده‌اند تا جای دیگری هم قابل پاک‌سازی باشد
  const GUARDED = [
    'deleteWaybill', 'deleteItem', 'deleteIncoming', 'removeWaybillCompletely', 'cloudPush',
    'clearAllData', 'restoreJSON', 'handleExcelImport', 'deleteReturn'
  ];

  // فراخوانی داخلی یک تابع قفل‌شده از دل تابع قفل‌شده‌ی دیگر (مثل
  // removeWaybillCompletely → deleteWaybill) نباید رمز را دوباره بپرسد.
  let pinBypass_ = null;
  function withoutPinPrompt_(fnName, fn) {
    const prev = pinBypass_;
    pinBypass_ = fnName;
    try { return fn(); } finally { pinBypass_ = prev; }
  }
  window.__withoutPinPrompt = withoutPinPrompt_;

  async function guard(fnName) {
    const orig = window[fnName];
    if (typeof orig !== 'function' || orig.__pinGuarded) return;
    window[fnName] = function () {
      const args = arguments;
      const self = this;
      const label = GUARD_LABELS[fnName] || fnName;
      // مقدار بازگشتی حفظ می‌شود: در حالت بدون رمز، onOk همگام اجرا می‌شود و
      // نتیجه‌ی تابع اصلی (مثلاً false یعنی «حذف انجام نشد») به فراخوان برمی‌گردد.
      if (!hasPin() || pinBypass_ === fnName) return orig.apply(self, args);
      const pre = orig.__pinPrecheck;
      if (typeof pre === 'function' && pre.apply(self, args) === false) return false;
      let result;
      askOpsPin(label, function () { result = orig.apply(self, args); });
      return result;
    };
    window[fnName].__pinGuarded = true;
    if (orig.__pinPrecheck) window[fnName].__pinPrecheck = orig.__pinPrecheck;
  }
  const GUARD_LABELS = {
    deleteWaybill: 'حذف حواله',
    deleteItem: 'حذف کالا',
    deleteIncoming: 'حذف رسید ورودی',
    removeWaybillCompletely: 'حذف کامل حواله',
    cloudPush: 'ارسال به سرور',
    clearAllData: 'پاک کردن همهٔ داده‌ها',
    restoreJSON: 'بازیابی از فایل پشتیبان',
    handleExcelImport: 'ورود موجودی از اکسل',
    deleteReturn: 'حذف برگشتی'
  };

  function mountPinSettings() {
    const tab = $('tab-settings');
    if (!tab || $('opsPinCard')) return;
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'opsPinCard';
    const has = hasPin();
    card.innerHTML =
      '<h3>قفل عملیات حساس</h3>' +
      '<p style="font-size:12px;color:var(--muted);margin:0 0 8px">حذف حواله/کالا، پاک کردن داده‌ها، بازیابی پشتیبان، ورود موجودی از اکسل، حذف برگشتی و ارسال به سرور با رمز کوتاه محلی محافظت می‌شود. رمز فقط روی همین گوشی و به‌صورت هش‌شده (SHA-256 + نمک) نگهداری می‌شود.</p>' +
      '<div style="font-size:13px;margin-bottom:8px">وضعیت قفل: <b id="opsPinStatus">' + (has ? 'فعال' : 'خاموش') + '</b></div>' +
      '<div class="row"><input id="opsPinNew" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" placeholder="رمز جدید (۴ تا ۸ رقم)" /></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
      '<button class="btn btn-primary btn-sm" type="button" onclick="saveOpsPin()">ذخیره رمز</button>' +
      '<button class="btn btn-outline btn-sm" type="button" onclick="clearOpsPin()">خاموش کردن قفل</button></div>';
    tab.appendChild(card);
  }

  // تغییر یا خاموش کردن قفل بدون تأیید رمز فعلی ممکن نیست
  window.saveOpsPin = function () {
    const v = pinDigits_(($('opsPinNew') && $('opsPinNew').value) || '');
    if (!pinValid_(v)) { toast('رمز باید ۴ تا ۸ رقم باشد (ارقام فارسی هم قبول است)'); return; }
    const apply = () => {
      setPin(v);
      if ($('opsPinNew')) $('opsPinNew').value = '';
      const st = $('opsPinStatus'); if (st) st.textContent = 'فعال';
      toast('قفل عملیات فعال شد');
    };
    if (hasPin()) { askOpsPin('تأیید رمز فعلی برای تغییر رمز', apply); return; }
    apply();
  };
  window.clearOpsPin = function () {
    const apply = () => {
      setPin('');
      const st = $('opsPinStatus'); if (st) st.textContent = 'خاموش';
      toast('قفل خاموش شد');
    };
    if (!hasPin()) { apply(); return; }
    askOpsPin('تأیید رمز فعلی برای خاموش کردن قفل', apply);
  };

  function applyGuards() {
    GUARDED.forEach(guard);
  }

  /* ---------- تنظیمات: پاک کردن رمز/نمک قدیمی همراه با داده ---------- */
  function forgetPin_() {
    try {
      localStorage.removeItem(PIN_KEY);
      localStorage.removeItem(PIN_SALT_KEY);
    } catch (e) {}
  }
  window.__forgetOpsPin = forgetPin_;

  /* ---------- wire renderAll / switchTab ---------- */
  function wrapAll() {
    const orig = window.renderAll;
    if (typeof orig === 'function' && !orig.__tqWrapped) {
      window.renderAll = function () {
        const r = orig.apply(this, arguments);
        try { renderTodayQueue(); highlightLowStockRows(); } catch (e) {}
        return r;
      };
      window.renderAll.__tqWrapped = true;
    }
    const st = window.switchTab;
    if (typeof st === 'function' && !st.__tqWrapped) {
      window.switchTab = function (tab) {
        const r = st.apply(this, arguments);
        try {
          if (tab === 'inventory') renderTodayQueue();
          if (tab === 'newwaybill') mountCustomerSuggest();
          if (tab === 'settings') mountPinSettings();
        } catch (e) {}
        return r;
      };
      window.switchTab.__tqWrapped = true;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    mountTodayQueue();
    wrapInventory();
    wrapAll();
    mountCustomerSuggest();
    mountPinSettings();
    applyGuards();
    setTimeout(() => {
      try {
        renderTodayQueue();
        if (typeof renderInventory === 'function') renderInventory();
        highlightLowStockRows();
      } catch (e) {}
    }, 300);
  });
})();

/* --- addon: UI polish icons on cards --- */
(function () {
  const TITLE_ICON = {
    'کار امروز': '📋',
    'راهنمای جایگاه': '🧭',
    'نقشه جایگاه': '🗺️',
    'ورود فایل': '📥',
    'حواله ورودی': '📦',
    'افزودن کالای دستی': '➕',
    'موجودی': '📊',
    'حواله خروجی': '📝',
    'حواله جدید': '📝',
    'بارگیری': '🚚',
    'نمایش': '🎨',
    'لینک عمومی': '🔗',
    'قفل عملیات': '🔐',
    'اتصال آنلاین': '☁️',
    'تنظیمات': '⚙️',
    'پشتیبان': '💾',
    'حداقل موجودی': '⚠️',
    'دفترچه': '📒',
    'راننده': '🚛'
  };

  function decorateCardTitles(root) {
    (root || document).querySelectorAll('.card > h3').forEach(h => {
      if (h.dataset.iconized) return;
      const text = (h.textContent || '').trim();
      for (const [key, icon] of Object.entries(TITLE_ICON)) {
        if (text.includes(key)) {
          // remove leading emoji if already present
          const clean = text.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+/u, '');
          h.textContent = icon + ' ' + clean;
          h.dataset.iconized = '1';
          break;
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    decorateCardTitles();
    // observe dynamic cards
    const main = document.getElementById('main') || document.body;
    let decoSch = false;
    new MutationObserver(() => {
      if (decoSch) return; decoSch = true;
      requestAnimationFrame(() => { decoSch = false; decorateCardTitles(main); });
    }).observe(main, { childList: true, subtree: true });
  });
})();

/* --- addon: settings declutter + accordion + search --- */
(function () {
  const $ = id => document.getElementById(id);

  /* ترتیب واحد و قطعی کارت‌های تنظیمات — همهٔ کارت‌های پویا (sfx، letter، pin، share، cloud)
     بعد از ساخته شدن با این لیست مرتب می‌شوند تا صداها و تم‌ها هرگز با بخش‌های دیگر قاطی نشوند. */
  const SETTINGS_GROUPS = [
    { title: '🔔 صداها و پیام‌ها', match: [
        c => c.id === 'sfxCard',
        c => /پیام‌ها و صدای|پیام و صدا/.test(cardHead_(c)),
        c => /لحن/.test(cardHead_(c))
    ]},
    { title: '🎨 ظاهر و تم', match: [
        c => /نمایش|ظاهر برنامه/.test(cardHead_(c)),
        c => c.id === 'fontColorCard',
        c => c.id === 'themePartsCard',
        c => c.id === 'letterCard'
    ]},
    { title: '🔐 عملیات و امنیت', match: [
        c => c.id === 'opsPinCard',
        c => c.id === 'sharePublicCard',
        c => c.id === 'cloudSettingsCloudCard'
    ]},
    { title: '🏭 مشخصات انبار', match: [
        c => /تنظیمات انبار|مشخصات انبار/.test(cardHead_(c))
    ]},
    { title: '💾 داده و پشتیبان', match: [
        c => c.id === 'backupStatus',
        c => /پشتیبان و داده/.test(cardHead_(c)),
        c => /بازبینی/.test(cardHead_(c))
    ]}
    // کارت‌های ناشناخته (مثل پابرگ نسخه) آخر می‌مانند
  ];

  function cardHead_(card) {
    const h = card.querySelector(':scope > h3, :scope > .foldHead');
    return h ? (h.textContent || '') : '';
  }

  /* اعمال ترتیب + درج تیتر هر گروه؛ idempotent و بدون دست زدن به شنونده‌ها/ مقادیر فیلدها */
  function applySettingsGroups(tab) {
    if (!tab) return;
    tab.querySelectorAll(':scope > .settings-group-title').forEach(el => el.remove());
    const ranked = Array.from(tab.querySelectorAll(':scope > .card')).map((card, seq) => {
      let key = Infinity;
      search: for (let g = 0; g < SETTINGS_GROUPS.length; g++) {
        const rules = SETTINGS_GROUPS[g].match;
        for (let r = 0; r < rules.length; r++) {
          if (rules[r](card)) { key = g * 100 + r; break search; }
        }
      }
      return { card, key, seq };
    });
    ranked.sort((a, b) => (a.key - b.key) || (a.seq - b.seq));
    let curGroup = -1;
    ranked.forEach(({ card, key }) => {
      const g = key === Infinity ? -1 : Math.floor(key / 100);
      if (g !== curGroup) {
        if (g >= 0) {
          const t = document.createElement('div');
          t.className = 'settings-group-title';
          t.textContent = SETTINGS_GROUPS[g].title;
          tab.appendChild(t);
        }
        curGroup = g;
      }
      tab.appendChild(card);
    });
  }

  const TITLE_MAP = [
    { test: /قفل عملیات/, title: '🔐 قفل و امنیت', note: 'رمز کوتاه برای حذف و ارسال به سرور' },
    { test: /لینک عمومی/, title: '🔗 لینک عمومی موجودی', note: 'اشتراک فقط‌خواندنی با مهلت' },
    { test: /فونت برنامه و فونت چاپ/, title: '🔤 فونت و چاپ', note: 'اندازه، نوع فونت و رنگ گزارش' },
    { test: /ظاهر بخش/, title: '🧩 ظاهر بخش‌ها', note: 'بازگردانی ظاهر استاندارد' },
    { test: /نمایش/, title: '🎨 ظاهر برنامه', note: 'حالت شب و اندازه لمس' },
    { test: /لحن/, title: '💬 لحن پیام‌ها', note: 'دوستانه یا رسمی' },
    { test: /پیام‌ها و صدا/, title: '🔊 پیام و صدا', note: 'متن و صدای رویدادها' },
    { test: /سربرگ و لوگو/, title: '🖼️ سربرگ و لوگو', note: 'رنگ، لوگو و متن چاپ' },
    { test: /بازبینی اطلاعات/, title: '✅ بازبینی پس از بازیابی', note: 'چک‌لیست سلامت داده' },
    { test: /پشتیبان و داده/, title: '💾 پشتیبان و داده', note: 'دانلود، بازیابی، پاک‌سازی' },
    { test: /تنظیمات انبار/, title: '🏭 مشخصات انبار و چاپ', note: 'مسئول، آدرس، امضا، فونت، حداقل موجودی' },
    { test: /ورود مدیر|دریافت از سرور|اتصال آنلاین/, title: '☁️ اتصال آنلاین', note: '' },
    { test: /پشتیبان|وضعیت/, title: 'ℹ️ وضعیت پشتیبان', note: '' }
  ];

  function ensureSearch() {
    const tab = $('tab-settings');
    if (!tab || $('settingsSearchWrap')) return;
    const wrap = document.createElement('div');
    wrap.id = 'settingsSearchWrap';
    wrap.className = 'settings-search';
    wrap.innerHTML =
      '<div class="settings-hint">برای خلوت ماندن صفحه، هر بخش جمع است. روی عنوان بزن تا باز شود. با جستجو سریع‌تر پیدا می‌کنی.</div>' +
      '<input id="settingsSearch" type="search" placeholder="جستجو در تنظیمات: مثلاً فونت، امضا، پشتیبان…" autocomplete="off" />';
    tab.insertBefore(wrap, tab.firstChild);
    $('settingsSearch').addEventListener('input', filterSettings);
  }

  function renameAndNote(card) {
    const h = card.querySelector(':scope > h3, :scope > .foldHead');
    if (!h) return;
    const raw = (h.textContent || '').replace(/[＋−▾▲▼]/g, '').trim();
    for (const m of TITLE_MAP) {
      if (m.test.test(raw)) {
        h.textContent = m.title;
        h.classList.add('foldHead');
        if (m.note && !card.querySelector('.settings-group-note')) {
          const n = document.createElement('div');
          n.className = 'settings-group-note';
          n.textContent = m.note;
          // insert after head when open - keep as second child
          if (h.nextSibling) card.insertBefore(n, h.nextSibling);
          else card.appendChild(n);
        }
        break;
      }
    }
  }

  function makeAccordion(card) {
    if (card.dataset.accBound) return;
    card.dataset.accBound = '1';
    card.classList.add('fold');
    let h = card.querySelector(':scope > h3');
    if (!h) {
      // کارت بدون عنوان: پابرگ نسخه vs کارت وضعیت پشتیبان
      h = document.createElement('h3');
      h.textContent = card.id === 'cloudSettingsCloudCard' ? '☁️ اتصال آنلاین' : (/setareh_v5/.test(card.textContent || '') ? 'ℹ️ درباره برنامه' : 'ℹ️ وضعیت پشتیبان');
      card.insertBefore(h, card.firstChild);
    }
    (window.bindFoldHead || (() => {}))(card, h);
  }

  function filterSettings() {
    const q = (($('settingsSearch') && $('settingsSearch').value) || '').trim().toLowerCase();
    const tab = $('tab-settings');
    if (!tab) return;
    tab.querySelectorAll(':scope > .card').forEach(card => {
      if (card.id === 'settingsSearchWrap') return;
      const text = (card.textContent || '').toLowerCase();
      const show = !q || text.includes(q);
      card.classList.toggle('settings-hidden', !show);
      if (q && show) card.classList.add('open');
      if (!q) {
        // keep closed when clearing search unless user opened
      }
    });
    // تیتر گروه فقط وقتی دیده شود که دست‌کم یک کارت گروهش در نتیجه هست
    let header = null, visible = 0;
    const flush = () => { if (header) header.classList.toggle('settings-hidden', visible === 0); };
    Array.from(tab.children).forEach(node => {
      if (!(node instanceof Element)) return;
      if (node.classList.contains('settings-group-title')) { flush(); header = node; visible = 0; }
      else if (header && node.classList.contains('card') && !node.classList.contains('settings-hidden')) visible++;
    });
    flush();
  }

  function tidySettings() {
    const tab = $('tab-settings');
    if (!tab) return;
    ensureSearch();
    applySettingsGroups(tab);
    // fold / accordion all cards
    tab.querySelectorAll(':scope > .card').forEach(card => {
      makeAccordion(card);
      renameAndNote(card);
      // start collapsed
      card.classList.remove('open');
    });
    // هیچ بخشی خودکار باز نمی‌شود؛ همه جمع می‌مانند تا کاربر خودش باز کند
  }

  // override older foldSettings behavior when settings tab opens
  const prev = window.switchTab;
  if (typeof prev === 'function') {
    window.switchTab = function (tab) {
      const r = prev.apply(this, arguments);
      if (tab === 'settings') setTimeout(tidySettings, 30);
      return r;
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    // فقط وقتی کاربر به تب تنظیمات می‌رود مرتب می‌شود — نه با هر بار باز کردن برنامه
    document.querySelectorAll('.nav-btn[data-tab="settings"]').forEach(b => {
      b.addEventListener('click', () => setTimeout(tidySettings, 50));
    });
  });
})();



/* --- addon: brand splash + status strip + daily score (big & bold) --- */
(function () {
  const $ = id => document.getElementById(id);
  const brandName = () => {
    const t = document.title || '';
    if (/امین/.test(t)) return { name: 'انبار امین', sub: 'کاشی امین میبد', deep: 'var(--info)', mid: 'var(--info)' };
    return { name: 'انبار ستاره', sub: 'کاشی ستاره یزد', deep: 'var(--accent)', mid: 'var(--accent-bright)' };
  };

  function todayISO_() {
    if (typeof todayISO === 'function') return todayISO();
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }

  function countsToday() {
    const t = todayISO_();
    const wbs = (state.waybills || []).filter(w => !w.archived && w.kind !== 'return');
    const todayOut = wbs.filter(w => String(w.date) === t);
    let loadedCartons = 0, closed = 0, openLoad = 0;
    wbs.forEach(w => {
      const items = w.items || [];
      const total = items.reduce((s,l)=>s+(Number(l.cartons)||0),0);
      const loaded = items.reduce((s,l)=>s+(Number(l.loaded)||0),0);
      if (String(w.date) === t) loadedCartons += loaded;
      if (total > 0 && loaded >= total) closed++;
      else if (total > loaded) openLoad++;
    });
    const todayIn = (state.incomings || []).filter(r => !r.archived && String(r.date) === t).length;
    const lows = (typeof lowStockItems === 'function') ? lowStockItems().length : 0;
    // fallback low count
    let lowN = lows;
    if (!lowN && state.settings && state.settings.minStock) {
      lowN = (state.items || []).filter(i => {
        const msx = (state.settings.minStock || {});
        const min = Math.max(Number(msx[i.size]) || 0, Number(msx['#' + (i.code || '')]) || 0);
        return min > 0 && (Number(i.stockM2)||0) < min;
      }).length;
    }
    return { todayOut: todayOut.length, loadedCartons, closed, openLoad, todayIn, lowN };
  }

  /* ----- Splash ----- */
  function mountSplash() {
    if ($('brandSplash') || sessionStorage.getItem('brandSplashShown') === '1') return;
    const b = brandName();
    document.documentElement.style.setProperty('--brand-deep', b.deep);
    document.documentElement.style.setProperty('--brand-mid', b.mid);
    // نشان شفاف (همان تصویر سرصفحه) تا لوگو بدون کادر و زمینه دیده شود
    const logo = 'setareh-emblem-clear-512.png'; /* v6.9.56: لوگوی شفاف ستاره روی مشکی */
    const el = document.createElement('div');
    el.id = 'brandSplash';
    el.className = 'brand-splash';
    el.innerHTML =
      '<div class="bs-logo"><img alt="لوگوی انبار ستاره" src="' + (logo || '') + '"></div>' +
      '<div class="bs-title">' + b.name + '</div>' +
      '<div class="bs-sub">' + b.sub + '</div>' +
      '<div class="bs-line"></div>' +
      '<div class="bs-hint">آماده برای کار امروز</div>';
    document.body.appendChild(el);
    setTimeout(() => {
      el.classList.add('hide');
      sessionStorage.setItem('brandSplashShown', '1');
      setTimeout(() => el.remove(), 600);
    }, 2200);
  }

  /* ----- Status strip ----- */
  function renderStatusStrip() {
    let el = $('statusStrip');
    const host = $('tab-inventory') || $('main');
    if (!host) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'statusStrip';
      el.className = 'status-strip idle';
      const tq = $('todayQueue');
      if (tq && tq.parentNode === host) host.insertBefore(el, tq);
      else host.insertBefore(el, host.firstChild);
    }
    const c = countsToday();
    let mode = 'ok', icon = '✓', main = 'انبار مرتب است', sub = 'ماندهٔ بارگیری باز نداری';
    if (c.lowN > 0) {
      mode = 'danger'; icon = '!';
      main = c.lowN + ' کالا زیر حداقل موجودی';
      sub = (c.openLoad ? c.openLoad + ' حواله مانده بارگیری · ' : '') + 'امروز ' + c.loadedCartons + ' کارتن بارگیری شد';
    } else if (c.openLoad > 0) {
      mode = 'warn'; icon = '⏳';
      main = c.openLoad + ' حواله منتظر بارگیری';
      sub = 'امروز ' + c.loadedCartons + ' کارتن بارگیری · ' + c.todayIn + ' ورودی';
    } else {
      mode = 'ok'; icon = '✓';
      main = 'وضعیت خوب';
      sub = 'امروز ' + c.todayOut + ' حواله · ' + c.loadedCartons + ' کارتن · ' + c.todayIn + ' ورودی';
    }
    el.className = 'status-strip ' + mode;
    el.innerHTML = '<div><div class="ss-main">' + main + '</div><div class="ss-sub">' + sub + '</div></div><div class="ss-badge">' + icon + '</div>';
    el.onclick = () => { if (typeof switchTab === 'function') switchTab(c.openLoad ? 'loading' : 'inventory'); };
  }

  /* ----- Daily score (big) ----- */
  function renderDailyScore() {
    let box = $('dailyScoreCard');
    const host = $('tab-inventory');
    if (!host) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'dailyScoreCard';
      box.className = 'card daily-score';
      const strip = $('statusStrip');
      if (strip && strip.parentNode === host) host.insertBefore(box, strip.nextSibling);
      else host.insertBefore(box, host.firstChild);
    }
    const c = countsToday();
    const messages = [];
    if (c.loadedCartons > 0) messages.push('امروز ' + c.loadedCartons + ' کارتن از انبار خارج شد.');
    if (c.todayIn > 0) messages.push(c.todayIn + ' ورودی ثبت شد.');
    if (c.openLoad === 0 && c.lowN === 0) messages.push('انبار امروز منظم جلو رفته — آفرین.');
    else if (c.openLoad > 0) messages.push(((typeof window.digitText_ === 'function') ? window.digitText_(c.openLoad) : c.openLoad) + ' حواله هنوز بارگیری کامل نشده.');
    if (c.lowN > 0) messages.push(c.lowN + ' قلم نزدیک اتمام است؛ برای سفارش از کارخانه چک کن.');
    if (!messages.length) messages.push('هنوز حرکت امروز ثبت نشده. اولین حواله یا ورودی را بزن تا امتیاز بالا برود.');

    const fa = (n) => (typeof faNum === 'function' ? faNum(n, 0) : String(n));
    box.innerHTML =
      '<h3>⭐ کار امروز انبار</h3>' +
      '<div class="ds-grid">' +
      '<div class="ds-cell"><div class="v">' + fa(c.loadedCartons) + '</div><div class="l">کارتن بارگیری</div></div>' +
      '<div class="ds-cell"><div class="v">' + fa(c.todayOut) + '</div><div class="l">حواله امروز</div></div>' +
      '<div class="ds-cell"><div class="v">' + fa(c.todayIn) + '</div><div class="l">ورودی امروز</div></div>' +
      '</div>' +
      '<div class="ds-msg">' + messages[0] + (messages[1] ? '<br>' + messages[1] : '') + '</div>';
  }

  function refreshBrandUX() {
    try { renderStatusStrip(); renderDailyScore(); } catch (e) {}
  }

  // hook renderAll
  function wrap() {
    const o = window.renderAll;
    if (typeof o === 'function' && !o.__brandUx) {
      window.renderAll = function () {
        const r = o.apply(this, arguments);
        refreshBrandUX();
        return r;
      };
      window.renderAll.__brandUx = true;
    }
    const st = window.switchTab;
    if (typeof st === 'function' && !st.__brandUx) {
      window.switchTab = function (tab) {
        const r = st.apply(this, arguments);
        if (tab === 'inventory') setTimeout(refreshBrandUX, 40);
        return r;
      };
      window.switchTab.__brandUx = true;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const b = brandName();
    document.documentElement.style.setProperty('--brand-deep', b.deep);
    document.documentElement.style.setProperty('--brand-mid', b.mid);
    mountSplash();
    wrap();
    setTimeout(refreshBrandUX, 350);
  });
})();



/* --- addon: management dashboard --- */
/* امن‌سازی مقدارِ رشته‌ی جاوااسکریپتِ داخل on*="..." درون‌خطی.
   نسخه‌ی app.js اگر لود شده باشد استفاده می‌شود؛ وگرنه همین پیاده‌سازی. */
function escJsAttrGlobal(v) {
  if (typeof window.escJsAttr === 'function') return window.escJsAttr(v);
  if (typeof window.escJsAttrGlobal === 'function') return window.escJsAttrGlobal(v);
  if (v == null) return '';
  const js = String(v)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  // همان تابع app.js؛ فقط پشتیبان است اگر app.js دیرتر بار شده باشد.
  // لایه‌ی HTML هم بسته می‌شود (CSS.escape اینجا هم به‌کار نمی‌رود).
  return js
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
window.escJsAttrGlobal = escJsAttrGlobal;

(function () {
  const $ = id => document.getElementById(id);
  const esc = (s) => {
    if (typeof window.esc === 'function') return window.esc(s);
    return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  };
  const escJ = escJsAttrGlobal;
  const fa0 = (n) => (typeof faNum === 'function' ? faNum(n, 0) : String(Math.round(Number(n)||0)));
  const fa2 = (n) => (typeof faNum === 'function' ? faNum(n, 2) : String(Number(n)||0));
  const brandTitle = () => (/امین/.test(document.title || '') ? 'داشبورد مدیریت امین' : 'داشبورد مدیریت ستاره');

  function todayISO_() {
    if (typeof todayISO === 'function') return todayISO();
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function monthPrefix() {
    const t = todayISO_();
    return t.slice(0, 7); // YYYY-MM
  }

  function waybillTotals(wb) {
    if (typeof getWaybillTotals === 'function') return getWaybillTotals(wb);
    const items = wb.items || [];
    const totalCartons = items.reduce((s,l)=>s+(Number(l.cartons)||0),0);
    const totalLoaded = items.reduce((s,l)=>s+(Number(l.loaded)||0),0);
    return { totalCartons, totalLoaded, remain: totalCartons - totalLoaded };
  }

  function metrics() {
    const items = state.items || [];
    const wbs = (state.waybills || []).filter(w => w.kind !== 'return' && !w.archived);
    const t = todayISO_();
    const mp = monthPrefix();
    const totalM2 = items.reduce((s,i)=>s+(Number(i.stockM2)||0),0);
    const skus = items.length;
    const openLoad = wbs.filter(w => waybillTotals(w).remain > 0);
    const todayOut = wbs.filter(w => String(w.date) === t);
    const monthOut = wbs.filter(w => String(w.date || '').startsWith(mp));
    const todayIn = (state.incomings || []).filter(r => !r.archived && String(r.date) === t);
    const monthIn = (state.incomings || []).filter(r => !r.archived && String(r.date || '').startsWith(mp));
    let low = [];
    const ms = (state.settings && state.settings.minStock) || {};
    items.forEach(i => {
      const min = Number(ms[i.size]) || 0;
      if (min > 0 && (Number(i.stockM2)||0) < min) low.push(i);
    });
    low.sort((a,b)=>(Number(a.stockM2)||0)-(Number(b.stockM2)||0));
    // top customers this month
    const cust = {};
    monthOut.forEach(w => {
      const n = String(w.customer || '').trim() || '—';
      if (!cust[n]) cust[n] = { name: n, n: 0, cartons: 0 };
      cust[n].n++;
      cust[n].cartons += waybillTotals(w).totalCartons;
    });
    const topCust = Object.values(cust).sort((a,b)=>b.cartons-a.cartons).slice(0,5);
    // top sizes by stock
    const bySize = {};
    items.forEach(i => {
      const s = i.size || '—';
      bySize[s] = (bySize[s] || 0) + (Number(i.stockM2)||0);
    });
    const sizeRows = Object.entries(bySize).sort((a,b)=>b[1]-a[1]).slice(0,6);
    const maxSize = sizeRows.length ? sizeRows[0][1] : 1;
    // recent waybills
    const recent = wbs.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6);
    let loadedToday = 0;
    todayOut.forEach(w => { loadedToday += waybillTotals(w).totalLoaded; });
    return {
      totalM2, skus, openLoad, todayOut, monthOut, todayIn, monthIn, low, topCust, sizeRows, maxSize, recent, loadedToday
    };
  }

  function renderDashboard() {
    const box = $('dashboardRoot');
    if (!box) return;
    const m = metrics();
    const dateLabel = (typeof faDate === 'function') ? faDate(todayISO_()) : todayISO_();

    const sizeBars = m.sizeRows.length ? m.sizeRows.map(([s,v]) => {
      const pct = Math.max(4, Math.round((v / (m.maxSize || 1)) * 100));
      return '<div class="dash-bar-row"><div>' + esc(s) + '</div><div class="dash-bar-track"><div class="dash-bar-fill" style="width:' + pct + '%"></div></div><div style="text-align:left;font-weight:800">' + fa0(v) + '</div></div>';
    }).join('') : '<div class="empty">هنوز موجودی ثبت نشده</div>';

    const lowHtml = m.low.length ? m.low.slice(0,6).map(i => {
      const min = Number(((state.settings||{}).minStock||{})[i.size])||0;
      return '<div class="dash-list-item"><div><b>' + esc(i.name) + '</b><div class="meta">' + esc(i.code) + ' · ' + esc(i.size) + '</div></div><span class="dash-pill hot">' + fa2(i.stockM2) + ' / ' + min + '</span></div>';
    }).join('') : '<div class="empty" style="padding:8px">کمبودی با حداقل تعریف‌شده نیست</div>';

    const custHtml = m.topCust.length ? m.topCust.map((c, idx) =>
      '<div class="dash-list-item"><div><b>' + (idx+1) + '. ' + esc(c.name) + '</b><div class="meta">' + c.n + ' حواله این ماه</div></div><span class="dash-pill">' + fa0(c.cartons) + ' کارتن</span></div>'
    ).join('') : '<div class="empty" style="padding:8px">این ماه هنوز خروجی ثبت نشده</div>';

    const recentHtml = m.recent.length ? m.recent.map(w => {
      const t = waybillTotals(w);
      const st = t.remain <= 0 ? '<span class="dash-pill cool">کامل</span>' : t.totalLoaded > 0 ? '<span class="dash-pill warm">ناقص</span>' : '<span class="dash-pill">باز</span>';
      return '<div class="dash-list-item" style="cursor:pointer" onclick="switchTab(\'waybills\')"><div><b>#' + esc(w.no) + '</b> — ' + esc(w.customer||'') + '<div class="meta">' + (typeof faDate==='function'?faDate(w.date):w.date) + ' · مانده ' + t.remain + '</div></div>' + st + '</div>';
    }).join('') : '<div class="empty" style="padding:8px">حواله‌ای نیست</div>';

    box.innerHTML =
      '<div class="dash-wrap">' +
      '<div class="dash-hero"><h2>' + brandTitle() + '</h2><p>' + dateLabel + ' · نمای کلی موجودی، حواله و هشدارها</p></div>' +
      '<div class="dash-kpis">' +
      '<div class="dash-kpi"><div class="k">موجودی کل</div><div class="v">' + fa0(m.totalM2) + '</div><div class="s">متر مربع · ' + fa0(m.skus) + ' کالا</div></div>' +
      '<div class="dash-kpi ' + (m.openLoad.length ? 'warn' : 'ok') + '"><div class="k">مانده بارگیری</div><div class="v">' + fa0(m.openLoad.length) + '</div><div class="s">حواله باز</div></div>' +
      '<div class="dash-kpi ' + (m.low.length ? 'danger' : 'ok') + '"><div class="k">کمبود موجودی</div><div class="v">' + fa0(m.low.length) + '</div><div class="s">زیر حداقل</div></div>' +
      '<div class="dash-kpi"><div class="k">خروجی ماه</div><div class="v">' + fa0(m.monthOut.length) + '</div><div class="s">امروز ' + fa0(m.todayOut.length) + ' · ورودی ماه ' + fa0(m.monthIn.length) + '</div></div>' +
      '</div>' +
      '<div class="dash-actions">' +
      '<button type="button" class="btn btn-primary" onclick="switchTab(\'loading\')">🚚 بارگیری‌ها</button>' +
      '<button type="button" class="btn btn-outline" onclick="switchTab(\'waybills\')">📋 حواله‌ها</button>' +
      '<button type="button" class="btn btn-outline" onclick="switchTab(\'inventory\')">📦 موجودی</button>' +
      '<button type="button" class="btn btn-outline" onclick="switchTab(\'newwaybill\')">➕ حواله جدید</button>' +
      '</div>' +
      '<div style="height:12px"></div>' +
      '<div class="dash-section"><h3>📊 ترکیب موجودی بر اساس سایز</h3><div class="dash-bars">' + sizeBars + '</div></div>' +
      '<div class="dash-section"><h3>⚠️ کمبودها <span class="more" onclick="showLowStockFilter && showLowStockFilter()">مشاهده</span></h3>' + lowHtml + '</div>' +
      '<div class="dash-section"><h3>👥 مشتریان پرتکرار این ماه</h3>' + custHtml + '</div>' +
      '<div class="dash-section"><h3>🕒 آخرین حواله‌ها <span class="more" onclick="switchTab(\'waybills\')">همه</span></h3>' + recentHtml + '</div>' +
      '</div>';
  }
  window.renderDashboard = renderDashboard;

  function ensureDashboardTab() {
    // panel
    let panel = $('tab-dashboard');
    if (!panel) {
      const main = $('main');
      if (!main) return;
      panel = document.createElement('div');
      panel.className = 'tab-content';
      panel.id = 'tab-dashboard';
      panel.innerHTML = '<div id="dashboardRoot"></div>';
      main.insertBefore(panel, main.firstChild);
    }
    // nav button - insert as first
    const nav = document.querySelector('.bottom-nav');
    if (nav && !nav.querySelector('[data-tab="dashboard"]')) {
      const btn = document.createElement('button');
      btn.className = 'nav-btn';
      btn.setAttribute('data-tab', 'dashboard');
      btn.setAttribute('onclick', "switchTab('dashboard')");
      btn.innerHTML = '<span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg></span><span class="nav-lbl">مدیریت</span>';
      nav.insertBefore(btn, nav.firstChild);
    }
  }

  const _st = window.switchTab;
  if (typeof _st === 'function' && !_st.__dash) {
    window.switchTab = function (tab) {
      const __m = document.getElementById('main');
      if (__m) [...__m.children].forEach(el => {
        if (el.classList.contains('tab-content')) return;
        if (tab === 'dashboard') { if (!el.hasAttribute('data-dash-hide')) el.setAttribute('data-dash-hide', '1'); el.style.display = 'none'; }
        else if (el.hasAttribute('data-dash-hide')) { el.removeAttribute('data-dash-hide'); el.style.display = ''; }
      });
      if (tab === 'dashboard') {
        document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
        const p = $('tab-dashboard'); if (p) p.classList.add('active');
        const b = document.querySelector('.nav-btn[data-tab="dashboard"]'); if (b) b.classList.add('active');
        renderDashboard();
        return;
      }
      return _st.apply(this, arguments);
    };
    window.switchTab.__dash = true;
  }

  const _ra = window.renderAll;
  if (typeof _ra === 'function' && !_ra.__dash) {
    window.renderAll = function () {
      const r = _ra.apply(this, arguments);
      try {
        if ($('tab-dashboard') && $('tab-dashboard').classList.contains('active')) renderDashboard();
      } catch (e) {}
      return r;
    };
    window.renderAll.__dash = true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    ensureDashboardTab();
    // optional: open dashboard first for managers after splash
    setTimeout(() => {
      ensureDashboardTab();
      // don't force tab change if user already navigated
    }, 100);
  });
})();



/* --- addon: phonebook cards + cash hero/quick --- */
(function () {
  const escJ = escJsAttrGlobal; // امن‌سازی مقدار درون on*="..." این بلوک
  const $ = id => document.getElementById(id);
  const esc_ = (s) => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const fa0 = n => (typeof faNum === 'function' ? faNum(n, 0) : String(Math.round(Number(n)||0)));

  function tripStatsByDriver() {
    // map phone/name/plate -> { lastDate, tripsMonth, trips }
    const mp = (typeof todayISO === 'function' ? todayISO() : new Date().toISOString().slice(0,10)).slice(0,7);
    const map = {};
    const keyOf = (name, phone, plate) => {
      const p = String(phone || '').replace(/\D/g, '');
      if (p) return 'p:' + p;
      if (plate) return 'pl:' + String(plate).trim();
      return 'n:' + String(name || '').trim();
    };
    (state.waybills || []).forEach(w => {
      (w.trips || []).forEach(tr => {
        const k = keyOf(tr.driver, tr.phone, tr.plate);
        if (k === 'n:') return;
        if (!map[k]) map[k] = { lastDate: '', trips: 0, tripsMonth: 0, name: tr.driver || '', phone: tr.phone || '', plate: tr.plate || '' };
        map[k].trips++;
        if (String(tr.date || w.date || '').startsWith(mp)) map[k].tripsMonth++;
        const dt = String(tr.date || w.date || '');
        if (dt >= map[k].lastDate) map[k].lastDate = dt;
      });
      // also legacy driver fields on waybill
      if (w.driver || w.driverPhone) {
        const k = keyOf(w.driver, w.driverPhone, w.vehicle);
        if (k === 'n:') return;
        if (!map[k]) map[k] = { lastDate: '', trips: 0, tripsMonth: 0, name: w.driver || '', phone: w.driverPhone || '', plate: w.vehicle || '' };
        map[k].trips++;
        if (String(w.date || '').startsWith(mp)) map[k].tripsMonth++;
        if (String(w.date || '') >= map[k].lastDate) map[k].lastDate = String(w.date || '');
      }
    });
    return map;
  }

  function matchStat(d, stats) {
    const p = String(d.phone || '').replace(/\D/g, '');
    if (p && stats['p:' + p]) return stats['p:' + p];
    if (d.plate && stats['pl:' + String(d.plate).trim()]) return stats['pl:' + String(d.plate).trim()];
    if (d.name && stats['n:' + String(d.name).trim()]) return stats['n:' + String(d.name).trim()];
    return null;
  }

  function initial(name) {
    const s = String(name || '').trim();
    return s ? s[0] : '?';
  }

  window.copyDriverCard = async function (id) {
    const d = (state.drivers || []).find(x => x.id === id);
    if (!d) return;
    const text = [d.name, d.phone, d.vt, d.plate, d.city].filter(Boolean).join(' | ');
    try {
      await navigator.clipboard.writeText(text);
      toast('مشخصات کپی شد');
    } catch (e) {
      toast(text);
    }
  };

  // Override renderDriverRegistry with card UI
  const _renderDrv = window.renderDriverRegistry;
  window.renderDriverRegistry = function () {
    const box = $('drvRegBox');
    if (!box) {
      if (typeof _renderDrv === 'function') return _renderDrv();
      return;
    }
    const q = ($('drvQ') ? $('drvQ').value : '').trim().toLowerCase();
    const fc = $('drvCity') ? $('drvCity').value : '';
    const fv = $('drvVt') ? $('drvVt').value : '';
    const listAll = state.drivers || [];
    // city/vt option builders may exist
    const cities = [...new Set(listAll.map(d => d.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fa'));
    const VEH = ['وانت بار','نیسان','تک محور','دو محور','تریلی','نیمه‌تریلی'];
    const cityOpts = '<option value="">همه شهرها</option>' + cities.map(c => '<option value="' + esc_(c) + '"' + (fc===c?' selected':'') + '>' + esc_(c) + '</option>').join('');
    const vOpts = '<option value="">همه ماشین‌ها</option>' + VEH.map(v => '<option value="' + v + '"' + (fv===v?' selected':'') + '>' + v + '</option>').join('');

    let list = listAll.filter(d =>
      (!fc || d.city === fc) &&
      (!fv || d.vt === fv) &&
      (!q || [d.name, d.phone, d.plate, d.city, d.vt].join(' ').toLowerCase().includes(q))
    );
    const stats = tripStatsByDriver();
    list = list.map(d => {
      const st = matchStat(d, stats);
      return Object.assign({}, d, { _st: st, _month: st ? st.tripsMonth : 0, _last: st ? st.lastDate : '' });
    }).sort((a,b) => (b._month - a._month) || String(a.name||'').localeCompare(String(b.name||''),'fa'));

    const topIds = new Set(list.filter(d => d._month > 0).slice(0, 3).map(d => d.id));

    box.innerHTML =
      '<div class="row"><input id="drvQ" placeholder="جستجوی راننده، تلفن یا پلاک" value="' + esc_(q) + '"></div>' +
      '<div class="row" style="margin-top:6px"><select id="drvCity">' + cityOpts + '</select><select id="drvVt">' + vOpts + '</select></div>' +
      '<div style="font-size:12px;color:var(--muted);margin:8px 0">' + fa0(list.length) + ' راننده' + (fc||fv ? ' (فیلتر)' : '') + '</div>' +
      (list.length ? list.map(d => {
        const star = topIds.has(d.id);
        // فقط ارقام مجاز است (همان phoneHref_ در app.js)؛ متن آزاد دفترچه
        // نباید داخل href بنشیند.
        const phone = String(d.phone || '').replace(/\s/g, '');
        const telHref = typeof window.phoneHref_ === 'function' ? window.phoneHref_('tel', phone) : '';
        const smsHref = typeof window.phoneHref_ === 'function' ? window.phoneHref_('sms', phone) : '';
        const tel = telHref;
        const sms = smsHref;
        const lastTxt = d._last
          ? ('آخرین بار: ' + (typeof faDate === 'function' ? faDate(d._last) : d._last) + (d._month ? ' · این ماه ' + d._month + ' سفر' : ''))
          : 'هنوز در بارگیری ثبت نشده';
        return '<div class="drv-card' + (star ? ' star' : '') + '">' +
          '<div class="drv-top">' +
          '<div class="drv-avatar">' + esc_(initial(d.name)) + '</div>' +
          '<div style="flex:1;min-width:0">' +
          '<div class="drv-name">' + esc_(d.name) + (star ? ' <span class="drv-star-badge">★ ثابت</span>' : '') + '</div>' +
          '<div class="drv-meta">' + esc_(d.phone || 'بدون تلفن') +
          '<br>' + esc_(d.vt || 'ماشین نامشخص') + (d.city ? ' · ' + esc_(d.city) : '') + '</div>' +
          (d.plate ? '<div class="drv-plate">' + esc_(d.plate) + '</div>' : '') +
          '<div class="drv-last">' + lastTxt + '</div>' +
          '</div></div>' +
          '<div class="drv-actions">' +
          (tel ? '<a class="btn btn-primary btn-sm" href="' + tel + '">📞 تماس</a>' : '') +
          (sms ? '<a class="btn btn-outline btn-sm" href="' + sms + '">💬 پیام</a>' : '') +
          '<button type="button" class="btn btn-outline btn-sm" onclick="copyDriverCard(\'' + escJ(d.id) + '\')">کپی</button>' +
          '<button type="button" class="btn btn-outline btn-sm" onclick="drvEdit(\'' + escJ(d.id) + '\')">ویرایش</button>' +
          '<button type="button" class="btn btn-outline btn-sm" onclick="drvDelete(\'' + escJ(d.id) + '\')">حذف</button>' +
          '</div></div>';
      }).join('') : '<div class="empty">راننده‌ای پیدا نشد</div>');

    ['drvQ','drvCity','drvVt'].forEach(id => {
      const el = $(id);
      if (el) el.oninput = () => renderDriverRegistry();
    });
  };

  /* ----- Cash hero + quick buttons ----- */
  function money(n) {
    return fa0(n) + ' تومان';
  }

  function enhanceCashUI() {
    const root = $('more-cash');
    if (!root) return;
    let hero = $('cashHero');
    if (!hero) {
      hero = document.createElement('div');
      hero.id = 'cashHero';
      hero.className = 'cash-hero'; hero.style.setProperty('color','var(--gold-soft)','important');
      root.insertBefore(hero, root.firstChild);
    }
    const today = (typeof todayISO === 'function' ? todayISO() : new Date().toISOString().slice(0,10));
    const cash = state.cash || [];
    const bal = cash.reduce((s,c) => s + ((String(c.type||'').startsWith('in-')) ? Number(c.amount)||0 : -(Number(c.amount)||0)), 0);
    const day = cash.filter(c => c.date === today);
    const dayIn = day.filter(c => String(c.type||'').startsWith('in-')).reduce((s,c)=>s+(Number(c.amount)||0),0);
    const dayOut = day.filter(c => !String(c.type||'').startsWith('in-')).reduce((s,c)=>s+(Number(c.amount)||0),0);
    hero.innerHTML =
      '<div class="ch-label" style="color:var(--gold-soft) !important">موجودی فعلی صندوق</div>' +
      '<div class="ch-bal" style="color:var(--gold-soft) !important">' + money(bal) + '</div>' +
      '<div class="ch-today" style="color:var(--gold-soft) !important">' +
      '<span>امروز +' + fa0(dayIn) + '</span>' +
      '<span>امروز −' + fa0(dayOut) + '</span>' +
      '<span>خالص ' + fa0(dayIn - dayOut) + '</span>' +
      '</div>';

    // quick buttons near form
    const formCard = root.querySelector('.card');
    if (formCard && !$('cashQuick')) {
      const q = document.createElement('div');
      q.id = 'cashQuick';
      q.className = 'cash-quick';
      q.innerHTML =
        '<button type="button" class="btn btn-primary" onclick="cashQuick(\'in-barbari\')">💰 دریافت باربری</button>' +
        '<button type="button" class="btn btn-outline" onclick="cashQuick(\'in-pallet\')">🅿️ فروش پالت</button>' +
        '<button type="button" class="btn btn-outline" onclick="cashQuick(\'out-forklift\')">🏗️ لیفتراک</button>' +
        '<button type="button" class="btn btn-outline" onclick="cashQuick(\'out-breakfast\')">☕ هزینه انبار</button>';
      const h = formCard.querySelector('h3');
      if (h && h.nextSibling) formCard.insertBefore(q, h.nextSibling);
      else formCard.insertBefore(q, formCard.firstChild);
    }
  }

  window.cashQuick = function (type) {
    const sel = $('cashType');
    if (sel) {
      sel.value = type;
      if (typeof cashTypeChanged === 'function') cashTypeChanged();
    }
    const amount = $('cashAmount');
    if (amount) amount.focus();
    toast('نوع انتخاب شد — مبلغ را بزن و ثبت کن');
  };

  const _renderCash = window.renderCash;
  window.renderCash = function () {
    if (typeof _renderCash === 'function') _renderCash();
    try { enhanceCashUI(); } catch (e) {}
  };

  // also when showMore cash
  const _showMore = window.showMore;
  if (typeof _showMore === 'function') {
    window.showMore = function (k) {
      const r = _showMore.apply(this, arguments);
      if (k === 'cash') setTimeout(() => { try { enhanceCashUI(); if (typeof renderCash==='function') renderCash(); } catch(e){} }, 30);
      if (k === 'book') setTimeout(() => { try { if (typeof renderDriverRegistry==='function') renderDriverRegistry(); } catch(e){} }, 30);
      return r;
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      try {
        if (typeof renderDriverRegistry === 'function') renderDriverRegistry();
        enhanceCashUI();
      } catch (e) {}
    }, 400);
  });
})();



/* --- addon: reliability layer (offline, SW update, online resume) --- */
(function () {
  const $ = id => document.getElementById(id);

  function ensureNetBanner() {
    let b = $('netBanner');
    if (!b) {
      b = document.createElement('div');
      b.id = 'netBanner';
      b.className = 'net-banner';
      document.body.insertBefore(b, document.body.firstChild);
    }
    return b;
  }

  function setOfflineUI(offline) {
    const b = ensureNetBanner();
    if (offline) {
      b.className = 'net-banner show offline';
      b.textContent = 'بدون اینترنت — کار روی همین گوشی ادامه دارد؛ داده محلی ذخیره می‌شود';
    } else {
      b.className = 'net-banner show online-back';
      b.textContent = 'اینترنت برگشت — در صورت نیاز از بخش اتصال، دریافت/ارسال ابر را بزن';
      setTimeout(() => {
        if (navigator.onLine) {
          b.classList.remove('show');
          b.className = 'net-banner';
        }
      }, 4500);
    }
  }

  function flashSaved() {
    let host = document.querySelector('.header-title h1') || document.querySelector('header h1');
    if (!host) return;
    let d = $('autosaveDot');
    if (!d) {
      d = document.createElement('span');
      d.id = 'autosaveDot';
      d.className = 'autosave-dot';
      d.title = 'ذخیره خودکار فعال';
      host.appendChild(d);
    }
    d.classList.remove('pulse');
    void d.offsetWidth;
    d.classList.add('pulse');
  }

  // wrap saveState to pulse indicator
  function hookSave() {
    const o = window.saveState;
    if (typeof o !== 'function') return;
    // اگر قبلاً یک hook دیگر (مثلاً همگام‌سازی جایگاه‌ها) پیچیده شده،
    // همان زنجیره ادامه می‌یابد ولی دیگر دوباره پیچیده نمی‌شود.
    if (window.saveState.__reliab) return;
    window.saveState = function () {
      const r = o.apply(this, arguments);
      try { flashSaved(); } catch (e) {}
      // مقدار بازگشتی تابع اصلی حفظ می‌شود (قبلاً همیشه undefined بود)
      return r !== false ? r : false;
    };
    window.saveState.__reliab = true;
  }

  // Service Worker update prompt
  function watchSW() {
    if (!('serviceWorker' in navigator)) return;
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      // soft reload after new SW takes control when user clicked update
    });

    navigator.serviceWorker.getRegistration().then(reg => {
      if (!reg) return;
      const showBar = (worker) => {
        let bar = $('swUpdateBar');
        if (!bar) {
          bar = document.createElement('div');
          bar.id = 'swUpdateBar';
          bar.className = 'sw-update-bar';
          bar.innerHTML = '<span>نسخه جدید برنامه آماده است</span><button type="button" id="swUpdateBtn">بروزرسانی</button>';
          document.body.appendChild(bar);
          // هماهنگی با sw.js: حالا skipWaiting فقط با پیام کاربر انجام می‌شود،
          // پس صفحه باید تا فعال‌شدن نسخه‌ی جدید صبر کند و بعد یک‌بار reload کند.
          bar.querySelector('#swUpdateBtn').onclick = () => {
            try { bar.classList.remove('show'); } catch (e) {}
            if (!worker || worker.state !== 'installed') { window.location.reload(); return; }
            let reloaded = false;
            const doReload = () => {
              if (reloaded) return;
              reloaded = true;
              window.location.reload();
            };
            try {
              if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
                navigator.serviceWorker.addEventListener('controllerchange', doReload, { once: true });
              }
              worker.postMessage({ type: 'SKIP_WAITING' });
            } catch (e) { doReload(); return; }
            // اگر controllerchange نیامد، پس از کمی صبر یک‌بار reload می‌کنیم
            setTimeout(doReload, 1500);
          };
        }
        bar.classList.add('show');
      };

      if (reg.waiting) showBar(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showBar(nw);
          }
        });
      });

      // periodic check while page open
      setInterval(() => { try { reg.update(); } catch (e) {} }, 15 * 60 * 1000);
    });
  }

  // Online / offline
  window.addEventListener('offline', () => setOfflineUI(true));
  window.addEventListener('online', () => {
    setOfflineUI(false);
    try {
      if (typeof toast === 'function') toast('آنلاین شدید');
    } catch (e) {}
  });

  // When tab becomes visible again: quiet health check
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!navigator.onLine) setOfflineUI(true);
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then(r => r && r.update());
      }
    } catch (e) {}
  });

  // Safety: flush state on page hide (mobile backgrounding)
  // فقط وقتی چیزی از آخرین ذخیره تغییر کرده باشد؛ در غیر این صورت هر بار
  // جابه‌جایی تب/بازگشت به خانه یک نوشتن اضافی در localStorage می‌شد.
  function flushIfDirty_(why) {
    try {
      if (typeof window.stateIsDirty_ === 'function' && !window.stateIsDirty_()) return;
      if (typeof saveState === 'function') saveState();
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushIfDirty_('hidden');
  });
  window.addEventListener('pagehide', () => flushIfDirty_('pagehide'));

  document.addEventListener('DOMContentLoaded', () => {
    hookSave();
    watchSW();
    if (!navigator.onLine) setOfflineUI(true);
    // small boot toast once
    setTimeout(() => {
      try {
        if (!navigator.onLine && typeof toast === 'function') {
          toast('حالت آفلاین فعال است');
        }
      } catch (e) {}
    }, 800);
  });
})();

/* v4.2: لمس روی نام کالا در موجودی، کارتکس همان کالا را باز می‌کند */
document.addEventListener('click', function (e) {
  const td = e.target && e.target.closest && e.target.closest('#tab-inventory td');
  if (!td || e.target.closest('button,input,select,textarea,label')) return;
  const tr = td.parentElement;
  if (!tr || tr.parentElement.tagName !== 'TBODY' || td !== tr.children[1]) return;
  const btn = tr.querySelector('button[onclick*="itemKardex"]');
  if (btn) btn.click();
});

/* v4.3: کشیدن ردیف کالا به راست = ایکون‌های ویرایش و کارتکس؛ بدون چیپ کمبودها و بدون کارت کار روزانه؛ لوگوی شروع بدون قاب */
(function () {
  const old = document.getElementById('todayQueue'); if (old) old.remove();
  window.mountTodayQueue = function () { const o = document.getElementById('todayQueue'); if (o) o.remove(); };
  window.renderTodayQueue = function () {};
  const lc = document.getElementById('lowStockChip'); if (lc) lc.remove();
  window.ensureLowStockChip = function () {};

  let sx = 0, sy = 0, sTr = null;
  document.addEventListener('touchstart', e => {
    const tr = e.target.closest && e.target.closest('#tab-inventory tbody tr[data-item-id]');
    if (!tr || e.target.closest('button,input,select,textarea,label,.swipe-strip')) { sTr = null; return; }
    sTr = tr; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!sTr) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    const tr = sTr; sTr = null;
    if (dx < 60 || Math.abs(dy) > 30) return;
    const id = tr.getAttribute('data-item-id');
    if (!id) return;
    const isArchived = tr.getAttribute('data-archived') === '1';
    document.querySelectorAll('.swipe-strip').forEach(x => x.remove());
    const strip = document.createElement('tr'); strip.className = 'swipe-strip';
    const td = document.createElement('td'); td.colSpan = tr.children.length;
    td.innerHTML = isArchived
      ? '<button class="btn btn-gold btn-sm swipe-btn" data-act="restore">♻️ بازگردانی</button><button class="btn btn-outline btn-sm swipe-btn" data-act="kardex">📒 کارتکس</button><button class="btn btn-outline btn-sm swipe-btn" data-act="close">بستن</button>'
      : '<button class="btn btn-primary btn-sm swipe-btn" data-act="edit">✏️ ویرایش</button><button class="btn btn-outline btn-sm swipe-btn" data-act="kardex">📒 کارتکس</button><button class="btn btn-danger btn-sm swipe-btn" data-act="delete">🗑️ بایگانی</button><button class="btn btn-outline btn-sm swipe-btn" data-act="close">بستن</button>';
    strip.appendChild(td); tr.parentNode.insertBefore(strip, tr.nextSibling);
    td.querySelectorAll('.swipe-btn').forEach(btn => {
      btn.onclick = () => {
        const act = btn.getAttribute('data-act');
        strip.remove();
        if (act === 'edit') editItem(id);
        else if (act === 'kardex') itemKardex(id);
        else if (act === 'delete') deleteItem(id);
        else if (act === 'restore') restoreArchivedItem_(id);
      };
    });
  }, { passive: true });
})();

/* v4.4: حذف بخش‌های اضافی: نوار وضعیت، میکروفون‌ها، و کمبودها از داشبورد */
(function () {
  const style = document.createElement('style');
  style.textContent = '#statusStrip, .status-strip, .voice-fab, #voiceFab, [onclick*="voiceInput"], [onclick*="voiceCommand"] { display: none !important; }';
  document.head.appendChild(style);
  function pruneDashboard(root) {
    root.querySelectorAll('.dash-kpi').forEach(k => { const t = (k.querySelector('.k') || {}).textContent || ''; if (t.indexOf('کمبود') >= 0) k.remove(); });
    root.querySelectorAll('.dash-section').forEach(s => { const h = (s.querySelector('h3') || {}).textContent || ''; if (h.indexOf('کمبود') >= 0) s.remove(); });
  }
  let pending = false;
  const obs = new MutationObserver((muts) => { if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return; if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; pruneDashboard(document.body); }); });
  document.addEventListener('DOMContentLoaded', () => { pruneDashboard(document.body); obs.observe(document.body, { childList: true, subtree: true }); });
  if (document.readyState !== 'loading') { pruneDashboard(document.body); obs.observe(document.body, { childList: true, subtree: true }); }
})();


/* ===== Compact inventory tools: keep the mobile inventory tab calm ===== */
(function () {
  function setupInventoryQuickPanels_() {
    const tab = document.getElementById('tab-inventory');
    if (!tab || document.getElementById('inventoryQuickTools')) return;
    const cards = Array.from(tab.children).filter(el => el.classList && el.classList.contains('card'));
    const findCard = text => cards.find(el => (el.querySelector('h3')?.textContent || '').includes(text));
    const locationGuide = findCard('راهنمای جایگاه');
    const locationMap = findCard('نقشه جایگاه');
    const incoming = findCard('حواله ورودی');
    const manual = findCard('افزودن کالای دستی');
    if (!locationGuide && !locationMap && !incoming && !manual) return;

    const toolbar = document.createElement('div');
    toolbar.id = 'inventoryQuickTools';
    toolbar.className = 'inventory-quick-tools';
    toolbar.innerHTML =
      '<button type="button" class="quick-tool-btn" data-panel="entry" aria-expanded="false"><span class="quick-tool-icon">📦</span><span><b>ورود کالا</b><small>حواله شرکت و کالای دستی</small></span><span class="quick-tool-chevron">⌄</span></button>' +
      '<button type="button" class="quick-tool-btn" data-panel="location" aria-expanded="false"><span class="quick-tool-icon">📍</span><span><b>جایگاه</b><small>راهنما و نقشه انبار</small></span><span class="quick-tool-chevron">⌄</span></button>';

    const makePanel = (id, title, children) => {
      const panel = document.createElement('section');
      panel.id = id;
      panel.className = 'inventory-collapsible-panel';
      panel.hidden = true;
      panel.setAttribute('aria-label', title);
      children.filter(Boolean).forEach(child => panel.appendChild(child));
      return panel;
    };
    const entryPanel = makePanel('inventoryEntryPanel', 'فرم‌های ورود کالا', [incoming, manual]);
    const locationPanel = makePanel('inventoryLocationPanel', 'ابزارهای جایگاه', [locationGuide, locationMap]);
    const anchor = [locationGuide, locationMap, incoming, manual].find(Boolean);
    // نشانه‌ی درج باید فرزند همین تب باشد؛ وگرنه کارت‌های ورود گم می‌شدند
    const ref = anchor && anchor.parentNode === tab ? anchor : tab.firstChild;
    tab.insertBefore(toolbar, ref);
    if (incoming || manual) tab.insertBefore(entryPanel, toolbar.nextSibling);
    if (locationGuide || locationMap) tab.insertBefore(locationPanel, (entryPanel.parentNode === tab ? entryPanel : toolbar).nextSibling);

    toolbar.querySelectorAll('.quick-tool-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.panel === 'entry' ? 'inventoryEntryPanel' : 'inventoryLocationPanel';
        const panel = document.getElementById(id);
        const willOpen = !!panel && panel.hidden;
        document.querySelectorAll('.inventory-collapsible-panel').forEach(p => { p.hidden = true; });
        toolbar.querySelectorAll('.quick-tool-btn').forEach(b => b.setAttribute('aria-expanded', 'false'));
        if (panel && willOpen) {
          panel.hidden = false;
          btn.setAttribute('aria-expanded', 'true');
          panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }
  window.setupInventoryQuickPanels_ = setupInventoryQuickPanels_;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(setupInventoryQuickPanels_, 0));
  else setTimeout(setupInventoryQuickPanels_, 0);
})();

/* v4.x-incoming: فرم حواله‌ی ورودی شرکت کم‌حجم‌تر شد؛ فیلدهای اصلی بالا، بقیه زیر «جزئیات بیشتر» (همه‌ی فیلدها حفظ می‌شوند) */
(function () {
  const ROW_MORE = ['کارتن در پالت', 'تعداد پالت', 'وزن هر کارتن', 'ارزش هر متر', 'جایگاه', 'توضیحات', 'ارزش'];
  const HEAD_MORE = ['inPallets', 'inWeight', 'inPrice', 'inValue', 'inNotes'];
  function tidy() {
    document.querySelectorAll('#inItems .incoming-item-row').forEach(row => {
      if (row.dataset.tidy) return; row.dataset.tidy = '1';
      const det = document.createElement('details'); det.className = 'in-more';
      det.style.cssText='margin-top:6px;grid-column:1/-1';
      det.innerHTML = '<summary style="cursor:pointer;font-size:12px;color:var(--brand-ink)">جزئیات بیشتر (اختیاری)</summary>';
      const grid = document.createElement('div'); grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px';
      det.appendChild(grid);
      Array.from(row.children).forEach(ch => {
        const lab = ((ch.querySelector('label') || {}).textContent || '').trim();
        if (lab && ROW_MORE.some(s => lab.indexOf(s) >= 0)) grid.appendChild(ch);
      });
      if (grid.children.length) row.appendChild(det);
    });
    const first = document.getElementById('inPallets');
    if (first && !first.dataset.tidy) {
      first.dataset.tidy = '1';
      const box = document.createElement('details'); box.className = 'in-more'; box.style.cssText='margin:8px 0';
      box.innerHTML = '<summary style="cursor:pointer;font-size:12px;color:var(--brand-ink)">جزئیات رسید: پالت، وزن، قیمت و ارزش (اختیاری)</summary>';
      const grid = document.createElement('div'); grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px';
      box.appendChild(grid);
      HEAD_MORE.forEach(id => { const el = document.getElementById(id); if (!el) return; const holder = el.parentElement; if (holder && holder.parentElement && holder !== grid) grid.appendChild(holder); });
      const anchor = document.querySelector('#inItems') || null;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
    }
  }
  let scheduled = false;
  const run = () => { if (scheduled) return; scheduled = true; requestAnimationFrame(() => { scheduled = false; try { tidy(); } catch (e) {} }); };
  new MutationObserver((muts) => { if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return; run(); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', run);
  run();
})();

/* v4.8: ورود کالا (حواله‌ی ورودی شرکت و کالای دستی) با یک ایکون در صفحه‌ی جدا باز می‌شود؛ صفحه‌ی موجودی خلوت می‌ماند */
(function () {
  let done = false;
  function build() {
    if (done) return true;
    const tb = document.getElementById('inventoryQuickTools');
    const panel = document.getElementById('inventoryEntryPanel');
    if (!tb || !panel) return false;
    const old = tb.querySelector('[data-panel="entry"]'); if (!old) return false;
    const btn = old.cloneNode(true); old.parentNode.replaceChild(btn, old);
    const sheet = document.createElement('div'); sheet.id = 'entrySheet';
    sheet.style.cssText='display:none;position:fixed;inset:0;z-index:100040;background:var(--warn-bg);overflow:auto;direction:rtl;padding:12px 12px 90px;color: var(--text)';
    sheet.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:17px;color:var(--brand-ink)">📦 ورود کالا</b><button type="button" id="entryClose" class="btn btn-outline">✕ بستن</button></div><div id="entryBody"></div>';
    document.body.appendChild(sheet);
    const body = sheet.querySelector('#entryBody');
    const openSheet = () => { Array.from(panel.children).forEach(c => body.appendChild(c)); panel.hidden = true; sheet.style.display = 'block'; sheet.scrollTop = 0; };
    const closeSheet = () => { Array.from(body.children).forEach(c => panel.appendChild(c)); sheet.style.display = 'none'; };
    btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openSheet(); });
    sheet.querySelector('#entryClose').addEventListener('click', closeSheet);
    panel.hidden = true; done = true; return true;
  }
  const tryBuild = () => { try { build(); } catch (e) {} };
  const entryObs = new MutationObserver(() => { if (!done) tryBuild(); if (done) entryObs.disconnect(); }); entryObs.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', tryBuild);
  tryBuild();
})();

/* v4.9b: دکمه‌های عملیات ردیف موجودی به آیکون تبدیل شوند تا ستون‌ها داخل صفحه جا شوند؛ عنوان هر دکمه نام کامل را نشان می‌دهد */
(function () {
  const MAP = { 'ویرایش': '✏️', 'کارتکس': '📒', 'حذف': '🗑️' };
  function iconize() {
    document.querySelectorAll('#tab-inventory table button').forEach(b => {
      const t = (b.textContent || '').trim();
      if (MAP[t]) { b.title = t; b.textContent = MAP[t]; b.style.padding = '2px 3px'; b.style.minWidth = '0'; }
    });
  }
  let sch = false;
  const invHost = document.getElementById('tab-inventory') || document.body;
  new MutationObserver((muts) => { if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return; if (sch) return; sch = true; requestAnimationFrame(() => { sch = false; iconize(); }); })
    .observe(invHost, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', iconize);
  iconize();
})();

/* v5.1: تیک تأیید بزرگ بعد از هر ثبت/ذخیره؛ صدای کوتاه اختیاری (از تنظیمات روشن یا خاموش می‌شود) */
(function () {
  const OK = /ثبت شد|ذخیره شد|منتشر شد|تأیید شد|فرستاده شد|حذف شد|منتقل شد|برگشت به فهرست|بارگیری ثبت/;
  const sfxOn = () => localStorage.getItem('sfxOn') === '1';
  let host = null, timer = null;
  function ensureHost() {
    if (host) return host;
    host = document.createElement('div'); host.id = 'okTick';
    host.innerHTML = '<div class="ok-disc"><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M14 31 L25 42 L46 19"/></svg></div>';
    document.body.appendChild(host); return host;
  }
  function tick() {
    const el = ensureHost(); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(timer); timer = setTimeout(() => el.classList.remove('show'), 1250);
  }
  function beep() {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = window.__sfxCtx || (window.__sfxCtx = new C());
      const o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(ctx.destination);
      o.type = 'sine'; o.frequency.setValueAtTime(660, ctx.currentTime); o.frequency.setValueAtTime(990, ctx.currentTime + .09);
      g.gain.setValueAtTime(.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.12, ctx.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .26);
      o.start(); o.stop(ctx.currentTime + .28);
    } catch (e) {}
  }
  const prev = window.toast;
  if (typeof prev === 'function') {
    window.toast = function (m) {
      try { if (OK.test(String(m))) { tick(); if (sfxOn()) beep(); } } catch (e) {}
      return prev.apply(this, arguments);
    };
  }
  // دکمه‌ی صدا در تنظیمات
  function sfxCard() {
    const t = document.getElementById('tab-settings'); if (!t || document.getElementById('sfxCard')) return;
    const c = document.createElement('div'); c.className = 'card'; c.id = 'sfxCard';
    c.innerHTML = '<h3>🔔 تأیید با صدا</h3><div style="font-size:12px;color:var(--ink-2);margin-bottom:8px">بعد از هر ثبت یا ذخیره، تیک سبز می‌آید. صدای کوتاه هم اگر روشن باشد پخش می‌شود.</div><button type="button" class="btn btn-outline btn-block" id="sfxBtn"></button>';
    t.insertBefore(c, t.firstChild);
    const b = c.querySelector('#sfxBtn');
    const label = () => { b.textContent = sfxOn() ? '🔊 صدا روشن است (برای خاموش لمس کنید)' : '🔈 صدا خاموش است (برای روشن کردن لمس کنید)'; };
    b.onclick = () => { localStorage.setItem('sfxOn', sfxOn() ? '0' : '1'); label(); if (sfxOn()) beep(); };
    label();
  }
  let sch = false;
  new MutationObserver((muts) => { if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return; if (sch) return; sch = true; requestAnimationFrame(() => { sch = false; sfxCard(); }); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', sfxCard); sfxCard();
})();

/* v5.2: بارگیری با کارتن، متراژ یا برگ؛ همه به کارتن تبدیل می‌شوند (همان قاعده‌ی حواله) */
function unitToCartons_(item, v, unit) {
  const m = Number(item && item.m2PerCarton) || 0;
  const n = parseFloat(typeof toEnNum === 'function' ? toEnNum(v) : v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (unit === 'm2') return m > 0 ? +(n / m).toFixed(4) : 0;
  if (unit === 'sheet') {
    const sheet = (typeof sheetM2 === 'function') ? sheetM2(item && item.size) : 0;
    return (m > 0 && sheet > 0) ? +((n * sheet) / m).toFixed(4) : 0;
  }
  return +n.toFixed(4);
}
window.unitToCartons_ = unitToCartons_;

/* v5.2: کارتن، متراژ یا برگ در فرم بارگیری — ورودی اعشاری است و یکای مناسب را انتخاب می‌کنید */
(function () {
  const addUnits = () => {
    document.querySelectorAll('.tp-qty').forEach(inp => {
      if (inp.dataset.unitAdded) return;
      inp.dataset.unitAdded = '1';
      inp.removeAttribute('max'); inp.setAttribute('step', 'any'); inp.style.width = '78px';
      if (!(inp.nextElementSibling && inp.nextElementSibling.classList.contains('tp-unit'))) {
        const s = document.createElement('select'); s.className = 'tp-unit'; s.style.cssText='width:auto;padding:8px 6px;margin-right:4px';
        s.innerHTML = '<option value="carton">کارتن</option><option value="m2">متراژ</option><option value="sheet">برگ</option>';
        inp.insertAdjacentElement('afterend', s);
      }
    });
  };
  const base = window.openTripModal;
  if (typeof base === 'function') {
    window.openTripModal = function () {
      const r = base.apply(this, arguments);
      setTimeout(addUnits, 0);
      return r;
    };
  }
  let sch = false;
  new MutationObserver((muts) => { if (muts && muts.length && muts.every(m => m.target && m.target.closest && m.target.closest('#invBody'))) return; if (sch) return; sch = true; requestAnimationFrame(() => { sch = false; addUnits(); }); })
    .observe(document.body, { childList: true, subtree: true });
})();


/* v5.3: نصب روی صفحهٔ اصلی */
(function () {
  let deferred = null;
  function ensureBtn() {
    let btn = document.getElementById('pwaInstallBtn');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'pwaInstallBtn';
    btn.textContent = 'نصب برنامه';
    btn.style.cssText='position:fixed;left:12px;bottom:78px;z-index:100060;background:var(--accent-bright);color:var(--surface);border:1px solid color-mix(in srgb, var(--accent-bright) 55%, transparent);border-radius:999px;padding:10px 16px;font:inherit;font-weight:800;box-shadow:0 8px 18px color-mix(in srgb, var(--black-gloss) 28%, transparent);display:none';
    document.body.appendChild(btn);
    btn.addEventListener('click', async function () {
      if (deferred) {
        deferred.prompt();
        try { await deferred.userChoice; } catch (e) {}
        deferred = null;
        btn.style.display = 'none';
        return;
      }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
      alert(ios
        ? 'در Safari دکمه اشتراک را بزنید و «افزودن به صفحهٔ اصلی» را انتخاب کنید.'
        : 'از منوی Chrome (سه نقطه) گزینهٔ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزنید. اگر نیست، یک بار اینترنت را وصل کنید و صفحه را تازه کنید.');
    });
    return btn;
  }
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) return;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    ensureBtn().style.display = 'block';
  });
  window.addEventListener('appinstalled', function () {
    const btn = document.getElementById('pwaInstallBtn');
    if (btn) btn.style.display = 'none';
    deferred = null;
  });
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (!deferred && !document.getElementById('pwaInstallBtn')) ensureBtn().style.display = 'block';
      else if (!deferred) ensureBtn().style.display = 'block';
    }, 2500);
  });
})();

/* --- addon: منوی سه‌خط سربرگ (جایگزین دکمهٔ گوشه/نوار پایین) --- */
(function () {
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }
  ready(function () {
    const btn = document.getElementById('navToggle');
    const nav = document.getElementById('appNav');
    const backdrop = document.getElementById('navBackdrop');
    if (!btn || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('open', open);
      document.body.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      const menuStar = document.querySelector('.orbit-menu'); if (menuStar) menuStar.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (backdrop) backdrop.classList.toggle('show', open);
    }
    window.toggleAppNav = function () { setOpen(!nav.classList.contains('open')); };
    window.closeAppNav = function () { setOpen(false); };

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      window.toggleAppNav();
    });
    if (backdrop) backdrop.addEventListener('click', function () { setOpen(false); });
    // انتخاب هر بخش، منو را می‌بندد
    nav.querySelectorAll('.nav-btn').forEach(function (b) {
      b.addEventListener('click', function () { setTimeout(function () { setOpen(false); }, 120); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('open')) return;
      if (nav.contains(e.target) || btn.contains(e.target) || (e.target.closest && e.target.closest('.orbit-menu'))) return;
      setOpen(false);
    });
  });
})();

/* --- addon: دکمهٔ برگشت سربرگ + کلید برگشتِ گوشی (v6.2.1) --- */
(function () {
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }
  ready(function () {
    const back = document.getElementById('navBack');
    if (!back || typeof window.switchTab !== 'function') return;
    const stack = [];
    let fromPop = false;
    function activeTab() {
      const el = document.querySelector('.tab-content.active');
      return el && el.id ? el.id.replace(/^tab-/, '') : 'inventory';
    }
    let cur = activeTab();
    function sync(t) {
      back.hidden = (t === 'inventory');
      document.body.classList.toggle('not-home', t !== 'inventory');
    }
    const orig = window.switchTab;
    window.switchTab = function (t) {
      const prev = cur;
      const r = orig.apply(this, arguments);
      if (t !== cur) {
        if (!fromPop) { stack.push(prev); try { history.pushState({ tab: t }, ''); } catch (e) {} }
        cur = t;
        try { window.scrollTo(0, 0); } catch (e) {}
      }
      sync(t);
      return r;
    };
    function goBack() {
      const prev = stack.length ? stack.pop() : 'inventory';
      if (prev === cur) { sync(cur); return; }
      fromPop = true;
      try { window.switchTab(prev); } finally { fromPop = false; }
    }
    back.addEventListener('click', function () {
      if (stack.length) { try { history.back(); return; } catch (e) {} }
      goBack();
    });
    window.addEventListener('popstate', function () { if (cur !== 'inventory') goBack(); });
    sync(cur);
  });
})();

/* --- addon: صفحه‌ی اصلی ورق‌زدنی (v6.3.2: نئون رنگی + صدا) --- */
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  const EN = { 'حواله خروجی': 'OUTBOUND', 'حواله ورودی': 'INBOUND', 'بارگیری': 'LOADING', 'حواله‌های ثبت‌شده': 'ARCHIVE', 'موجودی': 'STOCK', 'گزارش روزانه': 'DAILY' };
  const NEON = { 'حواله خروجی': 'var(--accent-bright)', 'حواله ورودی': 'var(--success)', 'بارگیری': 'var(--accent-bright)', 'حواله‌های ثبت‌شده': 'var(--accent-bright)', 'موجودی': 'var(--accent-bright)', 'گزارش روزانه': 'var(--accent-bright)' };
  const SUBS = { 'حواله خروجی': 'ثبت خروج کالا', 'حواله ورودی': 'خرید از شرکت / دستی', 'بارگیری': 'ماندهٔ بار امروز', 'حواله‌های ثبت‌شده': 'جستجو و چاپ', 'موجودی': 'متراژ، کارتن، پالت', 'گزارش روزانه': 'خلاصهٔ امروز' };
  const KEY = 'setareh_pager_sound';
  let ctx = null;
  function soundOn() { return localStorage.getItem(KEY) !== '0'; }
  function beep(freq, dur, type) {
    if (!soundOn()) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur + 0.02);
    } catch (e) {}
  }
  ready(function () {
    document.querySelectorAll('.card').forEach(function (c) {
      if (/کار امروز انبار/.test(c.textContent) && !c.closest('nav.nh')) c.classList.add('home-today');
    });
    const grid = document.querySelector('nav.nh .nh-grid');
    if (!grid) return;
    const rowEl = document.querySelector('nav.nh .nh-row');
    if (rowEl && rowEl.parentElement !== grid) grid.appendChild(rowEl);
    const tiles = [...grid.children];
    tiles.forEach(function (t) {
      const lbl = (t.querySelector('.nh-t') || t).textContent.trim();
      t.style.setProperty('--n', 'var(--accent-bright)');
      if (!t.querySelector('.nh-sub')) {
        const sp = document.createElement('span'); sp.className = 'nh-sub'; sp.textContent = SUBS[lbl] || '';
        (t.querySelector('.nh-t') || t).insertAdjacentElement('afterend', sp);
      }
      if (!t.querySelector('.nh-en')) {
        const en = document.createElement('span'); en.className = 'nh-en'; en.textContent = EN[lbl] || 'SETAREH';
        t.insertBefore(en, t.firstChild);
      }
    });
    const bar = document.createElement('div'); bar.className = 'pager-bar';
    const dots = document.createElement('div'); dots.className = 'pager-dots';
    tiles.forEach(function () { dots.appendChild(document.createElement('i')); });
    const sbtn = document.createElement('button'); sbtn.type = 'button'; sbtn.className = 'pager-sound';
    function paintSound() { sbtn.textContent = soundOn() ? 'صدا' : 'ساکت'; sbtn.setAttribute('aria-label', soundOn() ? 'خاموش کردن صدا' : 'روشن کردن صدا'); }
    sbtn.addEventListener('click', function () { localStorage.setItem(KEY, soundOn() ? '0' : '1'); paintSound(); beep(880, 0.08); });
    paintSound();
    bar.appendChild(dots); bar.appendChild(sbtn);
    const hint = document.createElement('p'); hint.className = 'deck-hint'; hint.textContent = 'کارت را بچرخانید، سپس کارت روبرو را لمس کنید';
    grid.insertAdjacentElement('afterend', bar);
    bar.insertAdjacentElement('afterend', hint);
    let last = -1;
    function update() {
      if (document.body.classList.contains('galaxy-home')) {
        tiles.forEach(function (t) { t.classList.remove('is-front'); });
        return;
      }
      const r = grid.getBoundingClientRect(); const cx = r.left + r.width / 2; let bi = 0, bd = 1e9;
      tiles.forEach(function (t, i) {
        const b = t.getBoundingClientRect(); const d = Math.abs(b.left + b.width / 2 - cx);
        if (d < bd) { bd = d; bi = i; }
        const k = Math.max(0, 1 - d / (r.width * 0.55));
        const ang = Math.max(-1, Math.min(1, (b.left + b.width / 2 - cx) / (b.width * 0.85)));
        t.style.setProperty('--k', k.toFixed(3));
        t.style.setProperty('--ang', ang.toFixed(3));
      });
      tiles.forEach(function (t, i) { t.classList.toggle('is-front', i === bi); });
      [...dots.children].forEach(function (x, i) { x.classList.toggle('on', i === bi); x.style.background = ''; });
      if (bi !== last) { if (last !== -1) beep(520 + bi * 90, 0.07, 'triangle'); last = bi; }
    }
    grid.addEventListener('scroll', function () { requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    tiles.forEach(function (t) {
      t.addEventListener('click', function (e) {
        if (document.body.classList.contains('galaxy-home') || t.classList.contains('orbit-menu')) { beep(880, 0.12, 'sine'); return; }
        if (!t.classList.contains('is-front')) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          t.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          return;
        }
        beep(880, 0.12, 'sine');
      }, true);
    });

    /* موجودی: بخش پایین صفحه به‌جای ماندن روی صفحه‌ی اصلی، با کاشی «موجودی» باز می‌شود */
    const invTab = document.getElementById('tab-inventory');
    const backBtn = document.getElementById('navBack');
    if (invTab) {
      [...invTab.children].forEach(function (c) {
        if (c.matches('nav.nh, details.nh-more, .home-today, .ds-banner, #seasonBanner')) return;
        c.classList.add('inv-part');
      });
    }
    tiles.forEach(function (t) {
      const lbl = (t.querySelector('.nh-t') || t).textContent.trim();
      if (lbl !== 'موجودی') return;
      t.removeAttribute('onclick');
      t.addEventListener('click', function (e) {
        if (!document.body.classList.contains('galaxy-home') && !t.classList.contains('is-front')) {
          e.preventDefault();
          e.stopPropagation();
          t.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          return;
        }
        document.body.classList.add('inv-open');
        if (backBtn) backBtn.hidden = false;
        const first = invTab && invTab.querySelector('.inv-part');
        if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    document.addEventListener('click', function (e) {
      if (!document.body.classList.contains('inv-open')) return;
      if (!e.target.closest || !e.target.closest('#navBack')) return;
      e.stopImmediatePropagation(); e.preventDefault();
      document.body.classList.remove('inv-open');
      if (backBtn) backBtn.hidden = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, true);
    requestAnimationFrame(function () { grid.style.scrollBehavior = 'auto'; grid.scrollLeft = 0; update(); });
    update();
    dots.addEventListener('click', function (e) {
      const i = [...dots.children].indexOf(e.target); if (i < 0) return;
      tiles[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
  });
})();

/* --- addon: انتخاب چرخشی شماره‌ی حواله و تاریخ شمسی (v6.3.7) --- */
(function () {
  const J_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  const IH = 44;
  function g2j(gy, gm, gd) {
    const gdm = [0,31,59,90,120,151,181,212,243,273,304,334];
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + gdm[gm - 1];
    let jy = -1595 + 33 * Math.floor(days / 12053); days %= 12053;
    jy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    let jm, jd;
    if (days < 186) { jm = 1 + Math.floor(days / 31); jd = 1 + (days % 31); }
    else { jm = 7 + Math.floor((days - 186) / 30); jd = 1 + ((days - 186) % 30); }
    return [jy, jm, jd];
  }
  function j2g(jy, jm, jd) {
    const jy2 = jy + 1595;
    let days = -355668 + 365 * jy2 + Math.floor(jy2 / 33) * 8 + Math.floor(((jy2 % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    let gy = 400 * Math.floor(days / 146097); days %= 146097;
    if (days > 36524) { days--; gy += 100 * Math.floor(days / 36524); days %= 36524; if (days >= 365) days++; }
    gy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    let gd = days + 1;
    const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
    const sal = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let gm = 0;
    while (gm < 12 && gd > sal[gm + 1]) { gd -= sal[gm + 1]; gm++; }
    return [gy, gm + 1, gd];
  }
  function jDaysIn(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : 29; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function fa(n) { return String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]); }

  function wheel(items, selected, label) {
    const col = document.createElement('div'); col.className = 'pk-col';
    const lab = document.createElement('div'); lab.className = 'pk-lab'; lab.textContent = label || '';
    const list = document.createElement('div'); list.className = 'pk-list';
    items.forEach(function (t) { const d = document.createElement('div'); d.className = 'pk-item'; d.textContent = t; list.appendChild(d); });
    col.appendChild(lab); col.appendChild(list);
    col._value = function () { return Math.max(0, Math.min(items.length - 1, Math.round(list.scrollTop / IH))); };
    col._set = function (i) { list.scrollTop = i * IH; };
    col._list = list;
    requestAnimationFrame(function () { col._set(selected); });
    return col;
  }
  function sheet(title, cols, onOk) {
    const bg = document.createElement('div'); bg.className = 'pk-bg';
    const box = document.createElement('div'); box.className = 'pk-box';
    box.innerHTML = '<div class="pk-title"></div>';
    box.querySelector('.pk-title').textContent = title;
    const row = document.createElement('div'); row.className = 'pk-row';
    cols.forEach(function (c) { row.appendChild(c); });
    box.appendChild(row);
    const btns = document.createElement('div'); btns.className = 'pk-btns';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'pk-cancel'; cancel.textContent = 'انصراف';
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'pk-ok'; ok.textContent = 'تأیید';
    btns.appendChild(cancel); btns.appendChild(ok); box.appendChild(btns);
    bg.appendChild(box); document.body.appendChild(bg);
    requestAnimationFrame(function () { bg.classList.add('show'); });
    function close() { bg.classList.remove('show'); setTimeout(function () { bg.remove(); }, 180); }
    cancel.onclick = close;
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    ok.onclick = function () { onOk(); close(); };
    return { close: close, box: box };
  }
  function openNumber() {
    const inp = document.getElementById('wbNo'); if (!inp) return;
    const last = (typeof nextWaybillNo === 'function') ? parseInt(nextWaybillNo(), 10) : 1;
    const start = Math.max(1, last - 30), end = last + 300;
    const items = []; for (let n = start; n <= end; n++) items.push(String(n));
    const col = wheel(items, last - start, 'شماره حواله');
    let manual = null;
    const s = sheet('شماره حواله', [col], function () {
      const typed = manual ? String(manual.value || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim() : '';
      inp.value = /^\d+$/.test(typed) ? typed : items[col._value()];
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // ورود دستی: شماره‌ی قدیمی یا جاافتاده را هر عددی می‌توانی تایپ کنی
    const wrap = document.createElement('div'); wrap.className = 'pk-manual';
    wrap.innerHTML = '<label>یا شماره‌ی دلخواه (مثلاً حواله‌ی قدیمی)</label>';
    manual = document.createElement('input'); manual.type = 'text'; manual.inputMode = 'numeric'; manual.placeholder = 'مثلاً 1234';
    wrap.appendChild(manual);
    s.box.insertBefore(wrap, s.box.querySelector('.pk-btns'));
    setTimeout(function () { manual.focus({ preventScroll: true }); }, 350);
  }
  function openDate(target) {
    const inp = target || document.getElementById('wbDate'); if (!inp) return;
    let gy, gm, gd;
    if (inp.value) { const p = inp.value.split('-').map(Number); gy = p[0]; gm = p[1]; gd = p[2]; }
    else { const t = new Date(); gy = t.getFullYear(); gm = t.getMonth() + 1; gd = t.getDate(); }
    const jp = g2j(gy, gm, gd);
    const years = []; for (let y = jp[0] - 5; y <= jp[0] + 5; y++) years.push(fa(y));
    const cM = wheel(J_MONTHS, jp[1] - 1, 'ماه');
    const cD = wheel(Array.from({ length: 31 }, (_, i) => fa(i + 1)), jp[2] - 1, 'روز');
    const cY = wheel(years, 5, 'سال');
    function refreshDays() {
      const y = 1400 + 0; // placeholder for days count
      const yy = parseInt(years[cY._value()].replace(/[^\d]/g, '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)), 10) || jp[0];
      const m = cM._value() + 1;
      const n = jDaysIn(yy, m);
      const cur = cD._value();
      const list = cD._list; list.innerHTML = '';
      for (let i = 1; i <= n; i++) { const d = document.createElement('div'); d.className = 'pk-item'; d.textContent = fa(i); list.appendChild(d); }
      cD._set(Math.min(cur, n - 1));
    }
    const s = sheet('تاریخ (شمسی)', [cD, cM, cY], function () {
      const yy = parseInt(years[cY._value()].replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)), 10);
      const m = cM._value() + 1, d = cD._value() + 1;
      const g = j2g(yy, m, d);
      inp.value = g[0] + '-' + pad(g[1]) + '-' + pad(g[2]);
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    cM._list.addEventListener('scroll', function () { clearTimeout(cM._t); cM._t = setTimeout(refreshDays, 120); }, { passive: true });
    cY._list.addEventListener('scroll', function () { clearTimeout(cY._t); cY._t = setTimeout(refreshDays, 120); }, { passive: true });
    setTimeout(refreshDays, 60);
  }
  function bind() {
    if (document.hidden) return;
    const no = document.getElementById('wbNo');
    const dt = document.getElementById('wbDate');
    if (no && !no.dataset.pk) {
      no.dataset.pk = '1';
      no.addEventListener('focus', function () { no.blur(); openNumber(); });
    }
    ['wbDate', 'dailyFrom', 'dailyTo'].forEach(function (id) {
      const el = document.getElementById(id);
      if (!el || el.dataset.pk) return;
      el.dataset.pk = '1';
      el.addEventListener('focus', function () { el.blur(); openDate(el); });
      el.addEventListener('mousedown', function (e) { e.preventDefault(); openDate(el); });
      el.addEventListener('touchstart', function (e) { e.preventDefault(); openDate(el); }, { passive: false });
    });
  }
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  ready(function () { bind(); setInterval(bind, 1500); });
})();

/* --- addon: چیپ‌های سریع فیلتر همکار در حواله‌ها + کارت‌های بارگیری نئونی (v6.4.0) --- */
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  const NEON = ['var(--accent-bright)', 'var(--accent-bright)', 'var(--gold-soft)', 'var(--accent-bright)', 'var(--accent-bright)', 'var(--gold-soft)'];
  function buildChips() {
    if (document.hidden) return;
    const sel = document.getElementById('wbFilterColleague');
    if (!sel) return;
    const host = sel.closest('.row') || sel.parentElement;
    let bar = document.getElementById('wbChips');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'wbChips'; bar.className = 'wb-chips';
      host.parentElement.insertBefore(bar, host);
    }
    const opts = [...sel.options];
    const key = opts.map(o => o.value).join('|');
    if (bar.dataset.key === key) { paint(); return; }
    bar.dataset.key = key;
    bar.innerHTML = '';
    opts.forEach(function (o, i) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wb-chip';
      b.textContent = o.textContent.trim() || 'همه';
      b.dataset.v = o.value;
      b.style.setProperty('--n', NEON[i % NEON.length]);
      b.addEventListener('click', function () {
        sel.value = o.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        paint();
      });
      bar.appendChild(b);
    });
    paint();
  }
  function paint() {
    const sel = document.getElementById('wbFilterColleague');
    const bar = document.getElementById('wbChips');
    if (!sel || !bar) return;
    [...bar.children].forEach(function (b) { b.classList.toggle('on', b.dataset.v === sel.value); });
  }
  ready(function () {
    buildChips();
    const obs = new MutationObserver(function () { buildChips(); });
    const sel = document.getElementById('wbFilterColleague');
    if (sel) obs.observe(sel, { childList: true });
    setInterval(buildChips, 2000);
  });
})();

/* --- addon: صفحه‌ی اصلی جدید: تیتر درشت + لوگوی کم‌رنگ پس‌زمینه (v6.7.0) --- */
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  ready(function () {
    const inv = document.getElementById('tab-inventory');
    if (!inv || inv.querySelector('.home-hero')) return;
    const hero = document.createElement('div');
    hero.className = 'home-hero';
    hero.innerHTML = '<h1 class="hero-lat">ANBAR YAZD</h1><p class="hero-en">TILE SETAREH · TILE HAFEZ</p>';
    const hold = document.createElement('span'); hold.className = 'hold-lat'; hold.textContent = 'HOLDING SAMAN';
    document.body.appendChild(hold);
    inv.insertBefore(hero, inv.firstChild);
    const wm = document.createElement('img');
    wm.className = 'home-mps'; wm.alt = ''; wm.src = './brand-mfs.png';
    inv.appendChild(wm);
  });
})();

/* --- addon: درباره ما + ذره‌بین جستجو در هدر + فوتر جدید (v6.7.2) --- */
(function () {
  const VER = '6.9.56';
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  const ABOUT = `
    <h2>امپارس | طراحی و توسعه وب و اپلیکیشن</h2>
    <p class="en-line">EMPARS Web &amp; App Development</p>
    <p>طراحی حرفه‌ای رابط کاربری (UI/UX)، توسعه وب‌سایت و اپلیکیشن، برنامه‌نویسی Full-Stack، طراحی سامانه‌های هوشمند و توسعه نرم‌افزارهای اختصاصی با بهره‌گیری از هوش مصنوعی.</p>
    <h3>حوزه‌های تخصصی</h3>
    <ul>
      <li>طراحی UI/UX</li><li>طراحی و توسعه وب‌سایت</li><li>توسعه اپلیکیشن موبایل</li><li>توسعه PWA</li>
      <li>برنامه‌نویسی Front-End و Back-End</li><li>طراحی پایگاه داده و سیستم‌های ابری</li>
      <li>توسعه نرم‌افزارهای اختصاصی</li><li>هوش مصنوعی و اتوماسیون</li>
    </ul>
    <p class="en-line">EMPARS — Design. Develop. Innovate.</p>
    <p class="tel"><a href="tel:09133515315">09133515315</a></p>`;
  ready(function () {
    // مودال درباره ما
    const m = document.createElement('div'); m.id = 'aboutModal'; m.className = 'about-bg';
    m.innerHTML = '<div class="about-box"><button type="button" class="about-x" aria-label="بستن">×</button><div class="about-body">' + ABOUT + '</div></div>';
    document.body.appendChild(m);
    const close = () => m.classList.remove('show');
    m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('about-x')) close(); });
    // دکمه در منوی سه‌خط
    const nav = document.getElementById('appNav');
    if (nav && !nav.querySelector('.nav-about')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nav-btn nav-about';
      b.innerHTML = '<span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg></span><span class="nav-lbl">درباره ما</span>';
      b.addEventListener('click', () => { m.classList.add('show'); const t = document.getElementById('appNav'); if (t) t.classList.remove('open'); });
      nav.appendChild(b);
    }
    // ذره‌بین جستجو در گوشه‌ی بالا
    if (!document.getElementById('homeSearchBtn')) {
      const s = document.createElement('button'); s.type = 'button'; s.id = 'homeSearchBtn'; s.setAttribute('aria-label', 'جستجوی کالا');
      s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.6-4.6"/></svg>';
      document.body.appendChild(s);
      s.addEventListener('click', function () {
        document.body.classList.add('inv-open');
        const bk = document.getElementById('navBack'); if (bk) bk.hidden = false;
        const inp = document.getElementById('invSearch');
        if (inp) { inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => inp.focus({ preventScroll: true }), 350); }
      });
    }
    // فوتر: گروه امپارس + نسخه
    const fl = document.getElementById('appVersionLabel');
    const fix = () => {
      const f = document.getElementById('appFooter');
      if (!f) return;
      f.innerHTML = '<div class="ft-line"><span class="fbrand">گروه امپارس | طراحی و توسعه وب و اپلیکیشن</span></div><div class="ft-ver" id="appVersionLabel">نسخه ' + VER + '</div>';
    };
    setTimeout(fix, 1200); setTimeout(fix, 3500);
  });
})();

/* --- v6.9.9: کارت سه‌بعدی نرم — تیلت با درون‌یابی + سایه هماهنگ --- */
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  ready(function () {
    const grid = document.querySelector('nav.nh .nh-grid');
    if (!grid) return;
    let raf = 0;
    let curX = 0, curY = 0, tgtX = 0, tgtY = 0;
    let hovering = false;

    function apply() {
      // درون‌یابی نرم به‌سمت هدف
      curX += (tgtX - curX) * (hovering ? 0.18 : 0.12);
      curY += (tgtY - curY) * (hovering ? 0.18 : 0.12);
      if (Math.abs(tgtX - curX) < 0.02) curX = tgtX;
      if (Math.abs(tgtY - curY) < 0.02) curY = tgtY;

      const f = grid.querySelector('.is-front');
      if (f) {
        f.style.setProperty('--tx', curX.toFixed(2) + 'deg');
        f.style.setProperty('--ty', curY.toFixed(2) + 'deg');
        f.style.setProperty('--sx', (-curX * 1.8).toFixed(1) + 'px');
        f.style.setProperty('--sy', (10 + curY * 1.4).toFixed(1) + 'px');
      }

      const stillMoving = Math.abs(tgtX - curX) > 0.02 || Math.abs(tgtY - curY) > 0.02;
      if (stillMoving || hovering) raf = requestAnimationFrame(apply);
      else raf = 0;
    }

    function kick() {
      if (!raf) raf = requestAnimationFrame(apply);
    }

    function move(e) {
      const f = grid.querySelector('.is-front');
      if (!f) return;
      // فقط وقتی اشاره‌گر روی کارت روبرو است تیلت فعال شود
      const r = f.getBoundingClientRect();
      const p = e.touches ? e.touches[0] : e;
      if (p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom) {
        hovering = false;
        tgtX = 0; tgtY = 0;
        kick();
        return;
      }
      hovering = true;
      const nx = (p.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const ny = (p.clientY - (r.top + r.height / 2)) / (r.height / 2);
      tgtX = Math.max(-1, Math.min(1, nx)) * 11;
      tgtY = Math.max(-1, Math.min(1, -ny)) * 8;
      kick();
    }

    function reset() {
      hovering = false;
      tgtX = 0; tgtY = 0;
      kick();
    }

    grid.addEventListener('pointermove', move, { passive: true });
    grid.addEventListener('pointerleave', reset);
    grid.addEventListener('pointerup', reset);
    grid.addEventListener('touchmove', move, { passive: true });
    grid.addEventListener('touchend', reset);
    grid.addEventListener('touchcancel', reset);
  });
})();

/* --- v6.9.47: شمارنده‌ی امروز روی لوح‌ها، ورود پلکانی، سایه‌ی متحرک، راهنمای خودکار --- */
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  function todayIso() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function countToday() {
    try {
      const ws = (window.state && state.waybills) || [];
      const t = todayIso();
      const out = ws.filter(w => w && w.kind !== 'return' && w.date === t).length;
      const all = ws.filter(w => w && w.kind !== 'return').length;
      return { out: out, all: all };
    } catch (e) { return { out: 0, all: 0 }; }
  }
  function paintBadges() {
    if (document.hidden) return;
    const grid = document.querySelector('nav.nh .nh-grid'); if (!grid) return;
    const c = countToday();
    [...grid.children].forEach(function (t, i) {
      const lbl = ((t.querySelector('.nh-t') || t).textContent || '').trim();
      let b = t.querySelector('.tile-badge');
      if (!b) { b = document.createElement('span'); b.className = 'tile-badge'; t.appendChild(b); }
      let n = null;
      if (lbl === 'حواله خروجی') n = c.out;
      else if (lbl === 'حواله‌های ثبت‌شده') n = c.all;
      if (n === null) { if (b.style.display !== 'none') b.style.display = 'none'; return; }
      const txt = n > 99 ? '99+' : String(n);
      if (b.style.display !== '') b.style.display = '';
      if (b.textContent !== txt) b.textContent = txt;
      t.style.setProperty('--i', i);
    });
  }
  // سایه‌ی متحرک: مقدار شیب کارت را به متغیرهای خطی سایه تبدیل می‌کنیم
  const obs = new MutationObserver(function () {});
  ready(function () {
    const grid = document.querySelector('nav.nh .nh-grid');
    // راهنمای خودکار را علامت می‌زنیم تا فقط در صفحه‌ی اصلی پنهان شود
    document.querySelectorAll('p, div, small').forEach(function (el) {
      if (el.children.length === 0 && /برای خلوت ماندن صفحه/.test(el.textContent)) el.classList.add('home-hint');
    });
    paintBadges();
    setInterval(paintBadges, 2500);
    if (grid) {
      grid.addEventListener('pointerleave', function () {
        const f = grid.querySelector('.is-front'); if (f) { f.style.setProperty('--sx', '0px'); f.style.setProperty('--sy', '0px'); }
      });
    }
  });
})();

/* --- v6.9.47: لرزش لمسی هنگام تأیید + اسکلت لودینگ جدول موجودی --- */
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  ready(function () {
    // لرزش کوتاه هنگام صدای تأیید (ok) و لمس لوح‌ها
    if (typeof window.playSfx === 'function' && !window.playSfx.__buzz) {
      const orig = window.playSfx;
      const wrapped = function (kind) { if (kind === 'ok' || kind === 'success') buzz([18, 40, 22]); else if (kind === 'error') buzz([60]); return orig.apply(this, arguments); };
      wrapped.__buzz = true;
      window.playSfx = wrapped;
    }
    const grid = document.querySelector('nav.nh .nh-grid');
    if (grid) grid.addEventListener('click', function (e) { if (e.target.closest('.is-front')) buzz(10); });
    // اسکلت لودینگ: تا وقتی جدول ردیف ندارد، شیمر نشان داده می‌شود
    const tbl = document.getElementById('invTable');
    if (tbl) {
      const wrap = tbl.parentElement;
      wrap.classList.add('sk-host');
      const done = function () { return tbl.querySelectorAll('tbody tr').length > 0; };
      let tries = 0;
      const t = setInterval(function () {
        tries++;
        if (done() || tries > 12) { wrap.classList.remove('sk-host'); clearInterval(t); }
      }, 250);
    }
  });
})();


/* --- addon: صفحه اول لوکس — نبض امروز + بج کارت‌ها + FAB (v6.9.8) --- */
(function () {
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }

  function fa0(n) {
    n = Math.round(Number(n) || 0);
    if (typeof faNum === 'function') return faNum(n, 0);
    return String(n);
  }

  function todayStr() {
    if (typeof todayISO === 'function') return todayISO();
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function remainOf(wb) {
    const items = (wb && wb.items) || [];
    const tc = items.reduce(function (s, l) { return s + (Number(l.cartons) || 0); }, 0);
    const ld = items.reduce(function (s, l) { return s + (Number(l.loaded) || 0); }, 0);
    return Math.max(0, tc - ld);
  }

  function collectStats() {
    const st = (typeof state !== 'undefined' && state) ? state : { items: [], waybills: [], incomings: [], settings: {} };
    const items = (st.items || []).filter(function (i) { return !i.archived; });
    const wbs = (st.waybills || []).filter(function (w) { return w.kind !== 'return' && !w.archived; });
    const loads = wbs.filter(function (w) { return remainOf(w) > 0.0001; });
    const today = todayStr();
    const ins = (st.incomings || []).filter(function (r) { return !r.archived && String(r.date) === today; });
    const outs = wbs.filter(function (w) { return String(w.date) === today; });
    const stockM2 = items.reduce(function (sum, it) { return sum + (Number(it.stockM2) || 0); }, 0);
    const ms = (st.settings && st.settings.minStock) || {};
    const lows = items.filter(function (it) {
      const bySize = Number(ms[it.size]) || 0;
      const byCode = Number(ms['#' + (it.code || '')]) || 0;
      const min = Math.max(bySize, byCode);
      if (min <= 0) return false;
      return (Number(it.stockM2) || 0) < min;
    });
    return {
      loads: loads.length,
      open: wbs.length,
      ins: ins.length,
      lows: lows.length,
      outs: outs.length,
      stockM2: stockM2,
      items: items.length
    };
  }

  function ensurePulse() {
    let el = document.getElementById('homePulse');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'homePulse';
    el.className = 'home-pulse';
    el.setAttribute('aria-label', 'خلاصه امروز');
    const nav = document.querySelector('nav.nh');
    const hero = document.querySelector('.home-hero');
    if (hero && hero.parentNode) hero.insertAdjacentElement('afterend', el);
    else if (nav && nav.parentNode) nav.parentNode.insertBefore(el, nav);
    else {
      const tab = document.getElementById('tab-inventory');
      if (tab) tab.insertBefore(el, tab.firstChild);
    }
    return el;
  }

  function ensureFab() {
    let fab = document.getElementById('homeFab');
    if (fab) return fab;
    fab = document.createElement('button');
    fab.id = 'homeFab';
    fab.type = 'button';
    fab.className = 'home-fab';
    fab.setAttribute('aria-label', 'حواله خروجی جدید');
    fab.title = 'حواله خروجی جدید';
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>';
    fab.addEventListener('click', function () {
      if (typeof switchTab === 'function') switchTab('newwaybill');
    });
    document.body.appendChild(fab);
    return fab;
  }

  function setBadge(tile, n, hot) {
    if (!tile) return;
    let b = tile.querySelector('.nh-badge');
    if (!b) {
      b = document.createElement('span');
      b.className = 'nh-badge';
      tile.appendChild(b);
    }
    tile.classList.toggle('is-urgent', n > 0 && !!hot);
    /* v6.9.56: فقط هنگام تغییر بنویس؛ نوشتن تکراری هر رندر، همه
       ناظرهای صفحه را بیدار و گوشی را کند می‌کرد */
    const txt = n > 0 ? (n > 99 ? '99+' : String(n)) : '';
    if (b.textContent !== txt) b.textContent = txt;
    b.classList.toggle('on', n > 0);
    b.classList.toggle('hot', n > 0 && !!hot);
  }

  function setSub(tile, text) {
    if (!tile) return;
    let s = tile.querySelector('.nh-sub');
    if (!s) {
      s = document.createElement('span');
      s.className = 'nh-sub';
      const t = tile.querySelector('.nh-t');
      if (t) t.insertAdjacentElement('afterend', s);
      else tile.appendChild(s);
    }
    if (s.textContent !== text) s.textContent = text;
  }

  function tileByKey(key) {
    return document.querySelector('nav.nh .nh-tile[data-home-key="' + key + '"]');
  }

  function tileByLabel(label) {
    const tiles = document.querySelectorAll('nav.nh .nh-tile, nav.nh .nh-row');
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i].querySelector('.nh-t');
      if (t && t.textContent.trim() === label) return tiles[i];
    }
    return null;
  }

  const GALAXY_KEY = 'setareh_galaxy_prefs';
  function galaxyPrefs() {
    try { return Object.assign({ style: 'night', size: 'm', spin: false }, JSON.parse(localStorage.getItem(GALAXY_KEY) || '{}')); }
    catch (e) { return { style: 'night', size: 'm', spin: false }; }
  }
  function applyGalaxyPrefs() {
    const pr = galaxyPrefs(), b = document.body;
    ['ruby','gold','cream','night'].forEach(x => b.classList.toggle('galaxy-style-' + x, pr.style === x));
    ['s','m','l'].forEach(x => b.classList.toggle('galaxy-size-' + x, pr.size === x));
    b.classList.remove('galaxy-spin'); /* v6.9.56: منظومه ثابت است، نمی‌چرخد */
    return pr;
  }
  function ensureGalaxySettings() {
    const tab = document.getElementById('tab-settings');
    if (!tab || document.getElementById('galaxySettingsCard')) return;
    const pr = galaxyPrefs();
    const card = document.createElement('div');
    card.className = 'card'; card.id = 'galaxySettingsCard';
    card.innerHTML = '<h3>💎 لوزی‌های کهکشان ستاره</h3>'
      + '<label>اندازه لوزی‌ها</label><select id="galaxySizeSel">'
      + '<option value="s">کوچک</option><option value="m">متوسط</option><option value="l">بزرگ</option></select>'
      + '<div style="font-size:11px;margin-top:4px">رنگ‌ها پالت «مشکی براق» و یکدست است؛ لوزی‌ها یک چرخش ملایم می‌کنند و سر جایشان می‌ایستند. انتخاب اندازه روی همین دستگاه ذخیره می‌شود.</div>';
    tab.appendChild(card);
    const sz = card.querySelector('#galaxySizeSel');
    sz.value = pr.size;
    const save = () => { try { localStorage.setItem(GALAXY_KEY, JSON.stringify({ style: 'night', size: sz.value, spin: false })); } catch (e) {} applyGalaxyPrefs(); };
    sz.addEventListener('change', save);
  }
  function ensureGalaxyMenu() {
    const nav = document.getElementById('appNav');
    if (!nav) return;
    document.body.classList.add('galaxy-menu-ready');
    if (!nav.querySelector('.galaxy-menu-item')) {
      const items = [
        ['صفحه اصلی', function () { document.body.classList.remove('inv-open'); if (typeof switchTab === 'function') switchTab('inventory'); }],
        ['دفتر حساب مشتریان', function () { if (typeof openLedger === 'function') openLedger(); }],
        ['مغایرت با حسابداری', function () { switchTab('more'); showMore('recon'); }],
        ['ساعت کار انباردارها', function () { switchTab('more'); showMore('shift'); }],
        ['دفترچه تلفن', function () { switchTab('more'); showMore('book'); }],
        ['وارد کردن حواله', function () { switchTab('more'); showMore('import'); }],
        ['طرح‌های انتخابی', function () { switchTab('more'); showMore('pick'); }],
        ['مشخصات سایزها', function () { switchTab('more'); showMore('sizeref'); }],
        ['گزارش ماهانه', function () { switchTab('more'); showMore('monthly'); }],
        ['برگشتی مشتری', function () { switchTab('more'); showMore('returns'); }],
        ['نقشه انبار', function () { switchTab('more'); showMore('whmap'); }],
        ['صندوق', function () { switchTab('more'); showMore('cash'); }],
        ['گزارش شکستگی', function () { if (typeof printBreakage === 'function') printBreakage(); }]
      ];
      const settingsBtn = nav.querySelector('[data-tab="settings"]');
      items.forEach(function (it) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'nav-btn galaxy-menu-item';
        b.innerHTML = '<span class="nav-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg></span><span class="nav-lbl"></span>';
        b.querySelector('.nav-lbl').textContent = it[0];
        b.addEventListener('click', function () { it[1](); if (window.closeAppNav) setTimeout(window.closeAppNav, 80); });
        if (settingsBtn) nav.insertBefore(b, settingsBtn); else nav.appendChild(b);
      });
    }
    /* منوی خلوت: چهار گروه کوتاه، دو ستون؛ هیچ بخشی حذف نمی‌شود.
       هر بار صدا زده شود دکمه‌های دیرساخته‌شده (مدیریت/درباره ما) هم سر
       گروه خودشان می‌نشینند، نه بالای سرگروه. */
    const byLabel = {};
    nav.querySelectorAll('.nav-btn').forEach(function (b) {
      const l = b.querySelector('.nav-lbl');
      if (l) byLabel[l.textContent.trim()] = b;
    });
    const groups = [
      ['اصلی', ['صفحه اصلی', 'مدیریت', 'تنظیم', 'درباره ما']],
      ['حساب و مشتری', ['دفتر حساب مشتریان', 'مغایرت با حسابداری', 'دفترچه تلفن', 'صندوق']],
      ['انبار', ['نقشه انبار', 'مشخصات سایزها', 'طرح‌های انتخابی', 'وارد کردن حواله']],
      ['گزارش و کار', ['گزارش ماهانه', 'برگشتی مشتری', 'گزارش شکستگی', 'ساعت کار انباردارها']]
    ];
    const placed = new Set();
    const heads = {};
    nav.querySelectorAll('.galaxy-menu-group').forEach(function (h) { heads[h.textContent.trim()] = h; });
    groups.forEach(function (g) {
      let head = heads[g[0]];
      if (!head) {
        head = document.createElement('div');
        head.className = 'galaxy-menu-group'; head.textContent = g[0];
      }
      nav.appendChild(head);
      g[1].forEach(function (label) {
        const b = byLabel[label];
        if (b) { nav.appendChild(b); placed.add(b); }
      });
    });
    /* هر دکمه دیگری که بعداً اضافه شود، آخر منو می‌ماند و گم نمی‌شود */
    nav.querySelectorAll('.nav-btn').forEach(function (b) {
      if (!placed.has(b)) nav.appendChild(b);
    });
    /* دکمه‌ای که بعد از گروه‌بندی ساخته شود (مدیریت/درباره ما) خودکار
       سر گروه خودش می‌نشیند */
    if (!nav.dataset.menuGroupedWatch && typeof MutationObserver === 'function') {
      nav.dataset.menuGroupedWatch = '1';
      let busy = false;
      new MutationObserver(function () {
        if (busy) return;
        const stray = [...nav.querySelectorAll('.nav-btn')].some(function (b) {
          const first = nav.querySelector('.galaxy-menu-group');
          return first && (b.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
        });
        if (!stray) return;
        busy = true;
        try { ensureGalaxyMenu(); } finally { setTimeout(function () { busy = false; }, 0); }
      }).observe(nav, { childList: true });
    }
  }

  /* کانسپت ۵: دایره را بکش وسط روی لوگوی MFS تا باز شود؛ ضربه معمولی هم کار می‌کند */
  function ensureOrbitDrag() {
    document.querySelectorAll('nav.nh .nh-grid > .nh-tile').forEach(function (tile) {
      if (tile.dataset.orbitDragBound) return;
      tile.dataset.orbitDragBound = '1';
      let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, suppressClick = false;
      const centerEl = function () { return document.getElementById('galaxyCenter'); };
      const nearCenter = function () {
        const c = centerEl(); if (!c) return false;
        const tr = tile.getBoundingClientRect(), cr = c.getBoundingClientRect();
        if (!tr.width || !cr.width) return false;
        const tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2;
        const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
        return Math.hypot(tx - cx, ty - cy) < Math.max(84, cr.width * 0.62);
      };
      const reset = function (animate) {
        tile.classList.remove('is-dragging', 'is-pressed');
        tile.style.removeProperty('--liquid-tilt');
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (animate && !reducedMotion) {
          tile.classList.remove('is-returning'); void tile.offsetWidth;
          tile.classList.add('is-returning');
          setTimeout(function () { tile.classList.remove('is-returning'); }, 600);
        }
        const c = centerEl(); if (c) c.classList.remove('is-drop-ready');
        if (animate) tile.style.setProperty('transition', 'transform .52s cubic-bezier(.18,.9,.24,1.18)', 'important');
        tile.style.removeProperty('transform');
        tile.style.removeProperty('z-index');
        if (animate) setTimeout(function () { tile.style.removeProperty('transition'); }, 560);
        dragging = false; dx = 0; dy = 0;
      };
      tile.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        startX = e.clientX; startY = e.clientY; dx = 0; dy = 0; dragging = false;
        tile.classList.add('is-pressed');
        if (e.pointerId !== undefined && tile.setPointerCapture) { try { tile.setPointerCapture(e.pointerId); } catch (err) {} }
      });
      tile.addEventListener('pointermove', function (e) {
        if (!startX && !startY) return;
        dx = e.clientX - startX; dy = e.clientY - startY;
        if (!dragging && Math.hypot(dx, dy) < 9) return;
        dragging = true;
        tile.classList.add('is-dragging');
        const depth = parseFloat(getComputedStyle(tile).getPropertyValue('--depth')) || 1;
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        /* قطره در جهت کشیدن کش می‌آید، ولی نوشته نمی‌چرخد */
        const stretch = reducedMotion ? 0 : Math.min(.13, Math.hypot(dx, dy) / 900);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
        tile.classList.remove('is-pressed');
        /* مایع داخل لوزی در جهت کشیدن موج برمی‌دارد */
        const tilt = reducedMotion ? 0 : Math.max(-10, Math.min(10, dx / 12));
        tile.style.setProperty('--liquid-tilt', tilt + 'deg');
        tile.style.setProperty('transition', 'none', 'important');
        tile.style.setProperty('transform',
          'translate(-50%,-50%)' +
          ' translate(calc(var(--vx) * (cos(var(--orbit-angle)) - 1) * 1cqw - var(--vy) * sin(var(--orbit-angle)) * 1cqh),' +
          ' calc(var(--vx) * sin(var(--orbit-angle)) * 1cqw + var(--vy) * (cos(var(--orbit-angle)) - 1) * 1cqh))' +
          ' translate(' + dx + 'px,' + dy + 'px) rotate(' + angle + 'deg)' +
          ' scale(' + (depth * (1 + stretch)) + ',' + (depth * (1 - stretch * .55)) + ')' +
          ' rotate(' + (-angle) + 'deg) rotate(45deg)', 'important');
        tile.style.setProperty('z-index', '30', 'important');
        const c = centerEl(); if (c) c.classList.toggle('is-drop-ready', nearCenter());
        if (e.cancelable) e.preventDefault();
      });
      const finish = function (e) {
        tile.classList.remove('is-pressed');
        if (!dragging) { startX = 0; startY = 0; return; }
        const open = nearCenter();
        suppressClick = true;
        reset(!open);
        startX = 0; startY = 0;
        if (open) setTimeout(function () { tile.click(); }, 30);
        setTimeout(function () { suppressClick = false; }, 450);
      };
      tile.addEventListener('pointerup', finish);
      tile.addEventListener('pointercancel', function () { tile.classList.remove('is-pressed'); if (dragging) { suppressClick = true; reset(true); setTimeout(function () { suppressClick = false; }, 450); } startX = 0; startY = 0; });
      tile.addEventListener('click', function (e) {
        if (!suppressClick) return;
        /* کلیک خودمان بعد از رهاکردن روی لوگو باید رد شود؛ کلیک واقعیِ
           مرورگر بعد از کشیدن نباید دوباره باز کند */
        if (tile.dataset.orbitOpenClick === '1') { delete tile.dataset.orbitOpenClick; return; }
        e.preventDefault(); e.stopImmediatePropagation();
      }, true);
      const origClick = tile.click.bind(tile);
      tile.click = function () { if (suppressClick) tile.dataset.orbitOpenClick = '1'; origClick(); };
    });
  }
  function ensureGalaxyCenter(s) {
    document.body.classList.add('galaxy-home');
    document.querySelectorAll('nav.nh .nh-tile.is-front').forEach(function (t) { t.classList.remove('is-front'); });
    applyGalaxyPrefs(); ensureGalaxySettings();
    const nav = document.querySelector('nav.nh'); if (!nav) return;
    let c = document.getElementById('galaxyCenter');
    if (!c) {
      c = document.createElement('div');
      c.id = 'galaxyCenter'; c.className = 'galaxy-center';
      c.setAttribute('aria-label', 'ستاره');
      nav.appendChild(c);
    }
    if (!c.querySelector('.mfs-logo')) c.innerHTML = '<img class="mfs-logo" src="./brand-mfs.png" alt="MFS" draggable="false">';
    ensureGalaxyMenu(); ensureOrbitDrag();
    c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0');
    c.setAttribute('aria-label', 'لوگوی MFS؛ انگشت را نگه دار تا جستجو باز شود');
    c.title = 'نگه دار: جستجو';
    if (!c.dataset.longPressBound) {
      c.dataset.longPressBound = '1';
      let timer = 0;
      const openSearch = function () {
        document.body.classList.add('inv-open');
        const bk = document.getElementById('navBack'); if (bk) bk.hidden = false;
        const inp = document.getElementById('invSearch');
        if (inp) { inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(function () { inp.focus({ preventScroll: true }); }, 350); }
      };
      const clear = function () { if (timer) clearTimeout(timer); timer = 0; c.classList.remove('is-pressing'); };
      c.addEventListener('pointerdown', function (e) {
        clear(); c.classList.add('is-pressing');
        timer = setTimeout(function () { clear(); openSearch(); }, 550);
        if (e.pointerId !== undefined && c.setPointerCapture) { try { c.setPointerCapture(e.pointerId); } catch (err) {} }
      });
      ['pointerup', 'pointercancel', 'pointerleave', 'contextmenu'].forEach(function (ev) {
        c.addEventListener(ev, function (e) { if (ev === 'contextmenu') e.preventDefault(); clear(); });
      });
      c.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSearch(); }
      });
    }
    c.classList.toggle('is-urgent', s.loads > 0 || s.lows > 0);
  }
  function refreshHomeLuxury() {
    const s = collectStats();
    const pulse = ensurePulse();
    const pulseHtml =
      '<div class="hp-cell' + (s.loads ? ' warn' : '') + '" data-go="loading">' +
        '<div class="hp-n">' + fa0(s.loads) + '</div><div class="hp-l">مانده بارگیری</div></div>' +
      '<div class="hp-cell" data-go="waybills">' +
        '<div class="hp-n">' + fa0(s.open) + '</div><div class="hp-l">حواله فعال</div></div>' +
      '<div class="hp-cell" data-go="incoming">' +
        '<div class="hp-n">' + fa0(s.ins) + '</div><div class="hp-l">ورودی امروز</div></div>' +
      '<div class="hp-cell' + (s.lows ? ' danger' : '') + '" data-go="stock">' +
        '<div class="hp-n">' + fa0(s.lows || s.items) + '</div><div class="hp-l">' + (s.lows ? 'کمبود موجودی' : 'تعداد طرح') + '</div></div>';
    if (pulse.dataset.html !== pulseHtml) {
      pulse.dataset.html = pulseHtml;
      pulse.innerHTML = pulseHtml;
    }

    pulse.querySelectorAll('.hp-cell').forEach(function (cell) {
      cell.onclick = function () {
        const go = cell.getAttribute('data-go');
        if (go === 'stock') {
          const invTile = tileByKey('stock') || tileByLabel('موجودی');
          if (invTile) invTile.click();
          else if (typeof switchTab === 'function') switchTab('inventory');
          return;
        }
        if (typeof switchTab === 'function') switchTab(go);
      };
    });

    const loadTile = tileByKey('load') || tileByLabel('بارگیری');
    const outTile = tileByKey('out') || tileByLabel('حواله خروجی');
    const inTile = tileByKey('in') || tileByLabel('حواله ورودی');
    const stockTile = tileByKey('stock') || tileByLabel('موجودی');
    const listTile = tileByKey('list') || tileByLabel('حواله‌های ثبت‌شده');

    const dailyTile = tileByLabel('گزارش روزانه');
    setBadge(outTile, s.outs, false);
    setBadge(dailyTile, s.loads, s.loads > 0);
    setSub(dailyTile, s.loads ? (fa0(s.loads) + ' بار مانده') : 'خلاصهٔ امروز');
    setBadge(loadTile, s.loads, s.loads > 0);
    setBadge(listTile, s.open, false);
    setBadge(inTile, s.ins, false);
    setBadge(stockTile, s.lows, s.lows > 0);

    setSub(loadTile, s.loads ? (fa0(s.loads) + ' ماشین مانده') : 'همه بارگیری شد');
    setSub(outTile, s.outs ? (fa0(s.outs) + ' حواله امروز') : 'ثبت خروج کالا');
    setSub(inTile, s.ins ? (fa0(s.ins) + ' رسید امروز') : 'خرید از شرکت / دستی');
    setSub(stockTile, s.lows ? (fa0(s.lows) + ' کمبود') : (fa0(s.items) + ' طرح'));
    setSub(listTile, s.open ? (fa0(s.open) + ' فعال') : 'جستجو و چاپ');

    ensureGalaxyCenter(s);
    ensureFab();
  }

  window.refreshHomeLuxury = refreshHomeLuxury;

  ready(function () {
    ensurePulse();
    ensureFab();
    // بعد از ساخته‌شدن hero و pager
    setTimeout(refreshHomeLuxury, 120);
    setTimeout(refreshHomeLuxury, 600);

    const wrap = function (name) {
      const prev = window[name];
      if (typeof prev !== 'function' || prev.__homeLux) return;
      window[name] = function () {
        const r = prev.apply(this, arguments);
        try { refreshHomeLuxury(); } catch (e) {}
        return r;
      };
      window[name].__homeLux = true;
    };
    wrap('renderAll');
    wrap('renderInventory');
    wrap('renderLoading');
    wrap('renderWaybills');
    wrap('renderIncomings');

    const st = window.switchTab;
    if (typeof st === 'function' && !st.__homeLux) {
      window.switchTab = function (tab) {
        const r = st.apply(this, arguments);
        try { refreshHomeLuxury(); } catch (e) {}
        return r;
      };
      window.switchTab.__homeLux = true;
    }
  });
})();


/* --- addon: پارالکس پس‌زمینه صفحه اول (v6.9.47) --- */
(function () {
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }

  ready(function () {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // ساخت لایه‌ها
    function ensureLayers() {
      if (document.querySelector('.px-deep')) return;
      ['px-deep', 'px-mid', 'px-near'].forEach(function (cls) {
        const el = document.createElement('div');
        el.className = 'px-layer ' + cls;
        el.setAttribute('aria-hidden', 'true');
        document.body.insertBefore(el, document.body.firstChild);
      });
    }
    ensureLayers();

    const body = document.body;
    let raf = 0;
    let tgtX = 0, tgtY = 0, tgtS = 0;
    let curX = 0, curY = 0, curS = 0;

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    function tick() {
      curX += (tgtX - curX) * 0.08;
      curY += (tgtY - curY) * 0.08;
      curS += (tgtS - curS) * 0.1;
      if (Math.abs(tgtX - curX) < 0.001) curX = tgtX;
      if (Math.abs(tgtY - curY) < 0.001) curY = tgtY;
      if (Math.abs(tgtS - curS) < 0.001) curS = tgtS;

      /* v6.9.56: متغیرها فقط روی خود لایه‌ها نوشته می‌شوند، نه بدنه؛
         نوشتن روی بدنه هر فریم استایل همه صفحه را بازحساب می‌کرد */
      const px = curX.toFixed(4), py = curY.toFixed(4), ps = curS.toFixed(4);
      document.querySelectorAll('.px-layer, .home-mps').forEach(function (el) {
        el.style.setProperty('--px-x', px);
        el.style.setProperty('--px-y', py);
        el.style.setProperty('--px-s', ps);
      });

      const moving =
        Math.abs(tgtX - curX) > 0.001 ||
        Math.abs(tgtY - curY) > 0.001 ||
        Math.abs(tgtS - curS) > 0.001;
      if (moving) raf = requestAnimationFrame(tick);
      else raf = 0;
    }

    function kick() {
      if (!raf) raf = requestAnimationFrame(tick);
    }

    function isHome() {
      return !body.classList.contains('not-home') && !body.classList.contains('inv-open');
    }

    // پارالکس از موقعیت اشاره‌گر / لمس
    function onPointer(e) {
      if (!isHome()) { tgtX = 0; tgtY = 0; kick(); return; }
      const p = e.touches ? e.touches[0] : e;
      if (!p) return;
      const nx = (p.clientX / window.innerWidth) * 2 - 1;
      const ny = (p.clientY / window.innerHeight) * 2 - 1;
      tgtX = clamp(nx, -1, 1) * 0.85;
      tgtY = clamp(ny, -1, 1) * 0.7;
      kick();
    }

    function onLeave() {
      tgtX = 0; tgtY = 0;
      kick();
    }

    // پارالکس از اسکرول کاروسل کارت‌ها
    function onCarouselScroll() {
      const grid = document.querySelector('nav.nh .nh-grid');
      if (!grid || !isHome()) return;
      const range = grid.scrollWidth - grid.clientWidth;
      if (range <= 1) { tgtS = 0; return; } /* کاروسلی نیست؛ بی‌حرکت */
      const max = range;
      // وسط کاروسل = 0
      const mid = max / 2;
      const s = (grid.scrollLeft - mid) / mid; // حدوداً -1 تا 1
      tgtS = clamp(s, -1, 1);
      kick();
    }

    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    const grid = document.querySelector('nav.nh .nh-grid');
    if (grid) {
      grid.addEventListener('scroll', function () {
        requestAnimationFrame(onCarouselScroll);
      }, { passive: true });
      // مقدار اولیه
      setTimeout(onCarouselScroll, 200);
    }

    // وقتی از صفحه اول خارج می‌شویم ریست
    const obs = new MutationObserver(function () {
      if (!isHome()) {
        tgtX = 0; tgtY = 0; tgtS = 0;
        kick();
      } else {
        onCarouselScroll();
      }
    });
    obs.observe(body, { attributes: true, attributeFilter: ['class'] });

    // Orientatation اختیاری (موبایل)
    if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', function (e) {
        if (!isHome()) return;
        // گاما: چپ/راست ، بتا: جلو/عقب — خیلی ملایم
        const gx = clamp((e.gamma || 0) / 30, -1, 1);
        const gy = clamp(((e.beta || 0) - 45) / 30, -1, 1);
        // با اشاره‌گر ترکیب نشود اگر لمس فعال است؛ فقط وقتی اشاره‌گر وسط است
        if (Math.abs(tgtX) < 0.05 && Math.abs(tgtY) < 0.05) {
          tgtX = gx * 0.35;
          tgtY = gy * 0.25;
          kick();
        }
      }, { passive: true });
    }
  });
})();

/* --- v6.9.47: ورود دستی شماره‌ی حواله (شماره‌های قدیمی/جاافتاده) --- */

/* --- v6.9.56: حباب انتخاب liquid glass داخل برنامه ---
   فیلترهای چیپی و واحد حواله یک حباب شیشه‌ای دارند که هنگام عوض‌شدن
   انتخاب، با کش‌آمدن ملایم بین گزینه‌ها سر می‌خورد و به گزینه تازه
   می‌چسبد؛ مثل حباب‌های تقویم عکس پارسا. انتخاب و ثبت داده عوض نمی‌شود. */
(function () {
  'use strict';
  var GROUP_SELECTOR = '.filter-chips, .wb-units';
  var OPTION_SELECTOR = ':scope > .chip.active, :scope > .chip.on, ' +
    ':scope > .wb-unit-chip.active, :scope > .wb-unit-chip.on';
  var scheduled = false;

  function reducedMotion() {
    return !!(window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function ensureBubble(group) {
    if (!group.classList.contains('liquid-select')) group.classList.add('liquid-select');
    var bubble = group.querySelector(':scope > .liquid-selection');
    if (!bubble) {
      bubble = document.createElement('span');
      bubble.className = 'liquid-selection';
      bubble.setAttribute('aria-hidden', 'true');
      group.insertBefore(bubble, group.firstChild);
    }
    return bubble;
  }
  function moveBubble(group, animate) {
    if (!group || !group.querySelector) return;
    if (!group.offsetWidth) return; /* v6.9.56: گروه پنهان را دست نزن */
    var bubble = ensureBubble(group);
    var active = group.querySelector(OPTION_SELECTOR);
    if (!active || !active.offsetWidth || !active.offsetHeight) {
      if (bubble.classList.contains('is-visible')) bubble.classList.remove('is-visible');
      return;
    }
    var x = active.offsetLeft;
    var y = active.offsetTop;
    var prevX = parseFloat(bubble.dataset.x);
    var prevY = parseFloat(bubble.dataset.y);
    var hasPrev = isFinite(prevX) && isFinite(prevY) &&
      bubble.classList.contains('is-visible');
    var distance = hasPrev ? Math.hypot(x - prevX, y - prevY) : 0;

    /* v6.9.56: اگر جا و اندازه همان است، دوباره ننویس؛ نوشتن تکراری
       روی هر تغییر صفحه، بازحساب استایل راه می‌انداخت */
    var w = active.offsetWidth, h = active.offsetHeight;
    if (bubble.dataset.x !== String(x) || bubble.dataset.y !== String(y) ||
        bubble.dataset.w !== String(w) || bubble.dataset.h !== String(h)) {
      bubble.style.width = w + 'px';
      bubble.style.height = h + 'px';
      bubble.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      bubble.dataset.x = String(x);
      bubble.dataset.y = String(y);
      bubble.dataset.w = String(w);
      bubble.dataset.h = String(h);
    }
    if (!bubble.classList.contains('is-visible')) bubble.classList.add('is-visible');

    if (animate && hasPrev && distance > 2 && !reducedMotion() && bubble.animate) {
      /* وسط راه حباب در جهت حرکت کش می‌آید، بعد روی گزینه تازه جمع می‌شود */
      var stretch = Math.min(.22, distance / 520);
      var midX = prevX + (x - prevX) * .58;
      var midY = prevY + (y - prevY) * .58;
      var horizontal = Math.abs(x - prevX) >= Math.abs(y - prevY);
      var sx = horizontal ? 1 + stretch : 1 - stretch * .45;
      var sy = horizontal ? 1 - stretch * .45 : 1 + stretch;
      bubble.animate([
        { transform: 'translate(' + prevX + 'px,' + prevY + 'px) scale(1,1)' },
        { transform: 'translate(' + midX + 'px,' + midY + 'px) scale(' + sx + ',' + sy + ')', offset: .55 },
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(1.035,.96)', offset: .82 },
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(1,1)' }
      ], { duration: 430, easing: 'cubic-bezier(.2,.9,.25,1)' });
    }
  }
  function refreshAll(animate) {
    document.querySelectorAll(GROUP_SELECTOR).forEach(function (group) {
      moveBubble(group, !!animate);
    });
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      refreshAll(false);
    }, 16);
  }

  document.addEventListener('click', function (e) {
    var option = e.target && e.target.closest &&
      e.target.closest('.filter-chips > .chip, .wb-units > .wb-unit-chip');
    if (!option) return;
    var group = option.parentElement;
    /* بعد از هندلر خود گزینه، حباب به انتخاب تازه سر بخورد */
    setTimeout(function () { moveBubble(group, true); }, 0);
  });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('orientationchange', schedule, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);

  function init() {
    refreshAll(false);
    setTimeout(schedule, 250);
    if (typeof MutationObserver === 'function' && document.body) {
      new MutationObserver(function (muts) {
        if (muts && muts.length && muts.every(function (m) { return m.target && m.target.closest && m.target.closest('#invBody'); })) return;
        schedule();
      }).observe(document.body, {
        childList: true, subtree: true,
        attributes: true, attributeFilter: ['class']
      });
    }
  }
  window.__liquidSelectionRefresh = refreshAll;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
