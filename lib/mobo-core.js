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


  var LOCATION_LETTER_WORDS = {
    'ای': 'A', 'آ': 'A', 'بی': 'B', 'سی': 'C', 'دی': 'D',
    'آر': 'R', 'ار': 'R', 'ال': 'L'
  };
  var LOCATION_SPOKEN_LETTERS = {
    A: 'ای', B: 'بی', C: 'سی', D: 'دی', R: 'آر', L: 'ال'
  };

  // کد جایگاه برای خواندن با صدا: A3 ← «ای سه»، BR2 ← «بی آر دو».
  function spokenLocationCode(code) {
    var canonical = canonicalLocation(code);
    var m = canonical.match(/^([A-Z]+)(\d+)$/);
    if (!m) return canonical;
    var letters = m[1].split('').map(function (letter) {
      return LOCATION_SPOKEN_LETTERS[letter] || letter;
    }).join(' ');
    return letters + ' ' + m[2];
  }

  // انتخاب جایگاه از گفته/نوشته پارسا: «A3»، «ای سه»، «از بی‌آر دو کم کن»،
  // «اولی»، «گزینه دوم» یا فقط «سه» وقتی شماره جایگاه یکتاست.
  // اگر چند کد متفاوت در جمله باشد (مثل پژواک صدای خود MOBO) انتخابی برنمی‌گردد.
  function parseLocationChoice(text, options) {
    var list = options || [];
    if (!list.length) return null;
    var normalized = normalize(text).replace(/[.!؟?،,؛;]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!normalized) return null;

    var ordinals = [
      ['اولی', 'اولین', 'یکم', 'اول'], ['دومی', 'دومین', 'دوم'],
      ['سومی', 'سومین', 'سوم'], ['چهارمی', 'چهارمین', 'چهارم'],
      ['پنجمی', 'پنجمین', 'پنجم'], ['ششمی', 'ششمین', 'ششم']
    ];
    var tokens = normalized.split(' ').filter(Boolean);
    for (var oi = 0; oi < ordinals.length && oi < list.length; oi++) {
      if (tokens.some(function (token) { return ordinals[oi].indexOf(token) !== -1; })) {
        return list[oi].code;
      }
    }

    var filler = ['جایگاه', 'از', 'کم', 'کن', 'بشه', 'باشه', 'همون', 'همان',
      'گزینه', 'لطفا', 'موبو', 'رو', 'را', 'انتخاب', 'میکنم', 'می', 'خوام',
      'میخوام', 'بذار', 'بگذار', 'ثبت', 'بردار', 'برداشته', 'شود', 'بشود'];
    var compact = '';
    for (var i = 0; i < tokens.length; i++) {
      var token = tokens[i];
      if (filler.indexOf(token) !== -1) continue;
      if (LOCATION_LETTER_WORDS[token]) { compact += LOCATION_LETTER_WORDS[token]; continue; }
      var phrase = readNumberPhrase(tokens, i);
      if (phrase && phrase.length === 1 && !/^\d+$/.test(token)) {
        compact += String(Math.round(phrase.value));
        continue;
      }
      compact += token.replace(/[\-_]+/g, '').toUpperCase();
    }
    var matched = list.filter(function (option) {
      return compact.indexOf(canonicalLocation(option.code).replace(/[\s\-_]+/g, '').toUpperCase()) !== -1;
    });
    if (matched.length === 1) return matched[0].code;
    if (matched.length > 1) return null;

    // فقط شماره گفته شده: «سه» ← A3 اگر شماره‌اش بین گزینه‌ها یکتا باشد،
    // وگرنه گزینه سوم.
    var numberTokens = tokens.filter(function (token) { return filler.indexOf(token) === -1; });
    var bare = readNumberPhrase(numberTokens, 0);
    if (bare && bare.length === numberTokens.length && bare.value > 0) {
      var bySuffix = list.filter(function (option) {
        var m = canonicalLocation(option.code).match(/(\d+)$/);
        return m && Number(m[1]) === Math.round(bare.value);
      });
      if (bySuffix.length === 1) return bySuffix[0].code;
      var index = Math.round(bare.value) - 1;
      if (index >= 0 && index < list.length) return list[index].code;
    }
    return null;
  }

  // جایگاه صریح در یک گفته («جایگاه A3»، «از ای سه کم کن») اگر با گزینه‌های
  // همان طرح جور باشد؛ وگرنه رشته خام برمی‌گردد تا در خلاصه هشدار داده شود.
  function explicitLocationIn(text, item) {
    var normalized = normalize(text);
    var m = normalized.match(/(?:جایگاه|از)\s+([a-z]{1,2}\s*-?\s*\d{1,2}|ای\s+\S+|بی\s+(?:آر|ال)\s+\S+|سی\s+(?:آر|ال)\s+\S+|دی\s+\S+)/);
    if (!m) return '';
    var options = itemLocationOptions(item);
    var choice = parseLocationChoice(m[1], options);
    return choice || canonicalLocation(m[1]);
  }

  function activeItems(state) {
    return ((state && state.items) || []).filter(function (item) { return item && !item.archived; });
  }

  // کد جایگاه را یکدست می‌کند: «a-3»، «A 3» و «A3» یکی‌اند؛
  // جایگاه آزادِ غیرکدی (مثل «انبار پشتی») همان‌طور که هست می‌ماند.
  function canonicalLocation(value) {
    var raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    var compact = normalize(raw).replace(/[\s\-_]+/g, '').toUpperCase();
    return /^[A-Z]{1,2}\d{1,2}$/.test(compact) ? compact : raw;
  }

  function itemLocations(item) {
    var out = [];
    var seen = {};
    String((item && item.location) || '').split(/[+,،\/;|]+/).forEach(function (part) {
      var p = canonicalLocation(part);
      if (p && !seen[p]) { seen[p] = true; out.push(p); }
    });
    if (item && item.cellStock && typeof item.cellStock === 'object') {
      Object.keys(item.cellStock).sort().forEach(function (cell) {
        var code = canonicalLocation(cell);
        if (code && !seen[code]) { seen[code] = true; out.push(code); }
      });
    }
    return out;
  }

  // جایگاه‌های یک طرح با موجودی هر جایگاه از داده موجودی/جایگاه اپ.
  // m2=null یعنی برای آن جایگاه عدد جدا ثبت نشده و فقط موجودی کل معلوم است؛
  // available یعنی در آن جایگاه واقعاً موجودی هست (نه فقط اسمش ثبت شده).
  function itemLocationOptions(item) {
    if (!item) return [];
    var cellStock = (item.cellStock && typeof item.cellStock === 'object') ? item.cellStock : {};
    var byCode = {};
    Object.keys(cellStock).forEach(function (cell) {
      byCode[canonicalLocation(cell)] = num(cellStock[cell]);
    });
    return itemLocations(item).map(function (code) {
      var known = Object.prototype.hasOwnProperty.call(byCode, code);
      var m2 = known ? round4(byCode[code]) : null;
      return {
        code: code,
        m2: m2,
        available: known ? m2 > 0.0001 : num(item.stockM2) > 0.0001
      };
    });
  }

  function availableLocationOptions(item) {
    return itemLocationOptions(item).filter(function (option) { return option.available; });
  }

  function sheetAreaM2(size) {
    var parts = normalize(size).replace(/[*x×]/g, 'x').split('x')
      .map(function (part) { return parseFloat(part); });
    if (parts.length !== 2 || !(parts[0] > 0) || !(parts[1] > 0)) return 0;
    return round4(parts[0] * parts[1] / 10000);
  }

  // مشخصات طرح از داده موجود اپ: سایز، متراژ هر کارتن و هر پالت و بقیه.
  // متراژ کارتن اگر ثبت نشده ولی برگ در کارتن و سایز معلوم باشد حساب می‌شود.
  // missing فقط مشخصات اصلیِ لازم برای حساب حواله است؛ برگ/وزن اختیاری‌اند.
  function itemSpecs(item, line) {
    var src = item || {};
    var over = line || {};
    function pick(key) {
      return over[key] != null && over[key] !== '' ? over[key] : src[key];
    }
    var size = String(pick('size') || '').trim();
    var sheetsPerCarton = num(pick('sheetsPerCarton'));
    var m2PerCarton = num(pick('m2PerCarton'));
    var derivedM2 = false;
    if (!(m2PerCarton > 0) && sheetsPerCarton > 0 && sheetAreaM2(size) > 0) {
      m2PerCarton = round4(sheetsPerCarton * sheetAreaM2(size));
      derivedM2 = true;
    }
    var cartonsPerPallet = num(pick('cartonsPerPallet'));
    var weightPerCarton = num(pick('weightPerCarton'));
    var missing = [];
    if (!size) missing.push('سایز');
    if (!(m2PerCarton > 0)) missing.push('متراژ هر کارتن');
    if (!(cartonsPerPallet > 0)) missing.push('کارتن در پالت');
    return {
      size: size,
      grade: String(pick('grade') || '').trim(),
      brand: String(pick('brand') || over.description || src.description || '').trim(),
      sheetsPerCarton: sheetsPerCarton,
      m2PerCarton: round4(m2PerCarton),
      derivedM2PerCarton: derivedM2,
      cartonsPerPallet: cartonsPerPallet,
      m2PerPallet: m2PerCarton > 0 && cartonsPerPallet > 0
        ? round4(m2PerCarton * cartonsPerPallet) : 0,
      weightPerCarton: weightPerCarton,
      weightPerPallet: weightPerCarton > 0 && cartonsPerPallet > 0
        ? round4(weightPerCarton * cartonsPerPallet) : 0,
      missing: missing
    };
  }

  // حساب یک ردیف: متراژ کل و تفکیک پالت کامل + کارتن مانده.
  function lineSpecTotals(cartons, specs) {
    var count = cartons == null ? null : num(cartons);
    var out = { cartons: count, m2: null, fullPallets: null, remainCartons: null };
    if (count == null || !specs) return out;
    if (specs.m2PerCarton > 0) out.m2 = round4(count * specs.m2PerCarton);
    if (specs.cartonsPerPallet > 0) {
      out.fullPallets = Math.floor(count / specs.cartonsPerPallet + 1e-9);
      out.remainCartons = round4(count - out.fullPallets * specs.cartonsPerPallet);
    }
    return out;
  }

  function specsText(specs) {
    if (!specs) return '';
    var parts = [];
    if (specs.size) parts.push('سایز ' + specs.size);
    if (specs.grade) parts.push('درجه ' + String(specs.grade).replace(/^درجه\s*/, ''));
    if (specs.m2PerCarton > 0) {
      parts.push('هر کارتن ' + fmt(specs.m2PerCarton) + ' متر' +
        (specs.sheetsPerCarton > 0 ? ' (' + fmt(specs.sheetsPerCarton, 0) + ' برگ)' : ''));
    }
    if (specs.cartonsPerPallet > 0) {
      parts.push('هر پالت ' + fmt(specs.cartonsPerPallet, 0) + ' کارتن' +
        (specs.m2PerPallet > 0 ? ' (' + fmt(specs.m2PerPallet) + ' متر)' : ''));
    }
    if (specs.weightPerCarton > 0) {
      parts.push('وزن هر کارتن ' + fmt(specs.weightPerCarton) + ' کیلو');
    }
    return parts.join(' · ');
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
    var specs = itemSpecs(item);
    var meta = [specsText(specs), item.brand].filter(Boolean).join(' · ');
    if (meta) parts.push('  ' + meta);
    if (specs.missing.length) {
      parts.push('  مشخصات ناقص: ' + specs.missing.join('، ') + ' ثبت نشده');
    }
    parts.push('  موجودی: ' + fmt(stock) + ' مترمربع' +
      (rate > 0 ? ' (حدود ' + fmt(Math.floor(stock / rate), 0) + ' کارتن کامل)' : ''));
    var options = itemLocationOptions(item);
    if (options.length) {
      var cells = options.map(function (option) {
        return option.m2 == null ? option.code : option.code + ' (' + fmt(option.m2) + ' متر)';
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

  // همه بخش‌های برنامه: تب‌های اصلی و زیربخش‌های «بیشتر».
  var NAV = [
    { tab: 'more', more: 'monthly', label: 'گزارش ماهانه', words: ['گزارش ماهانه', 'ماهانه'] },
    { tab: 'more', more: 'whmap', label: 'نقشه انبار', words: ['نقشه انبار', 'نقشه جایگاه', 'جایگاه خالی', 'جایگاه های خالی'] },
    { tab: 'more', more: 'cash', label: 'صندوق انبار', words: ['صندوق انبار', 'صندوق'] },
    { tab: 'more', more: 'shift', label: 'ساعت کار انباردارها', words: ['ساعت کار', 'شیفت', 'انباردارها'] },
    { tab: 'more', more: 'book', label: 'دفترچه تلفن', words: ['دفترچه تلفن', 'دفترچه'] },
    { tab: 'more', more: 'returns', label: 'برگشتی مشتری', words: ['برگشتی مشتری', 'برگشتی ها', 'برگشتی'] },
    { tab: 'more', more: 'recon', label: 'مغایرت با حسابداری', words: ['مغایرت', 'حسابداری'] },
    { tab: 'more', more: 'import', label: 'وارد کردن حواله از فایل', words: ['وارد کردن حواله', 'ایمپورت', 'واردات حواله'] },
    { tab: 'more', more: 'pick', label: 'موجودی طرح‌های انتخابی', words: ['طرح های انتخابی', 'طرح‌های انتخابی', 'انتخابی ها'] },
    { tab: 'more', more: 'sizeref', label: 'مشخصات سایزها', words: ['مشخصات سایزها', 'مشخصات سایز', 'سایزها'] },
    { tab: 'incoming', label: 'حواله ورودی', words: ['حواله ورودی', 'رسید ورودی', 'ورودی'] },
    { tab: 'newwaybill', label: 'حواله خروجی', words: ['حواله خروجی', 'حواله جدید', 'ثبت حواله', 'صدور حواله'] },
    { tab: 'loading', label: 'بارگیری', words: ['بارگیری', 'بار کردن', 'تحویل بار'] },
    { tab: 'waybills', label: 'فهرست حواله‌ها', words: ['فهرست حواله', 'حواله ها', 'حواله‌ها', 'کاردکس'] },
    { tab: 'daily', label: 'گزارش روزانه', words: ['گزارش روزانه', 'گزارش', 'آمار'] },
    { tab: 'settings', label: 'تنظیمات', words: ['تنظیمات', 'پشتیبان', 'بکاپ', 'ابر', 'همگام سازی', 'فونت', 'تم برنامه'] },
    { tab: 'more', label: 'بخش بیشتر', words: ['بیشتر', 'منو'] },
    { tab: 'inventory', label: 'موجودی', words: ['صفحه اصلی', 'خانه', 'موجودی', 'انبار', 'کالاها', 'جایگاه'] }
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


  /* ---------- پوشش همه بخش‌های برنامه: داده محلی هر قسمت ---------- */

  var CASH_LABELS = {
    'in-barbari': 'دریافت از باربری', 'in-pallet': 'فروش پالت خالی',
    'in-other': 'سایر دریافت', 'out-forklift': 'پرداخت لیفتراک / چرثقیل',
    'out-breakfast': 'صبحانه / هزینه انبار', 'out-other': 'سایر پرداخت'
  };

  function cashSummaryText(state, today) {
    var cash = (state && state.cash) || [];
    var month = String(today || '').slice(0, 7);
    var balance = 0, monthIn = 0, monthOut = 0;
    cash.forEach(function (entry) {
      var amount = num(entry.amount);
      var isIn = String(entry.type || '').indexOf('in-') === 0;
      balance += isIn ? amount : -amount;
      if (month && String(entry.date || '').indexOf(month) === 0) {
        if (isIn) monthIn += amount; else monthOut += amount;
      }
    });
    var out = [
      'صندوق انبار:',
      '• موجودی صندوق: ' + fmt(balance, 0) + ' تومان',
      '• این ماه: دریافتی ' + fmt(monthIn, 0) + ' · پرداختی ' + fmt(monthOut, 0) + ' تومان'
    ];
    cash.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    }).slice(0, 5).forEach(function (entry) {
      var isIn = String(entry.type || '').indexOf('in-') === 0;
      out.push('• ' + (entry.date || '') + ' · ' + (CASH_LABELS[entry.type] || entry.type || '') +
        ' · ' + (isIn ? '+' : '−') + fmt(entry.amount, 0) + ' تومان' +
        (entry.note ? ' · ' + entry.note : ''));
    });
    if (!cash.length) out.push('• هنوز تراکنشی ثبت نشده است.');
    out.push('بخش صندوق را باز کردم؛ ثبت تراکنش با خودت است.');
    return out.join('\n');
  }

  function shiftSummaryText(state, today) {
    var list = ((state && state.shifts) || []).filter(function (shift) {
      return shift && shift.date === today;
    });
    var out = ['ساعت کار انباردارها (' + today + '):'];
    if (!list.length) out.push('• برای امروز هنوز ساعتی ثبت نشده است.');
    list.forEach(function (shift) {
      var hours = '';
      var tin = String(shift.tin || '').match(/(\d{1,2}):(\d{2})/);
      var tout = String(shift.tout || '').match(/(\d{1,2}):(\d{2})/);
      if (tin && tout) {
        var mins = (Number(tout[1]) * 60 + Number(tout[2])) -
          (Number(tin[1]) * 60 + Number(tin[2]));
        if (mins < 0) mins += 24 * 60;
        hours = ' · ' + fmt(mins / 60) + ' ساعت';
      }
      out.push('• ' + (shift.keeper || 'انباردار') + ' · ورود ' + (shift.tin || '-') +
        ' · خروج ' + (shift.tout || '-') + hours +
        (shift.loads != null ? ' · بارگیری: ' + fmt(shift.loads, 0) : ''));
    });
    var note = state && state.shiftNotes && state.shiftNotes[today];
    if (note) out.push('• یادداشت امروز: ' + note);
    out.push('بخش ساعت کار را باز کردم؛ ثبت ساعت با خودت است.');
    return out.join('\n');
  }

  function bookEntries(state) {
    var map = {};
    function add(name, phone, role) {
      name = String(name || '').trim();
      if (!name) return;
      var key = role + '|' + normalize(name);
      if (!map[key]) map[key] = { name: name, phone: '', role: role };
      if (phone && !map[key].phone) map[key].phone = String(phone);
    }
    var book = (state && state.book) || {};
    [['customers', 'مشتری'], ['drivers', 'راننده'], ['colleagues', 'همکار']].forEach(function (pair) {
      Object.keys(book[pair[0]] || {}).forEach(function (name) {
        add(name, (book[pair[0]][name] || {}).phone, pair[1]);
      });
    });
    ((state && state.waybills) || []).forEach(function (wb) {
      add(wb.customer, wb.phone, 'مشتری');
      add(wb.driverName, wb.driverPhone, 'راننده');
      add(wb.colleague, '', 'همکار');
    });
    return Object.keys(map).map(function (key) { return map[key]; });
  }

  function returnsSummaryText(state) {
    var fromWaybills = ((state && state.waybills) || []).filter(function (wb) {
      return wb && wb.kind === 'return';
    });
    var legacy = (state && state.returns) || [];
    var out = ['برگشتی‌های مشتری: ' + fmt(fromWaybills.length + legacy.length, 0) + ' رکورد'];
    fromWaybills.slice(0, 6).forEach(function (wb) {
      var cartons = (wb.items || []).reduce(function (sum, line) {
        return sum + num(line.cartons);
      }, 0);
      out.push('• برگشتی ' + (wb.no || '') + ' · ' + (wb.customer || '') + ' · ' +
        fmt(cartons) + ' کارتن' + (wb.reason ? ' · ' + wb.reason : ''));
    });
    legacy.slice(0, 6).forEach(function (ret) {
      out.push('• برگشتی از حواله ' + (ret.refNo || '') + ' · ' + (ret.customer || '') +
        ' · ' + (ret.name || ret.code || '') + ' · ' + fmt(ret.cartons) + ' کارتن' +
        (ret.reason ? ' · ' + ret.reason : ''));
    });
    if (!fromWaybills.length && !legacy.length) out.push('• برگشتی ثبت نشده است.');
    out.push('بخش برگشتی را باز کردم؛ ثبت برگشتی با خودت است.');
    return out.join('\n');
  }

  function monthlySummaryText(state, today) {
    var month = String(today || '').slice(0, 7);
    var itemById = {};
    ((state && state.items) || []).forEach(function (item) {
      if (item && item.id) itemById[item.id] = item;
    });
    function totals(list) {
      var cartons = 0, m2 = 0;
      list.forEach(function (rec) {
        (rec.items || []).forEach(function (line) {
          cartons += num(line.cartons);
          m2 += num(line.m2) > 0 && rec.kind === 'return' ? num(line.m2) : lineM2(line, itemById);
        });
      });
      return { count: list.length, cartons: cartons, m2: round4(m2) };
    }
    var waybills = ((state && state.waybills) || []).filter(function (wb) {
      return wb && String(wb.date || '').indexOf(month) === 0;
    });
    var sale = totals(waybills.filter(function (wb) { return !wb.kind || wb.kind === 'sale'; }));
    var ret = totals(waybills.filter(function (wb) { return wb.kind === 'return'; }));
    var brk = totals(waybills.filter(function (wb) { return wb.kind === 'breakage'; }));
    var incoming = totals(((state && state.incomings) || []).filter(function (rec) {
      return rec && !rec.archived && String(rec.date || '').indexOf(month) === 0;
    }));
    return [
      'گزارش ماهانه (' + month + '، بر اساس تاریخ ثبت):',
      '• خروجی فروش: ' + fmt(sale.count, 0) + ' حواله · ' + fmt(sale.cartons, 0) +
        ' کارتن · ' + fmt(sale.m2) + ' مترمربع',
      '• ورودی: ' + fmt(incoming.count, 0) + ' رسید · ' + fmt(incoming.cartons, 0) +
        ' کارتن · ' + fmt(incoming.m2) + ' مترمربع',
      '• برگشتی: ' + fmt(ret.count, 0) + ' · ' + fmt(ret.cartons, 0) + ' کارتن',
      '• شکستگی/ضایعات: ' + fmt(brk.count, 0) + ' · ' + fmt(brk.cartons, 0) + ' کارتن',
      'بخش گزارش ماهانه را باز کردم؛ ماه شمسی و چاپ را آنجا انتخاب کن.'
    ].join('\n');
  }

  var WH_ROWS = ['A', 'D', 'BR', 'BL', 'CR', 'CL'];
  function allWarehouseCells() {
    var cells = [];
    WH_ROWS.forEach(function (row) {
      for (var i = 1; i <= 10; i++) cells.push(row + i);
    });
    return cells;
  }

  function warehouseMapSummaryText(state) {
    var occupied = {};
    var unplaced = 0;
    activeItems(state).forEach(function (item) {
      var options = itemLocationOptions(item).filter(function (option) {
        return allWarehouseCells().indexOf(option.code) !== -1 && option.available;
      });
      if (!itemLocationOptions(item).length && num(item.stockM2) > 0.0001) unplaced++;
      options.forEach(function (option) { occupied[option.code] = true; });
    });
    var empty = allWarehouseCells().filter(function (cell) { return !occupied[cell]; });
    return [
      'نقشه انبار:',
      '• جایگاه پر: ' + fmt(Object.keys(occupied).length, 0) + ' از ' +
        fmt(allWarehouseCells().length, 0) + ' جایگاه',
      '• جایگاه خالی: ' + (empty.length ? empty.join('، ') : 'هیچ‌کدام'),
      '• طرح موجودی‌دار بدون جایگاه: ' + fmt(unplaced, 0),
      'نقشه انبار را باز کردم؛ برای هر جایگاه بپرس «جایگاه A3 چی هست».'
    ].join('\n');
  }

  function cellContentsText(state, code) {
    var canonical = canonicalLocation(code);
    var rows = [];
    activeItems(state).forEach(function (item) {
      itemLocationOptions(item).forEach(function (option) {
        if (option.code === canonical) rows.push({ item: item, option: option });
      });
    });
    if (!rows.length) {
      return 'جایگاه ' + canonical + ' خالی است؛ طرحی آنجا ثبت نشده. نقشه انبار را باز کردم.';
    }
    var out = ['جایگاه ' + canonical + ':'];
    rows.forEach(function (row) {
      var specs = itemSpecs(row.item);
      out.push('• ' + (row.item.name || '') + (row.item.code ? ' (کد ' + row.item.code + ')' : '') +
        (specs.size ? ' · سایز ' + specs.size : '') +
        ' · در این جایگاه: ' + (row.option.m2 == null ? 'متراژ جدا ثبت نشده' : fmt(row.option.m2) + ' متر') +
        ' · موجودی کل: ' + fmt(row.item.stockM2) + ' متر');
    });
    out.push('نقشه انبار را باز کردم.');
    return out.join('\n');
  }

  function sizeRefSummaryText(state, wantedSize) {
    var groups = {};
    activeItems(state).forEach(function (item) {
      var specs = itemSpecs(item);
      var size = specs.size || 'نامشخص';
      if (wantedSize && normalize(size) !== normalize(wantedSize)) return;
      if (!groups[size]) groups[size] = { count: 0, m2c: {}, cpp: {}, stock: 0 };
      groups[size].count++;
      groups[size].stock += num(item.stockM2);
      if (specs.m2PerCarton > 0) groups[size].m2c[specs.m2PerCarton] = true;
      if (specs.cartonsPerPallet > 0) groups[size].cpp[specs.cartonsPerPallet] = true;
    });
    var sizes = Object.keys(groups).sort();
    if (!sizes.length) {
      return wantedSize
        ? 'طرحی با سایز ' + wantedSize + ' در موجودی نیست. بخش مشخصات سایزها را باز کردم.'
        : 'هنوز طرحی در موجودی نیست. بخش مشخصات سایزها را باز کردم.';
    }
    var out = ['مشخصات سایزها:'];
    sizes.slice(0, 12).forEach(function (size) {
      var group = groups[size];
      out.push('• سایز ' + size + ' · ' + fmt(group.count, 0) + ' طرح · موجودی ' +
        fmt(round4(group.stock)) + ' متر' +
        ' · متراژ هر کارتن: ' + (Object.keys(group.m2c).length
          ? Object.keys(group.m2c).map(function (v) { return fmt(Number(v)); }).join('، ')
          : 'ثبت نشده') +
        ' · کارتن در پالت: ' + (Object.keys(group.cpp).length
          ? Object.keys(group.cpp).join('، ') : 'ثبت نشده'));
    });
    out.push('بخش مشخصات سایزها را باز کردم.');
    return out.join('\n');
  }

  function waybillSearchText(state, query) {
    var q = normalize(query);
    var itemById = {};
    ((state && state.items) || []).forEach(function (item) {
      if (item && item.id) itemById[item.id] = item;
    });
    var found = ((state && state.waybills) || []).filter(function (wb) {
      if (!wb) return false;
      return normalize(wb.no) === q ||
        normalize(wb.customer).indexOf(q) !== -1 ||
        normalize(wb.no).indexOf(q) !== -1;
    }).slice(0, 5);
    if (!found.length) {
      return 'حواله‌ای با «' + query + '» پیدا نشد. فهرست حواله‌ها را باز کردم.';
    }
    var kindLabel = { sale: 'خروجی', return: 'برگشتی', breakage: 'شکستگی' };
    var out = [];
    found.forEach(function (wb) {
      var cartons = 0, loaded = 0;
      var lines = (wb.items || []).map(function (line) {
        var item = itemById[line.itemId] || {};
        cartons += num(line.cartons);
        loaded += num(line.loaded);
        return (item.name || line.name || 'کالا') + ' ' + fmt(line.cartons) + ' کارتن' +
          (line.location ? ' از جایگاه ' + line.location : '');
      });
      out.push('• حواله ' + (kindLabel[wb.kind] || 'خروجی') + ' ' + (wb.no || '') + ' · ' +
        (wb.customer || '') + (wb.city ? ' · ' + wb.city : '') +
        (wb.date ? ' · ' + wb.date : '') + ' · ' + fmt(cartons) + ' کارتن' +
        ' · بارگیری‌شده ' + fmt(loaded) + ' · مانده ' + fmt(Math.max(0, cartons - loaded)) +
        (lines.length ? '\n  ' + lines.join('، ') : ''));
    });
    out.push('فهرست حواله‌ها را باز کردم.');
    return out.join('\n');
  }

  function incomingSearchText(state, query) {
    var q = normalize(query || '');
    var list = ((state && state.incomings) || []).filter(function (rec) {
      if (!rec || rec.archived) return false;
      if (!q) return true;
      return normalize(rec.no).indexOf(q) !== -1 ||
        normalize(rec.supplier).indexOf(q) !== -1;
    }).slice(0, 6);
    if (!list.length) {
      return 'رسید ورودی' + (query ? ' با «' + query + '»' : '') +
        ' پیدا نشد. بخش حواله ورودی را باز کردم.';
    }
    var out = ['رسیدهای ورودی:'];
    list.forEach(function (rec) {
      var cartons = (rec.items || []).reduce(function (sum, line) {
        return sum + num(line.cartons);
      }, 0);
      out.push('• رسید ' + (rec.no || '') + ' · ' + (rec.supplier || '') +
        (rec.date ? ' · ' + rec.date : '') + ' · ' + fmt(cartons) + ' کارتن');
    });
    out.push('بخش حواله ورودی را باز کردم.');
    return out.join('\n');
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
        text: 'روی MOBO که بزنی میکروفن پیوسته باز می‌شود و ساکت می‌مانم؛ بگو «حواله خروجی جدید بیار» تا کل فرم جلو بیاید، بعد قسمت‌قسمت بگو: «شماره حواله ۱۲۳»، «مشتری احمدی»، «شهر یزد»، «ده کارتن آفتاب» و آخرش «تمام شد». سایز و متراژ کارتن و پالت هر طرح را از موجودی می‌خوانم و در خلاصه حساب می‌کنم؛ اگر طرحی در چند جایگاه موجود باشد فقط همان آخر می‌پرسم از کدام جایگاه کم شود و جواب را صوتی، متنی یا با دکمه می‌گیرم. لازم نیست هی میکروفن را بزنی و ثبت نهایی با خودت است. از حواله کاغذی هم می‌توانی عکس بگیری: دکمه «📷 خواندن از عکس حواله کاغذی» در فرم خروجی و ورودی هست، فیلدها از روی عکس پر و طلایی می‌شوند و ثبت نهایی باز با خودت است. «بارگیری آقای احمدی رو بیار، پنج کارتن بار کن، راننده محمدی» و «گزارش روزانه موجودی بالای پنجاه متر رو فایل بده» هم کار می‌کند. به همه بخش‌ها هم مسلطم: موجودی و مشخصات طرح، ورودی و خروجی، بارگیری و مانده‌اش، فهرست حواله‌ها، گزارش روزانه و ماهانه، صندوق، نقشه انبار و جایگاه خالی، برگشتی، دفترچه تلفن، ساعت کار، مشخصات سایزها، مغایرت و وارد کردن حواله و تنظیمات و پشتیبان؛ اسم بخش را بگو تا بازش کنم و خلاصه‌اش را بدهم. برای سؤال آزاد، حالت «هوشمند» را روشن کن.'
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
    if (/(خلاصه امروز|امروز چه|وضعیت امروز|گزارش امروز)/.test(q) || q === 'خلاصه') {
      return { handled: true, text: summaryText(todaySummary(state, today)), actionTab: 'daily' };
    }


    // داده محلی هر بخش برنامه؛ ثبت/تغییر در همه‌شان با خود پارسا است.
    if (/(صندوق|موجودی صندوق)/.test(q)) {
      return { handled: true, text: cashSummaryText(state, today), actionTab: 'more', actionMore: 'cash' };
    }
    if (/(ساعت کار|شیفت|انباردار)/.test(q)) {
      return { handled: true, text: shiftSummaryText(state, today), actionTab: 'more', actionMore: 'shift' };
    }
    if (/(گزارش ماهانه|ماهانه)/.test(q)) {
      return { handled: true, text: monthlySummaryText(state, today), actionTab: 'more', actionMore: 'monthly' };
    }
    var cellMatch = q.match(/جایگاه\s+([a-z]{1,2}\s*-?\s*\d{1,2})/);
    if (cellMatch && /(چی|چه|کی|کدوم|محتوا|داخل|توی)/.test(q)) {
      return { handled: true, text: cellContentsText(state, cellMatch[1]), actionTab: 'more', actionMore: 'whmap' };
    }
    if (/(نقشه انبار|نقشه جایگاه|جایگاه خالی|جایگاه های خالی|کدوم جایگاه خالیه)/.test(q)) {
      return { handled: true, text: warehouseMapSummaryText(state), actionTab: 'more', actionMore: 'whmap' };
    }
    if (/(برگشتی)/.test(q) && !/(ثبت|جدید|بیار)/.test(q)) {
      return { handled: true, text: returnsSummaryText(state), actionTab: 'more', actionMore: 'returns' };
    }
    if (/(مشخصات سایز|سایزها)/.test(q)) {
      var sizeMatch = q.match(/(\d+)\s*(?:در|x)\s*(\d+)/);
      return {
        handled: true,
        text: sizeRefSummaryText(state, sizeMatch ? sizeMatch[1] + '×' + sizeMatch[2] : ''),
        actionTab: 'more', actionMore: 'sizeref'
      };
    }
    if (/(مانده بارگیری|بارگیری های مانده|بارگیری مانده|چی مونده بار)/.test(q)) {
      var pending = pendingLoadingWaybills(state);
      var pendingText = pending.length
        ? 'مانده بارگیری:\n' + pending.slice(0, 8).map(function (wb) {
            return '• حواله ' + (wb.no || '') + ' · ' + (wb.customer || '') +
              (wb.city ? ' · ' + wb.city : '') + ' · مانده ' + fmt(waybillRemain(wb), 0) + ' کارتن';
          }).join('\n') + '\nبخش بارگیری را باز کردم.'
        : 'مانده بارگیری نداریم؛ همه حواله‌های فروش بارگیری شده‌اند. بخش بارگیری را باز کردم.';
      return { handled: true, text: pendingText, actionTab: 'loading' };
    }
    if (/(شکستگی|ضایعات)/.test(q) && !/(ثبت|جدید|حواله شکستگی بیار)/.test(q)) {
      var breakage = ((state && state.waybills) || []).filter(function (wb) {
        return wb && wb.kind === 'breakage';
      });
      var breakageText = breakage.length
        ? 'شکستگی/ضایعات: ' + fmt(breakage.length, 0) + ' حواله\n' + breakage.slice(0, 6).map(function (wb) {
            var cartons = (wb.items || []).reduce(function (sum, line) { return sum + num(line.cartons); }, 0);
            return '• حواله ' + (wb.no || '') + ' · ' + fmt(cartons) + ' کارتن' +
              (wb.reason ? ' · ' + wb.reason : '');
          }).join('\n') + '\nفهرست حواله‌ها را باز کردم.'
        : 'حواله شکستگی ثبت نشده است. فهرست حواله‌ها را باز کردم.';
      return { handled: true, text: breakageText, actionTab: 'waybills' };
    }
    var phoneMatch = q.match(/(?:دفترچه تلفن|شماره تلفن|تلفن|شماره)\s+(?!حواله|رسید)(.+?)(?:\s+چنده|\s+چیه|\s+رو بده|\s+را بده)?$/);
    if (/(دفترچه|تلفن|شماره)/.test(q) && phoneMatch && !/(حواله|رسید)/.test(q) &&
        !/^\d+$/.test(phoneMatch[1].trim())) {
      var wanted = phoneMatch[1].replace(/^(آقای|خانم|راننده|مشتری|همکار)\s+/, '').trim();
      var entries = bookEntries(state).filter(function (entry) {
        return !wanted || normalize(entry.name).indexOf(wanted) !== -1 ||
          wanted.split(' ').every(function (token) {
            return normalize(entry.name).indexOf(token) !== -1;
          });
      });
      var bookText = entries.length
        ? 'دفترچه تلفن:\n' + entries.slice(0, 8).map(function (entry) {
            return '• ' + entry.name + ' (' + entry.role + ')' +
              (entry.phone ? ' · ' + entry.phone : ' · شماره ثبت نشده');
          }).join('\n') + '\nبخش دفترچه تلفن را باز کردم.'
        : 'شماره‌ای برای «' + wanted + '» در دفترچه و حواله‌ها پیدا نشد. بخش دفترچه تلفن را باز کردم.';
      return { handled: true, text: bookText, actionTab: 'more', actionMore: 'book' };
    }
    if (/^(راننده ها|راننده‌ها|همکارها|مشتری ها|مشتری‌ها)/.test(q)) {
      var role = q.indexOf('راننده') === 0 ? 'راننده' : (q.indexOf('همکار') === 0 ? 'همکار' : 'مشتری');
      var people = bookEntries(state).filter(function (entry) { return entry.role === role; });
      return {
        handled: true,
        text: people.length
          ? role + 'ها:\n' + people.slice(0, 10).map(function (entry) {
              return '• ' + entry.name + (entry.phone ? ' · ' + entry.phone : '');
            }).join('\n') + '\nبخش دفترچه تلفن را باز کردم.'
          : role + 'ی در دفترچه و حواله‌ها ثبت نشده است. بخش دفترچه تلفن را باز کردم.',
        actionTab: 'more', actionMore: 'book'
      };
    }
    var waybillMatch = q.match(/(?:حواله|فاکتور)\s+(?:شماره\s*)?([a-z0-9][a-z0-9\-]*)/) ||
      q.match(/حواله های\s+(.+?)(?:\s+رو|\s+را)?$/);
    if (waybillMatch && !/(ثبت|پر کن|جدید|خروجی|ورودی|بارگیری)/.test(q)) {
      return {
        handled: true,
        text: waybillSearchText(state, waybillMatch[1].trim()),
        actionTab: 'waybills'
      };
    }
    if (/(رسیدهای ورودی|ورودی ها|فهرست ورودی|رسید ورودی)/.test(q) && !/(جدید|ثبت|بیار)/.test(q)) {
      var incomingQuery = captureField(q, /(?:از شرکت|شرکت|رسید)\s+(.+)$/, 4);
      return {
        handled: true,
        text: incomingSearchText(state, /^(ورودی|ها)$/.test(incomingQuery) ? '' : incomingQuery),
        actionTab: 'incoming'
      };
    }
    if (/(مغایرت|حسابداری)/.test(q)) {
      return {
        handled: true,
        text: 'بخش مغایرت با حسابداری را باز کردم. فایل حسابداری را خودت آنجا انتخاب کن تا متراژها مقایسه شود؛ من فایل را خودکار نمی‌خوانم و چیزی را تغییر نمی‌دهم.',
        actionTab: 'more', actionMore: 'recon'
      };
    }
    if (/(وارد کردن حواله|ایمپورت|واردات حواله)/.test(q)) {
      return {
        handled: true,
        text: 'بخش وارد کردن حواله از فایل یا متن را باز کردم. فایل یا متن را خودت آنجا بده و قبل از ثبت بررسی کن؛ من خودکار حواله وارد نمی‌کنم.',
        actionTab: 'more', actionMore: 'import'
      };
    }
    if (/(طرح های انتخابی|طرح‌های انتخابی|انتخابی ها)/.test(q)) {
      return {
        handled: true,
        text: 'بخش موجودی طرح‌های انتخابی را باز کردم؛ طرح‌ها را علامت بزن تا موجودی و چاپشان را ببینی. الان ' +
          fmt(activeItems(state).length, 0) + ' طرح فعال در موجودی هست.',
        actionTab: 'more', actionMore: 'pick'
      };
    }
    if (/(پشتیبان|بکاپ|تنظیمات|ابر|همگام)/.test(q)) {
      var summary = todaySummary(state, today);
      return {
        handled: true,
        text: 'بخش تنظیمات را باز کردم؛ پشتیبان، بازیابی، ابر، نمایش و بررسی سلامت داده آنجاست و هیچ‌کدام را خودکار انجام نمی‌دهم.\n' +
          '• داده فعلی: ' + fmt(summary.itemCount, 0) + ' طرح فعال · ' +
          fmt(((state && state.waybills) || []).length, 0) + ' حواله · ' +
          fmt(((state && state.incomings) || []).length, 0) + ' رسید ورودی',
        actionTab: 'settings'
      };
    }

    var wantsGo = /(برو|باز کن|نشان بده|نشون بده|بیار|رفتن|وارد)/.test(q);
    for (var i = 0; i < NAV.length; i++) {
      var navHit = NAV[i].words.some(function (word) {
        return wantsGo ? q.indexOf(normalize(word)) !== -1 : q === normalize(word);
      });
      if (navHit) {
        return {
          handled: true,
          text: 'حتماً عزیزم، بخش «' + NAV[i].label + '» را باز کردم.',
          actionTab: NAV[i].tab,
          actionMore: NAV[i].more || ''
        };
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

  /* ---------- پر کردن صوتی/متنی فرم حواله (parser محلی فارسی) ---------- */

  var NUMBER_WORDS = {
    'یک': 1, 'دو': 2, 'سه': 3, 'چهار': 4, 'پنج': 5, 'شش': 6, 'هفت': 7,
    'هشت': 8, 'نه': 9, 'ده': 10, 'یازده': 11, 'دوازده': 12, 'سیزده': 13,
    'چهارده': 14, 'پانزده': 15, 'شانزده': 16, 'هفده': 17, 'هجده': 18,
    'نوزده': 19, 'بیست': 20, 'سی': 30, 'چهل': 40, 'پنجاه': 50, 'شصت': 60,
    'هفتاد': 70, 'هشتاد': 80, 'نود': 90, 'صد': 100, 'یکصد': 100,
    'دویست': 200, 'سیصد': 300, 'چهارصد': 400, 'پانصد': 500, 'ششصد': 600,
    'هفتصد': 700, 'هشتصد': 800, 'نهصد': 900, 'هزار': 1000
  };

  function isNumberToken(token) {
    return /^\d+(?:\.\d+)?$/.test(token) || Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token) || token === 'نیم';
  }

  // عبارت عددی فارسی را از tokens[start] می‌خواند؛ مثل «بیست و پنج»، «دو هزار و پانصد»، «یک و نیم».
  function readNumberPhrase(tokens, start) {
    var i = start;
    var total = 0;
    var current = 0;
    var seen = false;
    var half = false;
    while (i < tokens.length) {
      var token = tokens[i];
      if (token === 'و' && seen && i + 1 < tokens.length && isNumberToken(tokens[i + 1])) { i++; continue; }
      if (token === 'نیم') { half = true; seen = true; i++; continue; }
      if (/^\d+(?:\.\d+)?$/.test(token)) {
        if (seen) break;
        current += Number(token);
        seen = true;
        i++;
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token)) {
        if (seen && total === 0 && current > 0 && /^\d/.test(tokens[start])) break;
        var value = NUMBER_WORDS[token];
        if (value === 1000) {
          total += (current || 1) * 1000;
          current = 0;
        } else {
          current += value;
        }
        seen = true;
        i++;
        continue;
      }
      break;
    }
    if (!seen) return null;
    return { value: total + current + (half ? 0.5 : 0), length: i - start };
  }

  // تعدادهای «... کارتن» را پیدا و با placeholder جایگزین می‌کند تا شکستن بندها با «و» عددهای مرکب را خراب نکند.
  function extractQuantities(text) {
    var tokens = [];
    var re = /\S+/g;
    var match;
    while ((match = re.exec(text)) !== null) {
      tokens.push({ text: match[0], start: match.index, end: match.index + match[0].length });
    }
    var quantities = [];
    var out = '';
    var cursor = 0;
    for (var i = 0; i < tokens.length; i++) {
      if (!isNumberToken(tokens[i].text)) continue;
      var phrase = readNumberPhrase(tokens.map(function (t) { return t.text; }), i);
      if (!phrase || phrase.value <= 0) continue;
      var j = i + phrase.length;
      if (tokens[j] && tokens[j].text === 'تا') j++;
      if (!tokens[j] || !/^کارتن/.test(tokens[j].text)) continue;
      var placeholder = '\u0001QTY' + quantities.length + '\u0002';
      quantities.push(phrase.value);
      out += text.slice(cursor, tokens[i].start) + placeholder;
      cursor = tokens[j].end;
      i = j;
    }
    out += text.slice(cursor);
    return { text: out, quantities: quantities };
  }

  var FIELD_STOPS = 'شهر|تلفن|تماس|موبایل|شماره|راننده|ماشین|خودرو|پلاک|توضیح|یادداشت|همکار|مشتری|تامین کننده|تأمین کننده|\u0001QTY';

  function captureField(text, pattern, maxWords) {
    var m = text.match(pattern);
    if (!m) return '';
    var value = String(m[1] || '').replace(/\s+/g, ' ').trim()
      .replace(/^[:：\-–]\s*/, '').replace(/\s+و$/, '').trim();
    if (maxWords) value = value.split(' ').slice(0, maxWords).join(' ');
    return value;
  }

  function extractWaybillFields(text, type) {
    var fields = {};
    var stop = '(?=$|\\s+(?:' + FIELD_STOPS + '))';
    fields.no = captureField(text, new RegExp('(?:شماره\\s+(?:حواله|رسید|فاکتور)|حواله\\s+شماره|رسید\\s+شماره|شماره(?!\\s+(?:تلفن|تماس|موبایل)))\\s*[:：]?\\s*([a-z0-9][a-z0-9\\-]*)'), 1);
    var driverPhone = captureField(text, /(?:تلفن|تماس|موبایل)\s+راننده\s*[:：]?\s*(09\d{9}|\d{7,11})/, 1);
    var customerPhone = captureField(text, /(?:تلفن|تماس|موبایل)(?:\s+مشتری)?\s*[:：]?\s*(09\d{9}|\d{7,11})/, 1);
    if (!customerPhone && !driverPhone) {
      var genericPhone = text.match(/\b09\d{9}\b/);
      if (genericPhone && type === 'outgoing') customerPhone = genericPhone[0];
    }
    if (customerPhone && customerPhone !== driverPhone) fields.phone = customerPhone;
    if (driverPhone) fields.driverPhone = driverPhone;
    fields.city = captureField(text, new RegExp('شهر(?:\\s+مقصد)?\\s+([^\\u0001]+?)' + stop), 3);
    if (type === 'incoming') {
      fields.supplier = captureField(text, new RegExp('(?:از\\s+شرکت|تامین کننده|تأمین کننده|شرکت|از)\\s+([^\\u0001]+?)' + stop), 5);
    } else {
      fields.customer = captureField(text, new RegExp('(?:برای|مشتری|به نام)\\s+([^\\u0001]+?)' + stop), 4);
      fields.colleague = captureField(text, new RegExp('همکار\\s+([^\\u0001]+?)' + stop), 4);
    }
    fields.driverName = captureField(text, new RegExp('راننده\\s+((?:آقای|خانم)\\s+[^\\u0001]+?|[^\\u0001]+?)' + '(?=$|\\s+(?:با\\s+ماشین|ماشین|خودرو|پلاک|تلفن|تماس|توضیح|یادداشت|\u0001QTY))'), 3);
    if (fields.driverName && /^(?:با|ماشین|خودرو)$/.test(fields.driverName)) fields.driverName = '';
    fields.driver = captureField(text, new RegExp('(?:ماشین|خودرو|پلاک)\\s+([^\\u0001]+?)' + stop), 5);
    fields.notes = captureField(text, /(?:توضیح|یادداشت)\s*[:：]?\s*([^\u0001]+)$/, 12);
    Object.keys(fields).forEach(function (key) { if (!fields[key]) delete fields[key]; });
    return fields;
  }

  var QUERY_STOPWORDS = {};
  ('حواله خروجی ورودی ثبت پر کن ایجاد بساز صدور لطفا موبو برای مشتری شهر مقصد از شرکت تامین کننده شماره رسید فاکتور تلفن تماس موبایل راننده ماشین خودرو پلاک توضیح یادداشت همکار کاشی سرامیک کالا طرح درجه سایز تا عدد آقای خانم با به در را است هست میخوام می خواهم').split(' ')
    .forEach(function (word) { QUERY_STOPWORDS[word] = true; });

  function cleanItemQuery(clause, fields) {
    var q = ' ' + String(clause || '') + ' ';
    Object.keys(fields || {}).forEach(function (key) {
      var value = normalize(fields[key]);
      if (value) q = q.split(value).join(' ');
    });
    q = q.replace(/\u0001QTY\d+\u0002/g, ' ');
    var sizeMatch = q.match(/(\d+)\s*(?:در|x)\s*(\d+)/);
    var size = sizeMatch ? sizeMatch[1] + 'x' + sizeMatch[2] : '';
    if (sizeMatch) q = q.replace(sizeMatch[0], ' ');
    var tokens = q.split(/\s+/).filter(function (token) {
      return token && !QUERY_STOPWORDS[token] && !/^\d+$/.test(token);
    });
    return { query: tokens.join(' '), tokens: tokens, size: size };
  }

  function matchWaybillItem(state, cleaned) {
    var query = cleaned.query;
    var tokens = cleaned.tokens;
    if (!query && !cleaned.size) return { status: 'not_found', item: null, candidates: [] };
    var scored = activeItems(state).map(function (item) {
      var code = normalize(item.code);
      var name = normalize(item.name);
      var nameTokens = name.split(' ').filter(function (t) { return t && !QUERY_STOPWORDS[t]; });
      var haystack = normalize([item.code, item.name, item.size, item.grade, item.brand, item.description].join(' '));
      var score = 0;
      var distinctive = false;
      if (code && (' ' + query + ' ').indexOf(' ' + code + ' ') !== -1) { score += 100; distinctive = true; }
      if (name && query.indexOf(name) !== -1) { score += 80; distinctive = true; }
      var present = nameTokens.filter(function (t) { return tokens.indexOf(t) !== -1; });
      if (present.length) { score += present.length * 25; distinctive = true; }
      if (nameTokens.length && present.length === nameTokens.length) score += 20;
      tokens.forEach(function (token) { if (haystack.indexOf(token) !== -1) score += 5; });
      if (cleaned.size && normalize(item.size) === cleaned.size) score += 15;
      else if (cleaned.size && item.size) score -= 10;
      return { item: item, score: score, distinctive: distinctive };
    }).filter(function (row) { return row.distinctive && row.score >= 25; })
      .sort(function (a, b) { return b.score - a.score || num(b.item.stockM2) - num(a.item.stockM2); });
    if (!scored.length) return { status: 'not_found', item: null, candidates: [] };
    var top = scored[0];
    var rivals = scored.filter(function (row) { return row.score >= top.score - 10; });
    if (rivals.length > 1 && top.score < 100) {
      return {
        status: 'ambiguous',
        item: null,
        candidates: rivals.slice(0, 4).map(function (row) { return row.item; })
      };
    }
    return { status: 'matched', item: top.item, candidates: [top.item] };
  }


  // جایگاه ردیف خروجی را از داده موجودی مشخص می‌کند: انتخاب صریح پارسا اگر
  // معتبر باشد می‌ماند، یک جایگاهِ موجود خودش گذاشته می‌شود و چند جایگاه
  // برای پرسش آخر کار خالی می‌ماند تا حدس زده نشود.
  function resolveLineLocation(line, type) {
    if (!line) return line;
    line.locationOptions = line.item ? itemLocationOptions(line.item) : [];
    line.availableLocations = line.locationOptions.filter(function (option) {
      return option.available;
    });
    if (type !== 'outgoing' || !line.item) return line;
    var wanted = line.locationWanted || (line.locationExplicit ? line.location : '');
    if (wanted) {
      var choice = parseLocationChoice(wanted, line.locationOptions);
      if (choice) {
        line.location = choice;
        line.locationWanted = '';
        line.locationExplicit = true;
      } else {
        line.location = '';
        line.locationWanted = canonicalLocation(wanted);
      }
      return line;
    }
    if (line.availableLocations.length === 1) {
      line.location = line.availableLocations[0].code;
      line.locationAuto = true;
    } else if (!line.locationExplicit) {
      line.location = '';
      line.locationAuto = false;
    }
    return line;
  }

  function lineSpecs(line) {
    return itemSpecs(line && line.item, line);
  }

  // هشدارهای جایگاه و مشخصات یک ردیف برای خلاصه پایانی.
  function lineLocationSpecWarnings(line, type) {
    var warnings = [];
    if (!line || !line.item) {
      if (line && type === 'incoming' && (line.query || line.name)) {
        var newSpecs = lineSpecs(line);
        if (newSpecs.missing.length) {
          warnings.push('مشخصات «' + (line.name || line.query) + '» ناقص است: ' +
            newSpecs.missing.join('، ') + ' ثبت نشده؛ متراژ پالت حساب نشد.');
        }
      }
      return warnings;
    }
    var name = line.item.name || line.query || 'کالا';
    var specs = lineSpecs(line);
    if (specs.missing.length) {
      warnings.push('مشخصات «' + name + '» ناقص است: ' + specs.missing.join('، ') +
        ' ثبت نشده' + (specs.missing.indexOf('کارتن در پالت') !== -1
          ? '؛ متراژ پالت حساب نشد.' : '.'));
    }
    if (type !== 'outgoing') return warnings;
    var options = line.locationOptions || itemLocationOptions(line.item);
    var available = options.filter(function (option) { return option.available; });
    if (!options.length) {
      warnings.push('برای «' + name + '» جایگاهی در موجودی ثبت نشده است؛ جایگاه ردیف خالی ماند.');
      return warnings;
    }
    if (!available.length) {
      warnings.push('موجودی «' + name + '» در جایگاه‌هایش صفر است (' +
        options.map(function (option) { return option.code; }).join('، ') +
        ')؛ از هیچ جایگاهی نمی‌شود کم کرد.');
      return warnings;
    }
    if (line.locationWanted) {
      warnings.push('جایگاه «' + line.locationWanted + '» برای «' + name +
        '» در موجودی نیست؛ جایگاه‌های موجود: ' +
        available.map(function (option) { return option.code; }).join('، ') + '.');
    }
    if (!line.location && available.length > 1) {
      warnings.push('جایگاه «' + name + '» انتخاب نشده است؛ در چند جایگاه موجود است: ' +
        available.map(function (option) {
          return option.code + (option.m2 == null ? '' : ' (' + fmt(option.m2) + ' متر)');
        }).join('، ') + '.');
    }
    if (line.location && line.cartons != null && specs.m2PerCarton > 0) {
      var chosen = options.filter(function (option) {
        return option.code === line.location;
      })[0];
      var needM2 = line.cartons * specs.m2PerCarton;
      if (chosen && chosen.m2 != null && needM2 > chosen.m2 + 0.0001 &&
          needM2 <= num(line.item.stockM2) + 0.0001) {
        warnings.push('موجودی «' + name + '» در جایگاه ' + chosen.code + ' برای ' +
          fmt(line.cartons) + ' کارتن کافی نیست (در این جایگاه: ' + fmt(chosen.m2) +
          ' متر، نیاز: ' + fmt(needM2) + ' متر)؛ جایگاه دیگری انتخاب کن یا تعداد را کم کن.');
      }
    }
    return warnings;
  }

  // متن یک ردیف در خلاصه: طرح، سایز و مشخصات، متراژ کل، پالت و جایگاه.
  function lineSummaryText(line, type) {
    var name = line.item ? line.item.name : (line.name || line.query || 'کالای نامشخص');
    var parts = [];
    if (line.cartons != null) parts.push(fmt(line.cartons) + ' کارتن');
    parts.push(name);
    var code = line.item ? line.item.code : line.code;
    if (code) parts.push('(کد ' + code + ')');
    var specs = lineSpecs(line);
    var spec = specsText(specs);
    if (spec) parts.push('· ' + spec);
    var totals = lineSpecTotals(line.cartons, specs);
    if (totals.m2 != null) parts.push('· جمع ' + fmt(totals.m2) + ' متر');
    if (totals.fullPallets != null && line.cartons != null) {
      parts.push('· ' + fmt(totals.fullPallets, 0) + ' پالت کامل و ' +
        fmt(totals.remainCartons) + ' کارتن');
    }
    if (type === 'outgoing' && line.item) {
      parts.push('· جایگاه ' + (line.location || 'انتخاب نشده'));
    }
    return parts.join(' ');
  }

  function parseWaybillCommand(state, text) {
    var raw = String(text || '').trim();
    var normalized = normalize(raw).replace(/٫/g, '.');
    var extracted = extractQuantities(normalized);
    var marked = extracted.text;
    var hasOutgoing = /(حواله\s+خروجی|خروجی|صدور حواله)/.test(normalized);
    var hasIncoming = /(حواله\s+ورودی|ورودی|رسید ورودی)/.test(normalized);
    var type = hasOutgoing && !hasIncoming ? 'outgoing' : (hasIncoming && !hasOutgoing ? 'incoming' : null);
    var wantsFill = /(ثبت|پر\s*کن|ایجاد|بساز|صدور)/.test(normalized);
    var wantsGoOnly = /(برو|باز کن|نشان بده|نشون بده)/.test(normalized) && !extracted.quantities.length && !wantsFill;
    var isWaybillCommand = !wantsGoOnly && (
      (/(حواله|رسید)/.test(normalized) && (type || wantsFill || extracted.quantities.length)) ||
      (type && extracted.quantities.length > 0)
    );
    if (!isWaybillCommand) return { isWaybillCommand: false };

    var fields = extractWaybillFields(marked, type);
    var clauses = marked.split(/\s+و\s+|[،,؛;]+/).map(function (c) { return c.trim(); }).filter(Boolean);
    var lines = [];
    clauses.forEach(function (clause) {
      var placeholders = clause.match(/\u0001QTY(\d+)\u0002/g) || [];
      if (!placeholders.length) return;
      if (placeholders.length === 1) {
        var idx = Number(placeholders[0].match(/\d+/)[0]);
        var cleaned = cleanItemQuery(clause, fields);
        var matched = matchWaybillItem(state, cleaned);
        lines.push({
          query: cleaned.query, cartons: extracted.quantities[idx],
          status: matched.status, item: matched.item, candidates: matched.candidates,
          location: '', locationWanted: matched.item ? explicitLocationIn(clause, matched.item) : ''
        });
        return;
      }
      // چند تعداد در یک بند بدون «و»: هر قطعه بعد از تعداد، کالای همان ردیف است.
      var parts = clause.split(/(\u0001QTY\d+\u0002)/).filter(function (p) { return p.trim(); });
      var pendingQuery = '';
      for (var i = 0; i < parts.length; i++) {
        var ph = parts[i].match(/^\u0001QTY(\d+)\u0002$/);
        if (!ph) { pendingQuery = parts[i]; continue; }
        var after = (i + 1 < parts.length && !/^\u0001QTY\d+\u0002$/.test(parts[i + 1])) ? parts[i + 1] : '';
        var queryText = cleanItemQuery(after, fields).query ? after : pendingQuery;
        var cleanedMulti = cleanItemQuery(queryText, fields);
        var matchedMulti = matchWaybillItem(state, cleanedMulti);
        lines.push({
          query: cleanedMulti.query, cartons: extracted.quantities[Number(ph[1])],
          status: matchedMulti.status, item: matchedMulti.item, candidates: matchedMulti.candidates,
          location: '', locationWanted: matchedMulti.item ? explicitLocationIn(queryText, matchedMulti.item) : ''
        });
        pendingQuery = '';
        if (after) i++;
      }
    });

    var missing = [];
    var warnings = [];
    if (!type) missing.push('نوع حواله (ورودی یا خروجی)');
    if (type === 'outgoing') {
      if (!fields.no) missing.push('شماره حواله');
      if (!fields.customer) missing.push('نام مشتری');
      if (!fields.city) missing.push('شهر مقصد');
    }
    if (type === 'incoming' && !fields.supplier) missing.push('شرکت / تأمین‌کننده');
    if (!lines.length) missing.push('کالا و تعداد کارتن');
    lines.forEach(function (line) {
      if (line.status === 'not_found') {
        warnings.push('کالای «' + (line.query || 'نامشخص') + '» در موجودی پیدا نشد؛ ردیفش را خودت انتخاب کن.');
      } else if (line.status === 'ambiguous') {
        warnings.push('برای «' + line.query + '» چند کالا شبیه هم هست: ' +
          line.candidates.map(function (item) {
            return (item.name || '') + (item.code ? ' (کد ' + item.code + ')' : '') + (item.size ? ' ' + item.size : '');
          }).join('، ') + '؛ یکی را خودت انتخاب کن.');
      } else if (line.item) {
        resolveLineLocation(line, type);
        if (type === 'outgoing') {
          var needM2 = line.cartons * lineSpecs(line).m2PerCarton;
          if (needM2 > num(line.item.stockM2) + 0.0001) {
            warnings.push('موجودی «' + line.item.name + '» برای ' + fmt(line.cartons, 0) + ' کارتن کافی نیست (موجود: ' + fmt(line.item.stockM2) + ' مترمربع).');
          }
        }
        lineLocationSpecWarnings(line, type).forEach(function (warning) {
          warnings.push(warning);
        });
      }
    });

    return {
      isWaybillCommand: true,
      type: type,
      fields: fields,
      lines: lines,
      missing: missing,
      warnings: warnings,
      raw: raw
    };
  }

  function waybillSummaryText(parsed) {
    if (!parsed || !parsed.isWaybillCommand) return '';
    var f = parsed.fields || {};
    var out = [];
    if (!parsed.type) {
      out.push('متوجه نشدم حواله ورودی می‌خواهی یا خروجی؛ لطفاً نوعش را بگو تا فرم درست را پر کنم.');
    } else {
      out.push('فرم حواله ' + (parsed.type === 'outgoing' ? 'خروجی' : 'ورودی') + ' را پر کردم، ولی هنوز ثبتش نکرده‌ام.');
    }
    if (f.no) out.push('• شماره: ' + f.no);
    if (f.customer) out.push('• مشتری: ' + f.customer);
    if (f.supplier) out.push('• تأمین‌کننده: ' + f.supplier);
    if (f.city) out.push('• شهر مقصد: ' + f.city);
    if (f.phone) out.push('• تماس مشتری: ' + f.phone);
    if (f.driverName) out.push('• راننده: ' + f.driverName);
    if (f.driverPhone) out.push('• تلفن راننده: ' + f.driverPhone);
    if (f.driver) out.push('• ماشین/پلاک: ' + f.driver);
    if (f.colleague) out.push('• همکار: ' + f.colleague);
    if (f.notes) out.push('• توضیح: ' + f.notes);
    (parsed.lines || []).forEach(function (line) {
      if (line.status === 'matched' && line.item) {
        out.push('• ' + lineSummaryText(line, parsed.type));
      } else {
        out.push('• ' + fmt(line.cartons) + ' کارتن «' + (line.query || 'کالای نامشخص') + '» — نیازمند انتخاب تو');
      }
    });
    if (parsed.missing && parsed.missing.length) {
      out.push('کم است: ' + parsed.missing.join('، ') + '.');
    }
    (parsed.warnings || []).forEach(function (warning) { out.push('⚠️ ' + warning); });
    if (parsed.type) out.push('پنل موبو را ببند، فرم را بررسی و اصلاح کن و بعد خودت دکمه ثبت را بزن.');
    return out.join('\n');
  }

  /* ---------- بارگیری صوتی/متنی (parser محلی فارسی) ---------- */

  var VEHICLE_TYPES = ['نیمه تریلی', 'نیمه‌تریلی', 'وانت بار', 'تک محور', 'دو محور', 'تریلی', 'نیسان', 'وانت'];

  function waybillRemain(wb) {
    return (wb && wb.items || []).reduce(function (sum, line) {
      return sum + Math.max(0, num(line.cartons) - num(line.loaded));
    }, 0);
  }

  function pendingLoadingWaybills(state) {
    return ((state && state.waybills) || []).filter(function (wb) {
      return wb && (!wb.kind || wb.kind === 'sale') && waybillRemain(wb) > 0;
    });
  }

  function loadingCandidateSummary(state, wb) {
    var itemById = {};
    ((state && state.items) || []).forEach(function (item) { if (item && item.id) itemById[item.id] = item; });
    return {
      id: wb.id,
      no: String(wb.no || ''),
      customer: String(wb.customer || ''),
      city: String(wb.city || ''),
      remain: waybillRemain(wb),
      total: (wb.items || []).reduce(function (sum, line) { return sum + num(line.cartons); }, 0),
      lines: (wb.items || []).map(function (line, idx) {
        var item = itemById[line.itemId] || {};
        return {
          idx: idx,
          itemId: line.itemId,
          item: item.id ? item : null,
          name: String(item.name || line.name || ''),
          code: String(item.code || line.code || ''),
          size: String(item.size || line.size || ''),
          cartons: num(line.cartons),
          loaded: num(line.loaded),
          remain: Math.max(0, num(line.cartons) - num(line.loaded))
        };
      })
    };
  }

  function parseLoadingCommand(state, text) {
    var raw = String(text || '').trim();
    var normalized = normalize(raw).replace(/٫/g, '.');
    var extracted = extractQuantities(normalized);
    var marked = extracted.text;
    var hasLoading = /(بارگیری|بار\s*کن|بار\s*بزن|بار\s*کردن|تحویل\s+بار)/.test(normalized);
    if (!hasLoading) return { isLoadingCommand: false };

    var fields = extractWaybillFields(marked, 'outgoing');
    if (!fields.no) {
      var bareNo = marked.match(/حواله\s+(?!خروجی|ورودی|شماره)([a-z0-9][a-z0-9\-]*)/);
      if (bareNo) fields.no = bareNo[1];
    }
    if (!fields.customer) {
      var customer = captureField(marked, new RegExp(
        '(?:بارگیری|بار)\\s+(?:حواله\\s+)?(?:برای\\s+)?((?:آقای|خانم)\\s+[^\\u0001]+?|[^\\u0001]+?)' +
        '(?=$|\\s+(?:رو|را)(?=\\s|$)|\\s+(?:بیار|بیاور|باز\\s+کن|نشان\\s+بده|نشون\\s+بده|راننده|تلفن|تماس|پلاک|ماشین|خودرو|شهر|تحویل|\u0001QTY))'
      ), 4);
      if (customer && !/^(حواله|شماره|مانده|امروز)(\s|$)/.test(customer) && !/^\d+$/.test(customer)) {
        fields.customer = customer.replace(/\s+(رو|را)$/, '').trim();
      }
    }
    var plate = captureField(marked, new RegExp(
      'پلاک\\s+([^\\u0001]+?)(?=$|\\s+(?:راننده|تلفن|تماس|ماشین|خودرو|شهر|تحویل|دلیل|\u0001QTY))'
    ), 5);
    if (plate) fields.plate = plate;
    if (fields.driver && fields.plate && normalize(fields.driver) === normalize(fields.plate)) delete fields.driver;
    VEHICLE_TYPES.forEach(function (vehicle) {
      if (!fields.vehicleType && normalized.indexOf(normalize(vehicle)) !== -1) {
        fields.vehicleType = vehicle === 'وانت' ? 'وانت بار' : vehicle.replace('نیمه‌تریلی', 'نیمه‌تریلی');
      }
    });
    if (fields.driver && fields.vehicleType && normalize(fields.driver) === normalize(fields.vehicleType)) delete fields.driver;
    var receiver = captureField(marked, new RegExp(
      'تحویل\\s*گیرنده\\s+([^\\u0001]+?)(?=$|\\s+(?:راننده|تلفن|پلاک|ماشین|دلیل|\u0001QTY))'
    ), 4);
    if (receiver) fields.receiver = receiver;
    var reason = captureField(marked, /(?:دلیل|علت)\s+(?:مانده\s+)?([^\u0001]+)$/, 12);
    if (reason) fields.reason = reason;
    if (fields.phone && !fields.driverPhone && /راننده/.test(normalized)) {
      // در دستور بارگیری، تلفنِ بدون قید معمولاً تلفن راننده است.
      fields.driverPhone = fields.phone;
      delete fields.phone;
    }

    var wantsGoOnly = /(برو|باز کن|نشان بده|نشون بده|بیار|بیاور)/.test(normalized) &&
      !extracted.quantities.length && !fields.no && !fields.customer && !fields.driverName;
    if (wantsGoOnly) return { isLoadingCommand: false };

    var pending = pendingLoadingWaybills(state);
    var customerQuery = normalize(fields.customer || '').replace(/^(آقای|خانم)\s+/, '');
    var scored = pending.map(function (wb) {
      var score = 0;
      if (fields.no && normalize(wb.no) === normalize(fields.no)) score += 100;
      if (customerQuery) {
        var customerName = normalize(wb.customer || '').replace(/^(آقای|خانم)\s+/, '');
        if (customerName === customerQuery) score += 80;
        else if (customerName.indexOf(customerQuery) !== -1) score += 60;
        else if (customerQuery.split(' ').every(function (token) { return customerName.indexOf(token) !== -1; })) score += 45;
      }
      return { wb: wb, score: score };
    }).filter(function (row) { return row.score > 0; })
      .sort(function (a, b) { return b.score - a.score || waybillRemain(b.wb) - waybillRemain(a.wb); });

    var status = 'missing_target';
    var chosen = null;
    var candidates = [];
    if ((fields.no || fields.customer) && !scored.length) {
      status = 'not_found';
    } else if (scored.length) {
      var topScore = scored[0].score;
      var rivals = scored.filter(function (row) { return row.score >= topScore - 10; });
      candidates = rivals.map(function (row) { return loadingCandidateSummary(state, row.wb); });
      if (rivals.length === 1) {
        status = 'matched';
        chosen = candidates[0];
      } else {
        status = 'ambiguous';
      }
    } else {
      candidates = pending.slice(0, 6).map(function (wb) { return loadingCandidateSummary(state, wb); });
    }

    // ردیف‌های خواسته‌شده: «پنج کارتن آفتاب» یا فقط «پنج کارتن» (جمع کل).
    var requests = [];
    var clauses = marked.split(/\s+و\s+|[،,؛;]+/).map(function (c) { return c.trim(); }).filter(Boolean);
    clauses.forEach(function (clause) {
      var placeholders = clause.match(/\u0001QTY(\d+)\u0002/g) || [];
      placeholders.forEach(function (placeholder) {
        var idx = Number(placeholder.match(/\d+/)[0]);
        var cleaned = cleanItemQuery(clause, fields);
        // نام مشتری/راننده و واژه‌های بارگیری نباید به‌عنوان کالا خوانده شوند.
        var query = cleaned.tokens.filter(function (token) {
          return ['بارگیری', 'بار', 'کن', 'بزن', 'بیار', 'بیاور', 'رو', 'را'].indexOf(token) === -1;
        }).join(' ');
        requests.push({ query: query, size: cleaned.size, cartons: extracted.quantities[idx] });
      });
    });

    var allocations = [];
    var warnings = [];
    var missing = [];
    if (!fields.no && !fields.customer) missing.push('نام مشتری یا شماره حواله');
    if (!requests.length) missing.push('تعداد کارتن بارگیری');
    if (!fields.driverName && !fields.driverPhone && !fields.plate) missing.push('مشخصات راننده');

    if (chosen) {
      var remainingByIdx = {};
      chosen.lines.forEach(function (line) { remainingByIdx[line.idx] = line.remain; });
      requests.forEach(function (request) {
        if (request.query) {
          var lineItems = chosen.lines.filter(function (line) { return line.item; }).map(function (line) { return line.item; });
          var matched = matchWaybillItem({ items: lineItems }, {
            query: request.query,
            tokens: request.query.split(' ').filter(Boolean),
            size: request.size
          });
          if (matched.status !== 'matched' || !matched.item) {
            warnings.push('کالای «' + request.query + '» در ردیف‌های مانده‌دار این حواله پیدا نشد یا مبهم است؛ تعدادش را خودت در فرم وارد کن.');
            return;
          }
          var targetLine = chosen.lines.filter(function (line) { return line.itemId === matched.item.id && remainingByIdx[line.idx] > 0; })[0];
          if (!targetLine) {
            warnings.push('برای «' + (matched.item.name || request.query) + '» مانده بارگیری نمانده است.');
            return;
          }
          var fill = Math.min(request.cartons, remainingByIdx[targetLine.idx]);
          if (request.cartons > remainingByIdx[targetLine.idx]) {
            warnings.push('برای «' + targetLine.name + '» فقط ' + fmt(remainingByIdx[targetLine.idx], 0) +
              ' کارتن مانده است؛ بیشتر از مانده در فرم گذاشته نشد.');
          }
          remainingByIdx[targetLine.idx] -= fill;
          allocations.push({
            idx: targetLine.idx, itemId: targetLine.itemId, name: targetLine.name,
            code: targetLine.code, size: targetLine.size,
            requested: request.cartons, cartons: fill, remain: targetLine.remain
          });
          return;
        }
        // فقط جمع کل گفته شده: به ترتیب ردیف‌های مانده‌دار تقسیم می‌شود و در خلاصه روشن گفته می‌شود.
        var left = request.cartons;
        var usedLines = 0;
        chosen.lines.forEach(function (line) {
          if (left <= 0 || remainingByIdx[line.idx] <= 0) return;
          var fillQty = Math.min(left, remainingByIdx[line.idx]);
          remainingByIdx[line.idx] -= fillQty;
          left -= fillQty;
          usedLines++;
          allocations.push({
            idx: line.idx, itemId: line.itemId, name: line.name, code: line.code, size: line.size,
            requested: fillQty, cartons: fillQty, remain: line.remain
          });
        });
        if (usedLines > 1) {
          warnings.push('چون نام کالا را نگفتی، تعداد کل به ترتیب ردیف‌های حواله تقسیم شد؛ قبل از ثبت حتماً ردیف‌ها را بررسی کن.');
        }
        if (left > 0) {
          warnings.push('مانده کل این حواله ' + fmt(chosen.remain, 0) + ' کارتن است؛ ' + fmt(left, 0) +
            ' کارتن بیشتر از مانده خواسته شد و در فرم گذاشته نشد.');
        }
      });
    }

    // راننده ثبت‌شده در دفترچه با نام/تلفن/پلاک پیدا می‌شود؛ ابهام حدس زده نمی‌شود.
    var driverMatches = ((state && state.drivers) || []).filter(function (driver) {
      if (!driver) return false;
      if (fields.driverPhone && normalize(driver.phone) === normalize(fields.driverPhone)) return true;
      if (fields.plate && normalize(driver.plate) === normalize(fields.plate)) return true;
      if (fields.driverName) {
        var wanted = normalize(fields.driverName).replace(/^(آقای|خانم)\s+/, '');
        var existing = normalize(driver.name || '').replace(/^(آقای|خانم)\s+/, '');
        if (existing && (existing === wanted || existing.indexOf(wanted) !== -1)) return true;
      }
      return false;
    });
    var driverId = '';
    if (driverMatches.length === 1) driverId = String(driverMatches[0].id || '');
    else if (driverMatches.length > 1) {
      warnings.push('چند راننده با این مشخصات در دفترچه هست؛ راننده درست را خودت در فرم انتخاب کن.');
    }

    return {
      isLoadingCommand: true,
      status: status,
      fields: fields,
      waybill: chosen,
      candidates: candidates,
      requests: requests,
      allocations: allocations,
      driverId: driverId,
      missing: missing,
      warnings: warnings,
      raw: raw
    };
  }

  function loadingSummaryText(parsed) {
    if (!parsed || !parsed.isLoadingCommand) return '';
    var f = parsed.fields || {};
    var out = [];
    if (parsed.status === 'not_found') {
      out.push('حواله خروجی مانده‌داری با ' +
        (f.no ? 'شماره ' + f.no : 'نام «' + (f.customer || '') + '»') +
        ' پیدا نشد. شماره حواله یا نام دقیق‌تر مشتری را بگو.');
    } else if (parsed.status === 'ambiguous') {
      out.push('چند حواله مانده‌دار شبیه هم پیدا شد و حدس نزدم؛ شماره حواله را بگو:');
      parsed.candidates.forEach(function (wb) {
        out.push('• حواله ' + wb.no + ' — ' + wb.customer + (wb.city ? ' · ' + wb.city : '') +
          ' · مانده ' + fmt(wb.remain, 0) + ' کارتن');
      });
    } else if (parsed.status === 'missing_target') {
      out.push('برای بارگیری نام مشتری یا شماره حواله را بگو؛ مثلاً «بارگیری آقای احمدی رو بیار، پنج کارتن بار کن».');
      if (parsed.candidates.length) {
        out.push('حواله‌های مانده‌دار فعلی:');
        parsed.candidates.forEach(function (wb) {
          out.push('• حواله ' + wb.no + ' — ' + wb.customer + ' · مانده ' + fmt(wb.remain, 0) + ' کارتن');
        });
      }
    } else {
      var wb = parsed.waybill;
      out.push('فرم بارگیری حواله ' + wb.no + ' — ' + wb.customer +
        (wb.city ? ' · ' + wb.city : '') + ' را باز و پر کردم، ولی هنوز ثبتش نکرده‌ام.');
      out.push('• مانده این حواله: ' + fmt(wb.remain, 0) + ' کارتن از ' + fmt(wb.total, 0) + ' کارتن');
      parsed.allocations.forEach(function (line) {
        out.push('• بارگیری این ماشین: ' + fmt(line.cartons, 0) + ' کارتن ' + (line.name || 'کالا') +
          (line.code ? ' (کد ' + line.code + ')' : '') + (line.size ? ' · ' + line.size : '') +
          ' — مانده ردیف ' + fmt(line.remain, 0) + ' کارتن');
      });
      if (f.driverName) out.push('• راننده: ' + f.driverName);
      if (f.driverPhone) out.push('• تلفن راننده: ' + f.driverPhone);
      if (f.vehicleType) out.push('• نوع ماشین: ' + f.vehicleType);
      if (f.plate) out.push('• پلاک: ' + f.plate);
      if (f.city) out.push('• شهر راننده: ' + f.city);
      if (f.receiver) out.push('• تحویل‌گیرنده: ' + f.receiver);
    }
    if (parsed.missing && parsed.missing.length && parsed.status === 'matched') {
      out.push('کم است: ' + parsed.missing.join('، ') + '.');
    }
    (parsed.warnings || []).forEach(function (warning) { out.push('⚠️ ' + warning); });
    if (parsed.status === 'matched') {
      out.push('فرم را بررسی کن، تیک تطبیق ردیف‌ها و امضا را خودت کامل کن و بعد دکمه ثبت بارگیری را بزن؛ موبو خودش ثبت نمی‌کند.');
    }
    return out.join('\n');
  }

  /* ---------- گزارش روزانه/موجودی صوتی/متنی ---------- */

  function parseReportNumber(text) {
    var tokens = String(text || '').split(/\s+/).filter(Boolean);
    var phrase = readNumberPhrase(tokens, 0);
    return phrase ? phrase.value : null;
  }

  function parseDailyReportCommand(state, text) {
    var raw = String(text || '').trim();
    var normalized = normalize(raw).replace(/٫/g, '.');
    var numberWords = Object.keys(NUMBER_WORDS).sort(function (a, b) { return b.length - a.length; }).join('|');
    var numRe = '(\\d+(?:\\.\\d+)?|(?:' + numberWords + ')(?:\\s+و\\s+(?:' + numberWords + '))*)';
    var from = null;
    var to = null;
    var between = normalized.match(new RegExp('بین\\s+' + numRe + '\\s+(?:تا|و)\\s+' + numRe));
    var range = between || normalized.match(new RegExp(numRe + '\\s+تا\\s+' + numRe + '\\s*(?:متر|مترمربع)?'));
    if (range) {
      from = parseReportNumber(range[1]);
      to = parseReportNumber(range[2]);
      if (from != null && to != null && from > to) { var swap = from; from = to; to = swap; }
    } else {
      var above = normalized.match(new RegExp('(?:بالای|بیشتر\\s+از|حداقل|از)\\s+' + numRe + '\\s*(?:متر|مترمربع)'));
      var below = normalized.match(new RegExp('(?:زیر|کمتر\\s+از|حداکثر|تا)\\s+' + numRe + '\\s*(?:متر|مترمربع)'));
      if (above) from = parseReportNumber(above[1]);
      if (below) to = parseReportNumber(below[1]);
    }

    var output = '';
    if (/(pdf|پی\\s*دی\\s*اف|فایل|دانلود)/.test(normalized)) output = 'pdf';
    else if (/(چاپ|پرینت)/.test(normalized)) output = 'print';
    else if (/(اشتراک|بفرست|ارسال\\s+کن)/.test(normalized)) output = 'share';

    var wantsReport = /(گزارش|موجودی\\s+روزانه)/.test(normalized) ||
      (/موجودی/.test(normalized) && (from != null || to != null || output) && /(بده|نشان|نشون|بیار|میخوام|می\\s+خواهم)/.test(normalized));
    if (!wantsReport) return { isReportCommand: false };

    var brand = '';
    var brands = [];
    activeItems(state).forEach(function (item) {
      var b = String(item.brand || '').trim();
      if (b && brands.indexOf(b) === -1) brands.push(b);
    });
    ['ستاره', 'حافظ', 'سایر'].forEach(function (b) { if (brands.indexOf(b) === -1) brands.push(b); });
    brands.sort(function (a, b) { return b.length - a.length; }).forEach(function (b) {
      if (!brand && normalized.indexOf(normalize(b)) !== -1) brand = b;
    });

    var sizeMatch = normalized.match(/(\d+)\s*(?:در|x)\s*(\d+)/);
    var size = sizeMatch ? sizeMatch[1] + 'x' + sizeMatch[2] : '';

    var query = captureField(normalized, new RegExp(
      '(?:طرح|نام\\s+کالا|کالای)\\s+([^]+?)(?=$|\\s+(?:بالای|زیر|بین|برند|سایز|فایل|چاپ|pdf|بده|نشان|نشون)|\\s+\\d+\\s*(?:تا|متر))'
    ), 4);
    if (query && brand && normalize(query) === normalize(brand)) query = '';

    var filtered = activeItems(state).filter(function (item) {
      var stock = num(item.stockM2);
      if (from != null && stock < from) return false;
      if (to != null && stock > to) return false;
      if (brand) {
        if (brand === 'سایر') { if (item.brand === 'ستاره' || item.brand === 'حافظ') return false; }
        else if (normalize(item.brand) !== normalize(brand)) return false;
      }
      if (size && normalize(item.size) !== size) return false;
      if (query) {
        var haystack = normalize([item.code, item.name, item.size, item.brand].join(' '));
        if (!normalize(query).split(' ').every(function (token) { return haystack.indexOf(token) !== -1; })) return false;
      }
      return true;
    });
    var totalM2 = filtered.reduce(function (sum, item) { return sum + num(item.stockM2); }, 0);

    return {
      isReportCommand: true,
      from: from,
      to: to,
      brand: brand,
      size: size,
      query: query,
      output: output,
      rowCount: filtered.length,
      totalM2: round4(totalM2),
      raw: raw
    };
  }

  function dailyReportSummaryText(parsed) {
    if (!parsed || !parsed.isReportCommand) return '';
    var filters = [];
    if (parsed.from != null && parsed.to != null) filters.push('بین ' + fmt(parsed.from, 0) + ' تا ' + fmt(parsed.to, 0) + ' متر');
    else if (parsed.from != null) filters.push('از ' + fmt(parsed.from, 0) + ' متر به بالا');
    else if (parsed.to != null) filters.push('تا ' + fmt(parsed.to, 0) + ' متر');
    if (parsed.brand) filters.push('برند ' + parsed.brand);
    if (parsed.size) filters.push('سایز ' + parsed.size.replace('x', '×'));
    if (parsed.query) filters.push('طرح «' + parsed.query + '»');
    var out = [
      'گزارش روزانه موجودی را' + (filters.length ? ' با فیلتر ' + filters.join('، ') : '') + ' آماده کردم.',
      '• نتیجه: ' + fmt(parsed.rowCount, 0) + ' ردیف · جمع ' + fmt(parsed.totalM2) + ' مترمربع'
    ];
    if (parsed.output === 'pdf' || parsed.output === 'share') {
      out.push('برای ساخت فایل PDF و اشتراک/دانلود، دکمه زیر همین پیام را بزن؛ مرورگر برای اشتراک فایل به کلیک خودت نیاز دارد.');
    } else if (parsed.output === 'print') {
      out.push('برای چاپ یا ذخیره PDF، دکمه زیر همین پیام را بزن.');
    } else {
      out.push('پنل موبو را ببند تا صفحه گزارش را ببینی؛ اگر فایل خواستی بگو «فایلش رو بده».');
    }
    return out.join('\n');
  }

  /* ---------- دیکته قدم‌به‌قدم حواله (شنیدن پیوسته، MOBO ساکت) ----------
     پارسا یک بار روی MOBO می‌زند، میکروفن باز می‌ماند و او قسمت‌قسمت
     می‌گوید: «حواله خروجی جدید بیار» ← «شماره حواله ۱۲۳» ← «مشتری احمدی»
     ← «ده کارتن آفتاب» ← … ← «تمام شد». هر گفته همان لحظه در فرم می‌نشیند،
     MOBO وسط کار حرف نمی‌زند و سؤال نمی‌پرسد؛ ابهام با بهترین حدس پر و در
     خلاصه پایانی اعلام می‌شود. ثبت نهایی همیشه با خود پارسا است.
     این بخش منطق خالص است؛ میکروفن و DOM در mobo.js هستند. */

  var DICTATION_FIELD_LABELS = {
    no: 'شماره حواله', customer: 'مشتری', supplier: 'تأمین‌کننده',
    city: 'شهر مقصد', phone: 'تلفن مشتری', colleague: 'همکار',
    driverName: 'راننده', driverPhone: 'تلفن راننده', driver: 'ماشین',
    plate: 'پلاک', vehicleType: 'نوع ماشین', notes: 'توضیح',
    reason: 'دلیل شکستگی', date: 'تاریخ', time: 'ساعت'
  };

  function createDictationSession(type) {
    return {
      type: type === 'incoming' ? 'incoming' : 'outgoing',
      fields: {},
      lines: [],
      notes: [],
      unrecognized: [],
      pendingDetails: {},
      awaitingLocation: false,
      locationSkipped: false,
      finished: false,
      utterances: 0
    };
  }

  function dictationNote(session, note) {
    if (note && session.notes.indexOf(note) === -1) session.notes.push(note);
  }

  // تاریخ شمسی عددی (۱۴۰۵/۱۰/۵) به ISO میلادی فرم؛ الگوریتم jalaali.
  function jalaliToIso(jy, jm, jd) {
    function div(a, b) { return Math.trunc(a / b); }
    jy += 1595;
    var days = -355668 + 365 * jy + div(jy, 33) * 8 + div((jy % 33) + 3, 4) + jd +
      (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    var gy = 400 * div(days, 146097);
    days %= 146097;
    if (days > 36524) {
      gy += 100 * div(--days, 36524);
      days %= 36524;
      if (days >= 365) days++;
    }
    gy += 4 * div(days, 1461);
    days %= 1461;
    if (days > 365) { gy += div(days - 1, 365); days = (days - 1) % 365; }
    var gd = days + 1;
    var leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
    var sal = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var gm = 0;
    while (gm < 13 && gd > sal[gm]) { gd -= sal[gm]; gm++; }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return gy + '-' + pad(gm) + '-' + pad(gd);
  }

  var DIGIT_WORDS = {
    'صفر': '0', 'یک': '1', 'دو': '2', 'سه': '3', 'چهار': '4', 'پنج': '5',
    'شش': '6', 'هفت': '7', 'هشت': '8', 'نه': '9'
  };

  // تلفنِ رقم‌رقم گفته‌شده: «تلفن صفر نه یک دو …» یا «تلفن راننده …».
  function spokenPhone(text, driver) {
    var label = driver ? '(?:تلفن|تماس|موبایل)\\s+راننده' : '(?:تلفن|تماس|موبایل)(?:\\s+مشتری)?';
    var m = text.match(new RegExp(label + '\\s+((?:صفر|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|\\d)(?:\\s+(?:صفر|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|\\d)){6,})'));
    if (!m) return '';
    var digits = m[1].split(/\s+/).map(function (token) {
      return DIGIT_WORDS[token] != null ? DIGIT_WORDS[token] : token;
    }).join('');
    return digits.length >= 7 && digits.length <= 11 ? digits : '';
  }

  // شماره حواله با واژه: «شماره حواله صد و بیست و سه».
  function spokenWaybillNo(text) {
    var m = text.match(/(?:شماره\s+(?:حواله|رسید|فاکتور)(?:\s+اش)?|شماره\s+اش)\s*[:：]?\s+(.+)$/);
    if (!m) return '';
    var tokens = m[1].split(/\s+/).filter(Boolean);
    var phrase = readNumberPhrase(tokens, 0);
    if (!phrase || phrase.value <= 0) return '';
    // اگر بعد از عدد واژه دیگری هست، این احتمالاً شماره نیست.
    if (phrase.length < tokens.length) return '';
    return String(Math.round(phrase.value));
  }

  function dictationDateTime(text, fields) {
    var dateMatch = text.match(/تاریخ\s*[:：]?\s*(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (dateMatch) {
      var y = Number(dateMatch[1]), mo = Number(dateMatch[2]), d = Number(dateMatch[3]);
      if (y >= 1300 && y <= 1500 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        fields.date = jalaliToIso(y, mo, d);
      } else if (y > 1700 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        fields.date = y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d;
      }
    }
    var timeMatch = text.match(/ساعت\s*[:：]?\s*(\d{1,2})[:：](\d{2})/);
    if (timeMatch) {
      fields.time = (Number(timeMatch[1]) < 10 ? '0' : '') + Number(timeMatch[1]) + ':' + timeMatch[2];
      return;
    }
    var spoken = text.match(/ساعت\s+(\S+)(?:\s+و\s+(نیم|\S+)\s*(دقیقه)?)?/);
    if (spoken) {
      var hourTokens = [spoken[1]];
      var hourPhrase = readNumberPhrase(hourTokens, 0);
      if (hourPhrase && hourPhrase.value >= 0 && hourPhrase.value <= 23) {
        var minute = 0;
        if (spoken[2] === 'نیم') minute = 30;
        else if (spoken[2] && spoken[3]) {
          var minPhrase = readNumberPhrase([spoken[2]], 0);
          if (minPhrase && minPhrase.value < 60) minute = Math.round(minPhrase.value);
        }
        var hour = Math.round(hourPhrase.value);
        fields.time = (hour < 10 ? '0' : '') + hour + ':' + (minute < 10 ? '0' : '') + minute;
      }
    }
  }

  function matchDictationItem(state, cleaned) {
    var matched = matchWaybillItem(state, cleaned);
    if (matched.status === 'ambiguous' && matched.candidates.length) {
      // سؤال نمی‌پرسیم: بهترین حدس (اولین نامزد) در فرم می‌نشیند و
      // ابهامش در خلاصه پایانی اعلام می‌شود تا پارسا خودش بررسی کند.
      return {
        status: 'ambiguous', item: matched.candidates[0],
        candidates: matched.candidates, bestGuess: true
      };
    }
    return matched;
  }

  function dictationLineFromMatch(session, query, cartons, matched, details) {
    var line = {
      query: query || '', cartons: cartons == null ? null : cartons,
      status: matched ? matched.status : 'pending',
      item: matched ? matched.item : null,
      candidates: matched ? matched.candidates : [],
      ambiguous: !!(matched && matched.bestGuess),
      code: '', name: '', size: '', grade: '', m2PerCarton: '',
      location: '', locationWanted: '', locationExplicit: false, locationAuto: false,
      locationOptions: [], availableLocations: [],
      description: '', cartonsPerPallet: '', sheetsPerCarton: '', pallets: '',
      weight: '', weightPerCarton: '', valuePerM2: ''
    };
    var pending = session.pendingDetails || {};
    ['code', 'name', 'size', 'grade', 'm2PerCarton', 'location', 'description',
     'cartonsPerPallet', 'pallets', 'weight', 'valuePerM2'].forEach(function (key) {
      if (pending[key]) line[key] = pending[key];
      if (details && details[key]) line[key] = details[key];
    });
    if (line.item) {
      line.code = line.code || line.item.code || '';
      line.name = line.name || line.item.name || '';
      line.size = line.size || line.item.size || '';
      line.grade = line.grade || line.item.grade || '';
      line.m2PerCarton = line.m2PerCarton || line.item.m2PerCarton || '';
      line.cartonsPerPallet = line.cartonsPerPallet || line.item.cartonsPerPallet || '';
      line.sheetsPerCarton = line.sheetsPerCarton || line.item.sheetsPerCarton || '';
      line.weightPerCarton = line.weightPerCarton || line.item.weightPerCarton || '';
      line.description = line.description || line.item.description || line.item.brand || '';
    }
    if (session.type === 'outgoing') {
      // جایگاه صریحِ گفته‌شده نگه داشته می‌شود؛ وگرنه یک جایگاه موجود خودش
      // می‌نشیند و چند جایگاه برای پرسش آخر کار خالی می‌ماند.
      line.locationWanted = line.location || '';
      line.location = '';
      resolveLineLocation(line, 'outgoing');
    } else if (line.item) {
      line.location = line.location || line.item.location || '';
      resolveLineLocation(line, 'incoming');
    }
    session.pendingDetails = {};
    return line;
  }

  function dictationLineLabel(line) {
    // وسط دیکته مشخصات و حساب ردیف دیده می‌شود، ولی درباره جایگاه چندگانه
    // چیزی گفته نمی‌شود؛ پرسش جایگاه فقط آخر کار و بعد از «تمام شد» است.
    return lineSummaryText(line, 'incoming');
  }

  function noteLineAmbiguity(session, line) {
    if (line.ambiguous && line.item) {
      dictationNote(session, 'برای «' + (line.query || line.item.name) + '» چند کالا شبیه بود؛ بهترین حدس «' +
        line.item.name + (line.item.size ? ' ' + line.item.size : '') +
        (line.item.code ? ' (کد ' + line.item.code + ')' : '') + '» گذاشته شد، بررسی‌اش کن.');
    } else if (line.status === 'not_found' && line.query) {
      dictationNote(session, 'کالای «' + line.query + '» در موجودی پیدا نشد؛ همان اسم در ردیف ماند تا خودت انتخابش کنی.');
    }
  }

  function markLineChanged(result, session, index) {
    if (result.changedLines.indexOf(index) === -1) result.changedLines.push(index);
    result.recognized = true;
    var label = '✓ ' + dictationLineLabel(session.lines[index]);
    if (result.statusParts.indexOf(label) === -1) result.statusParts.push(label);
  }

  // ردیف تازه یا به‌روزرسانی ردیف موجود: همان کالا دوباره گفته شود،
  // کارتنش جمع می‌شود؛ با «اصلاح/بکن» تعداد جایگزین می‌شود.
  function upsertDictationLine(state, session, result, query, cartons, matched, correction) {
    var lines = session.lines;
    var i, line;
    if (matched && matched.item) {
      for (i = 0; i < lines.length; i++) {
        if (lines[i].item && lines[i].item.id === matched.item.id) {
          line = lines[i];
          if (cartons != null) {
            line.cartons = correction || line.cartons == null ? cartons : line.cartons + cartons;
          }
          line.status = matched.status;
          line.ambiguous = !!matched.bestGuess;
          line.candidates = matched.candidates;
          if (query) line.query = query;
          noteLineAmbiguity(session, line);
          markLineChanged(result, session, i);
          return i;
        }
      }
    }
    if (cartons != null && !query) {
      // فقط تعداد گفته شد: ردیف کالایِ منتظر تعداد را کامل کن.
      for (i = lines.length - 1; i >= 0; i--) {
        if ((lines[i].item || lines[i].query) && lines[i].cartons == null) {
          lines[i].cartons = cartons;
          markLineChanged(result, session, i);
          return i;
        }
      }
    }
    if (cartons == null && (query || (matched && matched.item))) {
      // فقط کالا گفته شد: ردیف تعدادِ منتظر کالا را کامل کن.
      for (i = lines.length - 1; i >= 0; i--) {
        if (lines[i].cartons != null && !lines[i].item && !lines[i].query) {
          line = lines[i];
          line.query = query || '';
          line.status = matched ? matched.status : 'pending';
          line.item = matched ? matched.item : null;
          line.candidates = matched ? matched.candidates : [];
          line.ambiguous = !!(matched && matched.bestGuess);
          if (line.item) {
            line.code = line.item.code || ''; line.name = line.item.name || '';
            line.size = line.item.size || ''; line.grade = line.item.grade || '';
            line.m2PerCarton = line.item.m2PerCarton || '';
            line.cartonsPerPallet = line.item.cartonsPerPallet || '';
            line.sheetsPerCarton = line.item.sheetsPerCarton || '';
            line.weightPerCarton = line.item.weightPerCarton || '';
            if (session.type === 'outgoing') {
              line.locationWanted = line.location || '';
              line.location = '';
              resolveLineLocation(line, 'outgoing');
            } else {
              line.location = line.location || line.item.location || '';
            }
          }
          noteLineAmbiguity(session, line);
          markLineChanged(result, session, i);
          return i;
        }
      }
    }
    line = dictationLineFromMatch(session, query, cartons, matched, null);
    lines.push(line);
    noteLineAmbiguity(session, line);
    markLineChanged(result, session, lines.length - 1);
    return lines.length - 1;
  }

  function applyDictationFields(session, result, fields) {
    Object.keys(fields || {}).forEach(function (key) {
      var value = fields[key];
      if (value == null || value === '') return;
      if (String(session.fields[key] == null ? '' : session.fields[key]) !== String(value)) {
        session.fields[key] = value;
        result.changedFields[key] = value;
      }
      result.recognized = true;
      var label = key === 'no' && session.type === 'incoming'
        ? 'شماره رسید' : (DICTATION_FIELD_LABELS[key] || key);
      var shown = key === 'no' ? String(value).replace(/[0-9]/g, function (d) { return FA[Number(d)]; }) : value;
      var part = '✓ ' + label + ': ' + shown;
      if (result.statusParts.indexOf(part) === -1) result.statusParts.push(part);
    });
  }

  // جزئیات ردیف کالا که برچسب دارند: کد/نام/سایز/درجه/متراژ هر کارتن/جایگاه…
  function dictationRowDetails(text) {
    var details = {};
    var m;
    m = text.match(/(?:کد\s+کالا|کد\s+طرح)\s*[:：]?\s*([a-z0-9][a-z0-9\-]*)/);
    if (m) details.code = m[1];
    m = text.match(/(?:نام\s+طرح|نام\s+کالا|اسم\s+کالا|اسم\s+طرح)\s+([^\u0001]+?)(?=$|\s+(?:سایز|درجه|گرید|تعداد|متراژ|جایگاه|برند|توضیح|\u0001QTY))/);
    if (m) details.name = m[1].replace(/\s+و$/, '').trim();
    m = text.match(/سایز\s*[:：]?\s*(\d+)\s*(?:در|x)\s*(\d+)/);
    if (m) details.size = m[1] + '×' + m[2];
    m = text.match(/(?:درجه|گرید)\s*[:：]?\s*([a-z0-9]+)/);
    if (m) details.grade = m[1];
    m = text.match(/متراژ\s+(?:هر\s+)?کارتن\s*[:：]?\s*(\d+(?:\.\d+)?)/) ||
        text.match(/هر\s+کارتن\s+(\d+(?:\.\d+)?)\s*متر/);
    if (m) details.m2PerCarton = m[1];
    m = text.match(/جایگاه\s+([^\u0001]+?)(?=$|\s+(?:برند|توضیح|تعداد|\u0001QTY))/);
    if (m) details.location = m[1].replace(/\s+و$/, '').trim();
    m = text.match(/برند\s+([^\u0001]+?)(?=$|\s+(?:توضیح|تعداد|\u0001QTY))/);
    if (m) details.description = m[1].replace(/\s+و$/, '').trim();
    m = text.match(/کارتن\s+در\s+پالت\s*[:：]?\s*(\d+(?:\.\d+)?)/);
    if (m) details.cartonsPerPallet = m[1];
    m = text.match(/تعداد\s+پالت\s*[:：]?\s*(\d+(?:\.\d+)?)/);
    if (m) details.pallets = m[1];
    m = text.match(/وزن\s+(?:هر\s+)?کارتن\s*[:：]?\s*(\d+(?:\.\d+)?)/);
    if (m) details.weight = m[1];
    m = text.match(/ارزش\s+(?:هر\s+)?متر\s*[:：]?\s*(\d+(?:\.\d+)?)/);
    if (m) details.valuePerM2 = m[1];
    return details;
  }

  function processDictationStep(state, session, text, result) {
    var normalized = text
      .replace(/^(موبو|لطفا|لطفاً|خب|ببین)\s+/, '')
      .replace(/(شماره\s+حواله|شماره|مشتری|شهر|راننده|تلفن|تامین\s+کننده|شرکت)\s+(رو|را)\s+(بکن|کن|بذار|بگذار|بشه)\s+/g, '$1 ')
      .replace(/^(اصلاح|اشتباه شد|تغییر)\s*[:：]?\s+/, '');
    var correction = /(اصلاح|اشتباه|تغییر|بکن|عوض\s+کن)/.test(text);
    // «ده تا آفتاب» یعنی ده کارتن آفتاب.
    var withCartons = normalized.replace(/(\S+)\s+تا(?=\s|$)/g, function (whole, token) {
      return isNumberToken(token) ? token + ' کارتن' : whole;
    });
    var extracted = extractQuantities(withCartons);
    var marked = extracted.text;

    var fields = extractWaybillFields(marked, session.type);
    var noSpoken = spokenWaybillNo(normalized);
    if (noSpoken && !fields.no) fields.no = noSpoken;
    var driverPhoneSpoken = spokenPhone(normalized, true);
    if (driverPhoneSpoken) fields.driverPhone = driverPhoneSpoken;
    var phoneSpoken = spokenPhone(normalized, false);
    if (phoneSpoken && phoneSpoken !== fields.driverPhone) fields.phone = phoneSpoken;
    var plate = captureField(marked, new RegExp(
      'پلاک\\s+([^\\u0001]+?)(?=$|\\s+(?:راننده|تلفن|تماس|ماشین|خودرو|شهر|توضیح|یادداشت|\\u0001QTY))'), 5);
    if (plate) fields.plate = plate;
    VEHICLE_TYPES.forEach(function (vehicle) {
      if (!fields.vehicleType && normalized.indexOf(normalize(vehicle)) !== -1) {
        fields.vehicleType = vehicle === 'وانت' ? 'وانت بار' : vehicle;
      }
    });
    if (fields.driver && fields.plate && normalize(fields.driver) === normalize(fields.plate)) delete fields.driver;
    if (fields.driver && fields.vehicleType && normalize(fields.driver) === normalize(fields.vehicleType)) delete fields.driver;
    if (session.type === 'outgoing') {
      if (!fields.customer) {
        var company = captureField(marked, new RegExp(
          'شرکت\\s+([^\\u0001]+?)(?=$|\\s+(?:شهر|تلفن|تماس|راننده|توضیح|\\u0001QTY))'), 4);
        if (company) fields.customer = company;
      }
      var reason = captureField(marked, /دلیل\s+(?:شکستگی\s+)?([^\u0001]+)$/, 8);
      if (reason) fields.reason = reason;
      if (/(حواله\s+شکستگی|شکستگی|ضایعات)/.test(normalized)) fields.breakage = true;
    }
    dictationDateTime(normalized, fields);
    applyDictationFields(session, result, fields);

    // ردیف‌های «… کارتن …» در همین گفته.
    var clauses = marked.split(/\s+و\s+|[،,؛;]+/).map(function (c) { return c.trim(); }).filter(Boolean);
    clauses.forEach(function (clause) {
      var placeholders = clause.match(/\u0001QTY(\d+)\u0002/g) || [];
      placeholders.forEach(function (placeholder) {
        var idx = Number(placeholder.match(/\d+/)[0]);
        var cleaned = cleanItemQuery(clause, fields);
        // برچسب‌های فیلد و جزئیات ردیف نباید اسم کالا خوانده شوند.
        cleaned.tokens = cleaned.tokens.filter(function (token) {
          return ['نام', 'اسم', 'جایگاه', 'برند', 'متراژ', 'هر', 'پالت', 'وزن', 'ارزش', 'تعداد', 'رو', 'را', 'بکن', 'اصلاح', 'اشتباه', 'تغییر'].indexOf(token) === -1;
        });
        cleaned.query = cleaned.tokens.join(' ');
        var matched = cleaned.query || cleaned.size
          ? matchDictationItem(state, cleaned)
          : { status: 'pending', item: null, candidates: [] };
        upsertDictationLine(state, session, result, cleaned.query,
          extracted.quantities[idx], matched, correction);
      });
    });

    // «تعداد ده» بدون واژه کارتن.
    if (!extracted.quantities.length) {
      var countMatch = normalized.match(/تعداد\s+(.+?)(?:\s+کارتن)?$/);
      if (countMatch) {
        var countTokens = countMatch[1].split(/\s+/).filter(Boolean);
        var countPhrase = readNumberPhrase(countTokens, 0);
        if (countPhrase && countPhrase.value > 0 && countPhrase.length === countTokens.length) {
          var beforeCount = normalized.replace(/\s*تعداد\s+.+$/, '').trim();
          var countCleaned = cleanItemQuery(beforeCount, fields);
          var countMatched = countCleaned.query
            ? matchDictationItem(state, countCleaned)
            : { status: 'pending', item: null, candidates: [] };
          upsertDictationLine(state, session, result, countCleaned.query,
            countPhrase.value, countMatched, correction);
        }
      }
    }

    // جزئیات برچسب‌دار ردیف (کد/نام/سایز/…) روی آخرین ردیف یا ردیف تازه.
    var details = dictationRowDetails(marked);
    var detailKeys = Object.keys(details);
    if (detailKeys.length) {
      var detailQuery = details.name || details.code || '';
      var targetIndex = result.changedLines.length
        ? result.changedLines[result.changedLines.length - 1]
        : (session.lines.length && !detailQuery ? session.lines.length - 1 : -1);
      if (targetIndex === -1 && detailQuery) {
        var detailCleaned = cleanItemQuery(
          [details.code, details.name, details.size ? details.size.replace('×', ' در ') : ''].join(' '), fields);
        var detailMatched = matchDictationItem(state, detailCleaned);
        targetIndex = upsertDictationLine(state, session, result,
          details.name || detailCleaned.query, null, detailMatched, correction);
      }
      if (targetIndex >= 0) {
        var target = session.lines[targetIndex];
        detailKeys.forEach(function (key) { target[key] = details[key]; });
        if (details.code && !target.item) {
          var byCode = matchDictationItem(state, {
            query: details.code, tokens: [normalize(details.code)], size: ''
          });
          if (byCode.item) {
            target.item = byCode.item;
            target.status = byCode.status;
            target.ambiguous = !!byCode.bestGuess;
            target.candidates = byCode.candidates;
            target.name = target.name || byCode.item.name || '';
            target.size = target.size || byCode.item.size || '';
            target.grade = target.grade || byCode.item.grade || '';
            target.m2PerCarton = target.m2PerCarton || byCode.item.m2PerCarton || '';
            target.cartonsPerPallet = target.cartonsPerPallet || byCode.item.cartonsPerPallet || '';
            target.sheetsPerCarton = target.sheetsPerCarton || byCode.item.sheetsPerCarton || '';
            target.weightPerCarton = target.weightPerCarton || byCode.item.weightPerCarton || '';
            noteLineAmbiguity(session, target);
          }
        }
        if (session.type === 'outgoing' && target.item) {
          if (details.location) {
            target.locationWanted = details.location;
            target.location = '';
          }
          resolveLineLocation(target, 'outgoing');
        }
        markLineChanged(result, session, targetIndex);
      } else {
        // هنوز ردیفی نیست؛ جزئیات برای ردیف بعدی نگه داشته می‌شود.
        detailKeys.forEach(function (key) { session.pendingDetails[key] = details[key]; });
        result.recognized = true;
        result.statusParts.push('✓ جزئیات کالا نگه داشته شد');
      }
    }

    if (result.recognized) return;

    // گفته بی‌برچسب: به ترتیب قدم‌ها حدس زده می‌شود
    // (شماره ← مشتری/تأمین‌کننده ← شهر ← کالا ← تعداد).
    var bare = normalized.replace(/^(بعدی|ادامه|آهان|اهان|اوکی|باشه)\s*$/, '').trim();
    if (!bare) { result.recognized = true; return; }

    if (/^09\d{9}$/.test(bare)) {
      var phoneField = {};
      if (!session.fields.phone) phoneField.phone = bare;
      else phoneField.driverPhone = bare;
      applyDictationFields(session, result, phoneField);
      return;
    }
    var bareTokens = bare.split(/\s+/).filter(Boolean);
    var bareNumber = readNumberPhrase(bareTokens, 0);
    var pureNumber = bareNumber && bareNumber.length === bareTokens.length && bareNumber.value > 0;
    var pendingCartonLine = session.lines.some(function (line) {
      return (line.item || line.query) && line.cartons == null;
    });
    if (pureNumber && pendingCartonLine) {
      upsertDictationLine(state, session, result, '', bareNumber.value,
        { status: 'pending', item: null, candidates: [] }, correction);
      return;
    }
    if (/^[a-z0-9][a-z0-9\-]*$/i.test(bare)) {
      var codeMatched = matchDictationItem(state, {
        query: bare, tokens: [normalize(bare)], size: ''
      });
      var exactCode = codeMatched.item &&
        normalize(codeMatched.item.code) === normalize(bare);
      if (exactCode && (session.fields.no || session.fields.customer || session.fields.supplier)) {
        upsertDictationLine(state, session, result, bare, null, codeMatched, correction);
        return;
      }
      if (!session.fields.no) {
        applyDictationFields(session, result, { no: bare });
        return;
      }
      if (exactCode) {
        upsertDictationLine(state, session, result, bare, null, codeMatched, correction);
        return;
      }
    }
    if (pureNumber && !session.fields.no) {
      applyDictationFields(session, result, { no: String(Math.round(bareNumber.value)) });
      return;
    }
    if (/^(آقای|خانم)\s+/.test(bare)) {
      var personField = {};
      if (session.type === 'outgoing' && !session.fields.customer) personField.customer = bare;
      else if (session.lines.length && !session.fields.driverName) personField.driverName = bare;
      else if (session.type === 'incoming' && !session.fields.supplier) personField.supplier = bare;
      else if (!session.fields.driverName) personField.driverName = bare;
      applyDictationFields(session, result, personField);
      return;
    }
    var bareCleaned = cleanItemQuery(bare, session.fields);
    var bareMatched = bareCleaned.query || bareCleaned.size
      ? matchDictationItem(state, bareCleaned)
      : { status: 'not_found', item: null, candidates: [] };
    var exactItemName = bareMatched.item &&
      (normalize(bareMatched.item.name) === normalize(bare) ||
       normalize(bareMatched.item.name).indexOf(normalize(bare)) !== -1);
    var partyFilled = session.type === 'outgoing'
      ? !!session.fields.customer : !!session.fields.supplier;
    if ((bareMatched.item && (exactItemName || partyFilled)) ||
        (bareMatched.status === 'ambiguous' && partyFilled)) {
      upsertDictationLine(state, session, result, bareCleaned.query, null,
        bareMatched, correction);
      return;
    }
    if (session.type === 'outgoing' && !session.fields.customer) {
      applyDictationFields(session, result, {
        customer: bare.split(' ').slice(0, 4).join(' ')
      });
      return;
    }
    if (session.type === 'incoming' && !session.fields.supplier) {
      applyDictationFields(session, result, {
        supplier: bare.split(' ').slice(0, 5).join(' ')
      });
      return;
    }
    if (session.type === 'outgoing' && !session.fields.city && bareTokens.length <= 3 &&
        !bareMatched.item) {
      applyDictationFields(session, result, { city: bare });
      return;
    }
    if (bareTokens.length > 4 && !bareMatched.item) return; // جمله بلند نامربوط، کالا نیست
    // بعد از مشتری و شهر، گفته بی‌برچسب اسم کالاست؛ حتی اگر پیدا نشود
    // در ردیف می‌ماند و در خلاصه پایانی اعلام می‌شود.
    upsertDictationLine(state, session, result, bareCleaned.query || bare, null,
      bareMatched, correction);
  }

  function dictationMissing(session) {
    var f = session.fields;
    var missing = [];
    if (!f.no) missing.push(session.type === 'outgoing' ? 'شماره حواله' : 'شماره رسید');
    if (session.type === 'outgoing') {
      if (!f.customer) missing.push('نام مشتری');
      if (!f.city) missing.push('شهر مقصد');
    } else if (!f.supplier) missing.push('شرکت / تأمین‌کننده');
    if (!session.lines.length) missing.push('کالا و تعداد کارتن');
    session.lines.forEach(function (line) {
      var name = line.item ? line.item.name : (line.name || line.query || 'کالای نامشخص');
      if (!line.item && !line.query && !line.name && !line.code) {
        missing.push('اسم یا کد کالا');
      }
      if (line.cartons == null) missing.push('تعداد کارتن «' + name + '»');
      if (session.type === 'outgoing' && line.item) {
        resolveLineLocation(line, 'outgoing');
        if (!line.location && line.availableLocations.length > 1) {
          missing.push('جایگاه «' + name + '»');
        }
      }
      if (session.type === 'incoming' && !line.item) {
        if (!line.code) missing.push('کد کالای «' + name + '»');
        if (!line.name && !line.query) missing.push('نام طرح');
        if (!line.m2PerCarton) missing.push('متراژ هر کارتن «' + name + '»');
      }
    });
    return missing.filter(function (item, index) { return missing.indexOf(item) === index; });
  }

  function dictationWarnings(state, session) {
    var warnings = session.notes.slice();
    session.lines.forEach(function (line) {
      if (line.item) resolveLineLocation(line, session.type);
      if (session.type === 'outgoing' && line.item && line.cartons != null) {
        var needM2 = line.cartons * lineSpecs(line).m2PerCarton;
        if (needM2 > num(line.item.stockM2) + 0.0001) {
          warnings.push('موجودی «' + line.item.name + '» برای ' + fmt(line.cartons) +
            ' کارتن کافی نیست (موجود: ' + fmt(line.item.stockM2) + ' مترمربع).');
        }
      }
      lineLocationSpecWarnings(line, session.type).forEach(function (warning) {
        if (warnings.indexOf(warning) === -1) warnings.push(warning);
      });
    });
    if (session.unrecognized.length) {
      warnings.push('این گفته‌ها جایی ننشست: «' + session.unrecognized.join('» ، «') + '».');
    }
    return warnings;
  }

  function dictationSummaryText(state, session, extraNotes) {
    var f = session.fields;
    var out = ['تمام شد عزیزم. فرم حواله ' +
      (session.type === 'outgoing' ? 'خروجی' : 'ورودی') + ' پر شد و ثبتش نکردم.'];
    if (f.no) out.push('• شماره: ' + f.no);
    if (f.customer) out.push('• مشتری: ' + f.customer);
    if (f.supplier) out.push('• تأمین‌کننده: ' + f.supplier);
    if (f.city) out.push('• شهر مقصد: ' + f.city);
    if (f.phone) out.push('• تلفن مشتری: ' + f.phone);
    if (f.colleague) out.push('• همکار: ' + f.colleague);
    if (f.driverName) out.push('• راننده: ' + f.driverName);
    if (f.driverPhone) out.push('• تلفن راننده: ' + f.driverPhone);
    if (f.vehicleType) out.push('• نوع ماشین: ' + f.vehicleType);
    if (f.driver) out.push('• ماشین: ' + f.driver);
    if (f.plate) out.push('• پلاک: ' + f.plate);
    if (f.date) out.push('• تاریخ: ' + f.date);
    if (f.time) out.push('• ساعت: ' + f.time);
    if (f.reason) out.push('• دلیل شکستگی: ' + f.reason);
    if (f.notes) out.push('• توضیح: ' + f.notes);
    var totalCartons = 0, totalM2 = 0, m2Known = true;
    session.lines.forEach(function (line) {
      if (line.item) resolveLineLocation(line, session.type);
      out.push('• ' + lineSummaryText(line, session.type) +
        (line.ambiguous ? ' (بهترین حدس)' : '') +
        (line.status === 'not_found' ? ' (در موجودی پیدا نشد)' : ''));
      if (line.cartons != null) {
        totalCartons += num(line.cartons);
        var totals = lineSpecTotals(line.cartons, lineSpecs(line));
        if (totals.m2 == null) m2Known = false;
        else totalM2 += totals.m2;
      }
    });
    if (session.lines.length) {
      out.push('• جمع کل: ' + fmt(totalCartons) + ' کارتن' +
        (m2Known ? ' · ' + fmt(round4(totalM2)) + ' مترمربع'
          : ' · متراژ کل حساب نشد چون مشخصات بعضی ردیف‌ها ناقص است'));
    }
    var missing = dictationMissing(session);
    if (missing.length) out.push('کم است: ' + missing.join('، ') + '.');
    dictationWarnings(state, session).forEach(function (warning) {
      out.push('⚠️ ' + warning);
    });
    (extraNotes || []).forEach(function (note) { out.push('⚠️ ' + note); });
    out.push('فرم جلوی چشمته؛ بررسی کن، اگر درست بود خودت دکمه ثبت را بزن و اگر خراب بود ثبت نکن.');
    return out.join('\n');
  }

  function dictationSpokenSummaryText(state, session, extraNotes) {
    var f = session.fields;
    var parts = ['تمام شد عزیزم. حواله ' +
      (session.type === 'outgoing' ? 'خروجی' : 'ورودی')];
    if (f.no) parts.push('شماره ' + f.no);
    if (f.customer) parts.push('مشتری ' + f.customer);
    if (f.supplier) parts.push('از ' + f.supplier);
    if (f.city) parts.push('شهر ' + f.city);
    var spokenCartons = 0, spokenM2 = 0, spokenM2Known = true;
    session.lines.forEach(function (line) {
      if (line.item) resolveLineLocation(line, session.type);
      var specs = lineSpecs(line);
      var totals = lineSpecTotals(line.cartons, specs);
      var part = dictationLineLabel(line);
      if (session.type === 'outgoing' && line.item) {
        part += '، جایگاه ' + (line.location
          ? spokenLocationCode(line.location) : 'انتخاب نشده');
      }
      parts.push(part);
      if (line.cartons != null) {
        spokenCartons += num(line.cartons);
        if (totals.m2 == null) spokenM2Known = false;
        else spokenM2 += totals.m2;
      }
    });
    if (session.lines.length) {
      parts.push('جمع ' + fmt(spokenCartons) + ' کارتن' +
        (spokenM2Known ? '، ' + fmt(round4(spokenM2)) + ' متر' : ''));
    }
    var missing = dictationMissing(session);
    var warnings = dictationWarnings(state, session).concat(extraNotes || []);
    var text = parts.join('، ') + '. ثبتش نکردم؛ بررسی کن و خودت تأیید بزن.';
    if (missing.length) text += ' کم است: ' + missing.join('، ') + '.';
    if (warnings.length) text += ' ' + warnings.join(' ');
    return text.slice(0, 480);
  }

  var DICTATION_FINISH_RE = /(تمام\s+شد|تموم\s+شد|تمامش\s+کن|پایان\s+دیکته|خلاصه\s+(رو\s+|را\s+)?بده|کافیه|بسه)\s*[.!؟?]*$/;
  var DICTATION_STOP_RE = /^(میکروفن\s+(رو\s+|را\s+)?ببند|گوش\s+نده|توقف\s+کن|توقف|لغو\s+کن|لغو)\s*[.!؟?]*$/;

  function dictationStartType(text) {
    if (/بارگیری/.test(text) && !/حواله\s+(خروجی|ورودی)\s+جدید/.test(text)) return null;
    if (/(حواله\s+ورودی|رسید\s+ورودی|ورودی\s+جدید)/.test(text)) return 'incoming';
    if (/(حواله\s+خروجی|خروجی\s+جدید|صدور\s+حواله|حواله\s+جدید)/.test(text)) return 'outgoing';
    if (/حواله/.test(text) && /(کارتن|برای|مشتری)/.test(text)) return 'outgoing';
    return null;
  }

  function stripDictationStart(text) {
    return text
      .replace(/^(موبو|لطفا|لطفاً)\s+/, '')
      .replace(/(یه|یک)?\s*(فرم\s+)?(حواله\s+(خروجی|ورودی)|رسید\s+ورودی|حواله)\s*(جدید)?\s*(رو|را)?\s*(بیار|بیاور|باز\s+کن|نشان\s+بده|نشون\s+بده|ایجاد\s+کن|بساز|ثبت\s+کن|پر\s+کن|شروع\s+کن)?/, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // یک گفته از شنیدن پیوسته را روی جلسه دیکته اعمال می‌کند.
  // action: open | fill | finish | stop | none (گفته برای مسیر دیگری است)

  // ردیف‌های خروجی که طرحشان در چند جایگاه موجود است و هنوز جایگاه ندارند.
  // این پرسش فقط بعد از «تمام شد» پرسیده می‌شود، نه وسط دیکته.
  function pendingLocationQuestion(session) {
    if (!session || session.type !== 'outgoing' || session.locationSkipped) return null;
    for (var i = 0; i < session.lines.length; i++) {
      var line = session.lines[i];
      if (!line.item) continue;
      resolveLineLocation(line, 'outgoing');
      if (!line.location && line.availableLocations.length > 1) {
        return {
          lineIndex: i,
          itemName: line.item.name || line.query || 'کالا',
          size: lineSpecs(line).size,
          cartons: line.cartons,
          options: line.availableLocations.map(function (option) {
            return { code: option.code, m2: option.m2 };
          })
        };
      }
    }
    return null;
  }

  function locationQuestionText(question, retry) {
    var options = question.options.map(function (option) {
      return option.code + (option.m2 == null ? '' : ' (' + fmt(option.m2) + ' متر)');
    }).join('، ');
    return (retry ? 'متوجه نشدم عزیزم. ' : 'تمام شد عزیزم، فقط یک سؤال: ') +
      '«' + question.itemName + '»' + (question.size ? ' سایز ' + question.size : '') +
      (question.cartons != null ? '، ' + fmt(question.cartons) + ' کارتن،' : '') +
      ' در چند جایگاه موجوده: ' + options +
      '. از کدام جایگاه کم شود؟ بگو، بنویس یا دکمه‌اش را بزن.';
  }

  function locationQuestionSpokenText(question, retry) {
    var options = question.options.map(function (option) {
      return spokenLocationCode(option.code) +
        (option.m2 == null ? '' : '، ' + fmt(option.m2) + ' متر');
    }).join(' یا ');
    return (retry ? 'متوجه نشدم عزیزم. ' : 'تمام شد عزیزم، فقط یک سؤال. ') +
      question.itemName + (question.size ? ' سایز ' + question.size : '') +
      ' در چند جایگاه موجوده: ' + options + '. از کدام جایگاه کم شود؟';
  }

  function finishDictationResult(state, session, result) {
    session.awaitingLocation = false;
    session.finished = true;
    result.action = 'finish';
    result.recognized = true;
    result.summary = dictationSummaryText(state, session);
    result.spokenSummary = dictationSpokenSummaryText(state, session);
    result.status = result.statusParts.join(' · ');
    return result;
  }

  function locationQuestionResult(session, result, question, retry) {
    session.awaitingLocation = true;
    session.finished = false;
    result.action = 'location_question';
    result.recognized = true;
    result.locationQuestion = question;
    result.summary = locationQuestionText(question, retry);
    result.spokenSummary = locationQuestionSpokenText(question, retry);
    result.status = result.summary;
    return result;
  }

  function applyDictationUtterance(state, session, text) {
    var raw = String(text || '').trim();
    var normalized = normalize(raw).replace(/٫/g, '.').replace(/[.!؟?]+$/, '').trim();
    var result = {
      session: session || null, action: 'none', opened: false,
      changedFields: {}, changedLines: [], statusParts: [],
      recognized: false, summary: '', spokenSummary: ''
    };
    if (!normalized) return result;

    if (DICTATION_STOP_RE.test(normalized)) {
      result.action = 'stop';
      result.recognized = true;
      return result;
    }

    var finish = DICTATION_FINISH_RE.test(normalized);
    var body = finish ? normalized.replace(DICTATION_FINISH_RE, '').trim() : normalized;
    var startType = dictationStartType(body);

    // بعد از «تمام شد» اگر پرسش جایگاه باز است، این گفته جواب همان پرسش است
    // (صوتی یا متنی)؛ «تمام شد» دوباره یعنی رد کردن پرسش و خلاصه با هشدار.
    if (session && session.awaitingLocation && !startType) {
      session.utterances++;
      if (finish && !body) {
        session.locationSkipped = true;
        return finishDictationResult(state, session, result);
      }
      var question = pendingLocationQuestion(session);
      if (!question) return finishDictationResult(state, session, result);
      var choice = parseLocationChoice(body, question.options);
      if (!choice) return locationQuestionResult(session, result, question, true);
      var chosenLine = session.lines[question.lineIndex];
      chosenLine.location = choice;
      chosenLine.locationExplicit = true;
      chosenLine.locationAuto = false;
      chosenLine.locationWanted = '';
      result.changedLines.push(question.lineIndex);
      result.statusParts.push('✓ جایگاه «' + question.itemName + '»: ' + choice);
      var nextQuestion = pendingLocationQuestion(session);
      if (nextQuestion) return locationQuestionResult(session, result, nextQuestion, false);
      return finishDictationResult(state, session, result);
    }

    if (startType) {
      if (!session || session.finished || session.type !== startType) {
        session = createDictationSession(startType);
        result.session = session;
      }
      result.action = 'open';
      result.opened = true;
      result.recognized = true;
      result.statusParts.push('فرم حواله ' +
        (startType === 'outgoing' ? 'خروجی' : 'ورودی') + ' باز شد');
      var rest = stripDictationStart(body);
      if (rest) processDictationStep(state, session, rest, result);
    } else if (session && !session.finished) {
      result.action = 'fill';
      if (body) processDictationStep(state, session, body, result);
      if (!result.recognized && body) {
        session.unrecognized.push(raw);
        result.statusParts.push('شنیدم ولی جایی ننشست: «' + raw + '»');
      }
    } else if (finish && session) {
      result.action = 'finish';
      result.recognized = true;
    } else {
      return result;
    }

    session.utterances++;
    if (finish) {
      var pendingQuestion = pendingLocationQuestion(session);
      if (pendingQuestion) {
        return locationQuestionResult(session, result, pendingQuestion, false);
      }
      return finishDictationResult(state, session, result);
    }
    result.status = result.statusParts.join(' · ');
    return result;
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
        pendingLoadingCartons: summary.pendingLoadingCartons,
        waybillCount: ((state && state.waybills) || []).length,
        incomingCount: ((state && state.incomings) || []).length,
        returnCount: ((state && state.waybills) || []).filter(function (wb) {
          return wb && wb.kind === 'return';
        }).length + ((state && state.returns) || []).length,
        cashBalanceToman: ((state && state.cash) || []).reduce(function (sum, entry) {
          return sum + (String(entry.type || '').indexOf('in-') === 0
            ? num(entry.amount) : -num(entry.amount));
        }, 0),
        shiftsToday: ((state && state.shifts) || []).filter(function (shift) {
          return shift && shift.date === today;
        }).length,
        sections: ['موجودی', 'حواله ورودی', 'حواله خروجی', 'بارگیری', 'فهرست حواله‌ها',
          'گزارش روزانه', 'گزارش ماهانه', 'صندوق', 'نقشه انبار', 'برگشتی مشتری',
          'دفترچه تلفن', 'ساعت کار', 'مشخصات سایزها', 'مغایرت با حسابداری',
          'وارد کردن حواله', 'طرح‌های انتخابی', 'تنظیمات و پشتیبان']
      },
      matchingItems: matches.map(function (item) {
        return {
          code: String(item.code || ''),
          name: String(item.name || ''),
          size: String(item.size || ''),
          grade: String(item.grade || ''),
          brand: String(item.brand || ''),
          stockM2: num(item.stockM2),
          m2PerCarton: itemSpecs(item).m2PerCarton,
          sheetsPerCarton: itemSpecs(item).sheetsPerCarton,
          cartonsPerPallet: itemSpecs(item).cartonsPerPallet,
          m2PerPallet: itemSpecs(item).m2PerPallet,
          weightPerCarton: itemSpecs(item).weightPerCarton,
          missingSpecs: itemSpecs(item).missing,
          locations: itemLocations(item),
          locationOptions: itemLocationOptions(item)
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
    parseWaybillCommand: parseWaybillCommand,
    waybillSummaryText: waybillSummaryText,
    parseLoadingCommand: parseLoadingCommand,
    loadingSummaryText: loadingSummaryText,
    parseDailyReportCommand: parseDailyReportCommand,
    dailyReportSummaryText: dailyReportSummaryText,
    createDictationSession: createDictationSession,
    applyDictationUtterance: applyDictationUtterance,
    dictationSummaryText: dictationSummaryText,
    dictationSpokenSummaryText: dictationSpokenSummaryText,
    dictationMissing: dictationMissing,
    itemLocationOptions: itemLocationOptions,
    itemSpecs: itemSpecs,
    parseLocationChoice: parseLocationChoice,
    spokenLocationCode: spokenLocationCode,
    pendingLocationQuestion: pendingLocationQuestion,
    buildAiContext: buildAiContext
  };
});
