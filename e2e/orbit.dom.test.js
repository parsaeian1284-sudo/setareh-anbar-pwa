const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const source = fs.readFileSync(path.join(__dirname, '..', 'orbit.js'), 'utf8');
const wait = () => new Promise(resolve => setTimeout(resolve, 10));

test('منظومه: نه مسیر، جستجو، درباره ما و تنظیمات حرکت و تم', async () => {
  const dom = new JSDOM('<!doctype html><body class="theme-dark"><nav class="nh"></nav><button id="homeSearchBtn"></button><nav id="appNav"><button class="nav-about"></button></nav></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
  const w = dom.window, routes = [];
  let search = 0, about = 0;
  w.matchMedia = () => ({ matches: true });
  w.requestAnimationFrame = () => 0;
  w.switchTab = tab => routes.push(tab);
  w.toggleTheme = () => w.document.body.classList.toggle('theme-dark');
  w.document.getElementById('homeSearchBtn').onclick = () => search++;
  w.document.querySelector('.nav-about').onclick = () => about++;
  w.eval(source);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  const cards = [...w.document.querySelectorAll('.planet-card')];
  assert.equal(cards.length, 9);
  const groups = [...w.document.querySelectorAll('.planet-system')];
  assert.equal(groups.length, 3);
  assert.deepEqual(groups.map(group => [...group.querySelectorAll('.planet-label')].map(label => label.textContent)), [
    ['حواله خروجی', 'بارگیری', 'حواله ورودی'],
    ['موجودی', 'حواله‌های ثبت‌شده', 'گزارش روزانه'],
    ['تنظیمات', 'درباره ما', 'بیشتر']
  ]);
  assert.equal(w.document.querySelectorAll('.planet-primary').length, 3);
  assert.equal(w.document.querySelectorAll('.planet-important').length, 2);
  assert.ok(w.document.querySelector('.planet-watermark'));

  assert.ok(cards.every(card => card.style.left && card.style.top), 'موقعیت کارت‌ها پیش از layout هم تنظیم می‌شود');
  for (const [i, expected] of [[0, 'newwaybill'], [1, 'loading'], [2, 'incoming'], [4, 'waybills'], [5, 'daily'], [6, 'settings'], [8, 'more']]) {
    cards[i].click(); await wait(); assert.equal(routes.at(-1), expected);
  }
  cards[3].click(); await wait(); assert.equal(search, 1);
  cards[7].click(); await wait(); assert.equal(about, 1);
  const motion = w.document.querySelector('.planet-motion');
  assert.equal(motion.getAttribute('aria-pressed'), 'true');
  motion.click(); assert.equal(w.localStorage.getItem('setarehOrbitPaused'), '0');
  motion.click(); assert.equal(w.localStorage.getItem('setarehOrbitPaused'), '1');
  w.document.querySelector('.planet-theme').click();
  assert.equal(w.document.body.classList.contains('theme-dark'), false);
  await wait();
  dom.window.close();
});
