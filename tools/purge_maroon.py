"""پاک‌سازی نهایی رنگ‌های عنابی/قهوه‌ای در styles.css.

چرا لازم است: قاعده‌های legacy (قبل از v6.0.0) همان مقادیر را نگه
می‌داشتند. آن‌ها با «!important» و specificity بالاتر روی چیزهایی که بلوک
نهایی پوشش نمی‌دهد (مثل `.brand-splash`، `#cloudLoginBtn`، `#invTable th`
در تم روز) اثر می‌گذاشتند. تست whole-file هم همین را می‌گیرد.

قاعده: هر رنگی که «عنابی» تشخیص داده شود، بر اساس روشنایی و نقشش به
خنثای سیاه / طلایی / سبز / قرمز خوانا نگاشت می‌شود. مالکیت تم‌ها رعایت
می‌شود: قاعده‌ی تم روز → پالت روز، قاعده‌ی تم شب → پالت شب.
"""
import re
import sys
import colorsys

src = open('styles.css', encoding='utf-8').read()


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


def is_maroon(h):
    try:
        H, Lg, S = hls(h)
    except Exception:
        return False
    r, g, b = hex2rgb(h)
    if max(r, g, b) - min(r, g, b) < 18:
        return False
    # عنابی: قرمز غالب و آبی‌اش از سبز بیشتر است (فام قرمز-بنفش).
    # قرمز خطا (#b3261e) آبی‌اش کمتر از سبز است و عمداً مستثنی می‌ماند.
    return r > g + 18 and b > g + 2


DARK = dict(void='#050505', surf='#111111', gold='#d8b25e', gold_soft='#f3dfa6',
            gold_dim='#a5842f', ok='#7dffb2', bad='#ff6b6b', bad_bg='#3a0d0d',
            warn='#ffd166', warn_bg='#1a1500')
LIGHT = dict(ink='#111111', gold='#8a6410', gold_soft='#fdf3d9', ok='#0a7d3f',
             bad='#b3261e', bad_soft='#fdecea', warn='#8a5a00', cream='#f7f6f3')


def pick(h, ctx):
    """رنگ عنابی را بر اساس روشنایی و نقشش نگاشت می‌کند."""
    H, Lg, S = hls(h)
    r, g, b = hex2rgb(h)
    if ctx == 'dark':
        if Lg < 0.10:
            return DARK['void']
        if Lg < 0.28:
            return DARK['surf']
        if Lg < 0.45:
            return DARK['bad_bg']
        if Lg < 0.62:
            return DARK['bad']
        if Lg < 0.80:
            return '#ffb3b3'
        return '#ffd9d9'
    # light
    if Lg < 0.20:
        return LIGHT['ink']
    if Lg < 0.45:
        return LIGHT['bad']
    if Lg < 0.70:
        return '#d9c9a8'
    return '#fdf3f4'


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


calls = {'dark': 0, 'light': 0}


def remap_value(v, ctx):
    def one(m):
        h = m.group(0)
        if not is_maroon(h):
            return h
        ctx_eff = ctx
        calls[ctx_eff] += 1
        return pick(h, ctx_eff)

    v = re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', one, v)

    def one_rgba(m):
        r, g, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
        a = m.group(4)
        h = rgb2hex(r, g, b)
        if not is_maroon(h):
            return m.group(0)
        nr, ng, nb = hex2rgb(pick(h, ctx))
        calls[ctx] += 1
        if a is None:
            return 'rgb(%d, %d, %d)' % (nr, ng, nb)
        return 'rgba(%d, %d, %d, %s)' % (nr, ng, nb, a)

    return re.sub(r'rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+%?)\s*)?\)',
                  one_rgba, v)


def process(blk):
    if '{' not in blk:
        return blk
    head, body = blk.split('{', 1)
    body = body.rsplit('}', 1)[0]
    sel = head.strip()
    if sel.startswith('@media') or sel.startswith('@supports'):
        return head + '{' + process_block(body) + '}'
    ctx = 'dark' if 'theme-dark' in sel else 'light'
    new_body = re.sub(r'([-\w]+)\s*:\s*([^;{}]+)',
                      lambda m: m.group(1) + ': ' + remap_value(m.group(2), ctx), body)
    return head + '{' + new_body + '}'


def process_block(t):
    return ''.join(process(b) for b in split_top(t))


out = process_block(src)
open('styles.css', 'w', encoding='utf-8').write(out)
print('رنگ‌های عنابی نگاشت‌شده: شب=%d روز=%d' % (calls['dark'], calls['light']))
