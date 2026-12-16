/* MySam : comportements de la barre du haut (île de verre) et du pied de page à grand logo.
   Sans bibliothèque. Respecte « réduire les animations ». */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Barre du haut ---------- */
  var nav = document.querySelector("nav.isl");
  if (nav) {
    var onScroll = function () { nav.classList.toggle("s", window.scrollY > 40); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    var list = nav.querySelector(".nav-links");
    var lit = nav.querySelector(".isl-lit");
    if (list && lit) {
      var cur = list.querySelector('a[aria-current="page"]');
      var place = function (el) {
        if (!el) { lit.style.opacity = "0"; return; }
        lit.style.width = el.offsetWidth + "px";
        lit.style.translate = el.offsetLeft + "px 0";
        lit.style.opacity = "1";
      };
      var home = function () { place(cur ? cur : null); };
      [].forEach.call(list.querySelectorAll(":scope > li > a, :scope > li > button"), function (a) {
        a.addEventListener("mouseenter", function () { place(a); });
        a.addEventListener("focus", function () { place(a); });
      });
      list.addEventListener("mouseleave", home);
      window.addEventListener("resize", home);
      setTimeout(home, 60);
    }

    var more = nav.querySelector(".isl-more");
    if (more) {
      var btn = more.querySelector("button");
      var setOpen = function (o) {
        if (o) more.setAttribute("data-open", ""); else more.removeAttribute("data-open");
        btn.setAttribute("aria-expanded", o ? "true" : "false");
      };
      btn.addEventListener("click", function (e) { e.stopPropagation(); setOpen(!more.hasAttribute("data-open")); });
      document.addEventListener("click", function (e) { if (!more.contains(e.target)) setOpen(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") { setOpen(false); } });
    }
  }

  /* ---------- Pied de page : « mysam » dessiné ---------- */
  var root = document.querySelector(".mwf");
  if (!root) return;
  var stage = root.querySelector(".mwf-stage");
  var NS = "http://www.w3.org/2000/svg";
  var BG = "#1A1030";
  /* couleurs relevées sur le logo : my violet, s magenta, a rose, m orange */
  var COLORS = ["#6D1AFC", "#6D1AFC", "#BA41CE", "#EB4C7C", "#FE6308"], SPARK = "#6D1AFC";
  var SX = 1.5, STROKE = 30, KNOCK = 16;
  var GLYPHS = {
    m: { d: "M10 -112 L6 0 M10 -70 C18 -102 34 -114 50 -114 C68 -114 76 -100 74 -66 L72 0 M74 -70 C82 -102 98 -114 114 -114 C132 -114 140 -100 138 -66 L136 0", w: 146 },
    y: { d: "M8 -112 C14 -62 30 -24 56 -6 M104 -112 C96 -40 74 30 40 56 C28 64 14 62 6 54", w: 110, desc: true },
    s: { d: "M90 -98 C72 -120 26 -122 24 -86 C22 -56 88 -62 86 -28 C84 2 32 6 8 -16", w: 98 },
    a: { d: "M96 -60 C96 -98 76 -112 54 -112 C26 -112 8 -90 8 -56 C8 -22 26 0 54 0 C78 0 94 -16 96 -60 M100 -112 L94 0", w: 108 }
  };
  var HAND = [{ r: -9, dy: 8, adv: -10 }, { r: 7, dy: -8, adv: -14 }, { r: -6, dy: 10, adv: -6 }, { r: 9, dy: -6, adv: -12 }, { r: -8, dy: 8, adv: -8 }];
  var WORD = "mysam";

  var letters = [], x = 0, minX = Infinity, maxX = -Infinity, top = Infinity, bottom = -Infinity;
  for (var n = 0; n < WORD.length; n++) {
    var ch = WORD[n], g = GLYPHS[ch], h = HAND[n % HAND.length], w = g.w * SX, y = h.dy;
    letters.push({ strokes: g.d.split(/(?=M)/).map(function (t) { return t.trim(); }), x: x, y: y, w: w, r: h.r, cx: x + w / 2, cy: y - 60, i: n, color: COLORS[n], sw: STROKE });
    minX = Math.min(minX, x); maxX = Math.max(maxX, x + w);
    top = Math.min(top, y - 116); bottom = Math.max(bottom, y + (g.desc ? 64 : 4));
    x += w + h.adv;
  }
  /* les trois traits au-dessus du m, comme sur le logo */
  var lm = letters[letters.length - 1];
  letters.push({ strokes: ["M132 -140 L128 -176", "M146 -132 L168 -160", "M154 -114 L184 -120"], x: lm.x, y: lm.y, w: lm.w, r: 0, cx: lm.x + 160 * SX, cy: lm.y - 140, i: letters.length, color: SPARK, sw: 12 });
  top = Math.min(top, lm.y - 180); maxX = Math.max(maxX, lm.x + 186 * SX);
  var pad = 18 + STROKE / 2;
  var vb = [minX - pad, top - pad, maxX - minX + pad * 2, bottom - top + pad * 2];

  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "mwf-svg");
  svg.setAttribute("viewBox", vb.join(" "));
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke-width", STROKE);
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  var gRefs = [];
  letters.forEach(function (l, i) {
    var outer = document.createElementNS(NS, "g");
    outer.setAttribute("transform", "translate(" + l.x.toFixed(1) + " " + l.y.toFixed(1) + ") rotate(" + l.r + " " + (l.w / 2).toFixed(1) + " -60)");
    var inG = document.createElementNS(NS, "g"); inG.setAttribute("class", "mwf-in"); inG.style.setProperty("--i", i);
    var lg = document.createElementNS(NS, "g"); lg.setAttribute("class", "mwf-l"); lg.setAttribute("data-i", i);
    var sc = document.createElementNS(NS, "g"); sc.setAttribute("transform", "scale(" + SX + " 1)");
    [[BG, l.sw + KNOCK], [l.color, l.sw]].forEach(function (pass) {
      l.strokes.forEach(function (d, j) {
        var p = document.createElementNS(NS, "path");
        p.setAttribute("class", "mwf-dr"); p.setAttribute("d", d); p.setAttribute("pathLength", "1");
        p.setAttribute("stroke", pass[0]); p.setAttribute("stroke-width", pass[1]);
        p.style.setProperty("--i", i); p.style.setProperty("--j", j);
        sc.appendChild(p);
      });
    });
    lg.appendChild(sc); inG.appendChild(lg); outer.appendChild(inG); svg.appendChild(outer);
    gRefs.push(lg);
  });
  stage.insertBefore(svg, stage.firstChild);

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { root.classList.add("on"); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(root);
  } else { root.classList.add("on"); }

  /* les lettres penchent vers la souris, se soulèvent et se laissent attraper */
  if (!reduce) {
    var K = 70, C = 2 * Math.sqrt(K) * 0.62;
    var springs = letters.map(function () { return { x: { p: 0, v: 0 }, y: { p: 0, v: 0 }, r: { p: 0, v: 0 } }; });
    var pointer = { x: 0, y: 0, active: false }, drag = { i: -1, gx: 0, gy: 0 }, kick = { x: 0, y: 0, power: 0, at: 0 };
    var raf = 0, last = 0;
    var step = function (s, t, k, c, dt) { var a = k * (t - s.p) - c * s.v; s.v += a * dt; s.p += s.v * dt; };
    var frame = function (now) {
      var dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000)); last = now;
      var busy = false, kickAge = (now - kick.at) / 1000;
      letters.forEach(function (l, i) {
        var s = springs[i], tx = 0, ty = 0, tr = 0, k = K, c = C;
        if (drag.i === i) {
          tx = Math.max(-320, Math.min(320, pointer.x - drag.gx));
          ty = Math.max(-260, Math.min(220, pointer.y - drag.gy));
          tr = Math.max(-22, Math.min(22, s.x.v * 0.03)); k = 210; c = 2 * Math.sqrt(k) * 0.9;
        } else if (pointer.active && drag.i < 0) {
          var dx = pointer.x - l.cx, dy = pointer.y - l.cy, f = Math.exp(-(dx * dx + dy * dy) / (2 * 230 * 230));
          tr = Math.max(-1, Math.min(1, dx / 260)) * f * 9; tx = Math.max(-1, Math.min(1, dx / 260)) * f * 14; ty = -f * 20;
        }
        if (kick.power > 0 && kickAge < 0.05) {
          var kx = l.cx - kick.x, ky = l.cy - kick.y, kf = Math.exp(-(kx * kx + ky * ky) / (2 * 200 * 200));
          s.y.v += 520 * kf * kick.power; s.r.v += (kx >= 0 ? 1 : -1) * 260 * kf * kick.power;
        }
        step(s.x, tx, k, c, dt); step(s.y, ty, k, c, dt); step(s.r, tr, k * 0.8, c * 0.9, dt);
        gRefs[i].style.transform = "translate(" + s.x.p.toFixed(2) + "px," + s.y.p.toFixed(2) + "px) rotate(" + s.r.p.toFixed(2) + "deg)";
        if (Math.abs(s.x.p) + Math.abs(s.y.p) + Math.abs(s.r.p) + Math.abs(s.x.v) + Math.abs(s.y.v) + Math.abs(s.r.v) > 0.02) busy = true;
      });
      kick.power = 0;
      raf = (busy || pointer.active || drag.i >= 0) ? requestAnimationFrame(frame) : 0;
    };
    var wake = function () { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); };
    var toSvg = function (cx, cy) {
      var m = svg.getScreenCTM(); if (!m) return null;
      var p = svg.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(m.inverse());
    };
    stage.addEventListener("pointermove", function (e) {
      var p = toSvg(e.clientX, e.clientY); if (!p) return;
      pointer.x = p.x; pointer.y = p.y; pointer.active = true; wake();
    });
    stage.addEventListener("pointerleave", function () { pointer.active = false; wake(); });
    stage.addEventListener("pointerdown", function (e) {
      var p = toSvg(e.clientX, e.clientY); if (!p || e.button > 0) return;
      pointer.x = p.x; pointer.y = p.y; pointer.active = true;
      var hit = e.target.closest ? e.target.closest("[data-i]") : null;
      if (hit) {
        var i = Number(hit.getAttribute("data-i")), s = springs[i];
        drag = { i: i, gx: p.x - s.x.p, gy: p.y - s.y.p };
        root.setAttribute("data-drag", "");
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* facultatif */ }
        e.preventDefault();
      } else {
        kick = { x: p.x, y: p.y, power: 1, at: performance.now() };
      }
      wake();
    });
    var up = function () { if (drag.i < 0) return; drag = { i: -1, gx: 0, gy: 0 }; root.removeAttribute("data-drag"); wake(); };
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  }

  /* adresse copiée, heure de Paris, ouvert ou fermé */
  var mail = root.querySelector(".mwf-mail"), status = root.querySelector(".mwf-status");
  if (mail) {
    var timer = 0;
    mail.addEventListener("click", function () {
      var addr = mail.getAttribute("data-mail");
      var done = function () {
        mail.classList.add("copied"); if (status) status.textContent = "Adresse copiée";
        clearTimeout(timer); timer = setTimeout(function () { mail.classList.remove("copied"); if (status) status.textContent = ""; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(done, function () { location.href = "mailto:" + addr; });
      else location.href = "mailto:" + addr;
    });
  }
  var timeEl = root.querySelector(".mwf-time"), avail = root.querySelector(".mwf-avail");
  var tick = function () {
    try {
      var parts = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(new Date());
      var get = function (t) { var f = parts.filter(function (p) { return p.type === t; })[0]; return f ? f.value : ""; };
      var hh = Number(get("hour")), mm = get("minute"), wd = get("weekday").replace(".", "");
      if (timeEl) timeEl.textContent = hh + " h " + mm + " à Paris";
      if (avail) avail.classList.toggle("open", wd !== "dim" && hh >= 9 && hh < 18);
    } catch (e) { /* horloge facultative */ }
  };
  tick(); setInterval(tick, 15000);

  var topBtn = root.querySelector(".mwf-top");
  if (topBtn) topBtn.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
})();
