/* Nails by Kelly : page Réserver (formulaire en étapes). Utilise window.Kelly (assets/commun.js). */
(() => {
  const { appel, pret, emailOk, reduit } = window.Kelly || {};
  if (!appel) return;
  const EMAIL = "nailsbykelly04@gmail.com";
  const $ = id => document.getElementById(id);
  let jetonCliente = ""; try { jetonCliente = localStorage.getItem("kelly-cliente") || ""; } catch {}

  // Demandes en pause (réglage de Kelly)
  pret.then(reg => {
    if (reg && reg.reservationsOuvertes === false) {
      $("form-rdv").hidden = true;
      $("ferme").textContent = reg.messageFermeture || "Les demandes de rendez-vous sont en pause pour le moment. Écrivez-moi sur Instagram ou par e-mail.";
      $("ferme").hidden = false;
    }
  });

  // Cliente connectée : on préremplit
  if (jetonCliente) appel("/compte/moi", { headers: { Authorization: "Bearer " + jetonCliente } }, 6000).then(moi => {
    if (!$("nom").value) $("nom").value = moi.nom || "";
    if (!$("email").value) $("email").value = moi.email || "";
    $("connecte").textContent = "Connectée en tant que " + moi.nom + ". Vos informations sont déjà remplies.";
    $("connecte").hidden = false;
  }).catch(() => {});

  /* ---------- formulaire en étapes ---------- */
  const form = $("form-rdv");
  const etapes = [...form.querySelectorAll(".etape")];
  const noms = ["prestation", "style", "créneaux", "coordonnées"];
  let etape = 0;
  const val = id => $(id).value.trim();
  const presta = () => (form.querySelector('input[name="presta"]:checked') || {}).value || "";
  const forme = () => (form.querySelector('input[name="forme"]:checked') || {}).value || "";
  const montrer = (id, bon) => { const e = $("err-" + id); if (e) e.hidden = bon; const el = $(id); if (el && el.setAttribute) el.setAttribute("aria-invalid", bon ? "false" : "true"); return bon; };

  function valider(n) {
    if (n === 0) { const ok = !!presta(); $("err-presta").hidden = ok; if (!ok) form.querySelector('input[name="presta"]').focus(); return ok; }
    if (n === 2) { const ok = montrer("creneaux", val("creneaux").length > 2); if (!ok) $("creneaux").focus(); return ok; }
    if (n === 3) {
      let premier = null;
      if (!montrer("nom", val("nom").length > 1)) premier = premier || $("nom");
      if (!montrer("email", emailOk(val("email")))) premier = premier || $("email");
      for (const id of ["majeur", "accord"]) { const c = $(id).checked; $("err-" + id).hidden = c; if (!c) premier = premier || $(id); }
      if (premier) { premier.focus(); return false; }
    }
    return true;
  }
  function aller(n, sens = 1) {
    etapes[etape].hidden = true;
    etape = n;
    const el = etapes[etape];
    el.hidden = false;
    el.classList.remove("entre", "entre-retour"); void el.offsetWidth;
    if (!reduit) el.classList.add(sens > 0 ? "entre" : "entre-retour");
    form.querySelectorAll(".progres-points li").forEach((li, i) => { li.classList.toggle("actif", i === etape); li.classList.toggle("fait", i < etape); });
    $("progres-plein").style.width = (etape / (etapes.length - 1) * 100) + "%";
    $("precedent").hidden = etape === 0;
    $("suivant").hidden = etape === etapes.length - 1;
    $("envoyer").hidden = etape !== etapes.length - 1;
    $("etape-annonce").textContent = "Étape " + (etape + 1) + " sur 4 : " + noms[etape];
    if (etape === 3) {
      const morceaux = [presta() + ($("nailart").checked ? " + nail art" : ""), forme(), photos.length ? photos.length + " photo" + (photos.length > 1 ? "s" : "") : "", val("creneaux")].filter(Boolean);
      $("recap").textContent = morceaux.join(" · ");
    }
    const h = el.querySelector("h3"); if (h) h.focus({ preventScroll: true });
    const haut = form.getBoundingClientRect().top;
    if (haut < 0) form.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "start" });
  }
  $("suivant").addEventListener("click", () => { if (valider(etape)) aller(etape + 1, 1); });
  $("precedent").addEventListener("click", () => aller(etape - 1, -1));
  form.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT" && etape < 3) { e.preventDefault(); $("suivant").click(); } });
  form.querySelectorAll('input[name="presta"]').forEach(r => r.addEventListener("change", () => { $("err-presta").hidden = true; }));

  // Photos d'inspiration : réduites dans le navigateur avant l'envoi
  let photos = [];
  const reduire = file => new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const m = 1100, k = Math.min(1, m / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      ok(cv.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("illisible")); };
    img.src = url;
  });
  const vign = () => {
    const v = $("vignettes"); v.textContent = "";
    photos.forEach((p, i) => {
      const b = document.createElement("div"); b.className = "vignette";
      const im = document.createElement("img"); im.src = p; im.alt = "Photo d'inspiration " + (i + 1);
      const x = document.createElement("button"); x.type = "button"; x.textContent = "Retirer"; x.setAttribute("aria-label", "Retirer la photo " + (i + 1));
      x.onclick = () => { photos.splice(i, 1); vign(); };
      b.append(im, x); v.append(b);
    });
  };
  async function ajouterPhotos(files) {
    const err = $("err-photos"); err.hidden = true;
    for (const f of [...files].filter(f => f.type.startsWith("image/"))) {
      if (photos.length >= 3) { err.textContent = "3 photos au plus."; err.hidden = false; break; }
      try { photos.push(await reduire(f)); } catch { err.textContent = "Une photo n'a pas pu être lue. Essayez en JPEG ou PNG."; err.hidden = false; }
    }
    vign();
  }
  $("photos").addEventListener("change", e => { ajouterPhotos(e.target.files); e.target.value = ""; });
  const depot = $("depot");
  ["dragenter", "dragover"].forEach(t => depot.addEventListener(t, e => { e.preventDefault(); depot.classList.add("survol"); }));
  ["dragleave", "drop"].forEach(t => depot.addEventListener(t, e => { e.preventDefault(); depot.classList.remove("survol"); }));
  depot.addEventListener("drop", e => ajouterPhotos(e.dataTransfer.files));
  depot.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("photos").click(); } });
  depot.tabIndex = 0; depot.setAttribute("role", "button");

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (etape !== 3) { $("suivant").click(); return; }
    for (const n of [0, 2]) if (!valider(n)) { aller(n, -1); valider(n); return; }
    if (!valider(3)) return;
    const btn = $("envoyer"), statut = $("statut");
    btn.disabled = true; btn.textContent = "Envoi…"; statut.textContent = "";
    const relais = !!(await pret);
    const donnees = { nom: val("nom"), email: val("email"), tel: val("tel"), presta: presta(), nailart: $("nailart").checked, forme: forme(), creneaux: val("creneaux"), message: val("message"), parrain: val("parrain"), photos, majeur: true, consentement: true, site: $("site").value };
    try {
      if (!relais) throw Object.assign(new Error("hors ligne"), { status: 0 });
      await appel("/rdv", { method: "POST", body: JSON.stringify(donnees) }, 20000);
      form.hidden = true; form.reset(); photos = []; vign(); aller(0, -1);
      $("merci").hidden = false; $("merci").focus();
    } catch (err) {
      if (err.status >= 400 && err.status < 500) { statut.textContent = err.message; }
      else {
        // Relais injoignable : on prépare un mail à la place
        const corps = ["Bonjour Kelly,", "", "Je souhaite prendre rendez-vous.", "", "Nom : " + donnees.nom, "E-mail : " + donnees.email, donnees.tel ? "Téléphone : " + donnees.tel : null, "Prestation : " + donnees.presta + (donnees.nailart ? " + nail art" : ""), "Forme : " + (donnees.forme || "pas de préférence"), "Créneaux possibles : " + donnees.creneaux, donnees.message ? "Précisions : " + donnees.message : null, donnees.parrain ? "Recommandée par : " + donnees.parrain : null, "", "Je joins mes photos d'inspiration.", "", "Merci !"].filter(l => l !== null).join("\n");
        statut.textContent = "Votre messagerie s'ouvre avec votre demande. Ajoutez vos photos puis envoyez à " + EMAIL + ".";
        window.location.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Demande de rendez-vous · " + donnees.presta) + "&body=" + encodeURIComponent(corps);
      }
    } finally { btn.disabled = false; btn.textContent = "Envoyer ma demande"; }
  });
  ["nom", "email", "creneaux"].forEach(id => $(id).addEventListener("input", () => { if (!$("err-" + id).hidden) montrer(id, true); }));
  ["majeur", "accord"].forEach(id => $(id).addEventListener("change", e => { if (e.target.checked) $("err-" + id).hidden = true; }));
  $("nouvelle").addEventListener("click", () => { $("merci").hidden = true; form.hidden = false; aller(0, -1); });


  // Arrivée depuis une prestation : elle est déjà cochée, on passe directement au style
  const q = new URLSearchParams(location.search);
  if (q.get("nailart") === "1") $("nailart").checked = true;
  const choisie = q.get("presta") && [...form.querySelectorAll('input[name="presta"]')].find(r => r.value === q.get("presta"));
  if (choisie) {
    choisie.checked = true;
    etapes[0].hidden = true; etape = 1; etapes[1].hidden = false;
    form.querySelectorAll(".progres-points li").forEach((li, i) => { li.classList.toggle("actif", i === 1); li.classList.toggle("fait", i < 1); });
    $("progres-plein").style.width = (1 / (etapes.length - 1) * 100) + "%";
    $("precedent").hidden = false;
    $("etape-annonce").textContent = "Étape 2 sur 4 : style. Prestation choisie : " + choisie.value;
    $("choisie").textContent = "Prestation choisie : " + choisie.value + (q.get("nailart") === "1" ? " + nail art" : "");
    $("choisie").hidden = false;
  }
  form.querySelectorAll('input[name="presta"]').forEach(r => r.addEventListener("change", () => { $("choisie").hidden = true; }));
})();
