/* « Shop per brand » : bandes de cartes de marques de l'accueil ordinateur (sections/desktop-home-shop.liquid, .dhp-bmq)
   et mobile (sections/mobile-home-shein.liquid, .mhb__mq). Chaque rangée est une zone qui défile vraiment
   (overflow-x) : le visiteur la fait glisser à gauche ou à droite au doigt, au pavé tactile, à la souris (glisser) ou
   avec les flèches (ordinateur), avec l'élan natif du navigateur. Entre deux gestes, elle avance toute seule (rangée du
   bas en sens inverse), sans fin : le contenu de chaque rangée est écrit deux fois, la position est ramenée dans la
   première moitié. Pause au survol, pendant un geste et 2,5 s après, hors de l'écran et onglet caché.
   Usage : window.brandBand(box, { row: '.dhp-bmq__row', track: '.dhp-bmq__track', speed: 70, arrows: true }). */
(function () {
  'use strict';
  if (window.brandBand) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.brandBand = function (box, opts) {
    if (!box || box.hasAttribute('data-band-ready')) return;
    box.setAttribute('data-band-ready', '');
    box.classList.add('is-band');
    var rows = [].slice.call(box.querySelectorAll(opts.row));
    var speed = opts.speed || 60; // px par seconde
    var visible = true, hover = false, until = 0, last = 0, raf = 0;

    var state = rows.map(function (row, i) {
      var track = row.querySelector(opts.track);
      return { row: row, track: track, dir: i % 2 ? -1 : 1, pos: 0, set: -1 };
    });
    // Moitié de la rangée (le contenu est écrit deux fois ; l'écart entre les deux copies compte)
    var half = function (s) {
      var gap = parseFloat(getComputedStyle(s.track).columnGap) || 0;
      return (s.track.scrollWidth + gap) / 2;
    };
    var wrap = function (s) {
      var h = half(s);
      if (h <= s.row.clientWidth) return;
      if (s.pos >= h) s.pos -= h;
      else if (s.pos < 0) s.pos += h;
    };
    var place = function (s) {
      wrap(s);
      s.set = Math.round(s.pos);
      s.row.scrollLeft = s.set;
    };
    state.forEach(function (s) {
      if (s.dir < 0) s.pos = half(s) - 1;
      place(s);
      // Défilement par le visiteur (élan compris) : la position suit, ramenée dans la boucle à la fin du geste
      s.row.addEventListener('scroll', function () {
        if (Math.abs(s.row.scrollLeft - s.set) <= 1) return;
        s.pos = s.row.scrollLeft;
        until = Date.now() + 2500;
        var h = half(s);
        if (s.pos < 8 || s.pos > h * 2 - s.row.clientWidth - 8) { s.set = -1; clearTimeout(s.fix); s.fix = setTimeout(function () { place(s); }, 160); }
        else s.set = Math.round(s.pos);
      }, { passive: true });
    });

    var hold = function () { until = Date.now() + 2500; };
    ['pointerdown', 'touchstart', 'wheel'].forEach(function (type) { box.addEventListener(type, hold, { passive: true }); });
    box.addEventListener('mouseenter', function () { hover = true; });
    box.addEventListener('mouseleave', function () { hover = false; });

    // Souris : glisser la rangée (le clic sur une carte n'ouvre pas la marque après un glissé)
    var drag = null;
    box.addEventListener('pointerdown', function (event) {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      var row = event.target.closest(opts.row);
      if (!row) return;
      var s = state.filter(function (x) { return x.row === row; })[0];
      drag = { s: s, x: event.clientX, left: row.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', function (event) {
      if (!drag) return;
      var dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 5) return;
      drag.moved = true;
      box.classList.add('is-dragging');
      drag.s.row.scrollLeft = drag.left - dx;
      hold();
    });
    window.addEventListener('pointerup', function () {
      if (!drag) return;
      var moved = drag.moved;
      drag = null;
      box.classList.remove('is-dragging');
      if (moved) box.addEventListener('click', function (event) { event.preventDefault(); event.stopPropagation(); }, { capture: true, once: true });
    });
    box.addEventListener('dragstart', function (event) { event.preventDefault(); });

    // Flèches (ordinateur) : les deux rangées avancent d'environ 2 cartes
    if (opts.arrows) {
      var arrow = function (side) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'band-arrow band-arrow--' + side;
        b.setAttribute('aria-label', side === 'prev' ? (opts.prevLabel || 'Previous') : (opts.nextLabel || 'Next'));
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (side === 'prev' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6') + '"/></svg>';
        b.addEventListener('click', function () {
          hold();
          state.forEach(function (s) {
            var tile = s.track.firstElementChild;
            var step = (tile ? tile.offsetWidth : 300) * 2 + 32;
            s.row.scrollBy({ left: side === 'prev' ? -step : step, behavior: still ? 'auto' : 'smooth' });
          });
        });
        box.appendChild(b);
      };
      arrow('prev');
      arrow('next');
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[entries.length - 1].isIntersecting; }).observe(box);
    }
    if (still) return;
    var tick = function (now) {
      raf = requestAnimationFrame(tick);
      var dt = last ? Math.min(now - last, 64) / 1000 : 0;
      last = now;
      if (!visible || hover || drag || document.hidden || Date.now() < until || !box.isConnected) return;
      state.forEach(function (s) {
        s.pos += s.dir * speed * dt;
        place(s);
      });
    };
    raf = requestAnimationFrame(tick);
    // Cartes retirées ou photos chargées : longueur des rangées à jour au prochain passage (wrap la relit)
    box.brandBandRefresh = function () { state.forEach(place); };
  };
})();
