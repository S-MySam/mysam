{
const API = window.KELLY_API || "https://nails-by-kelly.samuel-mauviard.workers.dev";
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let jeton = ""; try { jeton = localStorage.getItem("kelly-jeton") || ""; } catch {}
let D = null, onglet = "demandes", ouvert = {}, recherche = "";

const toast = t => { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3200); };
async function api(chemin, opts = {}) {
  const r = await fetch(API + chemin, { ...opts, headers: { "Content-Type": "application/json", Authorization: "Bearer " + jeton, ...(opts.headers || {}) } });
  if (r.status === 401) { deconnexion(); throw new Error("Session expirée, reconnectez-vous."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Erreur " + r.status);
  return j;
}
const post = (c, b) => api(c, { method: "POST", body: JSON.stringify(b) });
function deconnexion() { jeton = ""; try { localStorage.removeItem("kelly-jeton"); } catch {} $("ecran-app").hidden = true; $("deco").hidden = true; $("ecran-connexion").hidden = false; }

$("form-connexion").addEventListener("submit", async e => {
  e.preventDefault(); $("err-connexion").textContent = "";
  try {
    const r = await fetch(API + "/admin/connexion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: $("mdp").value }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Connexion impossible");
    jeton = j.token; try { localStorage.setItem("kelly-jeton", jeton); } catch {}
    $("mdp").value = ""; demarrer();
  } catch (err) { $("err-connexion").textContent = err.message === "Failed to fetch" ? "Le relais ne répond pas. Vérifiez votre connexion ou prévenez Sam." : err.message; }
});
$("deco").addEventListener("click", deconnexion);

async function charger() { D = await api("/admin/tout"); rendre(); }
async function demarrer() {
  $("ecran-connexion").hidden = true; $("ecran-app").hidden = false; $("deco").hidden = false;
  try { await charger(); } catch (e) { if (jeton) $("vue").innerHTML = `<p class="carte">${esc(e.message)}</p>`; }
}

/* ---------- utilitaires ---------- */
const auj = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
const dateFr = d => d ? new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z")) : "";
const heureFr = h => String(h || "").replace(":", " h ").replace(/ h 00$/, " h");
const quand = r => r.date ? dateFr(r.date) + (r.heure ? " à " + heureFr(r.heure) : "") : "";
const debutMs = r => r.date ? new Date(r.date + "T" + (r.heure || "12:00") + ":00").getTime() : 0;
const cliente = r => D.clientes[r.clienteId] || null;
const parId = id => (D.rdvs || []).find(r => r.id === id);

function aFaire() {
  const now = Date.now(), l = [];
  for (const r of D.rdvs) {
    if (r.statut === "demande") l.push({ r, t: "Nouvelle demande à traiter", o: "demandes" });
    if (r.statut === "confirme") {
      const d = debutMs(r) - now;
      if (!r.adresseEnvoyee && d > 0 && d <= 36 * 3600e3) l.push({ r, t: "Envoyer l'adresse (rendez-vous " + quand(r) + ")", o: "agenda" });
      if (!r.acompteRecu) l.push({ r, t: "Acompte pas encore reçu (" + quand(r) + ")", o: "agenda" });
      if (d < -2 * 3600e3) l.push({ r, t: "Rendez-vous passé : le marquer comme terminé", o: "agenda" });
    }
    if (r.statut === "termine" && !r.questionnaireEnvoye && now - debutMs(r) < 8 * 86400e3) l.push({ r, t: "Envoyer le questionnaire de satisfaction", o: "agenda" });
  }
  return l;
}

function rendre() {
  const nDem = D.rdvs.filter(r => r.statut === "demande").length;
  const nAvis = D.avis.filter(a => a.statut === "a_valider").length;
  const tabs = [["demandes", "Demandes", nDem], ["agenda", "Rendez-vous", 0], ["clientes", "Clientes", 0], ["avis", "Avis", nAvis], ["photos", "Photos", 0], ["newsletter", "Newsletter", 0], ["reglages", "Réglages", 0]];
  $("onglets").innerHTML = tabs.map(([k, l, n]) => `<button role="tab" aria-selected="${k === onglet}" data-o="${k}">${l}${n ? `<span class="pastille">${n}</span>` : ""}</button>`).join("");
  $("vue").innerHTML = ({ demandes: vDemandes, agenda: vAgenda, clientes: vClientes, avis: vAvis, photos: vPhotos, newsletter: vNewsletter, reglages: vReglages })[onglet]();
  chargerPhotos();
  if (window.CarteFidelite) document.querySelectorAll("[data-carte]").forEach(el => { const c = D.clientes[el.dataset.carte]; if (!c) return; const n = (c.visites || []).length; CarteFidelite.monter(el, { nom: c.nom, tampons: n > 0 && n % 10 === 0 ? 10 : n % 10, texture: false, inclinaison: false }); });
}
$("onglets").addEventListener("click", e => { const b = e.target.closest("button[data-o]"); if (b) { onglet = b.dataset.o; ouvert = {}; rendre(); window.scrollTo(0, 0); } });

/* ---------- vues ---------- */
function blocAvantages(c) {
  const f = c && D.fidelite[c.id]; if (!f) return "";
  return `<div class="avantages"><b>Ce rendez-vous sera sa ${f.prochaine}${f.prochaine === 1 ? "re" : "e"} visite.</b>${f.avantages.length ? "<ul>" + f.avantages.map(a => `<li>${esc(a.texte)}</li>`).join("") + "</ul>" : " Pas de réduction."}</div>`;
}
function infosRdv(r) {
  const c = cliente(r);
  return `<p class="meta">${esc(r.email)}${r.tel ? " · " + esc(r.tel) : ""} · demandé le ${esc(dateFr(r.cree.slice(0, 10)))}</p>
    <p class="ligne"><b>${esc(r.presta)}</b>${r.nailart ? " + nail art" : ""}${r.forme ? " · forme " + esc(r.forme) : ""}</p>
    ${r.creneaux ? `<p class="ligne"><b>Créneaux proposés :</b> ${esc(r.creneaux)}</p>` : ""}
    ${r.message ? `<p class="ligne"><b>Précisions :</b> ${esc(r.message)}</p>` : ""}
    ${c && c.allergies ? `<p class="ligne"><b>Allergies (fiche) :</b> ${esc(c.allergies)}</p>` : ""}
    ${r.parrain ? `<p class="ligne"><b>Recommandée par :</b> ${esc(r.parrain)}${c && c.parrainId && D.clientes[c.parrainId] ? " (fiche trouvée)" : " (personne introuvable dans le carnet)"}</p>` : ""}
    ${r.photos ? `<div class="photos">${Array.from({ length: r.photos }, (_, i) => `<img data-photo="${r.id}:${i}" alt="Photo d'inspiration ${i + 1}">`).join("")}</div>` : ""}`;
}
function panneauMail(r, type) {
  return `<div class="panneau" id="mail-${r.id}-${type}"><p class="meta">Préparation du mail…</p></div>`;
}
function vDemandes() {
  const l = D.rdvs.filter(r => r.statut === "demande");
  const f = aFaire().filter(x => x.o !== "demandes");
  let h = `<h1>Demandes</h1>`;
  if (f.length) h += `<div class="carte"><h3>À faire</h3><ul class="faire">${f.slice(0, 8).map(x => `<li>${esc(x.r.nom)} : ${esc(x.t)}</li>`).join("")}</ul><div class="actions"><button class="btn btn-ligne btn-s" data-act="vers" data-o="agenda">Voir les rendez-vous</button></div></div>`;
  if (!l.length) return h + `<p class="vide">Aucune nouvelle demande.</p>`;
  return h + l.map(r => `<article class="carte"><h3>${esc(r.nom)} <span class="etat alerte">Nouvelle</span></h3>${infosRdv(r)}${blocAvantages(cliente(r))}
    ${ouvert[r.id] === "confirmer" ? `<form class="panneau" data-form="confirmer" data-id="${r.id}"><div class="grille2"><div class="champ"><label>Date</label><input type="date" name="date" min="${auj()}" required></div><div class="champ"><label>Heure</label><input type="time" name="heure" step="900" required></div></div><button class="btn btn-plein btn-s">Confirmer le rendez-vous</button></form>` : ""}
    ${ouvert[r.id] === "refus" ? panneauMail(r, "refus") : ""}
    <div class="actions"><button class="btn btn-plein btn-s" data-act="ouvrir" data-id="${r.id}" data-v="confirmer">Confirmer</button><button class="btn btn-ligne btn-s" data-act="refuser" data-id="${r.id}">Pas de place</button><button class="btn btn-danger btn-s" data-act="supprimer" data-id="${r.id}">Supprimer</button></div></article>`).join("");
}
function vAgenda() {
  const now = Date.now();
  const conf = D.rdvs.filter(r => r.statut === "confirme").sort((a, b) => debutMs(a) - debutMs(b));
  const finis = D.rdvs.filter(r => ["termine", "annule", "refuse"].includes(r.statut)).sort((a, b) => debutMs(b) - debutMs(a)).slice(0, 30);
  let h = `<h1>Rendez-vous</h1>`;
  h += conf.length ? conf.map(r => {
    const c = cliente(r), passe = debutMs(r) < now;
    return `<article class="carte"><h3>${esc(quand(r))} <span class="etat${passe ? " alerte" : ""}">${passe ? "À terminer" : "Confirmé"}</span></h3><p class="ligne"><b>${esc(r.nom)}</b></p>${infosRdv(r)}${blocAvantages(c)}
      <div class="actions">
        <label class="case"><input type="checkbox" data-coche="acompte" data-id="${r.id}" ${r.acompteRecu ? "checked" : ""}> Acompte reçu</label>
        <label class="case"><input type="checkbox" data-coche="adresseEnvoyee" data-id="${r.id}" ${r.adresseEnvoyee ? "checked" : ""}> Adresse envoyée</label>
      </div>
      ${ouvert[r.id] && ouvert[r.id].startsWith("mail:") ? panneauMail(r, ouvert[r.id].slice(5)) : ""}
      ${ouvert[r.id] === "terminer" ? `<form class="panneau" data-form="terminer" data-id="${r.id}"><div class="grille2"><div class="champ"><label>Prix payé (€)</label><input name="prix" inputmode="decimal" required></div>${c && c.credit > 0 ? `<div class="champ"><label>Crédit parrainage utilisé (€)</label><input name="credit" inputmode="decimal" value="0"></div>` : ""}</div><button class="btn btn-plein btn-s">Enregistrer la visite</button></form>` : ""}
      ${ouvert[r.id] === "deplacer" ? `<form class="panneau" data-form="confirmer" data-id="${r.id}"><div class="grille2"><div class="champ"><label>Nouvelle date</label><input type="date" name="date" value="${esc(r.date)}" required></div><div class="champ"><label>Heure</label><input type="time" name="heure" step="900" value="${esc(r.heure)}" required></div></div><button class="btn btn-plein btn-s">Déplacer</button></form>` : ""}
      <div class="actions">
        <button class="btn btn-ligne btn-s" data-act="mail" data-id="${r.id}" data-v="confirmation">Mail de confirmation</button>
        <button class="btn btn-ligne btn-s" data-act="mail" data-id="${r.id}" data-v="adresse">Mail avec l'adresse</button>
        <button class="btn btn-plein btn-s" data-act="ouvrir" data-id="${r.id}" data-v="terminer">Terminé</button>
        <button class="btn btn-ligne btn-s" data-act="ouvrir" data-id="${r.id}" data-v="deplacer">Déplacer</button>
        <button class="btn btn-danger btn-s" data-act="annuler" data-id="${r.id}">Annuler</button>
      </div></article>`;
  }).join("") : `<p class="vide">Aucun rendez-vous à venir.</p>`;
  h += `<h2>Historique</h2>` + (finis.length ? finis.map(r => `<article class="carte"><h3>${esc(r.nom)} <span class="etat gris">${{ termine: "Terminé", annule: "Annulé", refuse: "Pas de place" }[r.statut]}</span></h3><p class="meta">${esc(quand(r) || dateFr(r.cree.slice(0, 10)))} · ${esc(r.presta)}${r.prixPaye != null ? " · " + esc(r.prixPaye) + " €" : ""}${r.statut === "annule" && r.acompteRecu ? (r.remboursement ? " · acompte à rembourser" : " · annulé moins de 48 h avant, acompte gardé") : ""}</p>
    ${ouvert[r.id] && ouvert[r.id].startsWith("mail:") ? panneauMail(r, ouvert[r.id].slice(5)) : ""}
    <div class="actions">${r.statut === "termine" ? `<label class="case"><input type="checkbox" data-coche="questionnaireEnvoye" data-id="${r.id}" ${r.questionnaireEnvoye ? "checked" : ""}> Questionnaire envoyé</label><button class="btn btn-ligne btn-s" data-act="mail" data-id="${r.id}" data-v="questionnaire">Mail questionnaire</button>` : ""}${r.statut === "annule" ? `<button class="btn btn-ligne btn-s" data-act="mail" data-id="${r.id}" data-v="annulation">Mail d'annulation</button><button class="btn btn-ligne btn-s" data-act="rouvrir" data-id="${r.id}">Rétablir</button>` : ""}</div></article>`).join("") : `<p class="vide">Rien pour le moment.</p>`);
  return h;
}
function vClientes() {
  const q = recherche.toLowerCase();
  const l = Object.values(D.clientes).filter(c => !q || [c.nom, c.email, c.instagram, c.tel].join(" ").toLowerCase().includes(q)).sort((a, b) => a.nom.localeCompare(b.nom));
  let h = `<h1>Clientes</h1><p class="sous">${Object.keys(D.clientes).length} fiche(s). Une fiche se crée toute seule à chaque nouvelle demande.</p>
    <p style="margin-top:12px"><input class="recherche" id="recherche" type="search" placeholder="Chercher un nom, un e-mail…" value="${esc(recherche)}" aria-label="Chercher une cliente"></p>
    <div class="actions"><button class="btn btn-plein btn-s" data-act="ouvrir" data-id="nouvelle" data-v="fiche">Ajouter une cliente</button></div>`;
  if (ouvert.nouvelle === "fiche") h += ficheForm({ id: "", nom: "", email: "", tel: "", instagram: "", allergies: "", etatOngle: "", notes: "" });
  if (!l.length) return h + `<p class="vide">Aucune fiche.</p>`;
  return h + l.map(c => {
    const f = D.fidelite[c.id] || { carte: 1, prochaine: 1, avantages: [] };
    const nb = (c.visites || []).length, plein = nb > 0 && nb % 10 === 0 ? 10 : nb % 10, total = (c.visites || []).reduce((s, v) => s + (Number(v.prix) || 0), 0);
    const parrain = c.parrainId && D.clientes[c.parrainId] ? D.clientes[c.parrainId].nom : c.parrain;
    const filleules = Object.values(D.clientes).filter(x => x.parrainId === c.id).map(x => x.nom);
    return `<article class="carte"><h3>${esc(c.nom)}${c.credit > 0 ? ` <span class="etat">Crédit ${esc(c.credit)} €</span>` : ""}</h3>
      <p class="meta">${esc(c.email || "pas d'e-mail")}${c.tel ? " · " + esc(c.tel) : ""}${c.instagram ? " · @" + esc(c.instagram) : ""}</p>
      <p class="ligne">${nb} visite(s) · ${total.toLocaleString("fr-FR")} € au total</p>
      <div class="cf-mini" data-carte="${c.id}"></div>
      ${(() => { const rs = D.rdvs.filter(r => r.clienteId === c.id); const venir = rs.filter(r => r.statut === "demande" || r.statut === "confirme"); return rs.length ? `<ul class="rdv-mini">${venir.map(r => `<li><b>${r.statut === "demande" ? "Demande" : "À venir"}</b> : ${esc(r.presta)}${r.date ? " · " + esc(quand(r)) : ""}</li>`).join("")}${(c.visites || []).slice(-3).reverse().map(v => `<li>Passé : ${esc(v.presta)} · ${esc(v.date)} · ${esc(v.prix)} €</li>`).join("")}</ul>` : ""; })()}
      <p class="ligne"><b>Espace cliente :</b> ${c.compte ? "compte créé" : "pas encore de compte"} · code <span class="code">${esc(c.code || "")}</span> <button class="lien" data-act="code" data-id="${c.id}">Nouveau code</button></p>
      ${c.allergies ? `<p class="ligne"><b>Allergies :</b> ${esc(c.allergies)}</p>` : ""}
      ${c.etatOngle ? `<p class="ligne"><b>État de l'ongle :</b> ${esc(c.etatOngle)}</p>` : ""}
      ${c.notes ? `<p class="ligne"><b>Notes :</b> ${esc(c.notes)}</p>` : ""}
      ${parrain ? `<p class="ligne"><b>Recommandée par :</b> ${esc(parrain)}</p>` : ""}
      ${filleules.length ? `<p class="ligne"><b>A recommandé :</b> ${esc(filleules.join(", "))}</p>` : ""}
      ${blocAvantages(c)}
      ${ouvert[c.id] === "fiche" ? ficheForm(c) : ""}
      ${ouvert[c.id] === "visites" ? `<div class="panneau"><table><thead><tr><th>Date</th><th>Prestation</th><th class="n">Prix</th></tr></thead><tbody>${(c.visites || []).slice().reverse().map(v => `<tr><td>${esc(v.date)}</td><td>${esc(v.presta)}</td><td class="n">${esc(v.prix)} €</td></tr>`).join("") || `<tr><td colspan="3">Aucune visite</td></tr>`}</tbody></table>
        <form data-form="visite" data-id="${c.id}" class="grille2"><div class="champ"><label>Date</label><input type="date" name="date" value="${auj()}" required></div><div class="champ"><label>Prestation</label><input name="presta" required></div><div class="champ"><label>Prix (€)</label><input name="prix" inputmode="decimal" required></div><div class="champ" style="align-self:end"><button class="btn btn-ligne btn-s">Ajouter une visite passée</button></div></form></div>` : ""}
      <div class="actions"><button class="btn btn-ligne btn-s" data-act="ouvrir" data-id="${c.id}" data-v="fiche">Modifier</button><button class="btn btn-ligne btn-s" data-act="ouvrir" data-id="${c.id}" data-v="visites">Visites</button>${c.credit > 0 ? `<button class="btn btn-ligne btn-s" data-act="credit" data-id="${c.id}">Crédit utilisé</button>` : ""}<button class="btn btn-danger btn-s" data-act="suppr-cliente" data-id="${c.id}">Supprimer la fiche</button></div></article>`;
  }).join("");
}
function ficheForm(c) {
  const autres = Object.values(D.clientes).filter(x => x.id !== c.id).sort((a, b) => a.nom.localeCompare(b.nom));
  return `<form class="panneau" data-form="fiche" data-id="${esc(c.id)}"><div class="grille2">
    <div class="champ"><label>Nom</label><input name="nom" value="${esc(c.nom)}" required></div>
    <div class="champ"><label>E-mail</label><input name="email" type="email" value="${esc(c.email)}" ${c.id ? "readonly" : ""}></div>
    <div class="champ"><label>Téléphone</label><input name="tel" value="${esc(c.tel)}"></div>
    <div class="champ"><label>Instagram</label><input name="instagram" value="${esc(c.instagram)}"></div></div>
    <div class="champ"><label>Allergies</label><textarea name="allergies">${esc(c.allergies)}</textarea></div>
    <div class="champ"><label>État de l'ongle</label><textarea name="etatOngle">${esc(c.etatOngle)}</textarea></div>
    <div class="champ"><label>Notes</label><textarea name="notes">${esc(c.notes)}</textarea></div>
    <div class="champ"><label>Recommandée par</label><select name="parrainId"><option value="">Personne</option>${autres.map(a => `<option value="${a.id}" ${c.parrainId === a.id ? "selected" : ""}>${esc(a.nom)}</option>`).join("")}</select></div>
    ${c.id ? "" : `<label class="case"><input type="checkbox" name="accord" required> La cliente est d'accord pour que je garde ces informations.</label>`}
    <button class="btn btn-plein btn-s">Enregistrer</button></form>`;
}
function vAvis() {
  const grp = [["a_valider", "À valider", "Ces clientes acceptent d'être publiées. Relisez avant de publier."], ["publie", "Publiés sur le site", ""], ["prive", "Questionnaires privés", "Retours sans publication : pour vous seule."], ["masque", "Masqués", ""]];
  let h = `<h1>Avis</h1><p class="sous">Lien du questionnaire à envoyer : <a href="${esc(D.config.siteUrl)}/avis.html" target="_blank" rel="noopener">${esc(D.config.siteUrl)}/avis.html</a></p>`;
  for (const [k, t, s] of grp) {
    const l = D.avis.filter(a => a.statut === k);
    h += `<h2>${t} (${l.length})</h2>${s ? `<p class="sous">${s}</p>` : ""}` + (l.length ? l.map(a => `<article class="carte"><h3>${esc(a.nom || "Anonyme")} <span class="etat">${esc(String(a.moyenne).replace(".", ","))} / 5</span></h3><p class="meta">${esc(dateFr(a.cree.slice(0, 10)))} · ${Object.entries(a.notes).map(([n, v]) => ({ accueil: "Accueil", proprete: "Propreté", qualite: "Qualité", resultat: "Résultat", prix: "Qualité/prix" }[n] + " " + v)).join(" · ")}</p>
      ${a.texte ? `<p class="ligne"><b>Avis public :</b> « ${esc(a.texte)} »</p>` : ""}${a.apprecie ? `<p class="ligne"><b>Le plus apprécié :</b> ${esc(a.apprecie)}</p>` : ""}${a.ameliorer ? `<p class="ligne"><b>À améliorer :</b> ${esc(a.ameliorer)}</p>` : ""}${a.souhait ? `<p class="ligne"><b>Prestation souhaitée :</b> ${esc(a.souhait)}</p>` : ""}
      <div class="actions">${a.texte && a.statut !== "publie" ? `<button class="btn btn-plein btn-s" data-act="avis" data-id="${a.id}" data-v="publier">Publier</button>` : ""}${a.statut === "publie" ? `<button class="btn btn-ligne btn-s" data-act="avis" data-id="${a.id}" data-v="masquer">Retirer du site</button>` : ""}<button class="btn btn-danger btn-s" data-act="avis" data-id="${a.id}" data-v="supprimer">Supprimer</button></div></article>`).join("") : `<p class="vide">Aucun.</p>`);
  }
  return h;
}
const urlPhoto = v => !v ? "" : v.startsWith("site:") ? "../assets/img/" + v.slice(5) + "-700.webp" : v.startsWith("media:") ? API + "/media?id=" + encodeURIComponent(v.slice(6)) : "";
function vPhotos() {
  const ph = D.reglages.photos || {};
  const biblio = D.sitePhotos.map(n => "site:" + n).concat(D.medias.map(m => "media:" + m.id));
  let h = `<h1>Photos du site</h1><p class="sous">Choisissez la photo de chaque emplacement. Elle change sur le site tout de suite.</p>
    <div class="carte"><h3>Ajouter mes photos</h3><p class="meta">Elles sont réduites automatiquement. ${D.medias.length} / 80.</p>
    <div class="actions"><label class="btn btn-plein btn-s" for="ajout-photos">Choisir des photos</label><input id="ajout-photos" type="file" accept="image/*" multiple class="sr"></div><p class="meta" id="ajout-statut" role="status"></p></div>
    <div class="emplacements">`;
  for (const e of D.emplacements) {
    const v = ph[e.cle] || "", u = urlPhoto(v);
    h += `<article class="carte"><div class="empl">${u ? `<img class="empl-img" src="${esc(u)}" alt="">` : `<span class="empl-img">Pas de photo</span>`}<div><h3>${esc(e.nom)}</h3><div class="actions"><button class="btn btn-ligne btn-s" data-act="ouvrir" data-id="${esc(e.cle)}" data-v="choisir">${ouvert[e.cle] === "choisir" ? "Fermer" : "Changer"}</button>${v && !e.cle.startsWith("galerie:1") && e.cle !== "accroche" ? `<button class="btn btn-ligne btn-s" data-act="photo" data-id="${esc(e.cle)}" data-v="">Retirer</button>` : ""}</div></div></div>
      ${ouvert[e.cle] === "choisir" ? `<div class="biblio">${biblio.map(b => `<button class="${b === v ? "choisie" : ""}" data-act="photo" data-id="${esc(e.cle)}" data-v="${esc(b)}" aria-label="Choisir cette photo"><img src="${esc(urlPhoto(b))}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}</article>`;
  }
  h += `</div><h2>Mes photos ajoutées</h2>` + (D.medias.length ? `<div class="biblio">${D.medias.map(m => `<div class="biblio-item"><img src="${esc(urlPhoto("media:" + m.id))}" alt="" loading="lazy" style="aspect-ratio:1;object-fit:cover;width:100%;border-radius:10px"><button class="lien" data-act="suppr-media" data-id="${m.id}">Supprimer</button></div>`).join("")}</div>` : `<p class="vide">Aucune pour le moment. Les 5 photos de départ restent disponibles.</p>`);
  return h;
}
async function reduirePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 1400 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    return { data: cv.toDataURL("image/jpeg", 0.82), w: cv.width, h: cv.height };
  } finally { URL.revokeObjectURL(url); }
}
document.addEventListener("change", async e => {
  if (e.target.id !== "ajout-photos") return;
  const files = [...e.target.files]; let n = 0;
  for (const f of files) { $("ajout-statut").textContent = "Envoi " + (n + 1) + " / " + files.length + "…"; try { await post("/admin/media", await reduirePhoto(f)); n++; } catch (err) { toast(err.message); } }
  toast(n + " photo" + (n > 1 ? "s" : "") + " ajoutée" + (n > 1 ? "s" : "")); await charger();
});
function vNewsletter() {
  const l = D.newsletter;
  const modele = "Objet : Des nouvelles de Nails by Kelly\n\nBonjour,\n\nMerci de suivre Nails by Kelly. Voici les nouveautés du moment :\n\n- [une nouveauté, une nouvelle couleur, une technique]\n- [une offre, par exemple le parrainage : 5 € pour vous et 5 € pour la personne que vous recommandez]\n- [mes disponibilités des prochaines semaines]\n\nPour prendre rendez-vous : " + D.config.siteUrl + "/#rendez-vous\n\nÀ bientôt,\nKelly\n\nVous ne voulez plus recevoir ces e-mails ? Répondez simplement « stop ».";
  return `<h1>Newsletter</h1><p class="sous">${l.length} inscrit(s). Envoyez votre message depuis votre messagerie, adresses en copie cachée (Cci).</p>
    <div class="actions"><button class="btn btn-plein btn-s" data-act="copier" data-txt="${esc(l.map(x => x.email).join(", "))}" ${l.length ? "" : "disabled"}>Copier toutes les adresses</button><button class="btn btn-ligne btn-s" data-act="copier" data-txt="${esc(modele)}">Copier le modèle de mail</button></div>
    <div class="carte"><h3>Modèle du premier mail</h3><div class="mail-texte">${esc(modele)}</div></div>
    ${l.length ? `<div class="carte"><table><tbody>${l.map(x => `<tr><td>${esc(x.email)}</td><td class="n">${esc(x.cree.slice(0, 10))}</td><td class="n"><button class="lien" data-act="desinscrire" data-v="${esc(x.email)}">Retirer</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="vide">Pas encore d'inscrit.</p>`}`;
}
function vReglages() {
  const r = D.reglages;
  return `<h1>Réglages du site</h1><p class="sous">Ce que vous changez ici apparaît sur le site tout de suite.</p>
  <form class="carte panneau" data-form="reglages" style="border-top:1px solid var(--ligne)">
    <h3>Tarifs</h3><div class="grille2">${Object.entries(r.tarifs).map(([k, v]) => `<div class="champ"><label>${esc(k)}</label><input name="tarif:${esc(k)}" value="${esc(v)}"></div>`).join("")}</div>
    <div class="champ"><label>Disponibilités affichées</label><textarea name="dispos" placeholder="Laisser vide pour garder le texte habituel">${esc(r.dispos)}</textarea></div>
    <div class="champ"><label>Annonce en haut du site <span class="aide">(vide = pas d'annonce)</span></label><input name="annonce" value="${esc(r.annonce)}" placeholder="Ex. : Fermé du 24 au 26 décembre"></div>
    <label class="case"><input type="checkbox" name="ouvert" ${r.reservationsOuvertes ? "checked" : ""}> Les clientes peuvent envoyer des demandes de rendez-vous</label>
    <div class="champ"><label>Message si les demandes sont fermées</label><input name="messageFermeture" value="${esc(r.messageFermeture)}" placeholder="Ex. : Je reprends les rendez-vous le 2 janvier"></div>
    <button class="btn btn-plein">Enregistrer</button></form>
  <div class="carte"><h3>Mails automatiques</h3><p class="ligne">${D.config.mailsAuto ? "Activés : l'adresse part toute seule 24 h avant et le questionnaire le lendemain." : "Pas encore activés. Les mails sont préparés ici : vous les envoyez depuis votre messagerie en un clic."}</p>
  <p class="ligne">Adresse : ${D.config.adresse ? "ajoutée automatiquement au mail" : "vous l'ajoutez vous-même dans le mail avant de l'envoyer"} · IBAN pour l'acompte : ${D.config.iban ? "réglé" : "<b>pas encore réglé (demandez à Sam)</b>"}</p></div>
  <form class="carte panneau" data-form="mdp" style="border-top:1px solid var(--ligne)">
    <h3>Changer mon mot de passe</h3><p class="ligne">10 caractères au moins. Les autres appareils connectés seront déconnectés.</p>
    <div class="grille2"><div class="champ"><label for="mdp-ancien">Mot de passe actuel</label><input id="mdp-ancien" name="ancien" type="password" autocomplete="current-password" required></div>
    <div class="champ"><label for="mdp-nouveau">Nouveau mot de passe</label><input id="mdp-nouveau" name="nouveau" type="password" autocomplete="new-password" minlength="10" required></div></div>
    <div class="champ"><label for="mdp-confirme">Nouveau mot de passe, une deuxième fois</label><input id="mdp-confirme" name="confirme" type="password" autocomplete="new-password" minlength="10" required></div>
    <button class="btn btn-plein">Changer le mot de passe</button></form>`;
}

/* ---------- photos (avec le jeton) ---------- */
async function chargerPhotos() {
  for (const img of document.querySelectorAll("img[data-photo]:not([src])")) {
    const [rdv, n] = img.dataset.photo.split(":");
    try { const r = await fetch(API + "/admin/photo?rdv=" + rdv + "&n=" + n, { headers: { Authorization: "Bearer " + jeton } }); if (r.ok) img.src = URL.createObjectURL(await r.blob()); } catch {}
  }
}

/* ---------- mails ---------- */
async function ouvrirMail(r, type) {
  ouvert = { [r.id]: "mail:" + type }; rendre();
  const zone = $("mail-" + r.id + "-" + type);
  try {
    const m = await api("/admin/mail?rdv=" + r.id + "&type=" + type);
    const lien = "mailto:" + encodeURIComponent(m.to) + "?subject=" + encodeURIComponent(m.sujet) + "&body=" + encodeURIComponent(m.texte);
    const flag = { adresse: "adresseEnvoyee", questionnaire: "questionnaireEnvoye" }[type];
    zone.innerHTML = `<p class="meta">À : ${esc(m.to)} · Objet : ${esc(m.sujet)}</p><div class="mail-texte">${esc(m.texte)}</div>
      <div class="actions"><a class="btn btn-plein btn-s" href="${esc(lien)}">Ouvrir dans ma messagerie</a><button class="btn btn-ligne btn-s" data-act="copier" data-txt="${esc(m.texte)}">Copier le texte</button>${D.config.mailsAuto ? `<button class="btn btn-ligne btn-s" data-act="envoyer" data-id="${r.id}" data-v="${type}">Envoyer maintenant</button>` : ""}${flag ? `<button class="btn btn-ligne btn-s" data-act="marquer" data-id="${r.id}" data-v="${flag}">C'est envoyé</button>` : ""}</div>`;
  } catch (e) { zone.innerHTML = `<p class="erreur">${esc(e.message)}</p>`; }
}

/* ---------- clics ---------- */
document.addEventListener("click", async e => {
  const img = e.target.closest("img[data-photo]");
  if (img && img.src) { const l = document.createElement("div"); l.className = "loupe"; l.innerHTML = `<img src="${img.src}" alt="${esc(img.alt)}">`; l.onclick = () => l.remove(); document.body.append(l); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const { act, id, v } = b.dataset, r = id ? parId(id) : null;
  try {
    if (act === "vers") { onglet = b.dataset.o; ouvert = {}; rendre(); return; }
    if (act === "ouvrir") { ouvert = ouvert[id] === v ? {} : { [id]: v }; rendre(); const f = document.querySelector(`[data-id="${id}"] input, form[data-id="${id}"] input`); if (f) f.focus(); return; }
    if (act === "copier") { await navigator.clipboard.writeText(b.dataset.txt); toast("Copié"); return; }
    if (act === "mail") return ouvrirMail(r, v);
    if (act === "refuser") { await post("/admin/rdv", { id, action: "refuser" }); await charger(); onglet = "agenda"; return ouvrirMail(parId(id), "refus"); }
    if (act === "annuler") { if (!confirm("Annuler ce rendez-vous ?")) return; await post("/admin/rdv", { id, action: "annuler" }); await charger(); return ouvrirMail(parId(id), "annulation"); }
    if (act === "rouvrir") { await post("/admin/rdv", { id, action: "rouvrir" }); toast("Rendez-vous rétabli"); return charger(); }
    if (act === "supprimer") { if (!confirm("Supprimer cette demande ?")) return; await post("/admin/rdv", { id, action: "supprimer" }); toast("Demande supprimée"); return charger(); }
    if (act === "marquer") { await post("/admin/rdv", { id, action: v, valeur: true }); ouvert = {}; toast("C'est noté"); return charger(); }
    if (act === "envoyer") { b.disabled = true; await post("/admin/mail", { rdv: id, type: v }); ouvert = {}; toast("Mail envoyé"); return charger(); }
    if (act === "avis") { if (v === "supprimer" && !confirm("Supprimer cet avis ?")) return; await post("/admin/avis", { id, action: v }); toast(v === "publier" ? "Avis publié sur le site" : "C'est fait"); return charger(); }
    if (act === "credit") { const c = D.clientes[id]; const m = prompt("Crédit utilisé (en €) :", String(c.credit)); if (m == null) return; await post("/admin/cliente/credit", { id, delta: -Math.abs(Number(String(m).replace(",", ".")) || 0) }); toast("Crédit mis à jour"); return charger(); }
    if (act === "suppr-cliente") { if (!confirm("Supprimer la fiche et tous ses rendez-vous ? C'est définitif.")) return; await post("/admin/cliente/supprimer", { id, avecRdv: true }); toast("Fiche supprimée"); return charger(); }
    if (act === "photo") { await post("/admin/photos", { photos: { [id]: v } }); ouvert = {}; toast(v ? "Photo changée sur le site" : "Photo retirée"); return charger(); }
    if (act === "suppr-media") { if (!confirm("Supprimer cette photo ? Elle sera retirée des emplacements où elle est utilisée.")) return; await post("/admin/media/supprimer", { id }); toast("Photo supprimée"); return charger(); }
    if (act === "code") { const r = await post("/admin/cliente/code", { id }); await charger(); toast("Nouveau code : " + r.code); return; }
    if (act === "desinscrire") { await post("/admin/newsletter/supprimer", { email: v }); toast("Adresse retirée"); return charger(); }
  } catch (err) { toast(err.message); }
});
document.addEventListener("change", async e => {
  const c = e.target.closest("[data-coche]"); if (!c) return;
  try { await post("/admin/rdv", { id: c.dataset.id, action: c.dataset.coche, valeur: c.checked }); toast("C'est noté"); await charger(); } catch (err) { toast(err.message); c.checked = !c.checked; }
});
document.addEventListener("input", e => { if (e.target.id === "recherche") { recherche = e.target.value; const pos = e.target.selectionStart; rendre(); const n = $("recherche"); n.focus(); n.setSelectionRange(pos, pos); } });
document.addEventListener("submit", async e => {
  const f = e.target.closest("form[data-form]"); if (!f) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), id = f.dataset.id, btn = f.querySelector("button"); if (btn) btn.disabled = true;
  try {
    if (f.dataset.form === "confirmer") { await post("/admin/rdv", { id, action: "confirmer", date: v.date, heure: v.heure }); await charger(); onglet = "agenda"; toast("Rendez-vous confirmé"); return ouvrirMail(parId(id), "confirmation"); }
    if (f.dataset.form === "terminer") { const r = await post("/admin/rdv", { id, action: "terminer", prix: v.prix, creditUtilise: Number(String(v.credit || 0).replace(",", ".")) || 0 }); toast("Visite enregistrée"); await charger(); return ouvrirMail(parId(id), "questionnaire"); }
    if (f.dataset.form === "fiche") { await post("/admin/cliente", { cliente: { id, nom: v.nom, email: v.email, tel: v.tel, instagram: v.instagram, allergies: v.allergies, etatOngle: v.etatOngle, notes: v.notes, parrainId: v.parrainId, consentement: v.accord === "on" } }); ouvert = {}; toast("Fiche enregistrée"); return charger(); }
    if (f.dataset.form === "visite") { const c = D.clientes[id]; const visites = (c.visites || []).concat([{ date: v.date, presta: v.presta, prix: Number(String(v.prix).replace(",", ".")) || 0 }]).sort((a, b) => a.date.localeCompare(b.date)); await post("/admin/cliente", { cliente: { id, visites } }); toast("Visite ajoutée"); return charger(); }
    if (f.dataset.form === "mdp") { if (v.nouveau !== v.confirme) throw new Error("Les deux nouveaux mots de passe ne sont pas identiques."); const r = await post("/admin/mdp", { ancien: v.ancien, nouveau: v.nouveau }); jeton = r.token; try { localStorage.setItem("kelly-jeton", jeton); } catch {} f.reset(); toast("Mot de passe changé"); return; }
    if (f.dataset.form === "reglages") { const tarifs = {}; for (const [k, x] of Object.entries(v)) if (k.startsWith("tarif:")) tarifs[k.slice(6)] = x; await post("/admin/reglages", { tarifs, dispos: v.dispos, annonce: v.annonce, reservationsOuvertes: v.ouvert === "on", messageFermeture: v.messageFermeture }); toast("Site mis à jour"); return charger(); }
  } catch (err) { toast(err.message); } finally { if (btn) btn.disabled = false; }
});

if (jeton) demarrer(); else $("ecran-connexion").hidden = false;
}
