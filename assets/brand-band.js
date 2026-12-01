/* « Shop per brand » : bandes de cartes de marques de l'accueil ordinateur (sections/desktop-home-shop.liquid, .dhp-bmq)
   et mobile (sections/mobile-home-shein.liquid, .mhb__mq). Chaque rangée est une zone qui défile vraiment
   (overflow-x) : le visiteur la fait glisser à gauche ou à droite au doigt, au pavé tactile, à la souris (glisser) ou
   avec les flèches (ordinateur), avec l'élan natif du navigateur. Entre deux gestes, elle avance seule d'une carte toutes
   les 2,5 s (rangée du bas en sens inverse), sans fin : le contenu de chaque rangée est écrit deux fois, la position est ramenée dans la
   première moitié. Pause au survol, pendant un geste et 2,5 s après, hors de l'écran et onglet caché.
   Usage : window.brandBand(box, { row: '.dhp-bmq__row', track: '.dhp-bmq__track', arrows: true }). */
(function () {
  'use strict';
  if (window.brandBand) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.brandBand = function (box, opts) {
    if (!box || box.hasAttribute('data-band-ready')) return;
    box.setAttribute('data-band-ready', '');
    box.classList.add('is-band');
    var rows = [].slice.call(box.querySelectorAll(opts.row));
    var visible = true, hover = false, until = 0, timer = 0, auto = false, autoEnd = 0;

    var state = rows.map(function (row, i) {
      var track = row.querySelector(opts.track);
      return { row: row, track: track, dir: i % 2 ? -1 : 1, pos: 0, set: -1, h: 0, w: 0 };
    });
    // Moitié de la rangée (le contenu est écrit deux fois ; l'écart entre les deux copies compte) et largeur visible :
    // mesurées une fois puis à chaque changement de taille (ResizeObserver), JAMAIS à chaque image (la mesure forcée à
    // chaque image coûtait 11,7 s de calcul sur téléphone dans PageSpeed).
    var measure = function (s) {
      var gap = parseFloat(getComputedStyle(s.track).columnGap) || 0;
      s.h = (s.track.scrollWidth + gap) / 2;
      s.w = s.row.clientWidth;
    };
    var half = function (s) { if (!s.h) measure(s); return s.h; };
    var wrap = function (s) {
      var h = half(s);
      if (h <= s.w) return;
      if (s.pos >= h) s.pos -= h;
      else if (s.pos < s.w) s.pos += h; // marge d'un écran : la rangée inverse peut toujours reculer d'une carte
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
        if (auto || Math.abs(s.row.scrollLeft - s.set) <= 1) return;
        s.pos = s.row.scrollLeft;
        until = Date.now() + 2500;
        var h = half(s);
        if (s.pos < 8 || s.pos > h * 2 - s.w - 8) { s.set = -1; clearTimeout(s.fix); s.fix = setTimeout(function () { place(s); }, 160); }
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
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { state.forEach(function (s) { s.h = 0; }); });
      state.forEach(function (s) { ro.observe(s.track); ro.observe(s.row); });
    }
    if (still) return;
    // Avance automatique seulement après la 1re action du visiteur (défilement, toucher, clic, touche) : rien ne tourne
    // pendant le chargement (ni pour les robots), comme les carrousels de l'accueil.
    // Avance automatique d'une carte toutes les 2,5 s, en défilement doux (fait par le navigateur, presque sans calcul) ;
    // avant : une petite avance à chaque image, qui faisait recalculer la page en continu (PageSpeed mobile : >11 s).
    // Seulement après la 1re action du visiteur ; pause au survol, pendant un geste et 2,5 s après, hors de l'écran.
    var step = function () {
      if (!visible || hover || drag || document.hidden || Date.now() < until || !box.isConnected) return;
      auto = true;
      clearTimeout(autoEnd);
      state.forEach(function (s) {
        var tile = s.track.firstElementChild;
        var gap = parseFloat(getComputedStyle(s.track).columnGap) || 0;
        var by = (tile ? tile.offsetWidth : 200) + gap;
        s.row.scrollBy({ left: s.dir * by, behavior: 'smooth' });
      });
      // Fin du défilement doux : position ramenée dans la boucle (saut invisible : les deux moitiés sont identiques)
      autoEnd = setTimeout(function () {
        state.forEach(function (s) { s.pos = s.row.scrollLeft; place(s); });
        auto = false;
      }, 900);
    };
    var start = function () {
      if (timer) return;
      timer = setInterval(step, 2500);
    };
    ['scroll', 'wheel', 'keydown', 'pointerdown', 'touchstart'].forEach(function (type) {
      window.addEventListener(type, start, { once: true, passive: true, capture: true });
    });
    // Cartes retirées ou photos chargées : longueurs remesurées
    box.brandBandRefresh = function () { state.forEach(function (s) { s.h = 0; place(s); }); };
  };
})();
