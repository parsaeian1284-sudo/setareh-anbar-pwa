"""بازرنگ‌آمیزی آگاه از انتخابگر برای تم تیره.

نسخه‌ی اول این اسکریپت همه‌ی هگزها را یک‌جا عوض می‌کرد و فاجعه ساخت: متن
تیره‌ی تم روز شد خاکستری روشن و روی سفید ناخوانا شد. حالا فقط قاعده‌های
تم تیره دست می‌خورند و تم روز دست‌نخورده می‌ماند (بلوک v6.0.0 کار تم روز
را جدا انجام می‌دهد).

اجرا: python3 tools/repalette.py <input.css> <output.css>
"""
import re
import sys
import colorsys

SRC = sys.argv[1] if len(sys.argv) > 1 else 'styles.css'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'styles.css.tmp'

D = dict(c0='#050505', c1='#0a0a0a', c2='#111111', chi='#2a2a2a',
         white='#ffffff', white2='#e9edf2', white3='#b9c3cf',
         gold='#d8b25e', gold_soft='#f3dfa6', gold_dim='#a5842f',
         ok='#00e676', ok_soft='#7dffb2', red='#ff6b6b', warn='#ffd166')


def hex2rgb(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def rgb2hex(r, g, b):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in (r, g, b))


def hls(h):
    r, g, b = [v / 255 for v in hex2rgb(h)]
    hh, l, ss = colorsys.rgb_to_hls(r, g, b)
    return hh * 360, l, ss


def is_wine(h):
    H, Lg, S = hls(h)
    r, g, b = hex2rgb(h)
    if S < 0.22 or not (H >= 330 or H <= 22) or max(r, g, b) < 25:
        return False
    return b >= g - 8


def is_olive(h):
    H, Lg, S = hls(h)
    return 60 <= H <= 170 and S > 0.28 and Lg < 0.45 and max(hex2rgb(h)) < 140


def dark_map(h):
    H, Lg, S = hls(h)
    if is_wine(h):
        if Lg < 0.10:
            return D['c1']
        if Lg < 0.24:
            return D['c2']
        if Lg < 0.36:
            return '#7f1d1d'        # قرمز خطا، نه عنابی برند
        return D['red']
    if is_olive(h):
        return D['c1'] if Lg < 0.22 else D['c2']
    if 28 <= H <= 62 and S > 0.25:                     # طلایی/کهربایی
        return D['gold_soft'] if Lg > 0.55 else D['gold']
    if Lg > 0.82 and S < 0.35:                         # کرم/شیری
        return D['white2'] if Lg < 0.95 else D['white']
    if 90 <= H <= 175 and S > 0.30:                    # سبز
        return D['ok'] if Lg < 0.65 else D['ok_soft']
    r, g, b = hex2rgb(h)
    mx, mn = max(r, g, b), min(r, g, b)
    if Lg < 0.30 and S < 0.32:                         # خنثای تیره
        return D['c0'] if Lg < 0.045 else D['c1'] if Lg < 0.09 else D['c2'] if Lg < 0.16 else D['chi']
    if (mx - mn) < 22 and 120 <= mx < 235:             # خنثای روشن
        return D['white3']
    if 175 <= H <= 265:                                # آبی/سرد
        return D['c2'] if Lg < 0.30 else D['white3']
    return None


def split_top(text):
    out, buf, depth = [], [], 0
    for ch in text:
        if ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            buf.append(ch)
            if depth == 0:
                out.append(''.join(buf))
                buf = []
            continue
        buf.append(ch)
    if buf:
        out.append(''.join(buf))
    return out


def remap_value(value):
    def one_hex(m):
        r = dark_map(m.group(0))
        return r if r else m.group(0)

    value = re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', one_hex, value)

    def one_rgba(m):
        r, g, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
        a = m.group(4)
        if max(r, g, b) == min(r, g, b):
            return m.group(0)
        nh = dark_map(rgb2hex(r, g, b))
        if not nh:
            return m.group(0)
        nr, ng, nb = hex2rgb(nh)
        if a is None:
            return 'rgb(%d, %d, %d)' % (nr, ng, nb)
        return 'rgba(%d, %d, %d, %s)' % (nr, ng, nb, a)

    return re.sub(r'rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+%?)\s*)?\)',
                  one_rgba, value)


def process_rule(blk):
    if '{' not in blk:
        return blk
    head, body = blk.split('{', 1)
    body = body.rsplit('}', 1)[0]
    sel = head.strip()
    if sel.startswith('@media') or sel.startswith('@supports'):
        return head + '{' + process_block(body) + '}'
    if 'theme-dark' not in sel:
        return blk                                  # تم روز دست‌نخورده
    parts = [p for p in sel.split(',') if p.strip()]
    if any('theme-dark' not in p for p in parts):
        return blk                                  # قاعده‌ی مختلط → بلوک نهایی
    new_body = re.sub(r'([-\w]+)\s*:\s*([^;{}]+)',
                      lambda m: m.group(1) + ': ' + remap_value(m.group(2)), body)
    return head + '{' + new_body + '}'


def process_block(text):
    return ''.join(process_rule(b) for b in split_top(text))


src = open(SRC, encoding='utf-8').read()
res = process_block(src)
open(OUT, 'w', encoding='utf-8').write(res)
print('نوشته شد:', OUT, len(src), '→', len(res))
