const test = require('node:test');
const assert = require('node:assert');
const Wh = require('../lib/wh-map-core.js');

test('کد جایگاه معتبر خوانده و نامعتبر رد می‌شود', () => {
  assert.deepStrictEqual(Wh.parseCode('BR10'), { code: 'BR10', row: 'BR', part: 10, v0: 7, v1: 10 });
  assert.strictEqual(Wh.parseCode('a3').code, 'A3');
  assert.strictEqual(Wh.parseCode('Z9'), null);
  assert.strictEqual(Wh.parseCode('A11'), null);
});

test('برند غالب بر اساس متراژ همان جایگاه انتخاب می‌شود', () => {
  const d = Wh.dominantBrand([
    { brand: 'ستاره', m2: 40 }, { brand: 'حافظ', m2: 120 }, { brand: 'ستاره', m2: 30 }
  ]);
  assert.strictEqual(d.brand, 'حافظ');
  assert.strictEqual(d.m2, 120);
  assert.ok(Math.abs(d.share - 120 / 190) < 1e-9);
  assert.strictEqual(Wh.dominantBrand([]).brand, '');
  assert.strictEqual(Wh.dominantBrand([{ brand: '', m2: 5 }]).brand, 'سایر');
});

test('رنگ برندهای شناخته‌شده ثابت و برند ناشناخته پایدار است', () => {
  assert.strictEqual(Wh.brandColor('ستاره').side, 'var(--brand-setareh-dark)');
  assert.strictEqual(Wh.brandColor('حافظ').side, 'var(--brand-hafez-dark)');
  assert.deepStrictEqual(Wh.brandColor('برند تازه'), Wh.brandColor('برند تازه'));
  assert.strictEqual(Wh.brandColor('').top, 'var(--surface-2)');
});

test('بلندی پشته با متراژ بیشتر می‌شود و جایگاه خالی تخت است', () => {
  assert.strictEqual(Wh.stackLayers(0), 0);
  assert.strictEqual(Wh.stackHeight(0), 0);
  const heights = [10, 60, 180, 400, 700, 1500].map((m2) => Wh.stackHeight(m2));
  for (let i = 1; i < heights.length; i++) assert.ok(heights[i] > heights[i - 1]);
  assert.strictEqual(Wh.fullness(0), 0);
  assert.strictEqual(Wh.fullness(5000), 1);
});

test('پیشنهاد جای خالی خالی‌ترین و نزدیک‌ترین به ورودی را اول می‌آورد', () => {
  const cells = [
    { code: 'A1', m2: 300, count: 4 }, { code: 'BR7', m2: 0, count: 0 },
    { code: 'D2', m2: 0, count: 0 }, { code: 'CL3', m2: 20, count: 1 },
    { code: 'بد', m2: 0, count: 0 }
  ];
  const out = Wh.suggestCells(cells, 3);
  assert.deepStrictEqual(out.map((c) => c.code), ['D2', 'BR7', 'CL3']);
  assert.strictEqual(out[0].empty, true);
});

test('مسیر هر ردیف از نزدیک‌ترین راهرو می‌گذرد و به مرکز جایگاه می‌رسد', () => {
  const a = Wh.routeFor('A1');
  assert.strictEqual(a.aisle, 0);
  assert.deepStrictEqual(a.points[0], { u: 0, v: 5 });
  const br = Wh.routeFor('BR7');
  assert.strictEqual(br.aisleName, 'اول');
  assert.strictEqual(br.meters, 46);
  assert.deepStrictEqual(br.points[2], { u: 45.5, v: 8.5 });
  assert.match(br.text, /راهروی اول/);
  assert.match(br.text, /BR7/);
  assert.strictEqual(Wh.routeFor('BL2').aisle, 1);
  assert.strictEqual(Wh.routeFor('CR2').aisle, 1);
  assert.strictEqual(Wh.routeFor('CL2').aisle, 2);
  assert.strictEqual(Wh.routeFor('D10').aisle, 2);
  assert.strictEqual(Wh.routeFor('نامعتبر'), null);
});
