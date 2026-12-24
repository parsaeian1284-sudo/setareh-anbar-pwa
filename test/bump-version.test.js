/* ============================================================
   تست scripts/bump-version.js — همگام‌سازی نسخه در ۹ فایل نسخه‌دار
   اجرا: node --test test/bump-version.test.js
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'bump-version.js');
const { FILES } = require(SCRIPT);

function makeRoot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bump-version-'));
  for (const f of FILES) fs.writeFileSync(path.join(dir, f), '');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.2.3' }, null, 2));
  fs.writeFileSync(path.join(dir, 'app.js'), "const APP_VERSION = '1.2.3';\n// v1.2.3\n");
  fs.writeFileSync(path.join(dir, 'index.html'), '<script src="./app.js?v=1.2.3"></script>');
  fs.writeFileSync(path.join(dir, 'sw.js'), "const CACHE = 'setareh-anbar-v1.2.3';");
  return dir;
}

function run(args) {
  return spawnSync(process.execPath, [SCRIPT].concat(args), { encoding: 'utf8' });
}

test('bump-version: نسخه در همه فایل‌های نسخه‌دار جایگزین می‌شود', (t) => {
  const dir = makeRoot();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const res = run(['9.9.9', dir]);
  assert.strictEqual(res.status, 0, res.stderr || res.stdout);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version, '9.9.9');
  assert.ok(fs.readFileSync(path.join(dir, 'app.js'), 'utf8').indexOf("'9.9.9'") !== -1);
  assert.ok(fs.readFileSync(path.join(dir, 'index.html'), 'utf8').indexOf('?v=9.9.9') !== -1);
  assert.ok(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').indexOf('v9.9.9') !== -1);
  assert.ok(fs.readFileSync(path.join(dir, 'app.js'), 'utf8').indexOf('1.2.3') === -1, 'رشته کهنه نباید بماند');
});

test('bump-version: نسخه نامعتبر رد می‌شود و فایل‌ها دست‌نخورده می‌مانند', (t) => {
  const dir = makeRoot();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const res = run(['abc', dir]);
  assert.strictEqual(res.status, 2);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version, '1.2.3');
});

test('bump-version: نسخه یکسان بی‌تغییر می‌ماند', (t) => {
  const dir = makeRoot();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const before = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
  const res = run(['1.2.3', dir]);
  assert.strictEqual(res.status, 0, res.stderr || res.stdout);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), before);
});
