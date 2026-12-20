const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const source = fs.readFileSync(path.join(__dirname, '..', 'orbit.js'), 'utf8');
const wait = () => new Promise(resolve => setTimeout(resolve, 10));

test('منظومه: نه مسیر، جستجو، درباره ما و تنظیمات حرکت و تم', async () => {
  const dom = new JSDOM('<!doctype html><body class="theme-dark"><nav class="nh"></nav><footer><div id="appVersionLabel">نسخه</div><button class="footer-about" aria-label="درباره ما">ⓘ</button></footer><button id="homeSearchBtn"></button><nav id="appNav"><button class="nav-about"></button></nav></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
  const w = dom.window, routes = [];
  let search = 0, about = 0;
  w.matchMedia = () => ({ matches: true });
  let frame;
  w.requestAnimationFrame = callback => { frame = callback; return 1; };
  Object.defineProperty(w.document, 'hidden', { value: false, configurable: true });
  w.switchTab = tab => routes.push(tab);
  w.toggleTheme = () => w.document.body.classList.toggle('theme-dark');
  w.document.getElementById('homeSearchBtn').onclick = () => search++;
  w.document.querySelector('.nav-about').onclick = () => about++;
  w.eval(source);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  const cards = [...w.document.querySelectorAll('.planet-card')];
  assert.equal(cards.length, 8);
  assert.deepEqual(cards.map(card => card.dataset.route), ['newwaybill', 'loading', 'incoming', 'more', 'stock', 'waybills', 'daily', 'settings']);
  const groups = [...w.document.querySelectorAll('.planet-system')];
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map(group => [...group.querySelectorAll('.planet-label')].map(label => label.textContent)), [
    ['حواله خروجی', 'بارگیری', 'حواله ورودی', 'بیشتر'],
    ['موجودی', 'حواله‌های ثبت‌شده', 'گزارش روزانه', 'تنظیمات']
  ]);
  assert.equal(w.document.querySelectorAll('.planet-primary').length, 2);
  assert.equal(w.document.querySelectorAll('.planet-important').length, 2);
  assert.ok(w.document.querySelector('.planet-watermark'));

  assert.ok(cards.every(card => card.style.left && card.style.top), 'موقعیت کارت‌ها پیش از layout هم تنظیم می‌شود');
  for (const [i, expected] of [[0, 'newwaybill'], [1, 'loading'], [2, 'incoming'], [3, 'more'], [5, 'waybills'], [6, 'daily'], [7, 'settings']]) {
    cards[i].click(); await wait(); assert.equal(routes.at(-1), expected);
  }
  cards[4].click(); await wait(); assert.equal(search, 1);
  w.document.querySelector('.footer-about').click(); assert.equal(about, 1);
  const motion = w.document.querySelector('.planet-motion');
  assert.equal(motion.getAttribute('aria-pressed'), 'true');
  motion.click(); assert.equal(w.localStorage.getItem('setarehOrbitPaused'), '0');
  const before = [cards[1].style.left, cards[1].style.top];
  frame(100); frame(150); frame(200);
  assert.notDeepEqual([cards[1].style.left, cards[1].style.top], before, 'کارت دور مرکز حرکت می‌کند');
  const stopped = [cards[1].style.left, cards[1].style.top];
  w.document.querySelector('.planet-systems').dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  frame(250); assert.deepEqual([cards[1].style.left, cards[1].style.top], stopped);
  w.document.querySelector('.planet-systems').dispatchEvent(new w.Event('pointercancel', { bubbles: true }));
  motion.click(); assert.equal(w.localStorage.getItem('setarehOrbitPaused'), '1');
  w.document.querySelector('.planet-theme').click();
  assert.equal(w.document.body.classList.contains('theme-dark'), false);
  await wait();
  dom.window.close();
});

test('رنگ‌های نئونی خوانا و مختص تم شب هستند', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'orbit.css'), 'utf8');
  const colors = ['dcff43', '41d9ff', '39f3a5', 'ff8573', 'f4f7f7'];
  function luminance(hex) {
    const channels = hex.match(/../g).map(c => parseInt(c, 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  const background = luminance('080c0b');
  for (const color of colors) {
    assert.ok(css.includes('#' + color));
    assert.ok((luminance(color) + 0.05) / (background + 0.05) >= 4.5, color);
  }
  assert.match(css, /body\.theme-dark #planetHome \.planet-card\[data-route="daily"\]/);
});
