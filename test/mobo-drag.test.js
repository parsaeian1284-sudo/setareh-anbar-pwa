const test = require('node:test');
const assert = require('node:assert');
const Drag = require('../lib/mobo-drag.js');

const size = { width: 130, height: 52 };
const viewport = { width: 390, height: 844 };

test('دکمه MOBO همیشه داخل صفحه و بالای ناوبری می‌ماند', () => {
  assert.deepStrictEqual(
    Drag.clampPosition({ x: -50, y: -20 }, size, viewport),
    { x: 12, y: 12 }
  );
  const bottomRight = Drag.clampPosition({ x: 999, y: 999 }, size, viewport);
  assert.strictEqual(bottomRight.x, 390 - 130 - 12);
  assert.strictEqual(bottomRight.y, 844 - 52 - Drag.BOTTOM_RESERVE);
});

test('پس از رها کردن، دکمه به لبه نزدیک‌تر می‌چسبد', () => {
  assert.strictEqual(Drag.snapToEdge({ x: 60, y: 300 }, size, viewport).x, 12);
  assert.strictEqual(
    Drag.snapToEdge({ x: 220, y: 300 }, size, viewport).x,
    390 - 130 - 12
  );
});

test('ضربه کوتاه با کشیدن اشتباه گرفته نمی‌شود', () => {
  assert.strictEqual(Drag.isDrag(3, 4), false);
  assert.strictEqual(Drag.isDrag(9, 0), true);
  assert.strictEqual(Drag.isDrag(0, -20), true);
});

test('جای پیش‌فرض بالای نوار به‌روزرسانی است و آن را نمی‌پوشاند', () => {
  const pos = Drag.defaultPosition(size, viewport);
  assert.strictEqual(pos.x, 12);
  /* نوار به‌روزرسانی از bottom:78 شروع می‌شود؛ کف دکمه باید بالای آن باشد */
  assert.ok(pos.y + size.height <= 844 - 78 - 40);
});

test('پنل نسبت به جای دکمه باز می‌شود و از صفحه بیرون نمی‌زند', () => {
  const panel = { width: 430, height: 650 };
  const fromBottom = Drag.panelPlacement({ x: 12, y: 640 }, size, panel, viewport);
  assert.strictEqual(fromBottom.placement, 'above');
  assert.ok(fromBottom.left >= 12);
  assert.ok(fromBottom.left + fromBottom.width <= 390 - 12);
  assert.ok(fromBottom.top >= 12);

  const fromTopRight = Drag.panelPlacement({ x: 248, y: 40 }, size, panel, viewport);
  assert.strictEqual(fromTopRight.placement, 'below');
  assert.strictEqual(fromTopRight.top, 40 + 52 + 10);
  assert.ok(fromTopRight.left + fromTopRight.width <= 390 - 12);
});
