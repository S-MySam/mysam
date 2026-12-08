/* Nails by Kelly : site public. Relais : voir _worker/nails-by-kelly-worker.js à la racine du dépôt. */
(() => {
  const API = window.KELLY_API || "https://nails-by-kelly.samuel-mauviard.workers.dev";
  const EMAIL = "nailsbykelly04@gmail.com";
  const $ = id => document.getElementById(id);
  let relais = false;

  // En-tête : liseré au défilement
  const entete = $("entete");
  const majOmbre = () => entete.classList.toggle("ombre", window.scrollY > 8);
  majOmbre(); window.addEventListener("scroll", majOmbre, { passive: true });

  const appel = (chemin, opts = {}, ms = 8000) => {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
    return fetch(API + chemin, { ...opts, signal: ctl.signal, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } })
      .then(async r => { clearTimeout(tm); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || "Erreur"); e.status = r.status; throw e; } return j; });
  };

  // Réglages modifiés par Kelly (tarifs, disponibilités, annonce, pause des demandes)
  const pret = appel("/reglages", {}, 6000).then(reg => {
    relais = true;
    document.querySelectorAll("[data-presta]").forEach(el => { const v = reg.tarifs && reg.tarifs[el.dataset.presta]; if (v) el.textContent = v; });
    if (reg.dispos) { $("dispos").textContent = reg.dispos; $("aide-dispos").textContent = reg.dispos; }
    if (reg.annonce) { $("annonce").textContent = reg.annonce; $("annonce").hidden = false; }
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
  $("photos").addEventListener("change", async e => {
    const err = $("err-photos"); err.hidden = true;
    const files = [...e.target.files].filter(f => f.type.startsWith("image/"));
    for (const f of files) {
      if (photos.length >= 3) { err.textContent = "3 photos au plus."; err.hidden = false; break; }
      try { photos.push(await reduire(f)); } catch { err.textContent = "Une photo n'a pas pu être lue. Essayez en JPEG ou PNG."; err.hidden = false; }
    }
    e.target.value = ""; vign();
  });

  // Demande de rendez-vous
  const form = $("form-rdv");
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const regles = [["nom", v => v.trim().length > 1], ["email", v => emailOk(v.trim())], ["presta", v => v !== ""], ["creneaux", v => v.trim().length > 2]];
  const val = id => $(id).value.trim();
  form.addEventListener("submit", async e => {
    e.preventDefault();
    let premier = null;
    for (const [id, ok] of regles) {
      const el = $(id), bon = ok(el.value);
      el.setAttribute("aria-invalid", bon ? "false" : "true"); $("err-" + id).hidden = bon;
      if (!bon && !premier) premier = el;
    }
    for (const id of ["majeur", "accord"]) { const c = $(id).checked; $("err-" + id).hidden = c; if (!c && !premier) premier = $(id); }
    if (premier) { premier.focus(); return; }

    const btn = $("envoyer"), statut = $("statut");
    btn.disabled = true; btn.textContent = "Envoi…"; statut.textContent = "";
    await pret;
    const donnees = { nom: val("nom"), email: val("email"), tel: val("tel"), presta: val("presta"), nailart: $("nailart").checked, forme: val("forme"), creneaux: val("creneaux"), message: val("message"), parrain: val("parrain"), photos, majeur: true, consentement: true, site: $("site").value };
    try {
      if (!relais) throw Object.assign(new Error("hors ligne"), { status: 0 });
      await appel("/rdv", { method: "POST", body: JSON.stringify(donnees) }, 20000);
      form.hidden = true; form.reset(); photos = []; vign();
      $("merci").hidden = false; $("merci").focus();
    } catch (err) {
      if (err.status >= 400 && err.status < 500) { statut.textContent = err.message; }
      else {
        // Relais injoignable : on prépare un mail à la place
        const corps = ["Bonjour Kelly,", "", "Je souhaite prendre rendez-vous.", "", "Nom : " + donnees.nom, "E-mail : " + donnees.email, donnees.tel ? "Téléphone : " + donnees.tel : "", "Prestation : " + donnees.presta + (donnees.nailart ? " + nail art" : ""), "Forme : " + (donnees.forme || "pas de préférence"), "Créneaux possibles : " + donnees.creneaux, donnees.message ? "Précisions : " + donnees.message : "", donnees.parrain ? "Recommandée par : " + donnees.parrain : "", "", "Je joins mes photos d'inspiration.", "", "Merci !"].filter(l => l !== "" || true).join("\n").replace(/\n{3,}/g, "\n\n");
        statut.textContent = "Votre messagerie s'ouvre avec votre demande. Ajoutez vos photos puis envoyez à " + EMAIL + ".";
        window.location.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Demande de rendez-vous · " + donnees.presta) + "&body=" + encodeURIComponent(corps);
      }
    } finally { btn.disabled = false; btn.textContent = "Envoyer ma demande"; }
  });
  form.querySelectorAll("input, select, textarea").forEach(el => el.addEventListener("input", () => {
    const err = $("err-" + el.id); if (err && !err.hidden) { el.setAttribute("aria-invalid", "false"); err.hidden = true; }
  }));
  ["majeur", "accord"].forEach(id => $(id).addEventListener("change", e => { if (e.target.checked) $("err-" + id).hidden = true; }));
  $("nouvelle").addEventListener("click", () => { $("merci").hidden = true; form.hidden = false; $("nom").focus(); });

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
