/* صفحه ورودی منظومه‌ای: ناوبری برنامه و داده‌ها بدون تغییر باقی می‌مانند. */
(function () {
  'use strict';
  function initOrbit() {
    const nav = document.querySelector('nav.nh');
    if (!nav || document.getElementById('planetHome')) return;
    const entries = [
      ['حواله خروجی', '＋', 'newwaybill'], ['بارگیری', '⇧', 'loading'],
      ['حواله ورودی', '⇣', 'incoming'], ['بیشتر', '⋯', 'more'],
      ['موجودی', '▦', 'stock'], ['حواله‌های ثبت‌شده', '☷', 'waybills'],
      ['گزارش روزانه', '▥', 'daily'], ['تنظیمات', '⚙', 'settings']
    ];
    const home = document.createElement('section');
    home.id = 'planetHome';
    home.setAttribute('aria-label', 'منوی اصلی انبار ستاره');
    home.innerHTML = '<div class="planet-heading"><span>انبار ستاره یزد</span><small>به فضای کاری خود خوش آمدید</small></div>' +
      '<div class="planet-systems"><img class="planet-watermark" src="./brand-mfs.png" alt="" aria-hidden="true"></div>' +
      '<p class="planet-hint">برای ورود، بخش مورد نظر را لمس کنید</p>' +
      '<div class="planet-tools"><button type="button" class="planet-theme" aria-label="تغییر حالت روز و شب"></button>' +
      '<button type="button" class="planet-motion" aria-pressed="false">توقف حرکت</button></div>';
    nav.appendChild(home);
    const systems = home.querySelector('.planet-systems');
    const groups = [0, 1].map(function () {
      const group = document.createElement('div');
      group.className = 'planet-system';
      group.innerHTML = '<div class="planet-path" aria-hidden="true"></div>';
      systems.appendChild(group);
      return group;
    });
    let angle = -Math.PI / 2, last = 0, paused = false, interacting = false, busy = false;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    const saved = localStorage.getItem('setarehOrbitPaused');
    paused = saved === '1' || (saved === null && !!(reduced && reduced.matches));
    const buttons = entries.map(function (entry, index) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'planet-card' + (index % 4 === 0 ? ' planet-primary' : '') + (index === 5 || index === 6 ? ' planet-important' : ''); b.setAttribute('aria-label', entry[0]); b.dataset.route = entry[2];
      const ico = document.createElement('span'); ico.className = 'planet-icon'; ico.textContent = entry[1];
      const label = document.createElement('span'); label.className = 'planet-label'; label.textContent = entry[0];
      b.append(ico, label); groups[Math.floor(index / 4)].appendChild(b);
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
      // Three evenly spaced satellites travel on a circular path around each fixed centre.
      buttons.forEach(function (b, i) {
        const slot = i % 4;
        const a = angle + (slot - 1) * Math.PI * 2 / 3;
        b.style.left = (slot === 0 ? 50 : 50 + Math.cos(a) * 35) + '%';
        b.style.top = (slot === 0 ? 50 : 50 + Math.sin(a) * 35) + '%';
      });
    }

    function tick(time) {
      if (!paused && !interacting && !busy && !document.hidden && !document.body.classList.contains('not-home') && !document.body.classList.contains('inv-open')) {
        if (last) angle += Math.min(time - last, 50) * 0.00011;
        position();
      }
      last = time; window.requestAnimationFrame(tick);
    }
    const motion = home.querySelector('.planet-motion');
    function paintMotion() { motion.textContent = paused ? 'شروع حرکت' : 'توقف حرکت'; motion.setAttribute('aria-pressed', String(paused)); }
    motion.addEventListener('click', function () { paused = !paused; localStorage.setItem('setarehOrbitPaused', paused ? '1' : '0'); paintMotion(); });
    systems.addEventListener('pointerdown', function () { interacting = true; });
    systems.addEventListener('pointercancel', function () { interacting = false; });
    systems.addEventListener('pointerenter', function () { interacting = true; });
    systems.addEventListener('pointerleave', function () { interacting = false; });
    systems.addEventListener('focusin', function () { interacting = true; });
    systems.addEventListener('focusout', function (e) { if (!systems.contains(e.relatedTarget)) interacting = false; });
    systems.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') interacting = false; });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('.footer-about')) return;
      const about = document.querySelector('#appNav .nav-about');
      if (about) about.click();
    });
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
