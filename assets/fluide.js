/* MySam : défilement vivant mais léger.
   - [data-parallax="0.2"] : l'élément se décale à une vitesse différente du fond.
   - [data-scroll-card] : la carte se redresse et se réduit pendant le défilement.
   Uniquement des transformations, un seul calcul par image affichée, arrêt hors écran,
   désactivé si la personne a demandé de réduire les animations. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  var layers = [].slice.call(document.querySelectorAll('[data-parallax]'));
  var cards = [].slice.call(document.querySelectorAll('[data-scroll-card]'));
  if (!layers.length && !cards.length) return;

  var visible = new Set();
  var ticking = false;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  function frame() {
    ticking = false;
    var vh = window.innerHeight || 800;
    var small = window.innerWidth <= 768;

    layers.forEach(function (el) {
      if (!visible.has(el.parentNode)) return;
      var r = el.parentNode.getBoundingClientRect();
      var centre = r.top + r.height / 2 - vh / 2;
      var y = -centre * parseFloat(el.getAttribute('data-parallax'));
      el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
    });

    cards.forEach(function (card) {
      var stage = card.parentNode;
      if (!visible.has(stage)) return;
      var r = stage.getBoundingClientRect();
      var p = clamp((vh * 0.95 - r.top) / (vh * 0.7), 0, 1);
      var rot = (small ? 10 : 18) * (1 - p);
      var sc = small ? 0.88 + 0.12 * p : 0.94 + 0.06 * p;
      card.style.transform = 'rotateX(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
    });
  }

  function ask() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(frame); }
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target);
      });
      ask();
    }, { rootMargin: '120px 0px' });
    layers.forEach(function (el) { io.observe(el.parentNode); });
    cards.forEach(function (c) { io.observe(c.parentNode); });
  } else {
    layers.forEach(function (el) { visible.add(el.parentNode); });
    cards.forEach(function (c) { visible.add(c.parentNode); });
  }

  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  ask();
})();
