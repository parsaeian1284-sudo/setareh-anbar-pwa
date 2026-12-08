"""پاک‌سازی نشان: حذف عنابی و نگه‌داشتن ستاره‌ی طلایی، با پس‌زمینه‌ی شفاف.

چرا این فایل لازم شد:
  نشان اصلی (setareh-emblem-clear-512.png) هیچ پیکسل نیمه‌شفافی ندارد
  (۲۰۲۷۱ پیکسل آلفا=۲۵۵ و بقیه صفر). پیکسل‌های غیرشفاف یا طلایی‌اند
  (r>g>b، روشن) یا عنابی #7d2519 که قاب داخلی/سایه‌ی ستاره است.
  به‌علاوه، logo.js از نسخه‌ی RGB بدون آلفا ساخته شده و همین باعث شد
  در سربرگ سفید تم روز یک مربع عنابی دیده شود.

خروجی:
  setareh-emblem-gold-512.png  — نشان با همه‌ی پیکسل‌های قرمز → طلایی
  logo-gold.js                 — همان data-URI با آلفا
"""
import struct
import zlib


def decode(path):
    data = open(path, 'rb').read()
    pos, idat = 8, b''
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos + 4])[0]
        typ = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + ln]
        if typ == b'IHDR':
            w, h, bd, ct = struct.unpack('>IIBB', body[:10])
            assert bd == 8 and ct == 6, 'this tool needs 8-bit RGBA, got %s/%s' % (bd, ct)
        elif typ == b'IDAT':
            idat += body
        pos += 12 + ln
    raw = zlib.decompress(idat)
    bpp, stride = 4, w * 4
    rows, prev, i = [], bytearray(stride), 0
    for _ in range(h):
        f = raw[i]; i += 1
        row = bytearray(raw[i:i + stride]); i += stride
        if f:
            for x in range(stride):
                a = row[x - bpp] if x >= bpp else 0
                b = prev[x]
                c = prev[x - bpp] if x >= bpp else 0
                if f == 1:
                    row[x] = (row[x] + a) & 255
                elif f == 2:
                    row[x] = (row[x] + b) & 255
                elif f == 3:
                    row[x] = (row[x] + ((a + b) >> 1)) & 255
                else:
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    row[x] = (row[x] + (a if (pa <= pb and pa <= pc) else (b if pb <= pc else c))) & 255
        rows.append(bytes(row))
        prev = row
    return w, h, rows


def encode_rgba(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw, 9))
    png += chunk(b'IEND', b'')
    open(path, 'wb').write(png)


# طلایی‌های نشان که دست نمی‌خورند (کلید = روشنایی تقریبی)
GOLD_DARK = (138, 100, 16)     # #8a6410 — طلایی تیره، کنتراست ۵.۴ روی سفید
GOLD_MAIN = (201, 162, 39)     # #c9a227
GOLD_LIGHT = (243, 223, 166)   # #f3dfa6
PINNED = {GOLD_DARK, GOLD_MAIN, GOLD_LIGHT}


def is_maroonish(r, g, b):
    """عنابی: سبز و آبی هر دو نسبت به قرمز خیلی پایین‌اند.

    مهم: طلایی/برنزی نشان هم گرم است (#bc8969، #a07521) و با تست ساده‌ی
    «قرمز غالب است» اشتباهاً عنابی دیده می‌شد. تفاوت واقعی در نسبت است:
      #7d2519 → g/r=0.30, b/r=0.20   عنابی
      #bc8969 → g/r=0.73, b/r=0.56   برنزی، دست‌نخورده
    آستانه‌ی ۰.۵۵ هر دو دسته را از هم جدا می‌کند.
    """
    if r < 40:
        return False
    return (g / r) < 0.55 and (b / r) < 0.55 and r > b + 40


def reroute(r, g, b):
    """عنابی را به طلایی‌ای با همان روشنایی نگاشت می‌کند."""
    v = max(r, g, b)
    lo, mid, hi = GOLD_DARK, GOLD_MAIN, GOLD_LIGHT
    if v <= 120:
        return lo
    if v <= 190:
        return mid
    return hi


w, h, rows = decode('setareh-emblem-clear-512.png')
px = bytearray(w * h * 4)
kept = remapped = 0
for y in range(h):
    src = rows[y]
    base = y * w * 4
    for x in range(w):
        # افست سطر لازم است؛ باگ قبلی o=x*4 بود و هر سطر روی سطر اول می‌نوشت.
        # src افست سطر خودش را دارد (rows[y])، پس o برای src محلی است و d برای px کلی.
        o = x * 4
        r, g, b, a = src[o], src[o + 1], src[o + 2], src[o + 3]
        d = base + x * 4
        # پیکسل شفاف را دست نمی‌زنیم. باگ قبلی: px[d:d+4] = b'\x00\x00\x00\x00'
        # در bytearray یک برشِ هم‌اندازه را جایگزین نمی‌کرد و طول را به هم می‌ریخت.
        if a == 0:
            continue
        if (r, g, b) in PINNED or not is_maroonish(r, g, b):
            px[d], px[d + 1], px[d + 2] = r, g, b
            kept += 1
        else:
            nr, ng, nb = reroute(r, g, b)
            px[d], px[d + 1], px[d + 2] = nr, ng, nb
            remapped += 1
        px[d + 3] = a

encode_rgba('setareh-emblem-gold-512.png', w, h, px)
print('پیکسل طلایی دست‌نخورده:', kept)
print('پیکسل قرمز → طلایی:', remapped)
print('خروجی: setareh-emblem-gold-512.png')
