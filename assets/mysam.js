/* MySam — script commun à toutes les pages publiques
   - lit les données éditables depuis l'admin (data/*.json)
   - badge « Bêta » à côté du logo
   - chiffres clés, logos partenaires, boutons « Voir des exemples concrets »
   - envoi des formulaires vers la boîte mail MySam (FormSubmit), avec repli e-mail
   - charge Clark (assets/clark.js) sauf si la page a data-sans-clark */
(function () {
  "use strict";
  var me = document.currentScript;
  var ROOT = me ? me.src.replace(/assets\/mysam\.js.*$/, "") : "";
  var WORKER = "https://mysam.samuel-mauviard.workers.dev";
  var EMAIL = "mysam.officiel@gmail.com";
  var cache = {};

  function data(name) {
    if (!cache[name]) {
      var path = name.indexOf("/") > -1 ? name : "data/" + name + ".json";
      cache[name] = fetch(ROOT + path, { cache: "no-cache" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return cache[name];
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeImg(p) {
    p = String(p || "");
    return /^assets\/[\w\-./]+\.(png|jpe?g|webp|svg|gif)$/i.test(p) ? ROOT + p : "";
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    return /^https?:\/\//i.test(u) ? u : "";
  }

  /* ---------- styles ---------- */
  var css = document.createElement("style");
  css.id = "msb-css";
  css.textContent =
    ".msb-beta{display:inline-flex;align-items:center;margin-left:8px;padding:2px 7px;border-radius:999px;background:#FFF0E9;color:#B93A0A;border:1px solid #FFD3BF;font:700 10px/1.4 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;vertical-align:middle;white-space:nowrap}" +
    ".msb-ptns{margin:40px auto 0;text-align:center}" +
    ".msb-ptns p{font:600 12px/1.4 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8270AA;margin:0 0 16px}" +
    ".msb-ptns ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:16px 32px}" +
    ".msb-ptns li a,.msb-ptns li span{display:flex;align-items:center;gap:10px;color:#3B1F6B;text-decoration:none;font:600 15px/1.3 Inter,system-ui,sans-serif}" +
    ".msb-ptns img{height:44px;width:auto;max-width:140px;object-fit:contain;filter:grayscale(1);opacity:.85;transition:filter .2s,opacity .2s}" +
    ".msb-ptns a:hover img{filter:none;opacity:1}" +
    "a.logo:has(.msb-beta){text-decoration:none}" +
    ".msb-row,.msb-word{display:flex;align-items:center;gap:6px;white-space:nowrap}.msb-row .msb-beta,.msb-word .msb-beta{margin-left:0}" +
    "@media(max-width:420px){.msb-beta{font-size:9px;padding:1px 5px;margin-left:5px}.msb-row,.msb-word{gap:5px}}" +
    "@media(max-width:340px){.msb-row{flex-direction:column;align-items:flex-start;gap:2px}a.logo:has(.msb-row) .logo-sub{display:none}}" +
    "@media(max-width:380px){.msb-word{flex-direction:column;align-items:flex-start;gap:2px}a.logo:has(.msb-word)>div>div+div{display:none}}" +
    "[data-realisations][hidden],[data-si-partenaires][hidden]{display:none!important}";
  document.head.appendChild(css);

  /* ---------- encart « exemples de réalisations » ---------- */
  var cx = document.createElement("style");
  cx.id = "msb-ex-css";
  cx.textContent =
    ".msb-ex{background:#FAF9FF;padding:64px 24px;font-family:Inter,system-ui,sans-serif;color:#4A3870}" +
    ".msb-ex-in{max-width:1200px;margin:0 auto;text-align:center}" +
    ".msb-ex h2{margin:0 0 8px;font:700 clamp(1.6rem,4vw,2.1rem)/1.25 Inter,system-ui,sans-serif;color:#3B1F6B}" +
    ".msb-ex-sub{margin:0 auto 32px;max-width:560px;font-size:1rem;line-height:1.65}" +
    ".msb-ex-grid{display:flex;flex-wrap:wrap;justify-content:center;gap:20px;text-align:left;margin-bottom:28px}" +
    ".msb-ex-card{flex:1 1 260px;max-width:360px;background:#fff;border:1.5px solid #E0D8F5;border-radius:16px;overflow:hidden;display:flex;flex-direction:column}" +
    ".msb-ex-img{aspect-ratio:16/10;width:100%;object-fit:cover;display:block;background:#EDE7FF}" +
    ".msb-ex-ph{aspect-ratio:16/10;display:grid;place-items:center;padding:16px;text-align:center;color:#fff;font:700 1.05rem/1.3 Inter,system-ui,sans-serif;background:linear-gradient(135deg,#3B1F6B,#7B4FCF)}" +
    ".msb-ex-body{padding:16px 18px 20px;display:grid;gap:6px}" +
    ".msb-ex-tag{font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#5A2FA3}" +
    ".msb-ex-card h3{margin:0;font-size:1.05rem;line-height:1.35;color:#1A1030}" +
    ".msb-ex-card p{margin:0;font-size:.92rem;line-height:1.55}" +
    ".msb-ex-empty{max-width:620px;margin:0 auto 28px;border:1.5px dashed #C9B8F0;border-radius:16px;padding:24px;background:#fff;color:#4A3870}" +
    ".msb-ex-all{display:inline-flex;align-items:center;gap:6px;font-weight:700;color:#5A2FA3;text-decoration:none}" +
    ".msb-ex-all:hover{text-decoration:underline}" +
    "@media(max-width:480px){.msb-ex{padding:48px 16px}}";
  document.head.appendChild(cx);

  /* ---------- badge bêta ---------- */
  function addBeta() {
    var logo = document.querySelector(".nav .logo, nav .logo, header .logo");
    if (!logo || logo.querySelector(".msb-beta")) return;
    var b = document.createElement("span");
    b.className = "msb-beta";
    b.textContent = "Bêta";
    b.title = "Lancement test : le site s’améliore avec vos retours";
    var txt = logo.querySelector(".logo-text");
    if (txt) {
      // la pastille se place à droite du mot « MySam », sur la même ligne : la ligne « Conseil & Service » reste visible
      var row = document.createElement("span");
      row.className = "msb-row";
      txt.parentNode.insertBefore(row, txt);
      row.appendChild(txt);
      row.appendChild(b);
      return;
    }
    // logo écrit en texte simple : la pastille va juste après le mot « MySam »
    var word = [].filter.call(logo.querySelectorAll("div,span,b,strong"), function (e) { return e.children.length === 0 && e.textContent.trim() === "MySam"; })[0];
    if (word) { word.classList.add("msb-word"); word.appendChild(b); }
    else logo.appendChild(b);
  }

  /* ---------- chiffres clés ---------- */
  function applyChiffres(site) {
    var ch = (site && site.chiffres) || {};
    [].forEach.call(document.querySelectorAll("[data-chiffre]"), function (el) {
      var k = el.getAttribute("data-chiffre");
      if (ch[k] != null && ch[k] !== "") el.textContent = ch[k];
    });
  }

  /* ---------- partenaires ---------- */
  function applyPartenaires(list) {
    list = Array.isArray(list) ? list.filter(function (p) { return p && p.nom; }) : [];
    [].forEach.call(document.querySelectorAll("[data-partenaires-count]"), function (el) { el.textContent = list.length; });
    [].forEach.call(document.querySelectorAll("[data-si-partenaires]"), function (el) {
      if (list.length) el.hidden = false; else el.remove();
    });
    [].forEach.call(document.querySelectorAll("[data-partenaires]"), function (box) {
      if (!list.length) { box.hidden = true; return; }
      box.className += " msb-ptns";
      box.innerHTML = "<p>Ils travaillent avec nous</p><ul>" + list.map(function (p) {
        var img = safeImg(p.logo), url = safeUrl(p.lien);
        var inner = img ? '<img src="' + esc(img) + '" alt="' + esc(p.nom) + '" loading="lazy">' : esc(p.nom);
        return "<li>" + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + inner + "</a>" : "<span>" + inner + "</span>") + "</li>";
      }).join("") + "</ul>";
      box.hidden = false;
    });
  }

  /* ---------- boutons Réalisations ---------- */
  function applyRealisations(list) {
    list = Array.isArray(list) ? list : [];
    [].forEach.call(document.querySelectorAll("[data-realisations]"), function (el) {
      var u = el.getAttribute("data-realisations");
      var n = list.filter(function (r) { return r && (u === "tous" || r.univers === u); }).length;
      el.hidden = n === 0;
    });
  }


  var EX_NOMS = { entreprises: "Entreprises", particuliers: "Particuliers", commerces: "Commerces", independants: "Indépendants" };
  var EX_DOM = { rh: "RH & Conseil", communication: "Communication", sites: "Création de sites web" };
  var EX_SUB = {
    rh: "Des cas concrets en RH : le problème de départ, ce qui a été mis en place et le résultat.",
    communication: "Des exemples de communication : le besoin de départ, ce qui a été fait et le résultat.",
    sites: "Des sites réalisés par MySam : le besoin de départ, ce qui a été mis en place et le résultat.",
    tous: "Des sites, des accompagnements et des documents réalisés pour des clients, avec le besoin de départ et le résultat.",
    entreprises: "Des missions menées pour des organisations : le besoin de départ, ce qui a été mis en place et le résultat.",
    particuliers: "Des parcours de personnes accompagnées, avec leur accord : le besoin de départ et le résultat.",
    commerces: "Des commerces accompagnés : le besoin de départ, ce qui a été mis en place et le résultat."
  };
  function applyExemples(list) {
    list = (Array.isArray(list) ? list : []).filter(function (r) { return r && r.titre && r.accord !== false; });
    list.sort(function (a, b) { return String(b.date || "") < String(a.date || "") ? -1 : 1; });
    [].forEach.call(document.querySelectorAll("[data-exemples]"), function (el) {
      var u = el.getAttribute("data-exemples");
      if (!EX_SUB[u]) u = "tous";
      var isDom = !!EX_DOM[u];
      var match = function (r) { return u === "tous" || (isDom ? r.domaine === u : r.univers === u); };
      var hasSites = list.some(function (r) { return match(r) && r.domaine === "sites"; });
      /* un exemple mis en avant (« enAvant ») passe en premier partout où il y a des exemples de sites */
      var items = list.filter(function (r) { return match(r) || (r.enAvant && hasSites); })
        .sort(function (x, y) { return (y.enAvant ? 1 : 0) - (x.enAvant ? 1 : 0); }).slice(0, 3);
      var href = "realisations.html" + (u === "tous" ? "" : (isDom ? "#" + u : "?univers=" + u));
      var body = items.length ? '<div class="msb-ex-grid">' + items.map(function (r) {
        var im = safeImg(r.image1), client = r.anonyme ? "" : r.client;
        var res = String(r.resultat || r.action || r.besoin || "");
        if (res.length > 130) res = res.slice(0, 127).replace(/\s+\S*$/, "") + "…";
        return '<article class="msb-ex-card">' + (im ? '<img class="msb-ex-img" src="' + esc(im) + '" alt="" loading="lazy">' : '<div class="msb-ex-ph" aria-hidden="true">' + esc(r.titre) + '</div>') +
          '<div class="msb-ex-body"><span class="msb-ex-tag">' + esc([EX_DOM[r.domaine] || EX_NOMS[r.univers] || "", client].filter(Boolean).join(" · ")) + '</span><h3>' + esc(r.titre) + '</h3>' + (res ? '<p>' + esc(res) + '</p>' : "") + '</div></article>';
      }).join("") + '</div>' : '<div class="msb-ex-empty">Les premières réalisations seront publiées ici très prochainement.</div>';
      el.className = "msb-ex";
      el.innerHTML = '<div class="msb-ex-in"><h2>Exemples concrets</h2><p class="msb-ex-sub">' + esc(EX_SUB[u]) + '</p>' + body +
        '<a class="msb-ex-all" href="' + href + '">Voir tous les exemples <span aria-hidden="true">→</span></a></div>';
    });
  }

  /* ---------- statistiques (GoatCounter, sans cookies) ---------- */
  var GC = "mysam";
  function track(nom) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: nom, title: nom, event: true }); } catch (e) {}
  }
  function initStats() {
    var h = location.hostname;
    if (h !== "my-sam.pro" && h !== "www.my-sam.pro") return;
    if (/^\/admin(\/|$)/.test(location.pathname)) return;
    var sc = document.createElement("script");
    sc.async = true;
    sc.src = "https://gc.zgo.at/count.js";
    sc.setAttribute("data-goatcounter", "https://" + GC + ".goatcounter.com/count");
    document.head.appendChild(sc);
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a");
      if (!a) return;
      var g = a.getAttribute("data-gc"), h2 = a.getAttribute("href") || "";
      if (!g) g = /calendar\.app\.google/.test(h2) ? "clic/rendez-vous" : /^mailto:/.test(h2) ? "clic/mail" : /^tel:/.test(h2) ? "clic/telephone" : "";
      if (g) track(g);
    });
  }

  /* ---------- formulaires ---------- */
  function send(o) {
    // o = { sujet, email, champs: { Nom: "...", Message: "..." } }
    return data("site").then(function (site) {
      var c = (site && site.contact) || {};
      var dest = c.formulaire || EMAIL;
      var key = c.web3forms || "";
      var body = key ? { access_key: key, subject: o.sujet || "Message depuis my-sam.pro" }
                     : { _subject: o.sujet || "Message depuis my-sam.pro", _template: "table", _captcha: "false" };
      if (o.email) body.email = o.email;
      Object.keys(o.champs || {}).forEach(function (k) { body[k] = o.champs[k]; });
      body["Page"] = location.pathname.split("/").pop() || "index.html";
      var nom = key ? "Web3Forms" : "FormSubmit";
      return fetch(key ? "https://api.web3forms.com/submit" : "https://formsubmit.co/ajax/" + dest, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body)
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d = d || {}; d._http = r.status; return d; }); })
        .then(function (d) {
          var okk = String(d.success) === "true";
          if (okk) track("formulaire/" + String(o.sujet || "message").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40));
          send.last = okk ? "" : (nom + " : " + (d.message || (d.body && d.body.message) || ("erreur " + d._http)));
          return okk;
        })
        .catch(function () { send.last = "le navigateur n’a pas pu joindre " + nom; return false; });
    });
  }
  function mailto(sujet, texte) {
    var a = document.createElement("a");
    a.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent(sujet || "") + "&body=" + encodeURIComponent(texte || "");
    document.body.appendChild(a); a.click(); a.remove();
  }

  window.MySam = { ROOT: ROOT, WORKER: WORKER, EMAIL: EMAIL, data: data, esc: esc, safeImg: safeImg, safeUrl: safeUrl, send: send, mailto: mailto, track: track };

  function boot() {
    addBeta();
    initStats();
    data("site").then(function (site) {
      applyChiffres(site);
      if (site && site.beta === false) [].forEach.call(document.querySelectorAll(".msb-beta"), function (b) { b.remove(); });
    });
    if (document.querySelector("[data-partenaires],[data-partenaires-count],[data-si-partenaires]")) data("partenaires").then(applyPartenaires);
    if (document.querySelector("[data-realisations]")) data("realisations").then(applyRealisations);
    if (document.querySelector("[data-exemples]")) data("realisations").then(applyExemples);
    // pages qui se redessinent (Particuliers) : on réapplique quand un nouveau bouton apparaît
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(function () {
          if (document.querySelector("[data-realisations]:not([data-msb])")) {
            [].forEach.call(document.querySelectorAll("[data-realisations]"), function (e) { e.setAttribute("data-msb", ""); });
            data("realisations").then(applyRealisations);
          }
          if (document.querySelector("[data-chiffre]:not([data-msb])")) {
            [].forEach.call(document.querySelectorAll("[data-chiffre]"), function (e) { e.setAttribute("data-msb", ""); });
            data("site").then(applyChiffres);
          }
        }, 60);
      }).observe(document.body, { childList: true, subtree: true });
    }
    if (!document.documentElement.hasAttribute("data-sans-clark") && !window.MySamClark) {
      var s = document.createElement("script");
      s.src = ROOT + "assets/clark.js";
      s.defer = true;
      document.body.appendChild(s);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
