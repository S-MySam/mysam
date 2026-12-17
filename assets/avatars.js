/* Avatars MySam : visages simples aux couleurs du logo (violet, magenta, rose, orange).
   Inspirés du module 21st « Avatar Picker », dessinés à la main, sans bibliothèque.
   Utilisation : MySamAvatars.svg(id, suffixeUnique) renvoie le code SVG d'un avatar. */
(function () {
  "use strict";
  var V = "#6D1AFC", M = "#BA41CE", P = "#EB4C7C", O = "#FE6308", D = "#3B1F6B", L = "#EDE7FF", LI = "#C9B8F0", N = "#1A1030", W = "#FFFFFF";
  /* bg : fond, sh : forme, rx : arrondi de la forme, tf : position de la forme, face : couleur du visage,
     ft : position du visage, open : bouche ouverte, spark : trois traits du logo */
  var LIST = [
    { id: 1, nom: "Violet", bg: V, sh: O, rx: 6, tf: "translate(9 -5) rotate(219 18 18)", face: W, ft: "translate(4.5 -4) rotate(9 18 18)", spark: O },
    { id: 2, nom: "Orange", bg: O, sh: D, rx: 6, tf: "translate(5 -1) rotate(55 18 18) scale(1.1)", face: W, ft: "translate(7 -6) rotate(-5 18 18)" },
    { id: 3, nom: "Nuit", bg: D, sh: P, rx: 36, tf: "translate(-3 7) rotate(227 18 18) scale(1.2)", face: W, ft: "translate(-3 3.5) rotate(7 18 18)", open: true },
    { id: 4, nom: "Lilas", bg: L, sh: V, rx: 6, tf: "translate(9 -5) rotate(219 18 18)", face: N, ft: "translate(4.5 -4) rotate(9 18 18)" },
    { id: 5, nom: "Rose", bg: P, sh: M, rx: 36, tf: "translate(6 6) rotate(120 18 18) scale(1.1)", face: W, ft: "translate(-2 -3) rotate(-6 18 18)", spark: W },
    { id: 6, nom: "Brume", bg: LI, sh: O, rx: 8, tf: "translate(-6 8) rotate(160 18 18)", face: N, ft: "translate(2 -5) rotate(4 18 18)", open: true },
    { id: 7, nom: "Minuit", bg: N, sh: V, rx: 36, tf: "translate(4 10) rotate(200 18 18) scale(1.15)", face: W, ft: "translate(-1 -2) rotate(-4 18 18)", spark: O },
    { id: 8, nom: "Magenta", bg: M, sh: O, rx: 6, tf: "translate(10 -3) rotate(240 18 18)", face: W, ft: "translate(3 -5) rotate(8 18 18)" }
  ];
  function svg(id, uid) {
    var a = LIST.filter(function (x) { return x.id === id; })[0] || LIST[0];
    var cid = "msav-" + a.id + "-" + (uid || "x");
    var mouth = a.open
      ? '<path d="M13 21a5 3.75 0 0 0 10 0z" fill="' + a.face + '"/>'
      : '<path d="M15 20c2 1 4 1 6 0" stroke="' + a.face + '" fill="none" stroke-linecap="round" stroke-width="1.1"/>';
    var spark = a.spark
      ? '<g stroke="' + a.spark + '" stroke-width="1.3" stroke-linecap="round"><path d="M25.5 8.5l-.6-3"/><path d="M27.6 9.6l2-2.2"/><path d="M28.4 12l2.9-.6"/></g>'
      : "";
    return '<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Avatar ' + a.nom + '">' +
      '<defs><clipPath id="' + cid + '"><rect width="36" height="36" rx="18"/></clipPath></defs>' +
      '<g clip-path="url(#' + cid + ')">' +
      '<rect width="36" height="36" fill="' + a.bg + '"/>' +
      '<rect width="36" height="36" rx="' + a.rx + '" fill="' + a.sh + '" transform="' + a.tf + '"/>' +
      '<g transform="' + a.ft + '">' + mouth +
      '<rect x="12" y="14" width="1.6" height="2.2" rx="1" fill="' + a.face + '"/>' +
      '<rect x="22" y="14" width="1.6" height="2.2" rx="1" fill="' + a.face + '"/></g>' +
      spark + '</g></svg>';
  }
  window.MySamAvatars = { list: LIST, svg: svg };
})();
