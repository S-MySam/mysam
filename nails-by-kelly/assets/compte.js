{
  const API = window.KELLY_API || "https://nails-by-kelly.samuel-mauviard.workers.dev";
  const $ = id => document.getElementById(id);
  let jeton = ""; try { jeton = localStorage.getItem("kelly-cliente") || ""; } catch {}
  const garder = t => { jeton = t; try { t ? localStorage.setItem("kelly-cliente", t) : localStorage.removeItem("kelly-cliente"); } catch {} };
  const appel = async (chemin, opts = {}) => {
    const r = await fetch(API + chemin, { ...opts, headers: { "Content-Type": "application/json", ...(jeton ? { Authorization: "Bearer " + jeton } : {}), ...(opts.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || "Erreur " + r.status), { status: r.status });
    return j;
  };
  const horsLigne = m => m === "Failed to fetch" || /NetworkError|Load failed/.test(m) ? "L'espace cliente n'est pas disponible pour le moment. Réessayez plus tard." : m;
  const dateFr = d => d ? new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z")) : "";
  const heureFr = h => String(h || "").replace(":", " h ").replace(/ h 00$/, " h");

  function connexion() { $("chargement").hidden = true; $("ecran-moi").hidden = true; $("ecran-connexion").hidden = false; }
  function onglet(creer) {
    $("tab-connexion").setAttribute("aria-selected", String(!creer)); $("tab-creer").setAttribute("aria-selected", String(creer));
    $("form-connexion").hidden = creer; $("form-creer").hidden = !creer;
  }
  $("tab-connexion").onclick = () => onglet(false);
  $("tab-creer").onclick = () => onglet(true);
  if (new URLSearchParams(location.search).has("creer")) onglet(true);

  $("form-connexion").addEventListener("submit", async e => {
    e.preventDefault(); $("err-connexion").textContent = "";
    try { const r = await appel("/compte/connexion", { method: "POST", body: JSON.stringify({ email: $("c-email").value, password: $("c-mdp").value }) }); garder(r.token); $("c-mdp").value = ""; charger(); }
    catch (err) { $("err-connexion").textContent = horsLigne(err.message); }
  });
  $("form-creer").addEventListener("submit", async e => {
    e.preventDefault(); $("err-creer").textContent = "";
    if ($("n-mdp").value.length < 8) { $("err-creer").textContent = "Choisissez un mot de passe d'au moins 8 caractères."; return; }
    try { const r = await appel("/compte/creer", { method: "POST", body: JSON.stringify({ email: $("n-email").value, code: $("n-code").value, password: $("n-mdp").value }) }); garder(r.token); $("n-mdp").value = ""; charger(true); }
    catch (err) { $("err-creer").textContent = horsLigne(err.message); }
  });
  $("deco").onclick = () => { garder(""); connexion(); };

  const ligne = (r, passe) => {
    const d = document.createElement("div"); d.className = "rdv-ligne";
    const b = document.createElement("b"); b.textContent = r.presta + (r.nailart ? " + nail art" : "");
    const s = document.createElement("span");
    s.textContent = r.date ? dateFr(r.date) + (r.heure ? " à " + heureFr(r.heure) : "") : "Créneaux proposés : " + (r.creneaux || "");
    d.append(b, s);
    if (!passe) { const e = document.createElement("span"); e.className = "etat" + (r.statut === "demande" ? " attente" : ""); e.textContent = r.statut === "demande" ? "Demande envoyée, en attente de confirmation" : "Confirmé" + (r.acompteRecu ? " · acompte reçu" : ""); d.append(e); }
    return d;
  };
  async function charger(nouveau) {
    if (!jeton) return connexion();
    try {
      const moi = await appel("/compte/moi");
      $("chargement").hidden = true; $("ecran-connexion").hidden = true; $("ecran-moi").hidden = false;
      $("bonjour").textContent = "Bonjour " + (moi.nom.split(/\s+/)[0] || "");
      let vu = -1; try { vu = Number(localStorage.getItem("kelly-tampons-vus") ?? -1); } catch {}
      CarteFidelite.monter($("carte"), { nom: moi.nom, tampons: moi.carte.tampons, animerDernier: vu >= 0 && moi.carte.tampons > vu });
      try { localStorage.setItem("kelly-tampons-vus", String(moi.carte.tampons)); } catch {}
      const reste = moi.carte.tampons >= 10 ? 0 : (moi.carte.tampons < 5 ? 5 - moi.carte.tampons : 10 - moi.carte.tampons);
      $("resume-carte").textContent = moi.carte.tampons >= 10 ? "Carte complète : votre 10e prestation était offerte. Une nouvelle carte commence au prochain rendez-vous."
        : moi.carte.tampons < 5 ? `Encore ${reste} visite${reste > 1 ? "s" : ""} avant vos 5 € offerts.` : `Encore ${reste} visite${reste > 1 ? "s" : ""} avant votre prestation offerte.`;
      const av = moi.avantages || [];
      $("bloc-avantages").hidden = !av.length;
      $("avantages").replaceChildren(...av.map(a => Object.assign(document.createElement("li"), { textContent: a.texte })));
      const auj = new Date().toISOString().slice(0, 10);
      const venir = moi.rdvs.filter(r => r.statut === "demande" || (r.statut === "confirme" && (!r.date || r.date >= auj))).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
      $("a-venir").replaceChildren(...(venir.length ? venir.map(r => ligne(r, false)) : [Object.assign(document.createElement("p"), { className: "vide", textContent: "Aucun rendez-vous à venir." })]));
      const passes = moi.visites.slice().reverse();
      $("passes").replaceChildren(...(passes.length ? passes.map(v => ligne({ presta: v.presta, date: v.date }, true)) : [Object.assign(document.createElement("p"), { className: "vide", textContent: "Pas encore de rendez-vous passé." })]));
      if (nouveau) $("bonjour").focus?.();
    } catch (err) {
      if (err.status === 401) { garder(""); connexion(); }
      else { $("chargement").textContent = horsLigne(err.message); }
    }
  }
  charger();
}
