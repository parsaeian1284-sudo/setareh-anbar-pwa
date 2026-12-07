/* ============================================================
   تست ایستا روی migrationهای Supabase
   هدف: همان کلاس خطایی که در ممیزیِ ۲۰۲۶-۱۲-۰۷ روی جدول
   `app_releases` پیدا شد (TRUNCATE باز برای anon/authenticated) دیگر
   بی‌صدا برنگردد — به‌خصوص اگر روزی جدول تازه‌ای اضافه شود.

   این تست به دیتابیس وصل نمی‌شود؛ فقط فایل‌های SQL مخزن را می‌خواند.
   بررسی زنده در docs/RLS-AUDIT.md ثبت شده است.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const MIGRATIONS = path.join(__dirname, '..', 'supabase', 'migrations');

function readAll() {
  return fs.readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => ({ file: f, sql: fs.readFileSync(path.join(MIGRATIONS, f), 'utf8') }));
}

// SQL را به «دستورها» می‌شکنیم و کامنت‌ها را دور می‌ریزیم.
// این کار لازم است چون متن توضیحی migration عمداً از TRUNCATE حرف می‌زند
// و نباید با دستور واقعی اشتباه گرفته شود.
function statements(sql) {
  const noComments = sql
    .split('\n')
    .map((line) => {
      const i = line.indexOf('--');
      return i === -1 ? line : line.slice(0, i);
    })
    .join('\n');
  return noComments
    .split(';')
    .map((s) => s.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter(Boolean);
}

// فهرست جدول‌هایی که در migrationها ساخته می‌شوند
function createdTables() {
  const names = [];
  readAll().forEach(({ sql }) => {
    const rx = /create table if not exists public\.([a-z0-9_]+)/gi;
    let m;
    while ((m = rx.exec(sql))) names.push(m[1]);
  });
  return [...new Set(names)];
}

const DANGEROUS = ['truncate', 'references', 'trigger'];

test('هر جدولِ ساخته‌شده در migrationها یک revoke برای TRUNCATE/REFERENCES/TRIGGER دارد', () => {
  const tables = createdTables();
  assert.ok(tables.length >= 5, 'جدول‌های migration پیدا نشدند: ' + tables.join(','));
  const all = readAll().flatMap(({ sql }) => statements(sql));
  tables.forEach((t) => {
    const covered = all.some((s) => {
      if (!/^revoke /.test(s)) return false;
      if (s.indexOf('public.' + t) === -1) return false;
      return DANGEROUS.every((p) => s.indexOf(p) !== -1);
    });
    assert.ok(covered, 'جدول «' + t + '» هیچ revoke truncate/references/trigger ندارد');
  });
});

test('هیچ grant برای TRUNCATE/REFERENCES/TRIGGER به anon یا authenticated داده نشده', () => {
  readAll().forEach(({ file, sql }) => {
    statements(sql).forEach((s) => {
      if (!/^grant /.test(s)) return;
      if (!/to .*(anon|authenticated|public)/.test(s)) return;
      DANGEROUS.forEach((p) => {
        assert.strictEqual(s.indexOf(p), -1,
          'در ' + file + ' امتیاز خطرناک «' + p + '» به نقش API داده شده: ' + s);
      });
    });
  });
});

test('app_releases صریحاً از anon و authenticated گرفته شده است', () => {
  const all = readAll().flatMap(({ sql }) => statements(sql));
  const hit = all.find((s) => /^revoke /.test(s) && s.indexOf('public.app_releases') !== -1);
  assert.ok(hit, 'revoke روی app_releases نیست');
  assert.ok(/from anon, authenticated/.test(hit), 'باید از هر دو نقش گرفته شود: ' + hit);
  DANGEROUS.forEach((p) => assert.ok(hit.indexOf(p) !== -1, p + ' در revoke نیست: ' + hit));
});

test('TRUNCATE هرگز به «public» یا anon واگذار نمی‌شود (حتی سهواً در revoke all)', () => {
  // revoke all on ... from anon  → مجاز است (دسترسی را می‌گیرد، نمی‌دهد)
  readAll().forEach(({ file, sql }) => {
    statements(sql).forEach((s) => {
      if (!/^grant all /.test(s)) return;
      assert.strictEqual(/to .*(anon|authenticated|public)/.test(s), false,
        'grant all به نقش API در ' + file + ': ' + s);
    });
  });
});
