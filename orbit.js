/* صفحه ورودی منظومه‌ای: ناوبری برنامه و داده‌ها بدون تغییر باقی می‌مانند. */
(function () {
  'use strict';
  function initOrbit() {
    const nav = document.querySelector('nav.nh');
    if (!nav || document.getElementById('planetHome')) return;
    const entries = [
      ['حواله خروجی', '＋', 'newwaybill'], ['بارگیری', '⇧', 'loading'],
      ['حواله ورودی', '⇣', 'incoming'], ['موجودی', '▦', 'stock'],
      ['حواله‌ها', '☷', 'waybills'], ['گزارش روزانه', '▥', 'daily'],
      ['تنظیمات', '⚙', 'settings'], ['درباره ما', 'ⓘ', 'about'], ['بیشتر', '⋯', 'more']
    ];
    const home = document.createElement('section');
    home.id = 'planetHome';
    home.setAttribute('aria-label', 'منوی اصلی انبار ستاره');
    home.innerHTML = '<div class="planet-heading"><span>انبار ستاره یزد</span><small>به فضای کاری خود خوش آمدید</small></div>' +
      '<div class="planet-system"><div class="planet-path" aria-hidden="true"></div>' +
      '<div class="planet-sun"><img src="./brand-mfs.png" alt="لوگوی MFS"></div></div>' +
      '<p class="planet-hint">برای ورود، بخش مورد نظر را لمس کنید</p>' +
      '<div class="planet-tools"><button type="button" class="planet-theme" aria-label="تغییر حالت روز و شب"></button>' +
      '<button type="button" class="planet-motion" aria-pressed="false">توقف حرکت</button></div>';
    nav.appendChild(home);
    const system = home.querySelector('.planet-system');
    let angle = -Math.PI / 2, last = 0, paused = false, interacting = false, busy = false;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    const saved = localStorage.getItem('setarehOrbitPaused');
    paused = saved === '1' || (saved === null && !!(reduced && reduced.matches));
    const buttons = entries.map(function (entry) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'planet-card'; b.setAttribute('aria-label', entry[0]);
      const ico = document.createElement('span'); ico.className = 'planet-icon'; ico.textContent = entry[1];
      const label = document.createElement('span'); label.className = 'planet-label'; label.textContent = entry[0];
      b.append(ico, label); system.appendChild(b);
      b.addEventListener('click', function () {
        if (busy) return;
        busy = true; b.classList.add('planet-selected');
        window.setTimeout(function () {
          if (entry[2] === 'stock') {
            const search = document.getElementById('homeSearchBtn'); if (search) search.click();
          } else if (entry[2] === 'about') {
            const about = document.querySelector('#appNav .nav-about'); if (about) about.click();
          } else if (typeof window.switchTab === 'function') {
            window.switchTab(entry[2]);
          }
          b.classList.remove('planet-selected'); busy = false;
        }, (paused || (reduced && reduced.matches)) ? 0 : 350);
      });
      return b;
    });
    function position() {
      // Percent-based placement also works before layout or with reduced motion.
      const radius = 40;
      buttons.forEach(function (b, i) {
        const a = angle + i * Math.PI * 2 / entries.length;
        b.style.left = (50 + Math.cos(a) * radius) + '%';
        b.style.top = (50 + Math.sin(a) * radius) + '%';
      });
    }
    function tick(time) {
      if (!paused && !interacting && !busy && !document.hidden && !document.body.classList.contains('not-home') && !document.body.classList.contains('inv-open')) {
        if (last) angle += Math.min(time - last, 50) * 0.00009;
        position();
      }
      last = time; window.requestAnimationFrame(tick);
    }
    const motion = home.querySelector('.planet-motion');
    function paintMotion() { motion.textContent = paused ? 'شروع حرکت' : 'توقف حرکت'; motion.setAttribute('aria-pressed', String(paused)); }
    motion.addEventListener('click', function () { paused = !paused; localStorage.setItem('setarehOrbitPaused', paused ? '1' : '0'); paintMotion(); });
    system.addEventListener('pointerenter', function () { interacting = true; });
    system.addEventListener('pointerleave', function () { interacting = false; });
    system.addEventListener('focusin', function () { interacting = true; });
    system.addEventListener('focusout', function (e) { if (!system.contains(e.relatedTarget)) interacting = false; });
    system.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') interacting = false; });
    const theme = home.querySelector('.planet-theme');
    function paintTheme() {
      const dark = document.body.classList.contains('theme-dark');
      theme.textContent = dark ? '☀ حالت روز' : '☾ حالت شب';
    }
    theme.addEventListener('click', function () { if (typeof window.toggleTheme === 'function') window.toggleTheme(); paintTheme(); });
    new MutationObserver(paintTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', position);
    paintTheme(); paintMotion(); position(); window.requestAnimationFrame(tick);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initOrbit, { once: true });
  else initOrbit();
})();
