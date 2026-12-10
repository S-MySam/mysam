/* Nails by Kelly : ce qui sert sur toutes les pages (menu, boutons flottants, réglages de Kelly, avis, newsletter).
   Relais : _worker/nails-by-kelly-worker.js à la racine du dépôt. */
(() => {
  const API = window.KELLY_API || "https://nails-by-kelly.samuel-mauviard.workers.dev";
  const $ = id => document.getElementById(id);
  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Anciens liens vers la page unique (#rendez-vous, #prestations…) : on renvoie vers la bonne page
  const ANCRES = { "#rendez-vous": "reserver.html", "#prestations": "prestations.html", "#realisations": "realisations.html", "#offres": "offres.html", "#infos": "infos.html" };
  if (document.body.dataset.page === "accueil" && ANCRES[location.hash]) { location.replace(ANCRES[location.hash]); return; }

  const appel = (chemin, opts = {}, ms = 8000) => {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
    return fetch(API + chemin, { ...opts, signal: ctl.signal, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } })
      .then(async r => { clearTimeout(tm); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || "Erreur"); e.status = r.status; throw e; } return j; });
  };

  /* ---------- en-tête et menu ---------- */
  const entete = $("entete"), burger = $("burger"), menu = $("menu");
  const majOmbre = () => entete && entete.classList.toggle("ombre", window.scrollY > 8);
  majOmbre();

  function ouvrir(oui) {
    if (!burger || !menu) return;
    burger.setAttribute("aria-expanded", String(oui));
    document.documentElement.classList.toggle("menu-ouvert", oui);
    if (oui) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add("visible")); const l = menu.querySelector("a"); if (l) l.focus({ preventScroll: true }); }
    else { menu.classList.remove("visible"); setTimeout(() => { if (burger.getAttribute("aria-expanded") === "false") menu.hidden = true; }, reduit ? 0 : 200); }
  }
  if (burger) {
    burger.addEventListener("click", () => ouvrir(burger.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && burger.getAttribute("aria-expanded") === "true") { ouvrir(false); burger.focus(); } });
    menu.addEventListener("click", e => { if (e.target.closest("a")) ouvrir(false); });
    window.matchMedia("(min-width: 960px)").addEventListener("change", e => { if (e.matches) ouvrir(false); });
  }

  /* ---------- boutons flottants ---------- */
  const haut = $("vers-haut"), versRdv = $("vers-rdv");
  function majFlottants() {
    majOmbre();
    if (!haut) return;
    const long = document.documentElement.scrollHeight > window.innerHeight * 1.6;
    haut.hidden = !(long && window.scrollY > window.innerHeight * 0.6);
    // Le bouton rendez-vous s'efface quand le bandeau « Prendre rendez-vous » ou le pied est visible
    if (versRdv) {
      const fin = document.querySelector(".appel, .pied");
      const vu = fin && fin.getBoundingClientRect().top < window.innerHeight - 40;
      versRdv.classList.toggle("efface", !!vu);
    }
  }
  window.addEventListener("scroll", majFlottants, { passive: true });
  window.addEventListener("resize", majFlottants, { passive: true });
  majFlottants();
  if (haut) haut.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduit ? "auto" : "smooth" });
    const cible = $("contenu"); if (cible) { cible.setAttribute("tabindex", "-1"); cible.focus({ preventScroll: true }); }
  });

  /* ---------- photos choisies par Kelly ---------- */
  const SITE = ["cerise", "automne", "bordeaux", "fleurs", "lignes"];
  const ALT = { lignes: "Ongles courts naturels avec traits et points noirs minimalistes", fleurs: "Ongles courts rose pâle et cuivré avec petites fleurs marron", bordeaux: "Ongles amande bordeaux ornés de perles argentées", automne: "Ongles amande aux tons marron et écaille, fil doré", cerise: "Nail art cerises rouges et vert pastel" };
  function appliquerPhotos(photos) {
    document.querySelectorAll("[data-slot]").forEach(fig => {
      const v = photos[fig.dataset.slot]; if (v === undefined) return;
      const img = fig.querySelector("img");
      if (!v) {
        if (fig.hasAttribute("data-garder")) { fig.hidden = false; fig.classList.add("vide"); img.hidden = true; img.removeAttribute("src"); img.removeAttribute("srcset"); img.alt = ""; }
        else fig.hidden = true;
        return;
      }
      let src = "", alt = "Réalisation Nails by Kelly";
      if (v.startsWith("site:") && SITE.includes(v.slice(5))) {
        const n = v.slice(5); alt = ALT[n];
        src = "assets/img/" + n + (fig.hasAttribute("data-grand") && n !== "bordeaux" && n !== "fleurs" && n !== "lignes" ? "-1400" : "-700") + ".webp";
      } else if (v.startsWith("media:")) src = API + "/media?id=" + encodeURIComponent(v.slice(6));
      if (!src) return;
      fig.hidden = false; fig.classList.remove("vide"); img.hidden = false;
      if (img.getAttribute("src") !== src) { img.removeAttribute("srcset"); img.alt = alt; requestAnimationFrame(() => { img.src = src; }); }
    });
  }

  /* ---------- réglages de Kelly (tarifs, dispos, annonce, photos) ---------- */
  const pret = appel("/reglages", {}, 6000).then(reg => {
    document.querySelectorAll("[data-presta]").forEach(el => { const v = reg.tarifs && reg.tarifs[el.dataset.presta]; if (v) el.textContent = v; });
    if (reg.dispos) document.querySelectorAll("#dispos, #aide-dispos").forEach(el => { el.textContent = reg.dispos; });
    if (reg.annonce && $("annonce")) { $("annonce").textContent = reg.annonce; $("annonce").hidden = false; }
    if (reg.photos) appliquerPhotos(reg.photos);
    majFlottants();
    return reg;
  }).catch(() => null);

  // Avis publiés (accueil)
  if ($("avis-liste")) appel("/avis", {}, 6000).then(({ avis }) => {
    if (!avis || !avis.length) return;
    const liste = $("avis-liste");
    for (const a of avis.slice(0, 6)) {
      const fig = document.createElement("figure"); fig.className = "avis-item";
      const note = document.createElement("p"); note.className = "avis-note";
      const n = Math.round(a.note || 0);
      note.setAttribute("aria-label", "Note " + String(a.note).replace(".", ",") + " sur 5");
      note.textContent = "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);
      const q = document.createElement("blockquote"); q.textContent = a.texte;
      const c = document.createElement("figcaption"); c.textContent = a.nom;
      fig.append(note, q, c); liste.append(fig);
    }
    $("avis").hidden = false; majFlottants();
  }).catch(() => {});

  // Carte de fidélité d'exemple (page Offres) : carte.js est chargé après ce fichier
  document.addEventListener("DOMContentLoaded", () => {
    if (window.CarteFidelite && $("carte-demo")) CarteFidelite.monter($("carte-demo"), { nom: "Votre prénom", tampons: 4, exemple: true });
  });

  /* ---------- newsletter (pied de page) ---------- */
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const nl = $("form-nl");
  if (nl) nl.addEventListener("submit", async e => {
    e.preventDefault();
    const st = $("nl-statut"), email = $("nl-email").value.trim();
    if (!emailOk(email)) { st.textContent = "Indiquez une adresse e-mail valide."; return; }
    if (!$("nl-accord").checked) { st.textContent = "Cochez la case d'accord pour vous inscrire."; return; }
    if (!(await pret)) { st.textContent = "L'inscription n'est pas disponible pour le moment. Réessayez plus tard."; return; }
    try { await appel("/newsletter", { method: "POST", body: JSON.stringify({ email, consentement: true, site: $("nl-site").value }) }); st.textContent = "C'est noté, merci !"; e.target.reset(); }
    catch (err) { st.textContent = err.message || "L'inscription n'a pas fonctionné. Réessayez plus tard."; }
  });

  window.Kelly = { API, appel, pret, emailOk, reduit };
})();
