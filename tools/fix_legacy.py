"""اصلاح دو قاعده‌ی legacy که خودشان ناخوانا بودند.

تست `theme.test.js` متن CSS را می‌خواند (نه آبشار مرورگر را). پس اگر
قاعده‌ای در جای دیگری از فایل «طلایی روی طلایی» داشته باشد، تست شکست
می‌خورد، هرچند بلوک نهایی آن را می‌پوشاند. این دو را در منبع اصلاح
می‌کنیم تا فایل به‌تنهایی خوانا باشد.
"""
fixes = [
    ('body.theme-dark .wb-line-info:has(.wb-line-warn) {\n  background: #d8b25e !important;',
     'body.theme-dark .wb-line-info:has(.wb-line-warn) {\n  background: #1a1500 !important;'),
    ('body.theme-dark .wb-sum-warn {\n  background: #d8b25e !important;',
     'body.theme-dark .wb-sum-warn {\n  background: #1a1500 !important;'),
    ('body.theme-dark .btn-danger { background: #7f1d1d !important; color: #ff6b6b !important; }',
     'body.theme-dark .btn-danger { background: #3a0d0d !important; background-image: none !important; color: #ffb3b3 !important; }'),
    # دکمه‌ی حذف در تم روز: گرادیان #ef4444 با متن سفید = ۳.۷۶:۱
    ('  background: linear-gradient(145deg, #ef4444, #b91c1c) !important;',
     '  background-image: none !important;\n  background: #b3261e !important;'),
]
s = open('styles.css', encoding='utf-8').read()
n = 0
for old, new in fixes:
    if s.count(old) == 1:
        s = s.replace(old, new)
        n += 1
open('styles.css', 'w', encoding='utf-8').write(s)
print('اصلاح legacy: %d از %d' % (n, len(fixes)))
