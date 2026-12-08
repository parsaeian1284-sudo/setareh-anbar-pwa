"""ساخت آیکون لانچر از نشان، روی زمینه‌ی سیاه مطلق.

درخواست کاربر: «لوگو فقط آن ستاره و نوشته‌هایش مهم است؛ رنگ پشت‌زمینه هر
جا استفاده کردی هم رنگ آنجا کن». آیکون نصب/اسپلش اندروید نمی‌تواند شفاف
باشد (زیرش را خود لانچر می‌کشد)، پس همان سیاه مطلق تم شب را می‌گیرد.
"""
import struct
import zlib


def decode(path):
    data = open(path, 'rb').read()
    pos, idat = 8, b''
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos + 4])[0]
        typ = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + ln]
        if typ == b'IHDR':
            w, h, bd, ct = struct.unpack('>IIBB', chunk[:10])
            assert bd == 8 and ct == 6, (bd, ct)
        elif typ == b'IDAT':
            idat += chunk
        pos += 12 + ln
    raw = zlib.decompress(idat)
    bpp, stride = 4, w * 4
    out, prev, i = bytearray(), bytearray(stride), 0
    for _ in range(h):
        f = raw[i]; i += 1
        row = bytearray(raw[i:i + stride]); i += stride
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
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                row[x] = (row[x] + pr) & 255
        out += row
        prev = row
    return w, h, out


def encode(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw, 9))
    png += chunk(b'IEND', b'')
    open(path, 'wb').write(png)


def resize(w, h, px, size):
    out = bytearray(size * size * 4)
    for y in range(size):
        sy = min(h - 1, int(y * h / size))
        for x in range(size):
            sx = min(w - 1, int(x * w / size))
            si = (sy * w + sx) * 4
            di = (y * size + x) * 4
            out[di:di + 4] = px[si:si + 4]
    return out


def flatten_black(w, h, px, size):
    """نشان روی سیاه مطلق، با نسبت ۸۴٪ در مرکز (حاشیه‌ی ایمن آیکون)."""
    inner = resize(w, h, px, size)
    canvas = bytearray(size * size * 4)
    for i in range(0, len(canvas), 4):
        canvas[i:i + 4] = b'\x00\x00\x00\xff'
    pad = int(size * 0.08)
    span = size - 2 * pad
    emblem = resize(w, h, px, span)
    for y in range(span):
        dy = y + pad
        row = (dy * size + pad) * 4
        src = y * span * 4
        for x in range(span):
            a = emblem[src + x * 4 + 3]
            if a == 0:
                continue
            r, g, b = emblem[src + x * 4], emblem[src + x * 4 + 1], emblem[src + x * 4 + 2]
            al = a / 255
            di = row + x * 4
            canvas[di] = int(r * al)
            canvas[di + 1] = int(g * al)
            canvas[di + 2] = int(b * al)
    return canvas


w, h, px = decode('setareh-emblem-clear-512.png')
for size in (192, 512):
    canvas = flatten_black(w, h, px, size)
    encode('icon-%d.png' % size, size, size, canvas)
    import os
    print('icon-%d.png' % size, os.path.getsize('icon-%d.png' % size), 'بایت')
