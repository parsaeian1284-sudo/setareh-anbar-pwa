/* ============================================================
   lib/waybill-ocr.js — منطق خالص خواندن حواله کاغذی از عکس (OCR)
   بدون DOM و بدون شبکه؛ در مرورگر روی window.WaybillOcr و در Node
   به‌صورت module.exports در دسترس است تا هم endpoint سرور
   (api/waybill-ocr.js) و هم فرم داخل اپ و تست‌ها از یک منطق
   استفاده کنند. این ماژول هیچ‌چیز را ثبت/ذخیره نمی‌کند؛ فقط
   خروجی مدل را تمیز و به شکل فرم حواله درمی‌آورد تا پارسا
   بررسی کند و خودش دکمه ثبت را بزند.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WaybillOcr = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FA = '۰۱۲۳۴۵۶۷۸۹';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var MAX_LINES = 50;

  // دستور استخراج برای مدل بینایی. فقط خود عکس حواله‌ای که پارسا
  // می‌دهد فرستاده می‌شود؛ هیچ داده مشتری/موجودی دیگری همراهش نیست.
  var OCR_PROMPT = [
    'This image is a photo of a paper warehouse waybill (حواله) from an Iranian tile warehouse. It may be printed, handwritten in Persian, or both.',
    'Extract ONLY what is actually visible in the image. Never guess or invent a value: use null for anything missing or unreadable.',
    'Reply with ONE JSON object only — no markdown, no explanation — in exactly this shape:',
    '{"type":"outgoing"|"incoming"|null,"waybill_no":string|null,"customer":string|null,"supplier":string|null,"destination":string|null,"date":string|null,"phone":string|null,"driver_name":string|null,"driver_phone":string|null,"driver":string|null,"colleague":string|null,"notes":string|null,"lines":[{"name":string|null,"code":string|null,"qty":number|null,"unit":string|null,"size":string|null,"grade":string|null}],"unreadable":[string]}',
    'Rules:',
    '- "type": "outgoing" for a حواله خروجی / فروش / ارسال به مشتری, "incoming" for a حواله ورودی / رسید خرید از شرکت; null if unclear.',
    '- Keep Persian names exactly as written (customer, supplier, destination city, product names).',
    '- "date": copy the date exactly as written on the paper (usually Jalali, e.g. 1405/10/06); do not convert it.',
    '- "qty": the quantity number for that row (cartons unless the paper clearly says otherwise; put the unit word in "unit").',
    '- One entry in "lines" per product row in the table, in the order shown. Skip empty rows and totals rows.',
    '- If a field or row is partly unreadable, put what you can read and add a short Persian note to "unreadable" saying which part was unclear.'
  ].join('\n');

  function toEnDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, function (d) { return FA.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); });
  }

  function cleanText(value, max) {
    if (value == null) return '';
    var text = String(value).replace(/\u0000/g, '').replace(/\s+/g, ' ').trim();
    if (/^(null|none|نامشخص|خوانا نیست|-+)$/i.test(text)) return '';
    return text.slice(0, max || 200);
  }

  function firstText(obj, keys, max) {
    for (var i = 0; i < keys.length; i++) {
      var value = cleanText(obj && obj[keys[i]], max);
      if (value) return value;
    }
    return '';
  }

  // تاریخ شمسی عددی (۱۴۰۵/۱۰/۶) به ISO میلادی فرم؛ همان الگوریتم
  // jalaali که دیکته MOBO در lib/mobo-core.js استفاده می‌کند.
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

  // تاریخ روی کاغذ → { iso, raw, warning }. تاریخ نامفهوم پر نمی‌شود
  // تا حدس اشتباه وارد فرم نشود؛ خامش در خلاصه نشان داده می‌شود.
  function parseOcrDate(rawValue) {
    var raw = cleanText(rawValue, 40);
    if (!raw) return { iso: '', raw: '', warning: '' };
    var text = toEnDigits(raw).replace(/[.\-]/g, '/');
    var m = text.match(/(\d{2,4})\/(\d{1,2})\/(\d{1,2})/);
    if (!m) {
      return { iso: '', raw: raw, warning: 'تاریخ روی کاغذ «' + raw + '» خوانده شد ولی قالبش روشن نیست؛ تاریخ فرم را خودت بررسی کن.' };
    }
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var warning = '';
    if (y < 100) {
      // سال دو رقمی روی حواله‌های کاغذی یعنی ۱۴xx شمسی.
      y += 1400;
      warning = 'سال تاریخ روی کاغذ دو رقمی بود؛ ' + faNum(y) + ' شمسی گرفته شد، بررسی‌اش کن.';
    }
    if (mo < 1 || mo > 12 || d < 1 || d > 31) {
      return { iso: '', raw: raw, warning: 'تاریخ روی کاغذ «' + raw + '» معتبر به نظر نمی‌رسد؛ تاریخ فرم را خودت بررسی کن.' };
    }
    if (y >= 1300 && y <= 1500) return { iso: jalaliToIso(y, mo, d), raw: raw, warning: warning };
    if (y > 1700) {
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      return { iso: y + '-' + pad(mo) + '-' + pad(d), raw: raw, warning: warning };
    }
    return { iso: '', raw: raw, warning: 'تاریخ روی کاغذ «' + raw + '» روشن نیست؛ تاریخ فرم را خودت بررسی کن.' };
  }

  function parseQty(value) {
    if (value == null || value === '') return null;
    var text = toEnDigits(value).replace(/[٬,]/g, '').replace(/٫/g, '.');
    var m = text.match(/\d+(?:\.\d+)?/);
    if (!m) return null;
    var n = Number(m[0]);
    if (!isFinite(n) || n <= 0 || n > 100000) return null;
    return n;
  }

  function normalizeType(raw, hint) {
    if (hint === 'outgoing' || hint === 'incoming') return hint;
    var text = cleanText(raw && (raw.type || raw.kind || raw.direction), 40).toLowerCase();
    if (/incoming|ورودی|رسید|خرید/.test(text)) return 'incoming';
    if (/outgoing|خروجی|فروش|ارسال/.test(text)) return 'outgoing';
    // بدون نشانه روشن، خروجی پیش‌فرض است و در خلاصه گفته می‌شود.
    return 'outgoing';
  }

  function normalizeLine(row, index, warnings) {
    if (!row || typeof row !== 'object') return null;
    var name = firstText(row, ['name', 'product', 'product_name', 'title', 'طرح', 'نام'], 160);
    var code = toEnDigits(firstText(row, ['code', 'product_code', 'کد'], 40));
    var qty = parseQty(row.qty != null ? row.qty
      : row.quantity != null ? row.quantity
      : row.cartons != null ? row.cartons
      : row.count != null ? row.count : row['تعداد']);
    if (!name && !code && qty == null) return null;
    if (qty == null) {
      warnings.push('تعداد ردیف ' + faNum(index + 1) + (name ? ' («' + name + '»)' : '') +
        ' از عکس خوانده نشد؛ تعدادش را خودت وارد کن.');
    }
    return {
      name: name,
      code: code,
      cartons: qty,
      unit: firstText(row, ['unit', 'واحد'], 30),
      size: toEnDigits(firstText(row, ['size', 'سایز'], 30)).replace(/\*/g, '×'),
      grade: toEnDigits(firstText(row, ['grade', 'درجه', 'گرید'], 20))
    };
  }

  // خروجی خام مدل (آبجکت یا متن JSON) → شکل تمیز فرم حواله.
  // hintType انتخاب خود پارسا است (دکمه عکس در فرم خروجی/ورودی) و
  // بر حدس مدل مقدم است.
  function normalizeOcrResult(raw, hintType) {
    var obj = raw;
    if (typeof raw === 'string') obj = parseModelText(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    var warnings = [];
    var type = normalizeType(obj, hintType);
    var date = parseOcrDate(firstText(obj, ['date', 'تاریخ'], 40));
    if (date.warning) warnings.push(date.warning);

    var rawLines = obj.lines || obj.items || obj.rows || obj.products || [];
    if (!Array.isArray(rawLines)) rawLines = [];
    var lines = [];
    rawLines.slice(0, MAX_LINES).forEach(function (row, index) {
      var line = normalizeLine(row, index, warnings);
      if (line) lines.push(line);
    });
    if (rawLines.length > MAX_LINES) {
      warnings.push('ردیف‌های عکس بیش از ' + faNum(MAX_LINES) + ' بود؛ فقط ' + faNum(MAX_LINES) + ' ردیف اول آورده شد.');
    }

    var unreadable = Array.isArray(obj.unreadable) ? obj.unreadable : [];
    unreadable.slice(0, 10).forEach(function (note) {
      var text = cleanText(note, 160);
      if (text) warnings.push('خوانا نبود: ' + text);
    });

    var fields = {
      no: toEnDigits(firstText(obj, ['waybill_no', 'waybillNo', 'no', 'number', 'receipt_no', 'شماره'], 40)),
      customer: firstText(obj, ['customer', 'customer_name', 'مشتری'], 160),
      supplier: firstText(obj, ['supplier', 'company', 'تأمین‌کننده', 'شرکت'], 160),
      city: firstText(obj, ['destination', 'city', 'destination_city', 'مقصد', 'شهر'], 120),
      date: date.iso,
      dateRaw: date.raw,
      phone: toEnDigits(firstText(obj, ['phone', 'customer_phone', 'تلفن'], 30)).replace(/[^\d+]/g, ''),
      colleague: firstText(obj, ['colleague', 'همکار'], 120),
      driverName: firstText(obj, ['driver_name', 'driverName', 'راننده'], 120),
      driverPhone: toEnDigits(firstText(obj, ['driver_phone', 'driverPhone'], 30)).replace(/[^\d+]/g, ''),
      driver: firstText(obj, ['driver', 'vehicle', 'plate', 'ماشین', 'پلاک'], 200),
      notes: firstText(obj, ['notes', 'note', 'توضیح'], 300)
    };
    // نام طرف حواله اگر فقط در یک فیلد آمده باشد به فرم درست می‌رود.
    if (type === 'incoming' && !fields.supplier && fields.customer) fields.supplier = fields.customer;
    if (type === 'outgoing' && !fields.customer && fields.supplier) fields.customer = fields.supplier;

    var hasAny = Boolean(fields.no || fields.customer || fields.supplier ||
      fields.city || fields.dateRaw || lines.length);
    return {
      type: type,
      typeGuessed: !(hintType === 'outgoing' || hintType === 'incoming'),
      fields: fields,
      lines: lines,
      warnings: warnings,
      hasAny: hasAny
    };
  }

  // متن پاسخ مدل → آبجکت JSON؛ حصار ```json و متن اضافه دورش تحمل می‌شود.
  function parseModelText(text) {
    var clean = String(text == null ? '' : text).trim();
    if (!clean) return null;
    clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    try {
      var parsed = JSON.parse(clean);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch (e) { /* برش بین اولین { و آخرین } در ادامه */ }
    var start = clean.indexOf('{');
    var end = clean.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      var sliced = JSON.parse(clean.slice(start, end + 1));
      return sliced && typeof sliced === 'object' && !Array.isArray(sliced) ? sliced : null;
    } catch (e) {
      return null;
    }
  }

  function faNum(value) {
    return String(value == null ? '' : value)
      .replace(/[0-9]/g, function (d) { return FA[Number(d)]; });
  }

  // خلاصه فارسی برای بررسی پارسا؛ صریح می‌گوید ثبت نشده است.
  function ocrSummaryText(result, extraWarnings) {
    if (!result) return 'از عکس چیزی خوانده نشد.';
    var f = result.fields;
    var out = ['📷 از عکس حواله کاغذی این‌ها خوانده شد و در فرم حواله ' +
      (result.type === 'incoming' ? 'ورودی' : 'خروجی') + ' نشست؛ فیلدهای پرشده با قاب طلایی مشخص‌اند:'];
    if (result.typeGuessed) {
      out.push('• نوع حواله از خود عکس حدس زده شد؛ اگر فرم اشتباه است، از فرم درست دوباره عکس را بده.');
    }
    if (f.no) out.push('• شماره حواله: ' + faNum(f.no));
    if (result.type === 'incoming') {
      if (f.supplier) out.push('• شرکت / تأمین‌کننده: ' + f.supplier);
    } else {
      if (f.customer) out.push('• مشتری: ' + f.customer);
      if (f.city) out.push('• شهر مقصد: ' + f.city);
    }
    if (f.dateRaw) out.push('• تاریخ روی کاغذ: ' + faNum(f.dateRaw));
    if (f.phone) out.push('• تلفن مشتری: ' + faNum(f.phone));
    if (f.driverName) out.push('• راننده: ' + f.driverName);
    if (f.driverPhone) out.push('• تلفن راننده: ' + faNum(f.driverPhone));
    if (result.lines.length) {
      out.push('• ردیف‌های کالا:');
      result.lines.forEach(function (line, index) {
        out.push('  ' + faNum(index + 1) + ') ' +
          (line.name || 'بدون نام') +
          (line.code ? ' (کد ' + faNum(line.code) + ')' : '') +
          (line.size ? ' · ' + faNum(line.size) : '') +
          ' — ' + (line.cartons == null ? 'تعداد نامشخص' : faNum(line.cartons) + ' ' + (line.unit || 'کارتن')));
      });
    } else {
      out.push('• ردیف کالایی از عکس خوانده نشد.');
    }
    (result.warnings || []).concat(extraWarnings || []).forEach(function (warning) {
      out.push('⚠️ ' + warning);
    });
    out.push('هنوز هیچ‌چیز ثبت نشده عزیزم؛ با عکس مقایسه کن، هرجا اشتباه بود اصلاحش کن و آخرش خودت دکمه ثبت را بزن.');
    return out.join('\n');
  }

  return {
    OCR_PROMPT: OCR_PROMPT,
    MAX_LINES: MAX_LINES,
    toEnDigits: toEnDigits,
    jalaliToIso: jalaliToIso,
    parseOcrDate: parseOcrDate,
    parseQty: parseQty,
    parseModelText: parseModelText,
    normalizeOcrResult: normalizeOcrResult,
    ocrSummaryText: ocrSummaryText
  };
});
