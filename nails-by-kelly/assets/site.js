/* Nails by Kelly : site public. Relais : _worker/nails-by-kelly-worker.js à la racine du dépôt. */
(() => {
  const API = window.KELLY_API || "https://nails-by-kelly.samuel-mauviard.workers.dev";
  const EMAIL = "nailsbykelly04@gmail.com";
  const $ = id => document.getElementById(id);
  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let relais = false;
  let jetonCliente = ""; try { jetonCliente = localStorage.getItem("kelly-cliente") || ""; } catch {}

  // En-tête : liseré au défilement
  const entete = $("entete");
  const majOmbre = () => entete.classList.toggle("ombre", window.scrollY > 8);
  majOmbre(); window.addEventListener("scroll", majOmbre, { passive: true });

  const appel = (chemin, opts = {}, ms = 8000) => {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
    return fetch(API + chemin, { ...opts, signal: ctl.signal, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } })
      .then(async r => { clearTimeout(tm); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || "Erreur"); e.status = r.status; throw e; } return j; });
  };

  // Carte de fidélité d'exemple (section Offres)
  if (window.CarteFidelite && $("carte-demo")) CarteFidelite.monter($("carte-demo"), { nom: "Votre prénom", tampons: 4, exemple: true });

  // Photos choisies par Kelly pour chaque emplacement
  const SITE = ["cerise", "automne", "bordeaux", "fleurs", "lignes"];
  const ALT = { lignes: "Ongles courts naturels avec traits et points noirs minimalistes", fleurs: "Ongles courts rose pâle et cuivré avec petites fleurs marron", bordeaux: "Ongles amande bordeaux ornés de perles argentées", automne: "Ongles amande aux tons marron et écaille, fil doré", cerise: "Nail art cerises rouges et vert pastel" };
  function appliquerPhotos(photos) {
    document.querySelectorAll("[data-slot]").forEach(fig => {
      const v = photos[fig.dataset.slot]; if (v === undefined) return;
      const img = fig.querySelector("img");
      if (!v) { fig.hidden = true; return; }
      let src = "", alt = "Réalisation Nails by Kelly";
      if (v.startsWith("site:") && SITE.includes(v.slice(5))) {
        const n = v.slice(5); alt = ALT[n];
        src = "assets/img/" + n + (fig.hasAttribute("data-grand") && n !== "bordeaux" && n !== "fleurs" && n !== "lignes" ? "-1400" : "-700") + ".webp";
      } else if (v.startsWith("media:")) src = API + "/media?id=" + encodeURIComponent(v.slice(6));
      if (!src) return;
      fig.hidden = false;
      if (img.getAttribute("src") !== src) { img.removeAttribute("srcset"); img.alt = alt; requestAnimationFrame(() => { img.src = src; }); }
    });
  }

  // Réglages modifiés par Kelly (tarifs, disponibilités, annonce, pause, photos)
  const pret = appel("/reglages", {}, 6000).then(reg => {
    relais = true;
    document.querySelectorAll("[data-presta]").forEach(el => { const v = reg.tarifs && reg.tarifs[el.dataset.presta]; if (v) el.textContent = v; });
    if (reg.dispos) { $("dispos").textContent = reg.dispos; $("aide-dispos").textContent = reg.dispos; }
    if (reg.annonce) { $("annonce").textContent = reg.annonce; $("annonce").hidden = false; }
    if (reg.photos) appliquerPhotos(reg.photos);
    if (reg.reservationsOuvertes === false) {
      $("form-rdv").hidden = true;
      $("ferme").textContent = reg.messageFermeture || "Les demandes de rendez-vous sont en pause pour le moment. Écrivez-moi sur Instagram ou par e-mail.";
      $("ferme").hidden = false;
    }
  }).catch(() => { relais = false; });

  // Avis publiés
  appel("/avis", {}, 6000).then(({ avis }) => {
    if (!avis || !avis.length) return;
    const liste = $("avis-liste");
    for (const a of avis.slice(0, 9)) {
      const fig = document.createElement("figure"); fig.className = "avis-item";
      const note = document.createElement("p"); note.className = "avis-note";
      const n = Math.round(a.note || 0);
      note.setAttribute("aria-label", "Note " + String(a.note).replace(".", ",") + " sur 5");
      note.textContent = "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);
      const q = document.createElement("blockquote"); q.textContent = a.texte;
      const c = document.createElement("figcaption"); c.textContent = a.nom;
      fig.append(note, q, c); liste.append(fig);
    }
    $("avis").hidden = false;
  }).catch(() => {});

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
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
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
    await pret;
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

  // Newsletter
  $("form-nl").addEventListener("submit", async e => {
    e.preventDefault();
    const st = $("nl-statut"), email = $("nl-email").value.trim();
    if (!emailOk(email)) { st.textContent = "Indiquez une adresse e-mail valide."; return; }
    if (!$("nl-accord").checked) { st.textContent = "Cochez la case d'accord pour vous inscrire."; return; }
    await pret;
    if (!relais) { st.textContent = "L'inscription n'est pas disponible pour le moment. Réessayez plus tard."; return; }
    try { await appel("/newsletter", { method: "POST", body: JSON.stringify({ email, consentement: true, site: $("nl-site").value }) }); st.textContent = "C'est noté, merci !"; e.target.reset(); }
    catch (err) { st.textContent = err.message || "L'inscription n'a pas fonctionné. Réessayez plus tard."; }
  });
})();
