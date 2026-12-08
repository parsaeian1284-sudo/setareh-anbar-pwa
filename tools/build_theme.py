"""تولید بلوک نهایی v6.0.0 برای styles.css.

بعد از اجرای این اسکریپت، tools/purge_maroon.py و دو اصلاح legacy لازم است
(خود بلوک نهایی روی .wb-line-warn و .btn-danger هم پوشش می‌دهد، اما تست
«هر جا بلوک پس‌زمینه دارد» متن CSS را می‌خواند، نه آبشار را).

چرا تولید به‌جای نوشتن دستی: ۷۰+ انتخابگر × ۲ تم × چند ویژگی. نوشتن دستی
یعنی ۵۰۰ خط که هیچ‌کس نمی‌تواند بازبینی کند و هر غلط تایپی می‌تواند رنگ یک
سطح را جا بیندازد. اینجا قواعد از یک جدول ساخته می‌شوند.

نکته‌ی مهم: رنگ‌ها عمداً «لیترال» هستند و از var() استفاده نمی‌کنند.
jsdom در حل var() ضعیف است و تست ظاهر با getComputedStyle نمی‌تواند مقدار
نهایی را ببیند؛ با لیترال، تست همان چیزی را می‌سنجد که مرورگر می‌بیند.

اجرا: python3 tools/build_theme.py >> styles.css
"""
import sys

D = dict(c0='#050505', c1='#0a0a0a', c2='#111111', hi='#1c1c1c', line='#2a2a2a',
         white='#ffffff', text='#e9edf2', muted='#b9c3cf',
         gold='#d8b25e', gold_soft='#f3dfa6', gold_dim='#a5842f',
         ok='#00e676', ok_soft='#7dffb2', ok_dim='#00703a',
         bad='#ff6b6b', bad_bg='#3a0d0d', bad_line='#7a2020', bad_soft='#ffb3b3',
         warn='#ffd166', warn_bg='#1a1500', warn_line='#6b5416')
L = dict(white='#ffffff', cream='#f7f6f3', line='#d9d9d9', ink='#111111', ink2='#333333',
         muted='#5a5a5a', gold='#8a6410', gold_dim='#6f4f0b', gold_soft='#fdf3d9',
         ok='#0a7d3f', ok_soft='#e6f7ec', bad='#b3261e', bad_soft='#fdecea',
         warn='#8a5a00', warn_soft='#fff4d6')

out = []
w = out.append


def rule(sel, decls, note=None):
    if note:
        w('/* ' + note + ' */')
    w(sel + ' {')
    for k, v in decls:
        v = v if v.endswith('!important') else v + ' !important'
        w('  %s: %s;' % (k, v))
    w('}')


def join(theme, items):
    p = 'body.theme-dark ' if theme == 'dark' else 'body:not(.theme-dark) '
    return ',\n'.join(p + i for i in items)


def block(theme, title):
    w('\n/* ===== ' + title + ' ===== */')


# ---------------------------------------------------------------- dark
w('/* ============================================================')
w('   v6.0.0 — تم شب نهایی: سیاه سیاه سیاه + طلایی + سفید + سبز فسفری')
w('   درخواست کاربر: «زغالی یعنی سیاه سیاه سیاه‌ها» · «با ترکیب طلایی و')
w('   سفید و سبز فسفری» · «هیچ رنگ ناخوانایی تو قلم‌ها و متن‌ها» ·')
w('   «لوگو فقط آن ستاره و نوشته‌هایش مهم است، رنگ پشت‌زمینه هر جا')
w('   استفاده کردی هم رنگ آنجا کن».')
w('')
w('   این بلوک آخرِ فایل است و آخرین کلمه را می‌گوید. رنگ‌ها لیترال‌اند')
w('   (نه var) تا تست ظاهر بتواند مقدار نهایی را بسنجد. کنتراست همه‌ی')
w('   جفت‌ها بالای ۴.۵:۱ است (test/theme-contrast.test.js).')
w('   ============================================================ */')


block('dark', '۰) توکن‌های تم شب — مرجع واحد رنگ‌ها')
rule('body.theme-dark', [
    ('--char-0', D['c0']), ('--char-1', D['c1']), ('--char-2', D['c2']),
    ('--char-3', D['c2']), ('--char-hi', D['hi']),
    ('--gold-accent', D['gold']), ('--gold-soft', D['gold_soft']), ('--gold-dim', D['gold_dim']),
    ('--text', D['white']), ('--text-2', D['text']), ('--muted', D['muted']),
    ('--ok', D['ok']), ('--ok-soft', D['ok_soft']), ('--ok-ink', D['ok_soft']),
    ('--brand-ink', D['gold_soft']), ('--danger-ink', D['bad']),
    ('--warn-ink', D['warn']), ('--gold-ink', D['gold_soft']),
    ('--danger', D['bad']), ('--brand', D['gold']), ('--brand-red', D['gold']),
    ('--bg', D['c0']), ('--card', D['c2']), ('--border', D['line']),
    ('color-scheme', 'dark'),
])

# 1. page
block('dark', '۱) صفحه: سیاه مطلق با هاله‌ی طلایی بسیار ملایم')
rule('body.theme-dark,\nbody.theme-dark .main', [
    ('background', 'radial-gradient(ellipse 90% 55% at 50% -14%, rgba(216, 178, 94, 0.08) 0%, transparent 62%),\n    linear-gradient(180deg, #0c0c0c 0%, #070707 52%, #000000 100%)'),
    ('background-color', D['c0']),
    ('color', D['white']),
])

# 2. header
block('dark', '۲) سربرگ: سیاه براق، خط طلایی، تیتر سفید')
rule('body.theme-dark .header,\nbody.theme-dark header', [
    ('background-image', 'linear-gradient(168deg, #1a1a1a 0%, #0d0d0d 52%, #050505 100%)'),
    ('background-color', '#0d0d0d'),
    ('border-bottom', '1px solid rgba(216, 178, 94, 0.30)'),
    ('box-shadow', '0 8px 30px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.06)'),
])
rule('body.theme-dark .header::after,\nbody.theme-dark header::after', [('display', 'none')])
rule('body.theme-dark .header h1,\nbody.theme-dark .header-title h1', [
    ('color', D['white']), ('background', 'none'), ('text-shadow', '0 1px 0 rgba(0, 0, 0, 0.9)')])
rule('body.theme-dark .header p,\nbody.theme-dark .header-title p', [('color', D['gold_soft'])])

# 3. logo
block('dark', '۳) نشان: فقط ستاره و نوشته — بی قاب، بی مربع، هم‌رنگ زمینه')
rule('body.theme-dark .logo-area,\nbody.theme-dark .logo-wrap,\nbody.theme-dark .bs-logo', [
    ('background', 'transparent'), ('border', '0 none transparent'),
    ('box-shadow', 'none'), ('padding', '0'), ('outline', 'none')])
rule('body.theme-dark .logo-area img', [
    ('background', 'transparent'), ('border', '0 none transparent'),
    ('border-radius', '0'), ('box-shadow', 'none'),
    ('filter', 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9))')])

# 4. surfaces
block('dark', '۴) کارت و سطح‌ها: سیاه براق با لبه‌ی موی‌باریک')
surfaces = ['.card', '.stat', '.msg', '.panel', '.section', '.uni-search-card',
            '.cloud-settings-card', '.ds-cell', '.voice-hint', '.share-box',
            '#cloudPanel', '#seasonBanner', '.tq-item', '.cust-suggest',
            '.settings-card', '.card-block']
rule(join('dark', surfaces), [
    ('background-image', 'linear-gradient(165deg, #131313 0%, #0b0b0b 100%)'),
    ('background-color', '#101010'),
    ('border', '1px solid ' + D['line']),
    ('color', D['text']),
    ('box-shadow', '0 2px 4px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.05)'),
])
rule(join('dark', ['.card:hover', '.stat:hover']), [
    ('border-color', 'rgba(216, 178, 94, 0.34)'),
    ('box-shadow', '0 6px 20px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.06)'),
])
rule(join('dark', ['.card h3', '.card > h2', '.panel h3', '.msg strong',
                   '.card .sec-title', '.card h4']), [
    ('color', D['gold_soft']),
    ('border-bottom-color', 'rgba(216, 178, 94, 0.22)'),
    ('background', 'none'),
])
rule(join('dark', ['.card p', '.card li', '.card span', '.card div', '.msg',
                   '.card label', '.card small']), [('color', D['text'])])
rule(join('dark', ['.muted', '.card .muted', '.hint', '.sub', '.card small']), [('color', D['muted'])])

# 5. tables
block('dark', '۵) جدول: سرستون طلایی، ردیف‌های یک‌درمیان سیاه')
rule(join('dark', ['table', '.table-wrap', '#invTable', '#dailyTableWrap', '.swipe-strip']), [
    ('background-color', '#0b0b0b'), ('color', D['text'])])
rule(join('dark', ['th', '#invTable th', '#dailyTableWrap th']), [
    ('background-image', 'linear-gradient(180deg, #1c1c1c, #101010)'),
    ('background-color', '#141414'),
    ('color', D['gold_soft']),
    ('border-color', D['line']),
    ('text-shadow', 'none'),
])
rule(join('dark', ['td', '#invTable td']), [
    ('color', D['text']), ('border-color', '#1c1c1c')])
rule(join('dark', ['tbody tr:nth-child(even)', '#invTable tbody tr:nth-child(even)',
                   '.swipe-strip td']), [('background', '#0e0e0e')])
rule('body.theme-dark tbody tr:hover,\nbody.theme-dark #invTable tbody tr:hover', [
    ('background', 'rgba(216, 178, 94, 0.10)')])
rule('body.theme-dark tr.low-stock td,\nbody.theme-dark tr.low-stock td:first-child', [
    ('background', 'rgba(255, 209, 102, 0.12)'), ('color', D['warn'])])
# receipt/daily paper stays light on purpose (it is printed)
rule('body.theme-dark #receipt > div,\nbody.theme-dark #dailyTableWrap', [
    ('background', '#ffffff'), ('color', '#111111')])

# 6. inputs
block('dark', '۶) ورودی‌ها: سیاه، متن سفید، فوکوس طلایی')
rule(join('dark', ['input', 'select', 'textarea', '.settings-search', 'input[type="text"]',
                   'input[type="number"]', 'input[type="email"]', 'input[type="password"]']), [
    ('background', '#0f0f0f'), ('color', D['white']),
    ('border', '1px solid #2c2c2c'),
    ('box-shadow', 'inset 0 1px 2px rgba(0, 0, 0, 0.7)'),
])
rule(join('dark', ['input::placeholder', 'textarea::placeholder']), [('color', '#9aa0a6')])
rule(join('dark', ['input:focus', 'select:focus', 'textarea:focus']), [
    ('border-color', D['gold']),
    ('box-shadow', '0 0 0 3px rgba(216, 178, 94, 0.24)'),
    ('outline', 'none'),
])
rule('body.theme-dark input[type="checkbox"],\nbody.theme-dark input[type="radio"]', [
    ('accent-color', D['gold'])])
rule('body.theme-dark option', [('background', '#0f0f0f'), ('color', D['white'])])

# 7. buttons
block('dark', '۷) دکمه‌ها: طلایی پر، طلایی خط‌دار، قرمز فقط برای حذف')
rule(join('dark', ['.btn-outline', 'button.btn-outline', '.btn-ghost']), [
    ('background', 'transparent'), ('color', D['gold_soft']),
    ('border', '1px solid rgba(216, 178, 94, 0.55)'), ('text-shadow', 'none')])
rule(join('dark', ['.btn-outline:hover', 'button.btn-outline:hover', '.btn-ghost:hover']), [
    ('background', 'rgba(216, 178, 94, 0.12)'), ('color', D['white'])])
rule(join('dark', ['.btn-primary', '.btn-gold', 'button.btn-primary', 'button.btn-gold',
                   '.btn.btn-primary']), [
    ('background-image', 'linear-gradient(135deg, #f3dfa6 0%, #d8b25e 100%)'),
    ('background-color', D['gold']),
    ('color', '#0a0a0a'),
    ('border', '1px solid ' + D['gold_dim']),
    ('font-weight', '800'), ('text-shadow', 'none'),
])
rule(join('dark', ['.btn-primary:hover', '.btn-gold:hover']), [('filter', 'brightness(1.06)')])
rule(join('dark', ['.btn-danger', 'button.btn-danger']), [
    ('background-image', 'none'), ('background-color', D['bad_bg']),
    ('color', D['bad_soft']), ('border', '1px solid ' + D['bad_line']),
    ('text-shadow', 'none')])
rule(join('dark', ['.btn-danger:hover', 'button.btn-danger:hover']), [
    ('background-color', '#4d1010'), ('color', D['white'])])

# 8. chips
block('dark', '۸) چیپ و فیلتر: طلایی وقتی فعال')
rule(join('dark', ['.chip', '.filter-chip', 'button.chip', 'button.quick-chip', '.tag']), [
    ('background', '#141414'), ('color', D['text']),
    ('border', '1px solid ' + D['line'])])
rule(join('dark', ['.chip.active', '.filter-chip.active', 'button.chip.active',
                   'button.chip[aria-pressed="true"]', '.filter-chips .chip.active',
                   '.wb-unit-chip.active']), [
    ('background-image', 'linear-gradient(160deg, #f3dfa6, #d8b25e)'),
    ('background-color', D['gold']),
    ('color', '#0a0a0a'),
    ('border', '1px solid ' + D['gold_dim']),
    ('font-weight', '800'),
])

# 9. nav
block('dark', '۹) نوار پایین: تب فعال طلایی، بقیه خاکستری-سفید')
rule(join('dark', ['.bottom-nav', '.nav-bar', 'nav', '#appNav']), [
    ('background-color', '#070707'),
    ('border-top', '1px solid rgba(216, 178, 94, 0.28)'),
    ('box-shadow', '0 -6px 22px rgba(0, 0, 0, 0.8)')])
rule(join('dark', ['.nav-btn:not(.active)', '.bottom-nav .nav-btn:not(.active)',
                   '.nav-bar .nav-btn:not(.active)']), [
    ('color', D['muted']), ('background', 'transparent')])
rule('html body.theme-dark .nav-btn.active,\n'
     'html body.theme-dark .nav-btn[aria-selected="true"],\n'
     'html body.theme-dark .bottom-nav .nav-btn.active,\n'
     'html body.theme-dark .bottom-nav button.nav-btn.active,\n'
     'html body.theme-dark .nav-bar .nav-btn.active', [
    ('background-image', 'linear-gradient(160deg, #f3dfa6, #d8b25e)'),
    ('background-color', D['gold']),
    ('color', '#0a0a0a'),
    ('font-weight', '800'),
    ('border-radius', '12px'),
    ('box-shadow', '0 2px 12px rgba(216, 178, 94, 0.38)'),
])

# 10. status
block('dark', '۱۰) موفق/خطا: سبز فسفری و قرمز، هر دو خوانا')
rule('body.theme-dark .status-strip.ok,\nbody.theme-dark .net-banner.online-back,\n'
     'body.theme-dark .load-bar.done > span,\nbody.theme-dark section#cloudPanel #cloudPushBtn,\n'
     'body.theme-dark #cloudPushBtn', [
    ('background', D['ok_dim']), ('background-image', 'none'),
    ('color', D['white']), ('border-color', 'rgba(0, 230, 118, 0.35)')])
rule('body.theme-dark #cloudStatus[data-state="ok"]::before', [('background', D['ok'])])
rule('body.theme-dark #cloudStatus[data-state="bad"]::before', [('background', D['bad'])])
rule('body.theme-dark .status-strip.danger,\nbody.theme-dark .net-banner.offline,\n'
     'body.theme-dark .toast.error', [
    ('background', D['bad_bg']), ('color', D['bad_soft']),
    ('border-color', D['bad_line'])])
rule('body.theme-dark .goal-chip.up,\nbody.theme-dark .wb-line-info', [('color', D['ok_soft'])])
rule('body.theme-dark .goal-chip.warn,\nbody.theme-dark .wb-line-info:has(.wb-line-warn)', [
    ('background', D['warn_bg']), ('background-image', 'none'),
    ('color', D['warn']), ('border-inline-start-color', D['warn'])])
rule('body.theme-dark .wb-sum-warn', [
    ('background', D['warn_bg']), ('background-image', 'none'),
    ('color', D['warn']), ('border-color', D['warn_line'])])

# 11. stats
block('dark', '۱۱) آمار و شمارنده')
rule(join('dark', ['.stat .val', '.ds-cell .v', '.stat strong']), [('color', D['white'])])
rule(join('dark', ['.stat .lbl', '.ds-cell .l', '.stat span.lbl']), [('color', D['muted'])])
rule('body.theme-dark .dash-pill.hot', [
    ('background', 'rgba(255, 107, 107, 0.18)'), ('color', D['bad_soft'])])
rule('body.theme-dark .dash-pill.warm', [
    ('background', 'rgba(255, 209, 102, 0.18)'), ('color', D['warn'])])
rule('body.theme-dark .dash-pill.cool', [
    ('background', 'rgba(0, 230, 118, 0.16)'), ('color', D['ok_soft'])])

# 12. inline light backgrounds
block('dark', '۱۲) بنرهایی که رنگ روشن را با style مستقیم روی خود دارند')
for token, decls in [
    ('fffbeb', [('background', D['warn_bg']), ('border-color', D['warn_line']), ('color', D['warn'])]),
    ('fde68a', [('border-color', D['warn_line'])]),
    ('fef2f2', [('background', '#1a0808'), ('border-color', D['bad_line']), ('color', D['bad_soft'])]),
    ('f7eeee', [('background', '#101010')]),
    ('fbf6ea', [('background', '#121212'), ('color', D['text'])]),
    ('fdf3f4', [('background', '#141414'), ('border-color', D['bad_line']), ('color', D['text'])]),
    ('fef3c7', [('background', D['warn_bg']), ('color', D['warn'])]),
    ('fff7e0', [('background', D['warn_bg']), ('color', D['warn'])]),
]:
    rule('body.theme-dark [style*="%s"],\nbody.theme-dark [style*="%s"]' % (token, token.upper()), decls)
for token in ['7d2519', '8f1d2c', '70101f', '7c2d12', '5c1a10']:
    rule('body.theme-dark [style*="%s"],\nbody.theme-dark [style*="%s"]' % (token, token.upper()),
         [('color', D['gold_soft'])])

# 13. links / selection / scrollbars
block('dark', '۱۳) لینک، انتخاب متن، اسکرول‌بار')
rule('body.theme-dark a', [('color', D['gold_soft'])])
rule('body.theme-dark a:hover', [('color', D['white'])])
rule('body.theme-dark ::selection', [
    ('background', 'rgba(216, 178, 94, 0.35)'), ('color', D['white'])])
rule('body.theme-dark ::-webkit-scrollbar-track', [('background', D['c1'])])
rule('body.theme-dark ::-webkit-scrollbar-thumb', [
    ('background', 'rgba(216, 178, 94, 0.34)'), ('border-radius', '8px')])

# 14. footer / toast / modal / splash
block('dark', '۱۴) فوتر، توست، مودال، اسپلش')
rule('body.theme-dark .app-footer', [
    ('background', '#070707'), ('color', D['muted']),
    ('border-top', '1px solid #1f1f1f')])
rule('body.theme-dark .toast', [
    ('background', '#141414'), ('background-image', 'none'),
    ('color', D['gold_soft']), ('border', '1px solid rgba(216, 178, 94, 0.4)'),
    ('box-shadow', '0 8px 24px rgba(0, 0, 0, 0.8)')])
rule('body.theme-dark .modal,\nbody.theme-dark .sheet,\nbody.theme-dark .dialog,\n'
     'body.theme-dark #backupsModal > div', [
    ('background', '#0d0d0d'), ('color', D['text']), ('border', '1px solid ' + D['line'])])
rule('body.theme-dark .brand-splash', [
    ('background', 'radial-gradient(circle at 50% 38%, #1a1a1a 0%, #0a0a0a 55%, #000000 100%)')])
rule('body.theme-dark .brand-splash .bs-title', [('color', D['white'])])
rule('body.theme-dark .brand-splash .bs-sub', [('color', D['gold_soft'])])

# ---------------------------------------------------------------- light
w('\n/* ============================================================')
w('   همان پالت در تم روز: سفید + طلایی خوانا (#8a6410 = ۵.۴:۱ روی')
w('   سفید) + سبز/قرمز خوانا. بدون عنابی، بدون فسفری روشن.')
w('   ============================================================ */')
block('light', '۱۵) تم روز: سفید، متن سیاه، تأکید طلایی تیره')
rule('body:not(.theme-dark),\nbody:not(.theme-dark) .main', [
    ('background', '#f7f6f3'), ('background-image', 'none'), ('color', L['ink'])])
rule('body:not(.theme-dark) .header,\nbody:not(.theme-dark) header', [
    ('background-image', 'linear-gradient(168deg, #ffffff 0%, #f7f6f3 100%)'),
    ('background-color', L['white']),
    ('border-bottom', '1px solid ' + L['line']),
    ('box-shadow', '0 6px 20px rgba(0, 0, 0, 0.06)'),
    ('color', L['ink'])])
rule('body:not(.theme-dark) .header h1,\nbody:not(.theme-dark) .header-title h1', [
    ('color', L['ink'])])
rule('body:not(.theme-dark) .header p,\nbody:not(.theme-dark) .header-title p', [
    ('color', L['gold'])])
rule('body:not(.theme-dark) .card,\nbody:not(.theme-dark) .stat,\nbody:not(.theme-dark) .msg,\n'
     'body:not(.theme-dark) .panel,\nbody:not(.theme-dark) #cloudPanel', [
    ('background', L['white']), ('background-image', 'none'), ('color', L['ink']),
    ('border', '1px solid ' + L['line']),
    ('box-shadow', '0 2px 8px rgba(0, 0, 0, 0.05)')])
rule('body:not(.theme-dark) .card h3,\nbody:not(.theme-dark) .card > h2', [
    ('color', L['gold']), ('border-bottom-color', 'rgba(138, 100, 16, 0.30)')])
rule(join('light', ['.muted', '.card .muted', '.hint']), [('color', L['muted'])])
rule(join('light', ['th', '#invTable th']), [
    ('background-image', 'linear-gradient(180deg, #fdf3d9, #f7e8c2)'),
    ('background-color', L['gold_soft']), ('color', L['ink'])])
rule(join('light', ['input', 'select', 'textarea']), [
    ('background', L['white']), ('color', L['ink']), ('border', '1px solid ' + L['line'])])
rule(join('light', ['input:focus', 'select:focus', 'textarea:focus']), [
    ('border-color', L['gold']), ('box-shadow', '0 0 0 3px rgba(138, 100, 16, 0.20)')])
rule(join('light', ['.btn-primary', '.btn-gold', 'button.btn-primary']), [
    ('background-image', 'linear-gradient(135deg, #8a6410 0%, #6f4f0b 100%)'),
    ('background-color', L['gold']), ('color', L['white']),
    ('border', '1px solid ' + L['gold_dim']), ('text-shadow', 'none')])
rule(join('light', ['.btn-outline', 'button.btn-outline']), [
    ('background', L['white']), ('color', L['gold']),
    ('border', '1px solid ' + L['gold'])])
rule(join('light', ['.chip.active', 'button.chip.active', '.nav-btn.active',
                    '.nav-btn[aria-selected="true"]']), [
    ('background-image', 'linear-gradient(160deg, #f7e8c2, #e8d3a0)'),
    ('background-color', L['gold_soft']), ('color', L['ink'])])
rule(join('light', ['.bottom-nav', '.nav-bar', 'nav']), [
    ('background-color', L['white']), ('border-top', '1px solid ' + L['line'])])
rule(join('light', ['.nav-btn', '.bottom-nav .nav-btn']), [('color', L['muted'])])
rule('html body:not(.theme-dark) .btn-danger,\n'
     'html body:not(.theme-dark) button.btn-danger,\n'
     'html body:not(.theme-dark) .btn-danger:hover,\n'
     'html body:not(.theme-dark) button.btn-danger:hover', [
    ('background-image', 'none'), ('background-color', L['bad']), ('color', L['white']),
    ('border-color', '#8f1c16'),
    # gradient مهم نیست، اما قاعده‌ی legacy گرادیان قرمز روشن را با !important
    # ست می‌کند؛ آن را هم می‌بندیم تا فقط رنگ تیره بماند
    ('filter', 'none')])
rule(join('light', ['.status-strip.ok', '.net-banner.online-back']), [
    ('background', L['ok']), ('color', L['white'])])
rule(join('light', ['.status-strip.danger', '.net-banner.offline']), [
    ('background', L['bad']), ('color', L['white'])])
rule('body:not(.theme-dark) [style*="fffbeb"],\nbody:not(.theme-dark) [style*="FFFBEB"]', [
    ('background', L['warn_soft']), ('border-color', '#e0b64d'), ('color', L['warn'])])
rule('body:not(.theme-dark) [style*="f7eeee"],\nbody:not(.theme-dark) [style*="F7EEEE"]', [
    ('background', '#f3f3f3')])
rule('body:not(.theme-dark) a', [('color', L['gold'])])


block('dark', '۱۸) باقی‌مانده‌های گرم: سایه‌های عنابی و ته‌رنگ‌های قهوه‌ای')
rule('body.theme-dark [style*="7d2519"],\nbody.theme-dark [style*="7D2519"],\n'
     'body.theme-dark h2, body.theme-dark h1, body.theme-dark h3', [('color', D['gold_soft'])])
rule('body.theme-dark .btn, body.theme-dark .btn-primary, body.theme-dark .nav-btn,\n'
     'body.theme-dark .card, body.theme-dark .chip', [
    ('box-shadow', '0 2px 8px rgba(0, 0, 0, 0.55)')])
rule('body.theme-dark #whPanel > div[style*="fdf3f4"],\n'
     'body.theme-dark .drv-card.star', [('background', '#141414'), ('color', D['text'])])
rule('body.theme-dark .logo-area img', [('filter', 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9))')])

block('light', '۱۹) تم روز: حذف آخرین لهجه‌های عنابی')
rule('body:not(.theme-dark) h2[style*="7d2519"],\nbody:not(.theme-dark) h2, body:not(.theme-dark) h1', [
    ('color', L['gold'])])
rule('body:not(.theme-dark) .btn-primary,\nbody:not(.theme-dark) .btn-gold', [
    ('box-shadow', '0 4px 12px rgba(138, 100, 16, 0.24)')])
rule('body:not(.theme-dark) .card h3, body:not(.theme-dark) .btn, body:not(.theme-dark) .stat', [
    ('box-shadow', '0 2px 8px rgba(0, 0, 0, 0.06)')])
rule('body:not(.theme-dark) .btn-danger', [
    ('border-color', '#8f1c16'), ('color', L['white'])])

block('light', '۲۰) آیکون نوار پایین در تم روز: طلایی، نه عنابی')
rule('body:not(.theme-dark) .nav-ico, body:not(.theme-dark) .nav-btn .nav-ico', [
    ('background-image', 'linear-gradient(145deg, rgba(138, 100, 16, 0.30), rgba(138, 100, 16, 0.10))'),
    ('color', L['gold'])])

block('light', '۲۱) جوهرهای تم روز: همه بالای ۴.۵:۱ روی سفید و کرم')
rule('body:not(.theme-dark)', [
    ('--text', '#111111'), ('--text-2', '#333333'),
    ('--muted', '#5a5a5a'), ('--border', '#d9d9d9'),
    ('--card', '#ffffff'), ('--bg', '#f7f6f3'),
    ('--brand-ink', '#8a6410'), ('--gold-ink', '#8a6410'),
    ('--ok-ink', '#0a7d3f'), ('--danger-ink', '#b3261e'), ('--warn-ink', '#8a5a00'),
])

block('dark', '۲۲) عناصر پرت که رنگ روشن تحمیلی داشتند')
rule('body.theme-dark #cloudStatus', [
    ('color', '#e9edf2'), ('background', 'transparent')])
rule('body.theme-dark #autoBackupStatus,\nbody.theme-dark #viewerUpdated,\n'
     'body.theme-dark [style*="color:#5a5a5a"],\nbody.theme-dark [style*="color: #5a5a5a"]', [
    ('color', D['muted'])])


block('light', '۲۳) دکمه‌های ابری در تم روز روی زمینه‌ی سفید')
rule('body:not(.theme-dark) #cloudLoginBtn,\nbody:not(.theme-dark) #cloudPullBtn,\n'
     'body:not(.theme-dark) #cloudLoginBtn:hover,\nbody:not(.theme-dark) #cloudPullBtn:hover', [
    ('background', L['gold']), ('background-image', 'none'), ('color', L['white'])])
rule('body:not(.theme-dark) #cloudStatus', [('color', L['muted'])])

block('dark', '۲۴) عناصر پرت: نوار پایین، دکمه‌ی ابری، متن‌های ریز')
rule('body.theme-dark .nav-btn:not(.active) .nav-lbl,\n'
     'body.theme-dark .nav-btn:not(.active) .nav-ico,\n'
     'body.theme-dark .bottom-nav .nav-btn:not(.active)', [('color', D['muted'])])

rule('body.theme-dark #cloudPanel button,\nbody.theme-dark #cloudPanel button:hover,\n'
     'body.theme-dark #cloudLogoutBtn', [
    ('background', '#141414'), ('background-image', 'none'),
    ('color', D['text']), ('border', '1px solid ' + D['line'])])
rule('body.theme-dark #cloudLogoutBtn:hover', [('color', D['white'])])

sys.stdout.write('\n'.join(out) + '\n')
