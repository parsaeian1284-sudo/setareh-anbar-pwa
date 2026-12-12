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
    const ids = ['setAppHeaderColor','setLetterBg','setLetterColor','setLetterLatin','setLetterSub','setHeaderMain','setHeaderSub','setFootLogo','setFootOpacity','setFootSize','setPrepSig','setStockSig','setTblFam','setTblSize','setTblWeight','setTblColor','setTblHeadWeight','setTblHeadColor','setTblHeadBg'];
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
      '#smartSug{position:absolute;z-index:99999;background:#fff;border:1px solid #d6cbc2;border-radius:10px;box-shadow:0 8px 20px rgba(0,0,0,.12);max-height:260px;overflow:auto;font-size:13px;direction:rtl} #smartSug div{padding:8px 10px;border-bottom:1px solid #f4efe9;cursor:pointer} #smartSug div:hover,#smartSug div.on{background:#fff7e0} #smartSug small{color: var(--muted);display:block}';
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
  function loadMainLogo() { if (state && state.settings && state.settings.logoData) LOGO_DATA = state.settings.logoData; }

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
    if (loaded <= 0) return { k: 'بارگیری‌نشده', c: '#6d6058' };
    if (loaded >= total) return { k: 'کامل‌بارگیری', c: '#15803d' };
    return { k: 'نیمه‌بارگیری', c: '#b45309' };
  };
  const sameTrip = (a, b) => a.plate && b.plate && a.plate === b.plate && a.driver === b.driver && a.date === b.date && a.time === b.time;

  // ---- برگه‌ی جدا برای هر بارگیری ----
  window.loadingReceiptHtml_ = function (wb, trip) {
    const idx = (wb.trips || []).indexOf(trip);
    const td = 'border:1px solid #d6cbc2;padding:5px;text-align:center;font-size:12px';
    const th = 'border:1px solid #a5842f;padding:6px;background:#a5842f;color:#fff;font-size:12px';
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
    const info = (k, v) => '<div style="font-size:12px"><span style="color:var(--muted)">' + k + ':</span> <b>' + esc(v || '—') + '</b></div>';
    return '<div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:#fff;color:#111;padding:10px">' +
      receiptHeaderHtml('برگه بارگیری', trip.date, 'تاریخ بارگیری', trip.time, false) +
      (missingTripRate ? '<div style="color:#9a3412;background:#fff7ed;padding:7px">هشدار: نرخ تاریخی برخی ردیف‌ها مشخص نیست؛ متراژ با نرخ فعلی محاسبه شده است.</div>' : '') +
      '<div style="display:flex;justify-content:space-between;margin:10px 2px;font-size:13px"><span>شماره حواله اصلی: <b>' + esc(wb.no) + '</b></span><span>برگه بارگیری: <b>' + esc(wb.no) + '-B' + faNum(idx + 1, 0) + '</b></span></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;border:1px solid #e5e7eb;border-radius:10px;padding:8px;margin-bottom:8px">' +
        info('مشتری', wb.customer) + info('تلفن مشتری', wb.phone) + info('شهر مقصد', wb.city) + info('همکار', wb.colleague) +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;border:1px solid #e5e7eb;border-radius:10px;padding:8px;margin-bottom:8px">' +
        info('راننده', trip.driver) + info('تلفن راننده', trip.phone) + info('شهر', trip.city) + info('نوع ماشین', trip.vt ? (vIcon(trip.vt) + ' ' + trip.vt) : '') +
        info('پلاک', trip.plate) + info('تحویل‌گیرنده', trip.receiver) + info('تاریخ و ساعت بارگیری', (trip.date || '') + ' ' + (trip.time || '')) + info('وضعیت حواله', st.k) +
      '</div>' +
      '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + '">کد</th><th style="' + th + '">نام طرح</th><th style="' + th + '">سایز</th><th style="' + th + '">گرید</th><th style="' + th + '">کارتن این بارگیری</th><th style="' + th + '">متراژ این بارگیری</th><th style="' + th + '">مانده / دلیل</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr style="font-weight:700"><td colspan="4" style="' + td + '">جمع این بارگیری</td><td style="' + td + '">' + faNum(cnt, 0) + '</td><td style="' + td + '"></td><td style="' + td + '"></td></tr></tfoot></table>' +
      '<div style="margin-top:8px;font-size:12px;display:flex;gap:14px;flex-wrap:wrap"><span>جمع تا این ماشین: <b>' + faNum(cumul, 0) + '</b> از <b>' + faNum(total, 0) + '</b> کارتن</span><span>بارگیری‌شده کل: <b>' + faNum(loadedAll, 0) + '</b></span><span>باقی‌مانده: <b>' + faNum(Math.max(0, total - loadedAll), 0) + '</b> کارتن</span></div>' +
      '<div style="margin-top:22px;display:flex;justify-content:flex-start"><div style="width:260px;text-align:center"><div style="font-size:12px;font-weight:700">Driver / Receiver Signature</div>' +
        (trip.sig ? '<img src="' + trip.sig + '" style="height:70px;max-width:240px;margin-top:4px">' + (trip.driver ? '<div style="font-size:12px;font-weight:700;margin-top:2px">' + esc(trip.driver) + '</div>' : '') : '<div style="height:70px"></div>') +
        '<div style="border-top:1px solid #111;margin-top:4px;font-size:11px;padding-top:2px">امضای راننده / تحویل‌گیرنده</div></div></div>' +
      footLogoHtml() + '</div>';
  };
  window.printLoadingReceipt = function (wbId, tripId) {
    const wb = state.waybills.find(w => w.id === wbId), t = wb && (wb.trips || []).find(x => x.id === tripId); if (!t) return;
    printHtmlNow(loadingReceiptHtml_(wb, t));
  };
  window.pdfLoadingReceipt = function (wbId, tripId) {
    const wb = state.waybills.find(w => w.id === wbId), t = wb && (wb.trips || []).find(x => x.id === tripId); if (!t) return;
    const idx = wb.trips.indexOf(t);
    sharePdfFromHtml_(loadingReceiptHtml_(wb, t), 'برگه-بارگیری-' + wb.no + '-B' + (idx + 1) + '.pdf', 'برگه بارگیری ' + wb.no);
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
    return '<div style="border:1px solid #fde68a;background:#fffbeb;border-radius:12px;padding:10px;margin-bottom:10px;color: var(--text)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><b style="color:var(--warn-ink)">🚚 بارگیری‌ها (' + faNum(trips.length, 0) + ' ماشین)</b><span style="font-size:11px;padding:3px 8px;border-radius:99px;background:' + st.c + ';color:#fff">' + st.k + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span style="font-size:12px">باقی‌مانده برای بارگیری: <b>' + faNum(rem, 0) + '</b> کارتن</span><button class="btn btn-primary btn-sm" onclick="openTripModal(\'' + escJ(wb.id) + '\')">+ ثبت بارگیری ماشین</button></div>' +
      (trips.length ? trips.map((t, i) => '<div style="margin-top:8px;padding:8px;background:var(--card);border-radius:10px;border:1px solid #fde68a">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px"><b>' + vIcon(t.vt) + ' ماشین ' + faNum(i + 1, 0) + (t.vt ? ' · ' + esc(t.vt) : '') + '</b><span>' + esc(t.date || '') + ' ' + esc(t.time || '') + '</span></div>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:2px">راننده: ' + esc(t.driver || '—') + (t.phone ? ' · ' + esc(t.phone) : '') + ' · پلاک: ' + esc(t.plate || t.vehicle || '—') + (t.city ? ' · شهر: ' + esc(t.city) : '') + (t.receiver ? ' · تحویل‌گیرنده: ' + esc(t.receiver) : '') + '</div>' +
        '<div style="font-size:12px;margin-top:3px">' + tripLinesSummaryHtml_(t) + '</div>' +
        (t.sig ? '<div style="margin-top:4px"><img src="' + t.sig + '" style="height:44px;background:var(--card);border:1px solid #eee;border-radius:6px">' + (t.driver ? '<div style="font-size:11px;color:var(--muted);margin-top:2px">امضای راننده: ' + esc(t.driver) + '</div>' : '') + '</div>' : '') +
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
      (list.length ? list.map(d => '<div style="display:flex;gap:6px;align-items:center;padding:8px;margin-bottom:6px;background:var(--card);border-radius:10px;border:1px solid #e5e7eb"><div style="flex:1"><b>' + esc(d.name) + '</b> <span style="color:var(--muted);font-size:12px">' + esc(d.phone || '') + '</span><div style="font-size:12px">' + vIcon(d.vt) + ' ' + esc(d.vt || '—') + ' · پلاک ' + esc(d.plate || '—') + ' · ' + esc(d.city || '—') + '</div></div><button class="btn btn-outline btn-sm" onclick="drvEdit(\'' + escJ(d.id) + '\')">ویرایش</button><button class="btn btn-outline btn-sm" onclick="drvDelete(\'' + escJ(d.id) + '\')">حذف</button></div>').join('') : '<div class="empty">راننده‌ای با این فیلتر پیدا نشد</div>');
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
    ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100006;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:var(--card);border-radius:18px 18px 0 0;padding:16px;width:100%;max-width:560px;max-height:92vh;overflow:auto;direction:rtl">' + html + '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" id="mOk" style="flex:1">' + okLabel + '</button><button class="btn btn-outline" id="mNo" style="flex:1">انصراف</button></div></div>';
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
      '<div id="tpNewBox" style="display:none;margin-top:8px;padding:8px;border:1px dashed #d6cbc2;border-radius:10px">' + drvForm({}) + '<label style="font-size:12px;display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="tpSaveDrv" checked style="width:auto"> در دفترچه هم ذخیره شود</label></div>' +
      '<div id="tpInfo" style="font-size:12px;color:var(--muted);margin-top:6px"></div>' +
      '<div style="margin-top:8px;font-size:12px;color:var(--muted)">تعداد بارگیری این ماشین را برای هر کالا بنویسید:</div>' +
      lines.map(x => '<div class="tp-line" data-li="' + x.idx + '" style="padding:7px 0;border-bottom:1px solid #eee"><div style="display:flex;gap:6px;align-items:center"><div style="flex:1;font-size:13px">' + esc(((state.items || []).find(i => i.id === x.l.itemId) || {}).name || x.l.name || '') + '<div class="muted">باقی‌مانده: ' + faNum(x.rem, 0) + ' کارتن</div></div><input class="tp-qty" type="number" min="0" max="' + x.rem + '" step="1" value="0" style="width:90px"></div><label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-top:4px"><input class="tp-check" type="checkbox" style="width:auto"> این ردیف را با حواله تطبیق کردم</label><input class="tp-reason" placeholder="دلیل مانده/بارگیری کمتر (الزامی در صورت ناقص بودن)" style="width:100%;margin-top:3px;font-size:11px"></div>').join(''), 'امضا و ثبت بارگیری', (ovx) => {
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
      const trip = { id: uid(), at: new Date().toISOString(), date: probe.date, time: probe.time, driver: d.name, phone: d.phone, city: d.city, vt: d.vt, plate: d.plate, vehicle: d.plate, receiver: '', lines: picks.map(p => ({ idx: p.idx, cartons: p.n, itemId: wb.items[p.idx].itemId, checked: true, remainingBefore: p.before, remainingAfter: p.after, reason: p.reason })), sig: '' };
      ovx.remove();
      openSigPad_((sig, receiverName) => {
        trip.sig = sig;
        trip.receiver = String(receiverName || '').trim();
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
    // فرم رسید ورودی در تب «موجودی» است، نه «بارگیری»؛ قبلاً کاربر به تب
    // اشتباه می‌رفت و فرم ورود کالا را نمی‌دید (ویرایش عملاً انجام نمی‌شد).
    switchTab('inventory');
    try { fillIncomingForm_(rec); } catch (e) {}
    // پنل ثبت ورودی ممکن است بسته باشد؛ در آن حالت بازش می‌کنیم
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
      bar.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;background:#fffbeb;border:1px solid #fde68a;color:#7c2d12;border-radius:10px;padding:8px;margin:6px 0;font-size:12px';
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
      return '<div style="padding:8px;background:#f0fdf4;border-radius:10px;margin-bottom:6px;border:1px solid #bbf7d0;font-size:12px;color: var(--text)"><b>#' + esc(r.no) + '</b> · ' + faDate(r.date) + (r.supplier ? ' · ' + esc(r.supplier) : '') + '<div>کارتن ' + faNum(c, 0) + ' · متراژ ' + faNum(m, 2) + (r.pallets ? ' · پالت ' + faNum(r.pallets, 0) : '') + (r.weight ? ' · وزن ' + faNum(r.weight, 0) + ' کیلو' : '') + (r.value ? ' · ارزش ' + faNum(r.value, 0) + ' ت' : '') + '</div><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-top:4px"><button class="btn btn-outline btn-sm" onclick="incView(\'' + escJ(r.id) + '\')">مشاهده/چاپ</button><button class="btn btn-outline btn-sm" onclick="incEdit(\'' + escJ(r.id) + '\')">ویرایش</button><button class="btn btn-outline btn-sm" onclick="archiveIncoming(\'' + escJ(r.id) + '\')">📁 به آرشیو</button><button class="btn btn-danger btn-sm" onclick="deleteIncoming(\'' + escJ(r.id) + '\')">حذف</button></div></div>';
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
      return '<details' + (i === 0 ? ' open' : '') + ' style="background:var(--card);border:1px solid #e5e7eb;border-radius:12px;margin-bottom:8px;padding:8px"><summary style="cursor:pointer;font-weight:700;color:var(--brand-ink)">📁 ' + MONTHS[g.m - 1] + ' ' + faNum(g.y, 0) + ' <span style="font-weight:400;color:var(--muted);font-size:12px">(' + faNum(g.items.length, 0) + ' رسید)</span></summary>' +
        g.items.map(e => '<div style="display:flex;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid #f4efe9;font-size:13px"><div style="flex:1"><b>#' + esc(e.no) + '</b> · ' + esc(e.who) + '<div style="font-size:11px;color:var(--muted)">' + faDate(e.date) + ' · ' + e.sub + '</div></div><button class="btn btn-outline btn-sm" onclick="recOpen(\'' + escJ(e.kind) + '\',\'' + escJ(e.id) + '\')">باز کردن</button></div>').join('') + '</details>';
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
    bar.style.cssText='display:none;position:fixed;top:0;left:0;right:0;z-index:100020;background:#a5842f;color:#fff;padding:8px 12px;justify-content:space-between;align-items:center';
    bar.innerHTML = '<b>نقشه انبار</b><button class="btn btn-outline btn-sm" style="background:var(--card)" onclick="whFullToggle()">خروج از تمام‌صفحه ✕</button>';
    document.body.appendChild(bar);
    const st = document.createElement('style');
    st.textContent = 'body.whFullMode header,body.whFullMode nav,body.whFullMode .bottom-nav,body.whFullMode #cloudPanel,body.whFullMode .tabs,body.whFullMode #toast-wrap{display:none!important}' +
      'body.whFullMode #tab-more{display:block!important}' +
      'body.whFullMode #more-whmap{display:block!important;position:fixed;inset:0;z-index:100015;background:#fff;overflow:auto;padding:52px 6px 10px}' +
      'body.whFullMode #more-whmap .card{box-shadow:none;border:0}' +
      'body.whFullMode #more-whmap .card > h3,body.whFullMode #more-whmap .card > div:not(#whMapBox):not(#whPanel):not(.wh-keep){display:none}' +
      'body.whFullMode #whMapBox{display:block}' +
      'body.whFullMode #whMapBox svg{width:100%!important;height:auto!important;max-height:calc(100vh - 120px)!important;display:block;margin:0 auto}' +
      'body.whFullMode #whMapBox{scroll-margin-top:64px}' +
      'body.whFullMode #whFullBtn{display:none!important}' +
      'body.whFullMode #whPanel{display:block!important;position:fixed;left:8px;right:8px;bottom:8px;z-index:100016;background:#fff;color:#260a12;border:1px solid #e9e0d8;border-radius:12px;padding:10px;margin:0;max-height:36vh;overflow:auto;box-shadow:0 -6px 20px rgba(0,0,0,.18)}' +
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
    const del = document.createElement('button'); del.id = 'wvDelete'; del.className = 'btn btn-outline'; del.style.cssText='flex:1;color:var(--danger-ink);border-color:#fca5a5'; del.textContent = '🗑️ حذف حواله';
    del.onclick = () => removeWaybillCompletely(id, () => ov.remove());
    close.parentElement.insertBefore(del, close);
  };

  // در بایگانی: کنار هر حواله‌ی خروجی، دکمه‌ی حذف
  function decorateArchive() {
    document.querySelectorAll('#recArchive button').forEach(b => {
      const oc = b.getAttribute('onclick') || '';
      const m = oc.match(/recOpen\('out','([^']+)'\)/);
      if (!m || b.nextElementSibling && b.nextElementSibling.dataset && b.nextElementSibling.dataset.del) return;
      const d = document.createElement('button'); d.className = 'btn btn-outline btn-sm'; d.dataset.del = '1'; d.style.cssText='color:var(--danger-ink);border-color:#fca5a5;margin-right:4px'; d.textContent = 'حذف';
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
    if (meta) meta.setAttribute('content', dark ? '#3a121d' : '#8a6410');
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
      if (meta) meta.setAttribute('content', '#3a121d');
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
    const items = state.items || [];
    tbody.querySelectorAll('tr').forEach(tr => {
      const codeCell = tr.querySelector('td');
      if (!codeCell) return;
      const code = (codeCell.textContent || '').trim();
      const it = items.find(i => String(i.code) === code);
      if (it && isLowStock(it)) tr.classList.add('low-stock');
      else tr.classList.remove('low-stock');
    });
    if (lowOnly) {
      tbody.querySelectorAll('tr').forEach(tr => {
        if (!tr.classList.contains('low-stock') && !tr.querySelector('.empty')) tr.style.display = 'none';
        else tr.style.display = '';
      });
    } else {
      tbody.querySelectorAll('tr').forEach(tr => { tr.style.display = ''; });
    }
  }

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

  /* ---------- ۵) قفل عملیات حساس ---------- */
  /* ---------- ۵) قفل عملیات حساس ----------
     رمز هرگز به‌صورت متن ذخیره نمی‌شود: فقط «نمک + هش SHA-256» در localStorage
     می‌ماند. رمز متنی نسخه‌های قدیمی هنگام اولین استفاده به‌طور خودکار مهاجرت
     می‌کند. مقایسه با زمان ثابت انجام می‌شود و ورودی فارسی/عربی هم پذیرفته است. */
  const PIN_KEY = 'setareh_ops_pin';
  const PIN_SALT_KEY = 'setareh_ops_pin_salt';
  const PIN_ITERATIONS = 20000;
  const PIN_HASH_RE = /^sha256\$[0-9a-f]{32}\$[0-9a-f]{64}$/;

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
  // SHA-256 با تکرار (stretching) تا جست‌وجوی کامل ۸ رقمی گران شود
  function pinSha256_(text) {
    let hex = '';
    try {
      const enc = new TextEncoder();
      let data = enc.encode('setareh-ops-pin$' + String(text));
      if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.digest)) return null;
      // WebCrypto فقط async است؛ نسخه‌ی همگام کوچک زیر به‌عنوان پشتیبان است.
      return (async () => {
        let out = data;
        for (let i = 0; i < PIN_ITERATIONS; i++) {
          const digest = await window.crypto.subtle.digest('SHA-256', out);
          out = new Uint8Array(digest);
        }
        return pinToHex_(out);
      })();
    } catch (e) { return null; }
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
  // قالب ذخیره‌شده: sha256$<salt>$<hash>  — هش همگام و قابل محاسبه در هر مرورگری
  function hashPin_(pin, salt) {
    return 'sha256$' + salt + '$' + sha256HexSync_(salt + '$' + pinDigits_(pin));
  }
  function pinHashOf_(pin, salt) {
    const p = pinSha256_(salt + '$' + pinDigits_(pin));
    return p; // Promise یا null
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
      localStorage.setItem(PIN_KEY, hashPin_(pin, salt));
    } catch (e) { /* حافظه در دسترس نیست */ }
  }
  function isLegacyPin_(rec) { return !!rec && !PIN_HASH_RE.test(rec); }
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
  function verifyPin(entered) {
    let rec = getPinRecord();
    if (!rec) return true;                        // قفل خاموش است
    if (!pinValid_(entered)) return false;
    const pin = pinDigits_(entered);
    if (isLegacyPin_(rec)) {
      // مهاجرت خودکار: رمز درست، متنی بود → همان لحظه هش می‌شود
      if (safeEqual_(pin, pinDigits_(rec))) { setPin(pin); return true; }
      return false;
    }
    const parts = rec.split('$');
    return safeEqual_(hashPin_(pin, parts[1]), rec);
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
    new MutationObserver(() => decorateCardTitles(main)).observe(main, { childList: true, subtree: true });
  });
})();

/* --- addon: settings declutter + accordion + search --- */
(function () {
  const $ = id => document.getElementById(id);

  const SECTION_ORDER = [
    'opsPinCard',
    'sharePublicCard',
    'letterCard',
    // then by title keywords
  ];

  const TITLE_MAP = [
    { test: /قفل عملیات/, title: '🔐 قفل و امنیت', note: 'رمز کوتاه برای حذف و ارسال به سرور' },
    { test: /لینک عمومی/, title: '🔗 لینک عمومی موجودی', note: 'اشتراک فقط‌خواندنی با مهلت' },
    { test: /نمایش/, title: '🎨 ظاهر برنامه', note: 'حالت شب و اندازه لمس' },
    { test: /لحن/, title: '💬 لحن پیام‌ها', note: 'دوستانه یا رسمی' },
    { test: /پیام‌ها و صدا/, title: '🔊 پیام و صدا', note: 'متن و صدای رویدادها' },
    { test: /سربرگ و لوگو/, title: '🖼️ سربرگ و لوگو', note: 'رنگ، لوگو و متن چاپ' },
    { test: /بازبینی اطلاعات/, title: '✅ بازبینی پس از بازیابی', note: 'چک‌لیست سلامت داده' },
    { test: /پشتیبان و داده/, title: '💾 پشتیبان و داده', note: 'دانلود، بازیابی، پاک‌سازی' },
    { test: /تنظیمات انبار/, title: '🏭 مشخصات انبار و چاپ', note: 'مسئول، آدرس، امضا، فونت، حداقل موجودی' },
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
      // cards without h3 (backup status)
      h = document.createElement('h3');
      h.textContent = 'ℹ️ وضعیت پشتیبان';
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
  }

  function tidySettings() {
    const tab = $('tab-settings');
    if (!tab) return;
    ensureSearch();
    // fold / accordion all cards
    tab.querySelectorAll(':scope > .card').forEach(card => {
      makeAccordion(card);
      renameAndNote(card);
      // start collapsed
      card.classList.remove('open');
    });
    // open first useful section lightly: appearance if exists
    const prefer = [...tab.querySelectorAll(':scope > .card')].find(c => /ظاهر|نمایش/.test(c.textContent || ''));
    if (prefer) prefer.classList.add('open');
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
    setTimeout(tidySettings, 200);
    // also when settings nav clicked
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
    if (/امین/.test(t)) return { name: 'انبار امین', sub: 'کاشی امین میبد', deep: '#152238', mid: '#2c3e66' };
    return { name: 'انبار ستاره', sub: 'کاشی ستاره یزد', deep: '#4a1810', mid: '#8a6410' };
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

  /* ----- Splash: custom M.PARSAEIAN entry screen only ----- */
  function mountSplash() {
    if ($('brandSplash') || sessionStorage.getItem('brandSplashShown') === '1') return;
    const logo = 'data:image/jpeg;base64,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';
    const el = document.createElement('div');
    el.id = 'brandSplash';
    el.className = 'brand-splash';
    el.style.cssText = 'background:#000;flex-direction:column;justify-content:center;align-items:center;padding:0;overflow:hidden;';
    el.innerHTML = '<img alt="M.PARSAEIAN" src="' + logo + '" style="display:block;width:min(88vw,360px);height:auto;max-height:88vh;object-fit:contain;margin:0">';
    document.body.appendChild(el);
    setTimeout(() => {
      el.classList.add('hide');
      sessionStorage.setItem('brandSplashShown', '1');
      setTimeout(() => el.remove(), 600);
    }, 2600);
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
      hero.className = 'cash-hero';
      root.insertBefore(hero, root.firstChild);
    }
    const today = (typeof todayISO === 'function' ? todayISO() : new Date().toISOString().slice(0,10));
    const cash = state.cash || [];
    const bal = cash.reduce((s,c) => s + ((String(c.type||'').startsWith('in-')) ? Number(c.amount)||0 : -(Number(c.amount)||0)), 0);
    const day = cash.filter(c => c.date === today);
    const dayIn = day.filter(c => String(c.type||'').startsWith('in-')).reduce((s,c)=>s+(Number(c.amount)||0),0);
    const dayOut = day.filter(c => !String(c.type||'').startsWith('in-')).reduce((s,c)=>s+(Number(c.amount)||0),0);
    hero.innerHTML =
      '<div class="ch-label">موجودی فعلی صندوق</div>' +
      '<div class="ch-bal">' + money(bal) + '</div>' +
      '<div class="ch-today">' +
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
  const obs = new MutationObserver(() => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; pruneDashboard(document.body); }); });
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
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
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
    sheet.style.cssText='display:none;position:fixed;inset:0;z-index:100040;background:#f7f3ee;overflow:auto;direction:rtl;padding:12px 12px 90px;color: var(--text)';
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
  new MutationObserver(() => { if (!done) tryBuild(); }).observe(document.body, { childList: true, subtree: true });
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
  new MutationObserver(() => { if (sch) return; sch = true; requestAnimationFrame(() => { sch = false; iconize(); }); })
    .observe(document.body, { childList: true, subtree: true });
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
  new MutationObserver(() => { if (sch) return; sch = true; requestAnimationFrame(() => { sch = false; sfxCard(); }); }).observe(document.body, { childList: true, subtree: true });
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
  new MutationObserver(() => { if (sch) return; sch = true; requestAnimationFrame(() => { sch = false; addUnits(); }); })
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
    btn.style.cssText='position:fixed;left:12px;bottom:78px;z-index:100060;background:#a5842f;color:#fff;border:1px solid rgba(201,162,39,.55);border-radius:999px;padding:10px 16px;font:inherit;font-weight:800;box-shadow:0 8px 18px rgba(0,0,0,.28);display:none';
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
