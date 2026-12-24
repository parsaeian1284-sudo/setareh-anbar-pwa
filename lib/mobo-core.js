/* ============================================================
   lib/mobo-core.js — منطق خالص دستیار «موبو»
   بدون DOM و بدون شبکه؛ در مرورگر روی window.MoboCore و در Node
   به‌صورت module.exports در دسترس است تا تست واحد داشته باشد.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MoboCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FA = '۰۱۲۳۴۵۶۷۸۹';
  var AR = '٠١٢٣٤٥٦٧٨٩';

  function normalize(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, function (d) { return FA.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); })
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه')
      .replace(/[‌\u200c]/g, ' ')
      .replace(/[×*]/g, 'x')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function num(value) {
    var n = Number(value);
    return isFinite(n) ? n : 0;
  }

  function round4(value) { return Math.round(num(value) * 10000) / 10000; }

  function fmt(value, digits) {
    var n = num(value);
    var d = digits == null ? 2 : digits;
    var text = n.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: d
    });
    return text.replace(/[0-9]/g, function (digit) { return FA[Number(digit)]; })
      .replace(/,/g, '٬').replace(/\./g, '٫');
  }

  function activeItems(state) {
    return ((state && state.items) || []).filter(function (item) { return item && !item.archived; });
  }

  function itemLocations(item) {
    var out = [];
    var seen = {};
    String((item && item.location) || '').split(/[+,،\/;|]+/).forEach(function (part) {
      var p = part.trim();
      if (p && !seen[p]) { seen[p] = true; out.push(p); }
    });
    if (item && item.cellStock && typeof item.cellStock === 'object') {
      Object.keys(item.cellStock).sort().forEach(function (cell) {
        if (!seen[cell]) { seen[cell] = true; out.push(cell); }
      });
    }
    return out;
  }

  function searchItems(state, query, limit) {
    var q = normalize(query);
    if (!q) return [];
    var tokens = q.split(' ').filter(Boolean);
    return activeItems(state).map(function (item) {
      var code = normalize(item.code);
      var name = normalize(item.name);
      var haystack = normalize([item.code, item.name, item.size, item.grade, item.brand, item.description, item.location].join(' '));
      var score = 0;
      if (code === q) score += 100;
      else if (code && code.indexOf(q) !== -1) score += 60;
      if (name === q) score += 80;
      else if (name && name.indexOf(q) !== -1) score += 45;
      tokens.forEach(function (token) {
        if (haystack.indexOf(token) !== -1) score += 8;
      });
      if (tokens.length && tokens.every(function (token) { return haystack.indexOf(token) !== -1; })) score += 20;
      return { item: item, score: score };
    }).filter(function (row) { return row.score > 0; })
      .sort(function (a, b) {
        return b.score - a.score || num(b.item.stockM2) - num(a.item.stockM2) ||
          String(a.item.name || '').localeCompare(String(b.item.name || ''), 'fa');
      })
      .slice(0, Math.max(1, limit || 8))
      .map(function (row) { return row.item; });
  }

  function describeItem(item) {
    var stock = num(item && item.stockM2);
    var rate = num(item && item.m2PerCarton);
    var parts = [];
    parts.push('• ' + (item.name || 'بدون نام') + (item.code ? ' (کد ' + item.code + ')' : ''));
    var meta = [item.size, item.grade ? 'درجه ' + item.grade : '', item.brand].filter(Boolean).join(' · ');
    if (meta) parts.push('  ' + meta);
    parts.push('  موجودی: ' + fmt(stock) + ' مترمربع' +
      (rate > 0 ? ' (حدود ' + fmt(Math.floor(stock / rate), 0) + ' کارتن کامل)' : ''));
    var locations = itemLocations(item);
    if (locations.length) {
      var cells = locations.map(function (loc) {
        var cellStock = item.cellStock && item.cellStock[loc];
        return cellStock == null ? loc : loc + ' (' + fmt(cellStock) + ' متر)';
      });
      parts.push('  جایگاه: ' + cells.join('، '));
    } else {
      parts.push('  جایگاه: ثبت نشده');
    }
    return parts.join('\n');
  }

  function lowStockItems(state, limit) {
    var settings = (state && state.settings) || {};
    var minStock = settings.minStock || {};
    return activeItems(state).map(function (item) {
      var configured = num(minStock[item.size]);
      var threshold = configured > 0 ? configured : 10;
      return { item: item, stock: num(item.stockM2), threshold: threshold, configured: configured > 0 };
    }).filter(function (row) { return row.stock <= row.threshold; })
      .sort(function (a, b) { return a.stock - b.stock || String(a.item.name || '').localeCompare(String(b.item.name || ''), 'fa'); })
      .slice(0, Math.max(1, limit || 12));
  }

  function lineM2(line, itemById) {
    var cartons = num(line && line.cartons);
    var snapshot = num(line && line.m2PerCarton);
    if (snapshot > 0) return cartons * snapshot;
    if (line && num(line.m2) > 0) return num(line.m2);
    var item = line && itemById ? itemById[line.itemId] : null;
    return cartons * num(item && item.m2PerCarton);
  }

  function todaySummary(state, today) {
    var items = activeItems(state);
    var itemById = {};
    ((state && state.items) || []).forEach(function (item) { if (item && item.id) itemById[item.id] = item; });
    var waybills = ((state && state.waybills) || []).filter(function (wb) { return wb && wb.date === today; });
    var incomings = ((state && state.incomings) || []).filter(function (rec) { return rec && rec.date === today && !rec.archived; });
    var sale = waybills.filter(function (wb) { return !wb.kind || wb.kind === 'sale'; });
    var returns = waybills.filter(function (wb) { return wb.kind === 'return'; });
    var breakage = waybills.filter(function (wb) { return wb.kind === 'breakage'; });

    function totals(list) {
      var cartons = 0, loaded = 0, m2 = 0;
      list.forEach(function (wb) {
        (wb.items || []).forEach(function (line) {
          cartons += num(line.cartons);
          loaded += num(line.loaded);
          m2 += lineM2(line, itemById);
        });
      });
      return { cartons: cartons, loaded: loaded, remain: Math.max(0, cartons - loaded), m2: round4(m2) };
    }

    var saleTotals = totals(sale);
    var incomingCartons = 0, incomingM2 = 0;
    incomings.forEach(function (rec) {
      (rec.items || []).forEach(function (line) {
        incomingCartons += num(line.cartons);
        incomingM2 += num(line.m2) > 0 ? num(line.m2) : lineM2(line, itemById);
      });
    });

    var pendingLoading = ((state && state.waybills) || []).filter(function (wb) {
      return wb && (!wb.kind || wb.kind === 'sale');
    }).reduce(function (sum, wb) { return sum + totals([wb]).remain; }, 0);

    return {
      date: today,
      itemCount: items.length,
      totalStockM2: round4(items.reduce(function (sum, item) { return sum + num(item.stockM2); }, 0)),
      zeroStockCount: items.filter(function (item) { return num(item.stockM2) <= 0.0001; }).length,
      lowStockCount: lowStockItems(state, 100000).length,
      saleCount: sale.length,
      saleCartons: saleTotals.cartons,
      saleM2: saleTotals.m2,
      returnCount: returns.length,
      breakageCount: breakage.length,
      incomingCount: incomings.length,
      incomingCartons: incomingCartons,
      incomingM2: round4(incomingM2),
      pendingLoadingCartons: pendingLoading
    };
  }

  function summaryText(summary) {
    return [
      'خلاصه امروز:',
      '• حواله فروش: ' + fmt(summary.saleCount, 0) + ' حواله، ' + fmt(summary.saleCartons, 0) + ' کارتن، ' + fmt(summary.saleM2) + ' مترمربع',
      '• ورودی: ' + fmt(summary.incomingCount, 0) + ' رسید، ' + fmt(summary.incomingCartons, 0) + ' کارتن، ' + fmt(summary.incomingM2) + ' مترمربع',
      '• برگشتی: ' + fmt(summary.returnCount, 0) + ' · شکستگی/ضایعات: ' + fmt(summary.breakageCount, 0),
      '• مانده بارگیری همه حواله‌های فروش: ' + fmt(summary.pendingLoadingCartons, 0) + ' کارتن',
      '• کالای فعال: ' + fmt(summary.itemCount, 0) + ' طرح · موجودی کل: ' + fmt(summary.totalStockM2) + ' مترمربع',
      '• موجودی کم/صفر: ' + fmt(summary.lowStockCount, 0) + ' طرح (صفر: ' + fmt(summary.zeroStockCount, 0) + ')'
    ].join('\n');
  }

  var NAV = [
    { tab: 'inventory', label: 'موجودی', words: ['موجودی', 'انبار', 'کالاها', 'جایگاه'] },
    { tab: 'incoming', label: 'حواله ورودی', words: ['ورودی', 'رسید ورودی', 'حواله ورودی'] },
    { tab: 'newwaybill', label: 'حواله خروجی', words: ['حواله خروجی', 'حواله جدید', 'ثبت حواله', 'صدور حواله'] },
    { tab: 'loading', label: 'بارگیری', words: ['بارگیری', 'بار کردن', 'تحویل بار'] },
    { tab: 'waybills', label: 'فهرست حواله‌ها', words: ['فهرست حواله', 'حواله ها', 'حواله‌ها', 'کاردکس'] },
    { tab: 'daily', label: 'گزارش روزانه', words: ['گزارش', 'گزارش روزانه', 'آمار'] },
    { tab: 'settings', label: 'تنظیمات', words: ['تنظیمات', 'پشتیبان', 'بکاپ'] }
  ];

  function cleanSearchQuery(text) {
    var q = ' ' + normalize(text) + ' ';
    [
      'موجودی کالا', 'موجودی', 'جایگاه کالا', 'جایگاه', 'کالای', 'کالا', 'کد کالا', 'کد',
      'پیدا کن', 'پیدا', 'جستجو کن', 'جستجو', 'سرچ کن', 'کجاست', 'کجا هست', 'کجای انبار',
      'چقدر داریم', 'چقدر هست', 'چقدره', 'چقدر', 'داریم', 'هست', 'لطفا', 'لطفاً', 'موبو',
      'بگو', 'نشان بده', 'نشون بده', 'میخوام', 'می خواهم'
    ].forEach(function (phrase) {
      q = q.split(' ' + normalize(phrase) + ' ').join(' ');
    });
    return q.replace(/\s+/g, ' ').trim();
  }

  function answerLocal(state, text, today) {
    var raw = String(text || '').trim();
    var q = normalize(raw);
    if (!q) return { handled: false, text: 'سؤالت را بنویس؛ مثلاً «موجودی کم‌ها» یا نام/کد یک کالا.' };

    if (/^(سلام|درود|های|hello|hi)\b/.test(q)) {
      return { handled: true, text: 'سلام پارسا، من موبوام و داخل اپ کنارت هستم. نام یا کد کالا را بگو، یا «خلاصه امروز» و «موجودی کم‌ها» را انتخاب کن.' };
    }
    if (/(راهنما|کمک|چه کار|چیکار|قابلیت)/.test(q)) {
      return {
        handled: true,
        text: 'در حالت محلی می‌توانم کالا و جایگاه را پیدا کنم، موجودی کم/صفر و خلاصه امروز را بگویم و تو را به بخش‌های موجودی، حواله، بارگیری، فهرست و گزارش ببرم. برای سؤال آزاد، حالت «هوشمند» را روشن کن.'
      };
    }
    if (/(موجودی کم|کم موجودی|رو به اتمام|تمام شده|صفرها|موجودی صفر)/.test(q)) {
      var low = lowStockItems(state, 12);
      if (!low.length) return { handled: true, text: 'کالای فعال با موجودی کم یا صفر پیدا نشد.' };
      return {
        handled: true,
        text: 'موجودی‌های کم/صفر (حداقل تنظیم‌شده برای سایز، وگرنه ۱۰ متر یا کمتر):\n' +
          low.map(function (row) { return describeItem(row.item); }).join('\n')
      };
    }
    if (/(خلاصه امروز|امروز چه|وضعیت امروز|گزارش امروز|خلاصه)/.test(q)) {
      return { handled: true, text: summaryText(todaySummary(state, today)), actionTab: 'daily' };
    }

    var wantsGo = /(برو|باز کن|نشان بده|نشون بده|بیار|رفتن|وارد)/.test(q);
    if (wantsGo) {
      for (var i = 0; i < NAV.length; i++) {
        if (NAV[i].words.some(function (word) { return q.indexOf(normalize(word)) !== -1; })) {
          return { handled: true, text: 'حتماً، بخش «' + NAV[i].label + '» را باز کردم.', actionTab: NAV[i].tab };
        }
      }
    }

    var searchQuery = cleanSearchQuery(raw);
    if (searchQuery && searchQuery.length >= 2) {
      var found = searchItems(state, searchQuery, 8);
      if (found.length) {
        return {
          handled: true,
          text: (found.length === 1 ? 'پیداش کردم:\n' : fmt(found.length, 0) + ' نتیجه پیدا شد:\n') +
            found.map(describeItem).join('\n'),
          actionTab: 'inventory'
        };
      }
      if (/(موجودی|جایگاه|کالا|کد|پیدا|جستجو|کجا)/.test(q)) {
        return { handled: true, text: 'کالایی با «' + searchQuery + '» در داده فعلی اپ پیدا نشد. کد یا بخشی از نام طرح را دقیق‌تر بنویس.' };
      }
    }

    return {
      handled: false,
      text: 'در حالت محلی برای این سؤال پاسخ قطعی ندارم. نام/کد کالا، «موجودی کم‌ها» یا «خلاصه امروز» را امتحان کن؛ برای پاسخ آزاد حالت «هوشمند» را روشن کن.'
    };
  }

  function buildAiContext(state, text, tab, today) {
    var summary = todaySummary(state, today);
    var query = cleanSearchQuery(text);
    var matches = query ? searchItems(state, query, 8) : [];
    return {
      currentTab: String(tab || ''),
      date: today,
      summary: {
        activeItems: summary.itemCount,
        totalStockM2: Math.round(summary.totalStockM2 * 100) / 100,
        zeroStockItems: summary.zeroStockCount,
        lowStockItems: summary.lowStockCount,
        todaySaleWaybills: summary.saleCount,
        todaySaleCartons: summary.saleCartons,
        todaySaleM2: Math.round(summary.saleM2 * 100) / 100,
        todayIncomingReceipts: summary.incomingCount,
        todayIncomingCartons: summary.incomingCartons,
        todayReturns: summary.returnCount,
        todayBreakage: summary.breakageCount,
        pendingLoadingCartons: summary.pendingLoadingCartons
      },
      matchingItems: matches.map(function (item) {
        return {
          code: String(item.code || ''),
          name: String(item.name || ''),
          size: String(item.size || ''),
          grade: String(item.grade || ''),
          brand: String(item.brand || ''),
          stockM2: num(item.stockM2),
          m2PerCarton: num(item.m2PerCarton),
          locations: itemLocations(item)
        };
      }),
      lowStock: lowStockItems(state, 10).map(function (row) {
        return {
          code: String(row.item.code || ''),
          name: String(row.item.name || ''),
          size: String(row.item.size || ''),
          stockM2: row.stock,
          locations: itemLocations(row.item)
        };
      })
    };
  }

  return {
    normalize: normalize,
    searchItems: searchItems,
    describeItem: describeItem,
    lowStockItems: lowStockItems,
    todaySummary: todaySummary,
    summaryText: summaryText,
    cleanSearchQuery: cleanSearchQuery,
    answerLocal: answerLocal,
    buildAiContext: buildAiContext
  };
});
