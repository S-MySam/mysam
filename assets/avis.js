/* MySam — avis clients
   Affichage : MySamAvis.render(liste, section) lit assets/avis/avis.json, les avis publiés par MySam
   après vérification. La section reste cachée tant qu'aucun avis n'est publié.
   Dépôt : MySamAvis.invite(conteneur, "CV créé avec l'IA") propose de laisser un avis après une action
   réussie ; MySamAvis.form(conteneur, "Accompagnement RH") affiche directement le formulaire (avis.html).
   L'avis part par e-mail à MySam, qui le vérifie puis l'ajoute à avis.json (mode d'emploi : assets/avis/LISEZMOI.md). */
(function () {
  "use strict";
  var EMAIL = "mysam.officiel@gmail.com";
  var SENT_KEY = "mysam:avis-envoye";
  var WORKER = "https://mysam.samuel-mauviard.workers.dev";
  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/assets\/avis\.js(\?.*)?$/, "") : "";
  })();
  var ROLES = ["Particulier en recherche d’emploi", "Étudiant·e ou alternant·e", "En reconversion", "Salarié·e",
    "Dirigeant·e d’entreprise", "Responsable RH", "Commerçant·e", "Bénéficiaire du Programme Zodiac"];

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function img(p) { p = String(p || ""); return /^assets\/avis\/[A-Za-z0-9._-]+\.(jpe?g|png|webp|svg)$/i.test(p) ? ROOT + p : ""; }
  function sent() { try { return localStorage.getItem(SENT_KEY) === "1"; } catch (e) { return false; } }

  var CSS = ".msav-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,360px));justify-content:center;gap:16px;align-items:start}" +
    "@media(max-width:640px){.msav-list{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;padding:4px 2px 12px;scrollbar-width:none}.msav-list::-webkit-scrollbar{display:none}.msav-card{flex:0 0 86%;scroll-snap-align:start}}" +
    ".msav-card{background:#fff;border:1.5px solid #E0D8F5;border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:12px;text-align:left}" +
    ".msav-who{display:flex;align-items:center;gap:12px}" +
    ".msav-av{width:52px;height:52px;flex:none;border-radius:50%;object-fit:cover;background:#EDE7FF}" +
    ".msav-av--logo{border-radius:12px;object-fit:contain;background:#fff;border:1px solid #E0D8F5;padding:6px}" +
    ".msav-av--ini{display:grid;place-items:center;font-weight:700;font-size:1.05rem;color:#5A2FA3}" +
    ".msav-id{flex:1;min-width:0}.msav-id b{display:block;color:#1A1030;font-size:.95rem}" +
    ".msav-id span{display:block;color:#6b5a92;font-size:.8rem;line-height:1.4}" +
    ".msav-logo{width:34px;height:34px;flex:none;object-fit:contain;border-radius:8px;border:1px solid #E0D8F5;background:#fff;padding:3px}" +
    ".msav-stars{color:#F5A400;letter-spacing:2px;font-size:1rem;line-height:1}" +
    ".msav-txt{margin:0;color:#4A3870;font-size:.92rem;line-height:1.65}" +
    ".msav-meta{margin:0;color:#6b5a92;font-size:.76rem;border-top:1px solid #EDE7FF;padding-top:10px}" +
    ".msav-invite{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:24px 0 0;padding:18px 20px;border-radius:16px;background:#EDE7FF;color:#1A1030}" +
    ".msav-invite b{display:block;font-size:1rem}.msav-invite p{margin:4px 0 0;font-size:.9rem;color:#4A3870;max-width:52ch}" +
    ".msav-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 22px;border-radius:999px;border:0;background:#5A2FA3;color:#fff;font:inherit;font-weight:600;font-size:.95rem;cursor:pointer;text-decoration:none}" +
    ".msav-btn:hover{background:#3B1F6B}.msav-btn--ghost{background:#fff;color:#3B1F6B;border:1.5px solid #c9b8f0}.msav-btn--ghost:hover{background:#faf9ff}" +
    ".msav-btn:focus-visible,.msav-form :focus-visible{outline:2px solid #5A2FA3;outline-offset:2px}" +
    ".msav-dlg{border:0;padding:0;border-radius:22px;width:min(560px,calc(100% - 24px));max-height:calc(100dvh - 32px);color:#1A1030;background:#fff;box-shadow:0 30px 80px -24px rgba(26,16,48,.55)}" +
    ".msav-dlg::backdrop{background:rgba(26,16,48,.55)}" +
    "@media(max-width:600px){.msav-dlg{margin:auto 0 0;width:100%;max-width:100%;border-radius:22px 22px 0 0}}" +
    ".msav-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:22px 22px 0}" +
    ".msav-head h2{margin:0;font-family:'Playfair Display',Georgia,serif;font-size:1.5rem;color:#3B1F6B}" +
    ".msav-head p{margin:4px 0 0;color:#6b5a92;font-size:.85rem}" +
    ".msav-x{width:44px;height:44px;flex:none;border:0;border-radius:50%;background:none;color:#4A3870;font-size:1.3rem;cursor:pointer}.msav-x:hover{background:#EDE7FF}" +
    ".msav-form{display:grid;gap:14px;padding:18px 22px 22px}" +
    ".msav-form label,.msav-form legend{display:grid;gap:6px;align-content:start;font-size:.85rem;font-weight:600;color:#4A3870}" +
    ".msav-form label em{font-style:normal;font-weight:400;color:#6b5a92}" +
    ".msav-form input:not([type=checkbox]):not([type=radio]),.msav-form select,.msav-form textarea{width:100%;min-height:46px;padding:10px 14px;border:1.5px solid #E0D8F5;border-radius:12px;font:inherit;font-size:16px;font-weight:400;color:#1A1030;background:#faf9ff;box-sizing:border-box}" +
    ".msav-form textarea{min-height:110px;resize:vertical;line-height:1.5}" +
    ".msav-form input:focus,.msav-form select:focus,.msav-form textarea:focus{outline:none;border-color:#5A2FA3}" +
    ".msav-form small{font-weight:400;color:#6b5a92;font-size:.75rem}" +
    ".msav-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:520px){.msav-row{grid-template-columns:1fr}}" +
    ".msav-rate{border:0;margin:0;padding:0;min-width:0}.msav-rate legend{margin-bottom:6px}" +
    ".msav-rate div{display:flex;flex-direction:row-reverse;justify-content:flex-end;gap:2px}" +
    ".msav-rate input{position:absolute;opacity:0;width:1px;height:1px}" +
    ".msav-rate div label{display:block;font-size:2rem;line-height:1;color:#d8d0ea;cursor:pointer;padding:2px}" +
    ".msav-rate input:checked~label,.msav-rate div label:hover,.msav-rate div label:hover~label{color:#F5A400}" +
    ".msav-rate input:focus-visible+label{outline:2px solid #5A2FA3;border-radius:6px}" +
    ".msav-note{margin:0;font-size:.85rem;color:#4A3870;background:#faf9ff;border-radius:12px;padding:12px 14px}" +
    ".msav-ok{display:flex!important;grid-template-columns:none;align-items:flex-start;gap:10px!important;font-weight:400!important;font-size:.82rem!important;line-height:1.5}" +
    ".msav-ok input{width:20px;height:20px;flex:none;margin:1px 0 0;accent-color:#5A2FA3}" +
    ".msav-err{margin:0;color:#b3261e;font-size:.85rem;font-weight:600}" +
    ".msav-done{padding:18px 22px 24px;display:grid;gap:12px;font-size:.95rem;line-height:1.6;color:#4A3870}" +
    ".msav-done p{margin:0}.msav-done b{color:#1A1030}.msav-acts{display:flex;gap:10px;flex-wrap:wrap}" +
    ".msav-kind{display:flex;gap:18px;flex-wrap:wrap;margin-top:-6px;font-size:.9rem;color:#4A3870}.msav-kind label{display:flex;align-items:center;gap:8px}.msav-kind input{accent-color:#5A2FA3;width:18px;height:18px;margin:0}" +
    ".msav-form input[type=file]{min-height:auto;padding:10px;background:#FAF9FF}";
  function css() {
    if (document.getElementById("msav-css")) return;
    var st = document.createElement("style"); st.id = "msav-css"; st.textContent = CSS; document.head.appendChild(st);
  }

  /* ---------- Affichage ---------- */
  function mois(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d || ""))) return "";
    var p = d.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  }
  function card(a) {
    var n = Math.max(1, Math.min(5, Math.round(+a.note || 5)));
    var photo = img(a.photo), logo = img(a.logo);
    var nom = esc(a.prenom) + (a.nom ? " " + esc(String(a.nom).charAt(0)) + "." : "");
    var av = photo ? '<img class="msav-av" src="' + esc(photo) + '" alt="" loading="lazy">'
      : logo ? '<img class="msav-av msav-av--logo" src="' + esc(logo) + '" alt="" loading="lazy">'
      : '<span class="msav-av msav-av--ini" aria-hidden="true">' + esc(String(a.prenom || "?").charAt(0).toUpperCase()) + "</span>";
    var qui = [a.role, a.entreprise].filter(Boolean).map(esc).join(" · ");
    var meta = [a.apres ? "Après : " + esc(a.apres) : "", esc(mois(a.date))].filter(Boolean).join(" · ");
    return '<article class="msav-card"><div class="msav-who">' + av +
      '<div class="msav-id"><b>' + nom + "</b>" + (qui ? "<span>" + qui + "</span>" : "") + "</div>" +
      (photo && logo ? '<img class="msav-logo" src="' + esc(logo) + '" alt="' + esc(a.entreprise || "Logo") + '" loading="lazy">' : "") +
      '</div><div class="msav-stars" role="img" aria-label="Note : ' + n + ' sur 5">' + "★★★★★".slice(0, n) + "</div>" +
      '<p class="msav-txt">« ' + esc(a.texte) + " »</p>" + (meta ? '<p class="msav-meta">' + meta + "</p>" : "") + "</article>";
  }
  function render(list, section) {
    if (!list || !window.fetch) return;
    fetch(ROOT + "assets/avis/avis.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (arr) {
        var ok = (Array.isArray(arr) ? arr : []).filter(function (a) { return a && a.prenom && a.texte; });
        if (!ok.length) return;
        css();
        list.innerHTML = '<div class="msav-list">' + ok.map(card).join("") + "</div>";
        if (section) section.hidden = false;
        [].forEach.call(document.querySelectorAll("[data-avis-link]"), function (e) { e.hidden = false; });
      })
      .catch(function () {});
  }

  /* ---------- Dépôt ---------- */
  function formHTML() {
    return '<form class="msav-form" novalidate>' +
      '<div class="msav-row"><label><span>Prénom</span><input name="prenom" required maxlength="40" autocomplete="given-name"></label>' +
      '<label><span>Nom</span><input name="nom" maxlength="60" autocomplete="family-name"><small>Seule l’initiale sera affichée.</small></label></div>' +
      '<label><span>Vous êtes</span><select name="role" required><option value="">Choisir</option>' + ROLES.map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + "</select></label>" +
      '<label><span>Entreprise ou structure <em>(facultatif)</em></span><input name="entreprise" maxlength="80" autocomplete="organization"></label>' +
      '<fieldset class="msav-rate"><legend>Votre note</legend><div>' +
      [5, 4, 3, 2, 1].map(function (v) {
        return '<input type="radio" name="note" value="' + v + '" id="msav-n' + v + '"><label for="msav-n' + v + '" title="' + v + ' sur 5"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">' + v + " sur 5</span>★</label>";
      }).join("") + "</div></fieldset>" +
      '<label><span>Votre avis</span><textarea name="texte" rows="4" required maxlength="800" placeholder="Ce que MySam vous a apporté, concrètement."></textarea></label>' +
      '<label><span>Votre photo ou le logo de votre structure <em>(facultatif)</em></span><input type="file" name="image" accept="image/*"><small>Un visage ou un logo rend l’avis plus parlant.</small></label>' +
      '<div class="msav-kind" role="radiogroup" aria-label="Type d’image"><label><input type="radio" name="imageType" value="photo" checked> Ma photo</label><label><input type="radio" name="imageType" value="logo"> Le logo de ma structure</label></div>' +
      '<input type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">' +
      '<label class="msav-ok"><input type="checkbox" name="ok" required><span>J’accepte que MySam publie cet avis avec mon prénom, l’initiale de mon nom et, si je l’ajoute, ma photo ou mon logo.</span></label>' +
      '<p class="msav-err" role="alert" hidden></p>' +
      '<div><button type="submit" class="msav-btn">Envoyer mon avis</button></div></form>';
  }
  function wire(box, action) {
    var f = box.querySelector("form"), err = f.querySelector(".msav-err");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var E = f.elements, note = (f.querySelector('input[name="note"]:checked') || {}).value;
      var miss = !E.prenom.value.trim() ? "Indiquez votre prénom." : !E.role.value ? "Dites-nous qui vous êtes." :
        !note ? "Choisissez une note." : E.texte.value.trim().length < 10 ? "Écrivez votre avis en quelques mots." :
        !E.ok.checked ? "Cochez l’accord de publication." : "";
      if (miss) { err.textContent = miss; err.hidden = false; return; }
      err.hidden = true;
      var btn = f.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Envoi…";
      var file = E.image && E.image.files && E.image.files[0];
      var kind = (f.querySelector('input[name="imageType"]:checked') || {}).value || "photo";
      var payload = { prenom: E.prenom.value.trim(), nom: E.nom.value.trim(), role: E.role.value, entreprise: E.entreprise.value.trim(),
        note: note, texte: E.texte.value.trim(), apres: action, consent: true, site: E.site ? E.site.value : "", imageType: kind };
      shrink(file).then(function (dataUrl) {
        if (dataUrl) payload.image = dataUrl;
        return fetch(WORKER + "/avis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
          .then(function (r) { return r.ok; });
      }).catch(function () { return false; }).then(function (ok) {
        try { localStorage.setItem(SENT_KEY, "1"); } catch (e2) {}
        if (ok) {
          box.innerHTML = '<div class="msav-done"><p><b>Merci ' + esc(payload.prenom) + ".</b> Votre avis est bien arrivé.</p><p>MySam le relit puis le publie sur le site.</p></div>";
          return;
        }
        // repli : l'avis part par e-mail
        var txt = "Prénom : " + payload.prenom + "\nNom : " + payload.nom + "\nVous êtes : " + payload.role +
          "\nEntreprise ou structure : " + (payload.entreprise || "—") + "\nNote : " + note + " sur 5" +
          "\nAvis laissé après : " + action + "\n\nAvis :\n" + payload.texte +
          "\n\nJ’accepte que MySam publie cet avis avec mon prénom, l’initiale de mon nom et ma photo ou mon logo si je les joins.";
        var url = "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Avis MySam — " + action) + "&body=" + encodeURIComponent(txt);
        window.location.href = url;
        box.innerHTML = '<div class="msav-done"><p><b>Merci ' + esc(payload.prenom) + ".</b> Votre messagerie s’ouvre avec l’avis prêt à partir. Il ne reste qu’à l’envoyer, avec votre photo ou votre logo en pièce jointe si vous le souhaitez.</p>" +
          "<p>MySam le publie sur le site après vérification.</p>" +
          '<p class="msav-note">La messagerie ne s’est pas ouverte ? Copiez l’avis et envoyez-le à <b>' + EMAIL + "</b>.</p>" +
          '<div class="msav-acts"><button type="button" class="msav-btn msav-btn--ghost" data-copy>Copier l’avis</button></div></div>';
        var c = box.querySelector("[data-copy]");
        c.addEventListener("click", function () {
          var done = function () { c.textContent = "Avis copié"; };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () {});
        });
      });
    });
  }
  /* image réduite à 400 px pour l'envoi */
  function shrink(file) {
    return new Promise(function (resolve) {
      if (!file || !/^image\//.test(file.type) || file.size > 15e6) return resolve(null);
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var m = 400, w = im.naturalWidth, h = im.naturalHeight, r = Math.min(1, m / Math.max(w, h));
          var c = document.createElement("canvas"); c.width = Math.round(w * r); c.height = Math.round(h * r);
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
          var d = c.toDataURL("image/webp", 0.85);
          if (d.indexOf("data:image/webp") !== 0 || d.length > 400000) d = c.toDataURL("image/jpeg", 0.85);
          resolve(d.length < 410000 ? d : null);
        };
        im.onerror = function () { resolve(null); };
        im.src = fr.result;
      };
      fr.onerror = function () { resolve(null); };
      fr.readAsDataURL(file);
    });
  }
  function form(container, action) {
    if (!container) return;
    css(); action = String(action || "Accompagnement MySam").slice(0, 80);
    container.innerHTML = formHTML(); wire(container, action);
  }
  function open(action) {
    css();
    var d = document.createElement("dialog"); d.className = "msav-dlg"; d.setAttribute("aria-labelledby", "msav-t");
    d.innerHTML = '<div class="msav-head"><div><h2 id="msav-t">Votre avis sur MySam</h2><p>Après : ' + esc(action) + '</p></div><button type="button" class="msav-x" aria-label="Fermer">✕</button></div><div class="msav-body"></div>';
    document.body.appendChild(d);
    var body = d.querySelector(".msav-body"); body.innerHTML = formHTML(); wire(body, action);
    d.querySelector(".msav-x").addEventListener("click", function () { d.close(); });
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    d.addEventListener("close", function () { d.remove(); });
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
    var first = d.querySelector('input[name="prenom"]'); if (first) first.focus();
  }
  function invite(container, action) {
    if (!container || sent() || container.querySelector(".msav-invite")) return;
    css(); action = String(action || "").slice(0, 80);
    var el = document.createElement("aside"); el.className = "msav-invite"; el.setAttribute("aria-label", "Laisser un avis");
    el.innerHTML = "<div><b>Ça vous a été utile ?</b><p>Votre avis aide d’autres personnes à se lancer. Il est publié après vérification.</p></div>" +
      '<button type="button" class="msav-btn msav-btn--ghost">Laisser un avis</button>';
    el.querySelector("button").addEventListener("click", function () { open(action); });
    container.appendChild(el);
  }
  window.MySamAvis = { render: render, invite: invite, form: form };
})();
