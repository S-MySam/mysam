{
  const API = window.KELLY_API || "https://nails-by-kelly.samuel-mauviard.workers.dev";
  const $ = id => document.getElementById(id);
  const crit = [["accueil", "Accueil"], ["proprete", "Propreté et hygiène"], ["qualite", "Qualité de la prestation"], ["resultat", "Résultat final"], ["prix", "Rapport qualité / prix"]];
  $("notes").innerHTML = crit.map(([k, l]) => `<fieldset class="note champ"><legend>${l}</legend><div class="etoiles">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="${k}" id="${k}${n}" value="${n}"><label for="${k}${n}" title="${n} sur 5"><span aria-hidden="true">★</span><span class="piege">${n} sur 5</span></label>`).join("")}</div></fieldset>`).join("");
  $("publier").addEventListener("change", e => { $("bloc-public").hidden = !e.target.checked; });
  const rdv = new URLSearchParams(location.search).get("rdv") || "";

  $("form-avis").addEventListener("submit", async e => {
    e.preventDefault();
    const notes = {};
    for (const [k] of crit) { const c = document.querySelector(`input[name="${k}"]:checked`); if (c) notes[k] = Number(c.value); }
    $("err-notes").hidden = Object.keys(notes).length > 0;
    const publier = $("publier").checked, texte = $("texte").value.trim();
    $("err-texte").hidden = !(publier && texte.length < 3);
    if (!$("err-notes").hidden) { document.querySelector('input[name="accueil"]').focus(); return; }
    if (!$("err-texte").hidden) { $("texte").focus(); return; }
    const b = $("envoyer"); b.disabled = true; b.textContent = "Envoi…";
    const data = { nom: $("nom").value.trim(), notes, apprecie: $("apprecie").value.trim(), ameliorer: $("ameliorer").value.trim(), souhait: $("souhait").value.trim(), publier, texte, rdv, site: $("site").value };
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(API + "/avis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || "Erreur"), { status: r.status });
      $("form-avis").hidden = true; $("merci").hidden = false; $("merci").focus();
    } catch (err) {
      if (err.status >= 400 && err.status < 500) $("statut").textContent = err.message;
      else {
        const corps = ["Mon avis sur Nails by Kelly", "", ...crit.map(([k, l]) => l + " : " + (notes[k] ? notes[k] + "/5" : "-")), "", "Le plus apprécié : " + data.apprecie, "À améliorer : " + data.ameliorer, "Prestation souhaitée : " + data.souhait, publier ? "\nAvis public (j'accepte qu'il soit publié) : " + texte : "", "", data.nom].join("\n");
        $("statut").textContent = "Votre messagerie s'ouvre avec votre avis. Il ne reste qu'à l'envoyer à nailsbykelly04@gmail.com.";
        location.href = "mailto:nailsbykelly04@gmail.com?subject=" + encodeURIComponent("Mon avis") + "&body=" + encodeURIComponent(corps);
      }
    } finally { b.disabled = false; b.textContent = "Envoyer mon avis"; }
  });
}
