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

  window.MySam = { ROOT: ROOT, WORKER: WORKER, EMAIL: EMAIL, data: data, esc: esc, safeImg: safeImg, safeUrl: safeUrl, send: send, mailto: mailto };

  function boot() {
    addBeta();
    data("site").then(function (site) {
      applyChiffres(site);
      if (site && site.beta === false) [].forEach.call(document.querySelectorAll(".msb-beta"), function (b) { b.remove(); });
    });
    if (document.querySelector("[data-partenaires],[data-partenaires-count],[data-si-partenaires]")) data("partenaires").then(applyPartenaires);
    if (document.querySelector("[data-realisations]")) data("realisations").then(applyRealisations);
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
