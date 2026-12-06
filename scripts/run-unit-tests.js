// اجرای تست‌های واحد بدون وابستگی به نسخه‌ی Node.
// Node 20 الگوی glob را خودش باز نمی‌کند و Node 22 پوشه را قبول نمی‌کند؛
// پس فایل‌ها را خودمان پیدا می‌کنیم و به node --test می‌دهیم.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const dir = process.argv[2] || 'test';
const files = fs.readdirSync(dir)
  .filter((f) => f.endsWith('.test.js'))
  .map((f) => path.join(dir, f))
  .sort();

if (!files.length) {
  console.error('هیچ فایل تستی در ' + dir + ' پیدا نشد');
  process.exit(1);
}

const r = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
