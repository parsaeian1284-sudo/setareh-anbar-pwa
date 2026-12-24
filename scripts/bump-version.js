#!/usr/bin/env node
/* ============================================================
   bump-version.js — همگام‌سازی رشتهٔ نسخه در همه‌ی فایل‌های نسخه‌دار

   اجرا:  npm run bump -- <x.y.z>     (یا node scripts/bump-version.js <x.y.z> [root])
   نسخهٔ فعلی از package.json خوانده می‌شود و در فهرست FILES با
   نسخهٔ تازه جایگزین می‌شود. فایل‌های تاریخی (مثل RELEASE-*.md)
   عمداً در فهرست نیستند.

   چرا: نسخه پیش از این در ۹ فایل با دست جابه‌جا می‌شد و جاافتادن
   یکی از آن‌ها (مثلاً نام کش در sw.js یا ?v= در index.html) باعث
   کش کهنه و ناسازگاری نسخه‌ها می‌شد.
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const FILES = [
  'app.js',
  'addons.js',
  'design.css',
  'index.html',
  'manifest.json',
  'package.json',
  'package-lock.json',
  'README.md',
  'sw.js'
];
const VERSION_RE = /^\d+\.\d+\.\d+$/;

function main() {
  const next = process.argv[2] || '';
  const root = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, '..');
  if (!VERSION_RE.test(next)) {
    console.error('روش مصرف: node scripts/bump-version.js <x.y.z> [root]');
    process.exit(2);
  }
  const pkgPath = path.join(root, 'package.json');
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  } catch (e) {
    console.error('خواندن package.json ناموفق: ' + e.message);
    process.exit(1);
  }
  const current = String(pkg.version || '');
  if (!VERSION_RE.test(current)) {
    console.error('نسخهٔ فعلی در package.json معتبر نیست: ' + current);
    process.exit(2);
  }
  if (current === next) {
    console.log('نسخه همین حالا ' + current + ' است؛ تغییری انجام نشد.');
    return;
  }
  let total = 0;
  for (const file of FILES) {
    const filePath = path.join(root, file);
    if (!fs.existsSync(filePath)) {
      console.error('فایل نسخه‌دار پیدا نشد: ' + file);
      process.exit(1);
    }
    const text = fs.readFileSync(filePath, 'utf8');
    const count = text.split(current).length - 1;
    if (count > 0) fs.writeFileSync(filePath, text.split(current).join(next));
    total += count;
    console.log(file + ': ' + count);
  }
  console.log('نسخه ' + current + ' → ' + next + ' در ' + total + ' نقطه به‌روز شد.');
  console.log('یادآوری: تاریخ کنار نسخه در app.js و نام فایل RELEASE را دستی همگام کن.');
}

if (require.main === module) main();

module.exports = { FILES, VERSION_RE };
