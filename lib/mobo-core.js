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
        text: 'می‌توانی با دکمه میکروفون در همه بخش‌ها باهام حرف بزنی؛ مثلاً «حواله خروجی برای آقای احمدی شهر یزد ده کارتن آفتاب»، «حواله ورودی از کاشی ستاره بیست کارتن مهتاب»، «بارگیری آقای احمدی رو بیار، پنج کارتن بار کن، راننده محمدی» یا «گزارش روزانه موجودی بالای پنجاه متر رو فایل بده». فرم‌ها را پر و گزارش را آماده می‌کنم، ولی ثبت نهایی حواله و بارگیری با خودت است. کالا و جایگاه، موجودی کم/صفر و خلاصه امروز را هم می‌گویم و تو را به بخش‌های اصلی می‌برم. برای سؤال آزاد، حالت «هوشمند» را روشن کن.'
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
          status: matched.status, item: matched.item, candidates: matched.candidates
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
          status: matchedMulti.status, item: matchedMulti.item, candidates: matchedMulti.candidates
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
      } else if (type === 'outgoing' && line.item) {
        var needM2 = line.cartons * num(line.item.m2PerCarton);
        if (needM2 > num(line.item.stockM2) + 0.0001) {
          warnings.push('موجودی «' + line.item.name + '» برای ' + fmt(line.cartons, 0) + ' کارتن کافی نیست (موجود: ' + fmt(line.item.stockM2) + ' مترمربع).');
        }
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
        out.push('• ' + fmt(line.cartons) + ' کارتن ' + line.item.name +
          (line.item.code ? ' (کد ' + line.item.code + ')' : '') +
          (line.item.size ? ' · ' + line.item.size : ''));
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
    parseWaybillCommand: parseWaybillCommand,
    waybillSummaryText: waybillSummaryText,
    parseLoadingCommand: parseLoadingCommand,
    loadingSummaryText: loadingSummaryText,
    parseDailyReportCommand: parseDailyReportCommand,
    dailyReportSummaryText: dailyReportSummaryText,
    buildAiContext: buildAiContext
  };
});
