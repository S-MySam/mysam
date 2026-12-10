/**
 * Relais Cloudflare « nails-by-kelly » (site my-sam.pro/nails-by-kelly, hébergé chez MySam).
 *
 * Public  : demandes de rendez-vous (+ photos d'inspiration), avis / questionnaire, newsletter, réglages du site.
 * Espace Kelly (mot de passe) : demandes, rendez-vous, carnet clientes, fidélité, parrainage, avis, newsletter, réglages.
 * Mails : préparés pour Kelly (elle les envoie depuis sa messagerie). Si BREVO_API_KEY est réglé,
 *         le relais peut les envoyer lui-même et la tâche planifiée envoie l'adresse 24 h avant et le questionnaire.
 *
 * Réglages Cloudflare (Settings → Variables and Secrets) :
 *   ADMIN_PASSWORD   mot de passe de l'espace Kelly                      (secret, obligatoire)
 *   ADRESSE          adresse exacte envoyée 24 h avant le rendez-vous     (secret)
 *   IBAN, TITULAIRE  coordonnées pour l'acompte par virement              (secrets)
 *   BREVO_API_KEY    facultatif : envoi automatique des mails             (secret)
 *   EXPEDITEUR       facultatif : adresse d'envoi validée dans Brevo (défaut nailsbykelly04@gmail.com)
 *   EMAIL_KELLY      facultatif : où prévenir Kelly d'une nouvelle demande (défaut nailsbykelly04@gmail.com)
 *   SITE_URL         facultatif : adresse du site (défaut https://my-sam.pro/nails-by-kelly)
 *   EXTRA_ORIGINS    facultatif : autres adresses autorisées, séparées par des virgules
 * Stockage : espace KV lié sous le nom KELLY_KV.
 * Tâche planifiée (Triggers → Cron) : « 0 * * * * » (toutes les heures).
 */

const enc = new TextEncoder();
const PRESTAS = ["Mise en beauté des mains", "Gainage sur ongles naturels", "Pose américaine", "Pose au chablon", "Semi-permanent", "Je ne sais pas encore"];
const ACOMPTE = 10;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const okOrigin = allowedOrigins(env).includes(origin);
    const cors = okOrigin
      ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "86400" }
      : { "Vary": "Origin" };
    const SECU = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" };
    Object.assign(cors, { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SECU, ...cors } });

    if (req.method === "OPTIONS") return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      if (path === "/sante" && req.method === "GET") {
        return json({ ok: true, kv: !!env.KELLY_KV, admin: !!env.ADMIN_PASSWORD, mails_auto: !!env.BREVO_API_KEY, adresse: !!env.ADRESSE, iban: !!env.IBAN, origine_autorisee: okOrigin });
      }
      if (!env.KELLY_KV) return json({ error: "Stockage non configuré" }, 503);
      // photos publiques du site : chargées par <img>, sans en-tête Origin
      if (path === "/media" && req.method === "GET") return media(url, env, cors);
      if (!okOrigin) return json({ error: "Origine non autorisée" }, 403);

      // ---------- public ----------
      if (path === "/reglages" && req.method === "GET") return json(publicReglages(await lire(env, "reglages", {})));
      if (path === "/avis" && req.method === "GET") {
        const avis = (await lire(env, "avis", [])).filter(a => a.statut === "publie");
        return json({ avis: avis.map(a => ({ id: a.id, nom: a.nomPublic, note: a.moyenne, texte: a.texte, date: a.cree.slice(0, 10) })) });
      }
      if (path === "/rdv" && req.method === "POST") return demandeRdv(req, env, json);
      if (path === "/avis" && req.method === "POST") return deposerAvis(req, env, json);
      if (path === "/newsletter" && req.method === "POST") return inscrireNewsletter(req, env, json);

      // ---------- comptes clientes ----------
      if (path === "/compte/creer" && req.method === "POST") return creerCompte(req, env, json);
      if (path === "/compte/connexion" && req.method === "POST") return connexionCompte(req, env, json);
      if (path === "/compte/moi" && req.method === "GET") {
        const cid = await checkClient(req, env);
        if (!cid) return json({ error: "Session expirée, reconnectez-vous" }, 401);
        return monCompte(cid, env, json);
      }

      // ---------- espace Kelly ----------
      if (path === "/admin/connexion" && req.method === "POST") return login(req, env, json);
      if (path.startsWith("/admin/")) {
        if (!(await checkToken(req, env))) return json({ error: "Session expirée, reconnectez-vous" }, 401);
        if (path === "/admin/tout" && req.method === "GET") return toutAdmin(env, json);
        if (path === "/admin/photo" && req.method === "GET") return photo(url, env, cors);
        if (path === "/admin/mail" && req.method === "GET") {
          const m = await preparerMail(env, url.searchParams.get("rdv"), url.searchParams.get("type"));
          return m ? json(m) : json({ error: "Rendez-vous introuvable" }, 404);
        }
        const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
        if (path === "/admin/mail" && req.method === "POST") return envoyerMailAdmin(b, env, json);
        if (path === "/admin/rdv" && req.method === "POST") return actionRdv(b, env, json);
        if (path === "/admin/cliente" && req.method === "POST") return majCliente(b, env, json);
        if (path === "/admin/cliente/supprimer" && req.method === "POST") return supprimerCliente(b, env, json);
        if (path === "/admin/cliente/credit" && req.method === "POST") return creditCliente(b, env, json);
        if (path === "/admin/avis" && req.method === "POST") return actionAvis(b, env, json);
        if (path === "/admin/newsletter/supprimer" && req.method === "POST") return supprimerAbonne(b, env, json);
        if (path === "/admin/reglages" && req.method === "POST") return majReglages(b, env, json);
        if (path === "/admin/photos" && req.method === "POST") return majPhotos(b, env, json);
        if (path === "/admin/media" && req.method === "POST") return ajouterMedia(b, env, json);
        if (path === "/admin/media/supprimer" && req.method === "POST") return supprimerMedia(b, env, json);
        if (path === "/admin/cliente/code" && req.method === "POST") return nouveauCode(b, env, json);
        if (path === "/admin/mdp" && req.method === "POST") return changerMdpAdmin(req, b, env, json);
      }
      return json({ error: "Introuvable" }, 404);
    } catch (e) {
      return json({ error: "Erreur du relais", detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(tachePlanifiee(env, Date.now()));
  }
};

/* ---------- outils ---------- */
function allowedOrigins(env) {
  const base = ["https://my-sam.pro", "https://www.my-sam.pro", "https://nailsbykelly.fr", "https://www.nailsbykelly.fr"];
  const extra = String(env.EXTRA_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  return base.concat(extra);
}
const txt = (v, n = 300) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, n);
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const id = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);
const ip = req => req.headers.get("CF-Connecting-IP") || "local";
async function lire(env, cle, defaut) { const v = await env.KELLY_KV.get(cle); return v ? JSON.parse(v) : defaut; }
async function ecrire(env, cle, val) { await env.KELLY_KV.put(cle, JSON.stringify(val)); }
async function limit(env, cle, max, secondes) {
  const k = "lim:" + cle, n = Number(await env.KELLY_KV.get(k) || 0);
  if (n >= max) return false;
  await env.KELLY_KV.put(k, String(n + 1), { expirationTtl: Math.max(60, secondes) });
  return true;
}
const prenom = nom => String(nom || "").trim().split(/\s+/)[0] || "";

/* Heure de Paris */
function parisOffsetMin(t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60000) * 60000) / 60000;
}
function parisVersUtc(date, heure) {
  const g = Date.parse(date + "T" + heure + ":00Z");
  if (isNaN(g)) return NaN;
  return g - parisOffsetMin(g - parisOffsetMin(g) * 60000) * 60000;
}
const jourFr = t => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(new Date(t));
const heureFr = h => String(h || "").replace(":", " h ").replace(/ h 00$/, " h");

/* ---------- réglages ---------- */
const TARIFS_DEFAUT = { "Mise en beauté des mains": "15 €", "Gainage sur ongles naturels": "25 €", "Pose américaine": "30 €", "Pose au chablon": "40 €", "Semi-permanent": "20 €", "Nail art": "Supplément sur devis" };
function publicReglages(r) {
  return {
    tarifs: Object.assign({}, TARIFS_DEFAUT, r.tarifs || {}),
    dispos: r.dispos || "",
    annonce: r.annonce || "",
    reservationsOuvertes: r.reservationsOuvertes !== false,
    messageFermeture: r.messageFermeture || "",
    photos: Object.assign({}, PHOTOS_DEFAUT, r.photos || {})
  };
}
async function majReglages(b, env, json) {
  const r = await lire(env, "reglages", {});
  const tarifs = {};
  for (const k of Object.keys(TARIFS_DEFAUT)) if (b.tarifs && b.tarifs[k] != null) tarifs[k] = txt(b.tarifs[k], 40);
  const n = { tarifs, dispos: txt(b.dispos, 400), annonce: txt(b.annonce, 240), reservationsOuvertes: b.reservationsOuvertes !== false, messageFermeture: txt(b.messageFermeture, 240), maj: new Date().toISOString() };
  await ecrire(env, "reglages", Object.assign(r, n));
  return json({ ok: true, reglages: publicReglages(n) });
}

/* ---------- demandes de rendez-vous ---------- */
async function demandeRdv(req, env, json) {
  const b = await req.json().catch(() => null);
  if (!b) return json({ error: "Demande illisible" }, 400);
  if (b.site) return json({ ok: true, id: "ok" }); // pot de miel anti-robots
  if (!(await limit(env, "rdv:" + ip(req), 6, 3600))) return json({ error: "Trop de demandes envoyées. Réessayez dans une heure ou écrivez-moi." }, 429);
  const reg = publicReglages(await lire(env, "reglages", {}));
  if (!reg.reservationsOuvertes) return json({ error: reg.messageFermeture || "Les demandes de rendez-vous sont fermées pour le moment." }, 409);

  const r = {
    id: id(), cree: new Date().toISOString(), statut: "demande",
    nom: txt(b.nom, 80), email: txt(b.email, 120).toLowerCase(), tel: txt(b.tel, 30), instagram: txt(b.instagram, 60).replace(/^@/, ""),
    presta: PRESTAS.includes(b.presta) ? b.presta : "", nailart: !!b.nailart, forme: txt(b.forme, 30), creneaux: txt(b.creneaux, 600), message: txt(b.message, 800), parrain: txt(b.parrain, 120),
    photos: 0, date: "", heure: "", prixPaye: null, adresseEnvoyee: false, acompteRecu: false, questionnaireEnvoye: false, clienteId: ""
  };
  if (r.nom.length < 2) return json({ error: "Indiquez votre prénom et votre nom." }, 400);
  if (!emailOk(r.email)) return json({ error: "Indiquez une adresse e-mail valide." }, 400);
  if (!r.presta) return json({ error: "Choisissez une prestation." }, 400);
  if (r.creneaux.length < 3) return json({ error: "Indiquez au moins un créneau." }, 400);
  if (b.majeur !== true) return json({ error: "Les rendez-vous sont réservés aux personnes majeures." }, 400);
  if (b.consentement !== true) return json({ error: "Merci d'accepter la conservation de vos informations pour vos rendez-vous." }, 400);

  // photos d'inspiration : 3 au plus, déjà réduites par le navigateur
  const photos = Array.isArray(b.photos) ? b.photos.slice(0, 3) : [];
  for (const p of photos) {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(p || ""));
    if (!m || m[2].length > 1_400_000) continue;
    await env.KELLY_KV.put("photo:" + r.id + ":" + r.photos, p, { expirationTtl: 60 * 60 * 24 * 120 });
    r.photos++;
  }

  // carnet : rattacher ou créer la fiche cliente
  const clientes = await lire(env, "clientes", {});
  let c = Object.values(clientes).find(x => x.email === r.email);
  if (!c) {
    c = { id: id(), cree: r.cree, nom: r.nom, email: r.email, tel: r.tel, instagram: r.instagram, allergies: "", etatOngle: "", notes: "", parrain: r.parrain, parrainId: "", credit: 0, parrainageCredite: false, visites: [], consentement: r.cree, code: codeClient() };
    if (r.parrain) {
      const p = trouverParrain(clientes, r.parrain);
      if (p) c.parrainId = p.id;
    }
    clientes[c.id] = c;
  } else {
    if (r.tel && !c.tel) c.tel = r.tel;
    if (r.instagram && !c.instagram) c.instagram = r.instagram;
    c.consentement = r.cree;
  }
  r.clienteId = c.id;
  await ecrire(env, "clientes", clientes);
  const rdvs = await lire(env, "rdvs", []);
  rdvs.unshift(r);
  await ecrire(env, "rdvs", rdvs.slice(0, 2000));

  if (env.BREVO_API_KEY) {
    const t = `Nouvelle demande de rendez-vous\n\n${r.nom} (${r.email}${r.tel ? ", " + r.tel : ""})\nPrestation : ${r.presta}${r.nailart ? " + nail art" : ""}\nForme : ${r.forme || "pas de préférence"}\nCréneaux : ${r.creneaux}\n${r.message ? "Précisions : " + r.message + "\n" : ""}${r.parrain ? "Recommandée par : " + r.parrain + "\n" : ""}${r.photos ? r.photos + " photo(s) d'inspiration\n" : ""}\nRépondez depuis votre espace : ${siteUrl(env)}/espace/`;
    await envoyer(env, env.EMAIL_KELLY || "nailsbykelly04@gmail.com", "Kelly", "Nouvelle demande : " + r.presta + " · " + r.nom, t).catch(() => {});
  }
  return json({ ok: true, id: r.id });
}
function trouverParrain(clientes, texte) {
  const t = texte.toLowerCase().replace(/^@/, "").trim();
  return Object.values(clientes).find(c => c.email === t || (c.instagram && c.instagram.toLowerCase() === t) || c.nom.toLowerCase() === t) || null;
}

/* ---------- fidélité ---------- */
function avantages(c, clientes) {
  const n = (c.visites || []).length + 1; // numéro du prochain rendez-vous
  const liste = [];
  if (n === 1) liste.push({ cle: "bienvenue", texte: "Première visite : -5 €", montant: 5 });
  if (n === 1 && (c.parrainId || c.parrain)) liste.push({ cle: "filleul", texte: "Parrainage (recommandée par " + (c.parrainId && clientes[c.parrainId] ? clientes[c.parrainId].nom : c.parrain) + ") : -5 €", montant: 5 });
  const pos = ((n - 1) % 10) + 1;
  if (pos === 5) liste.push({ cle: "fidelite5", texte: "Fidélité, 5e prestation : 5 € offerts", montant: 5 });
  if (pos === 10) liste.push({ cle: "fidelite10", texte: "Fidélité, 10e prestation : prestation offerte", offerte: true });
  if (c.credit > 0) liste.push({ cle: "credit", texte: "Crédit parrainage disponible : -" + c.credit + " €", montant: c.credit });
  return { prochaine: n, carte: pos, avantages: liste };
}

/* ---------- actions sur un rendez-vous ---------- */
async function actionRdv(b, env, json) {
  const rdvs = await lire(env, "rdvs", []);
  const r = rdvs.find(x => x.id === b.id);
  if (!r) return json({ error: "Rendez-vous introuvable" }, 404);
  const clientes = await lire(env, "clientes", {});
  const c = clientes[r.clienteId];

  switch (b.action) {
    case "confirmer": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "") || !/^\d{2}:\d{2}$/.test(b.heure || "")) return json({ error: "Indiquez la date et l'heure." }, 400);
      r.date = b.date; r.heure = b.heure; r.statut = "confirme"; r.adresseEnvoyee = false;
      if (b.presta && PRESTAS.includes(b.presta)) r.presta = b.presta;
      break;
    }
    case "acompte": r.acompteRecu = !!b.valeur; break;
    case "adresseEnvoyee": r.adresseEnvoyee = !!b.valeur; break;
    case "questionnaireEnvoye": r.questionnaireEnvoye = !!b.valeur; break;
    case "refuser": r.statut = "refuse"; break;
    case "annuler": r.statut = "annule"; r.annuleLe = new Date().toISOString(); r.remboursement = r.date ? (parisVersUtc(r.date, r.heure) - Date.now() >= 48 * 3600 * 1000) : true; break;
    case "rouvrir": r.statut = r.date ? "confirme" : "demande"; break;
    case "terminer": {
      if (!c) return json({ error: "Fiche cliente introuvable" }, 404);
      if (r.statut === "termine") return json({ error: "Déjà terminé" }, 409);
      const prix = Number(String(b.prix ?? "").replace(",", "."));
      if (!isFinite(prix) || prix < 0) return json({ error: "Indiquez le prix payé." }, 400);
      r.statut = "termine"; r.prixPaye = prix; r.termineLe = new Date().toISOString();
      if (!r.date) r.date = r.termineLe.slice(0, 10);
      c.visites = c.visites || [];
      c.visites.push({ date: r.date, presta: r.presta + (r.nailart ? " + nail art" : ""), prix, rdv: r.id });
      const utilise = Number(b.creditUtilise || 0);
      if (utilise > 0) c.credit = Math.max(0, (c.credit || 0) - utilise);
      // première visite d'une filleule : le parrain gagne 5 €
      if (c.visites.length === 1 && c.parrainId && clientes[c.parrainId] && !c.parrainageCredite) {
        clientes[c.parrainId].credit = (clientes[c.parrainId].credit || 0) + 5;
        c.parrainageCredite = true;
      }
      break;
    }
    case "supprimer": {
      await ecrire(env, "rdvs", rdvs.filter(x => x.id !== r.id));
      for (let i = 0; i < r.photos; i++) await env.KELLY_KV.delete("photo:" + r.id + ":" + i);
      return json({ ok: true });
    }
    default: return json({ error: "Action inconnue" }, 400);
  }
  await ecrire(env, "rdvs", rdvs);
  await ecrire(env, "clientes", clientes);
  let cv = null;
  if (c) { const { mdp, ...vue } = c; cv = { ...vue, compte: !!mdp }; }
  return json({ ok: true, rdv: r, cliente: cv });
}

/* ---------- carnet clientes ---------- */
async function majCliente(b, env, json) {
  const clientes = await lire(env, "clientes", {});
  const v = b.cliente || {};
  let c = v.id ? clientes[v.id] : null;
  if (!c) {
    const email = txt(v.email, 120).toLowerCase();
    if (email && !emailOk(email)) return json({ error: "Adresse e-mail invalide" }, 400);
    if (email && Object.values(clientes).some(x => x.email === email)) return json({ error: "Une fiche existe déjà avec cet e-mail" }, 409);
    c = { id: id(), cree: new Date().toISOString(), email, credit: 0, visites: [], parrainageCredite: false, consentement: "", code: codeClient() };
    clientes[c.id] = c;
  }
  for (const [k, n] of [["nom", 80], ["tel", 30], ["instagram", 60], ["allergies", 400], ["etatOngle", 400], ["notes", 1500], ["parrain", 120]]) if (v[k] != null) c[k] = txt(v[k], n);
  if (!c.nom) return json({ error: "Indiquez le nom" }, 400);
  if (v.parrainId != null) c.parrainId = clientes[v.parrainId] && v.parrainId !== c.id ? v.parrainId : "";
  if (v.consentement === true && !c.consentement) c.consentement = new Date().toISOString();
  if (Array.isArray(v.visites)) c.visites = v.visites.slice(0, 500).map(x => ({ date: txt(x.date, 10), presta: txt(x.presta, 80), prix: Number(x.prix) || 0, rdv: txt(x.rdv, 20) }));
  await ecrire(env, "clientes", clientes);
  const { mdp, ...vue } = c;
  return json({ ok: true, cliente: { ...vue, compte: !!mdp } });
}
async function supprimerCliente(b, env, json) {
  const clientes = await lire(env, "clientes", {});
  if (!clientes[b.id]) return json({ error: "Fiche introuvable" }, 404);
  delete clientes[b.id];
  for (const c of Object.values(clientes)) if (c.parrainId === b.id) c.parrainId = "";
  await ecrire(env, "clientes", clientes);
  if (b.avecRdv) {
    const rdvs = await lire(env, "rdvs", []);
    const garde = [];
    for (const r of rdvs) {
      if (r.clienteId === b.id) { for (let i = 0; i < r.photos; i++) await env.KELLY_KV.delete("photo:" + r.id + ":" + i); }
      else garde.push(r);
    }
    await ecrire(env, "rdvs", garde);
  }
  return json({ ok: true });
}
async function creditCliente(b, env, json) {
  const clientes = await lire(env, "clientes", {});
  const c = clientes[b.id];
  if (!c) return json({ error: "Fiche introuvable" }, 404);
  c.credit = Math.max(0, (c.credit || 0) + (Number(b.delta) || 0));
  await ecrire(env, "clientes", clientes);
  const { mdp, ...vue } = c;
  return json({ ok: true, cliente: { ...vue, compte: !!mdp } });
}

/* ---------- avis et questionnaire ---------- */
async function deposerAvis(req, env, json) {
  const b = await req.json().catch(() => null);
  if (!b) return json({ error: "Avis illisible" }, 400);
  if (b.site) return json({ ok: true });
  if (!(await limit(env, "avis:" + ip(req), 5, 3600))) return json({ error: "Trop d'envois. Réessayez plus tard." }, 429);
  const crit = ["accueil", "proprete", "qualite", "resultat", "prix"];
  const notes = {};
  for (const k of crit) { const n = Math.round(Number(b.notes && b.notes[k])); if (n >= 1 && n <= 5) notes[k] = n; }
  if (Object.keys(notes).length < 1) return json({ error: "Donnez au moins une note." }, 400);
  const vals = Object.values(notes);
  const nom = txt(b.nom, 60);
  const a = {
    id: id(), cree: new Date().toISOString(), statut: b.publier === true ? "a_valider" : "prive",
    nom, nomPublic: nom ? prenom(nom) + (nom.split(/\s+/)[1] ? " " + nom.split(/\s+/)[1][0].toUpperCase() + "." : "") : "Une cliente",
    email: emailOk(txt(b.email, 120)) ? txt(b.email, 120).toLowerCase() : "",
    notes, moyenne: Math.round(vals.reduce((s, x) => s + x, 0) / vals.length * 10) / 10,
    apprecie: txt(b.apprecie, 800), ameliorer: txt(b.ameliorer, 800), souhait: txt(b.souhait, 400),
    texte: txt(b.texte, 600), rdv: txt(b.rdv, 20)
  };
  if (a.statut === "a_valider" && a.texte.length < 3) return json({ error: "Écrivez quelques mots pour votre avis public." }, 400);
  const avis = await lire(env, "avis", []);
  avis.unshift(a);
  await ecrire(env, "avis", avis.slice(0, 1000));
  return json({ ok: true });
}
async function actionAvis(b, env, json) {
  let avis = await lire(env, "avis", []);
  const a = avis.find(x => x.id === b.id);
  if (!a) return json({ error: "Avis introuvable" }, 404);
  if (b.action === "publier") { if (!a.texte) return json({ error: "Cet avis n'a pas de texte public" }, 400); a.statut = "publie"; }
  else if (b.action === "masquer") a.statut = "masque";
  else if (b.action === "supprimer") avis = avis.filter(x => x.id !== b.id);
  else return json({ error: "Action inconnue" }, 400);
  await ecrire(env, "avis", avis);
  return json({ ok: true });
}

/* ---------- newsletter ---------- */
async function inscrireNewsletter(req, env, json) {
  const b = await req.json().catch(() => null);
  if (!b || b.site) return json({ ok: true });
  if (!(await limit(env, "nl:" + ip(req), 5, 3600))) return json({ error: "Trop d'essais. Réessayez plus tard." }, 429);
  const email = txt(b.email, 120).toLowerCase();
  if (!emailOk(email)) return json({ error: "Adresse e-mail invalide." }, 400);
  if (b.consentement !== true) return json({ error: "Merci de cocher la case d'accord." }, 400);
  const l = await lire(env, "newsletter", []);
  if (!l.some(x => x.email === email)) { l.push({ email, cree: new Date().toISOString() }); await ecrire(env, "newsletter", l); }
  return json({ ok: true });
}
async function supprimerAbonne(b, env, json) {
  const l = await lire(env, "newsletter", []);
  await ecrire(env, "newsletter", l.filter(x => x.email !== String(b.email || "").toLowerCase()));
  return json({ ok: true });
}

/* ---------- tout pour l'espace Kelly ---------- */
async function toutAdmin(env, json) {
  const [rdvs, clientes, avis, newsletter, reglages] = await Promise.all([lire(env, "rdvs", []), lire(env, "clientes", {}), lire(env, "avis", []), lire(env, "newsletter", []), lire(env, "reglages", {})]);
  const fid = {};
  let manque = false;
  for (const c of Object.values(clientes)) { if (!c.code) { c.code = codeClient(); manque = true; } fid[c.id] = avantages(c, clientes); }
  if (manque) await ecrire(env, "clientes", clientes);
  const vue = {};
  for (const [k, c] of Object.entries(clientes)) { const { mdp, ...reste } = c; vue[k] = { ...reste, compte: !!mdp }; }
  const medias = await lire(env, "medias", []);
  return json({ rdvs, clientes: vue, fidelite: fid, avis, newsletter, reglages: publicReglages(reglages), medias, sitePhotos: SITE_PHOTOS, emplacements: EMPLACEMENTS, config: { mailsAuto: !!env.BREVO_API_KEY, adresse: !!env.ADRESSE, iban: !!env.IBAN, siteUrl: siteUrl(env) } });
}
async function photo(url, env, cors) {
  const v = await env.KELLY_KV.get("photo:" + url.searchParams.get("rdv") + ":" + Number(url.searchParams.get("n") || 0));
  if (!v) return new Response("Photo introuvable", { status: 404, headers: cors });
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(v);
  const bin = atob(m[2]), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=3600", ...cors } });
}

/* ---------- mails ---------- */
const siteUrl = env => String(env.SITE_URL || "https://my-sam.pro/nails-by-kelly").replace(/\/+$/, "");
async function preparerMail(env, rdvId, type) {
  const rdvs = await lire(env, "rdvs", []);
  const r = rdvs.find(x => x.id === rdvId);
  if (!r) return null;
  const clientes = await lire(env, "clientes", {});
  const c = clientes[r.clienteId];
  const p = prenom(r.nom);
  const quand = r.date ? jourFr(parisVersUtc(r.date, r.heure)) + " à " + heureFr(r.heure) : "";
  const sig = "\n\nÀ bientôt,\nKelly\nNails by Kelly · @nails_by_kelly04";
  let sujet = "", texte = "";
  if (type === "confirmation") {
    const av = c ? avantages(c, clientes).avantages : [];
    sujet = "Votre rendez-vous du " + quand + " est confirmé";
    texte = `Bonjour ${p},\n\nVotre rendez-vous est confirmé le ${quand} pour : ${r.presta}${r.nailart ? " + nail art" : ""}.\n\n`
      + `Pour bloquer le créneau, merci de régler l'acompte de ${ACOMPTE} € par virement dès que possible.\n`
      + (env.IBAN ? `Titulaire : ${env.TITULAIRE || "Kelly Foucout"}\nIBAN : ${env.IBAN}\n` : `Je vous envoie mes coordonnées bancaires dans un prochain message.\n`)
      + `Référence à indiquer : RDV ${r.date} ${r.nom}\n\n`
      + `L'acompte vous est remboursé si vous annulez au moins 48 h avant le rendez-vous.\n\n`
      + (av.length ? "Bonne nouvelle, sur ce rendez-vous :\n" + av.map(a => "- " + a.texte).join("\n") + "\n\n" : "")
      + `Je vous envoie l'adresse exacte 24 h avant. Pensez à me signaler toute allergie, surtout au latex ou aux chats. Je reçois sans accompagnateur.\n\n`
      + (c && c.code && !c.mdp ? `Votre espace cliente (rendez-vous et carte de fidélité) : ${siteUrl(env)}/compte.html\nVotre code pour créer votre compte : ${c.code}` : `Votre espace cliente (rendez-vous et carte de fidélité) : ${siteUrl(env)}/compte.html`) + sig;
  } else if (type === "adresse") {
    sujet = "Votre rendez-vous de demain : l'adresse";
    texte = `Bonjour ${p},\n\nJe vous attends ${quand} pour : ${r.presta}.\n\nAdresse : ${env.ADRESSE || "(adresse à compléter avant l'envoi)"}\n\nAccès : TEOR 1, 2 et 3, arrêt Pasteur. TEOR 4, arrêt Belges. Places de parking gratuites à proximité.\n\nUn empêchement ? Prévenez-moi dès que possible en répondant à ce mail.` + sig;
  } else if (type === "refus") {
    sujet = "Votre demande de rendez-vous";
    texte = `Bonjour ${p},\n\nMerci pour votre demande. Je n'ai malheureusement pas de place sur les créneaux proposés. Vous pouvez m'en proposer d'autres en répondant à ce mail.` + sig;
  } else if (type === "annulation") {
    sujet = "Annulation de votre rendez-vous";
    texte = `Bonjour ${p},\n\nVotre rendez-vous du ${quand} est bien annulé.` + (r.acompteRecu ? (r.remboursement ? ` Je vous rembourse l'acompte de ${ACOMPTE} € par virement.` : ` L'annulation a eu lieu moins de 48 h avant le rendez-vous : l'acompte n'est pas remboursé.`) : "") + `\n\nAu plaisir de vous revoir.` + sig;
  } else if (type === "questionnaire") {
    sujet = "Merci pour votre visite";
    texte = `Bonjour ${p},\n\nMerci pour votre visite. Votre avis m'aide beaucoup à m'améliorer. Il vous prend deux minutes :\n${siteUrl(env)}/avis.html?rdv=${r.id}\n\nVous pouvez aussi recommander Nails by Kelly à vos proches : avec le parrainage, vous avez chacune 5 € de réduction.` + sig;
  } else return null;
  return { to: r.email, nom: r.nom, sujet, texte };
}
async function envoyer(env, to, nom, sujet, texte) {
  const r = await fetch(env.BREVO_URL || "https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { name: "Nails by Kelly", email: env.EXPEDITEUR || "nailsbykelly04@gmail.com" }, replyTo: { email: env.EMAIL_KELLY || "nailsbykelly04@gmail.com" }, to: [{ email: to, name: nom || to }], subject: sujet, textContent: texte })
  });
  if (!r.ok) throw new Error("Brevo " + r.status);
  return true;
}
async function envoyerMailAdmin(b, env, json) {
  if (!env.BREVO_API_KEY) return json({ error: "Envoi automatique non configuré" }, 409);
  const m = await preparerMail(env, b.rdv, b.type);
  if (!m) return json({ error: "Rendez-vous introuvable" }, 404);
  await envoyer(env, m.to, m.nom, txt(b.sujet, 200) || m.sujet, txt(b.texte, 5000) || m.texte);
  const flag = { adresse: "adresseEnvoyee", questionnaire: "questionnaireEnvoye", confirmation: "confirmationEnvoyee" }[b.type];
  if (flag) {
    const rdvs = await lire(env, "rdvs", []);
    const r = rdvs.find(x => x.id === b.rdv);
    if (r) { r[flag] = true; await ecrire(env, "rdvs", rdvs); }
  }
  return json({ ok: true });
}

/* ---------- tâche planifiée (toutes les heures) ---------- */
async function tachePlanifiee(env, maintenant) {
  if (!env.KELLY_KV || !env.BREVO_API_KEY) return { envoyes: 0 };
  const rdvs = await lire(env, "rdvs", []);
  let envoyes = 0;
  for (const r of rdvs) {
    if (!r.date || !r.heure) continue;
    const debut = parisVersUtc(r.date, r.heure);
    if (env.ADRESSE && r.statut === "confirme" && !r.adresseEnvoyee && debut > maintenant && debut - maintenant <= 24 * 3600 * 1000) {
      const m = await preparerMail(env, r.id, "adresse");
      try { await envoyer(env, m.to, m.nom, m.sujet, m.texte); r.adresseEnvoyee = true; envoyes++; } catch (e) {}
    }
    if (r.statut === "termine" && !r.questionnaireEnvoye && maintenant - debut >= 20 * 3600 * 1000 && maintenant - debut <= 7 * 24 * 3600 * 1000) {
      const m = await preparerMail(env, r.id, "questionnaire");
      try { await envoyer(env, m.to, m.nom, m.sujet, m.texte); r.questionnaireEnvoye = true; envoyes++; } catch (e) {}
    }
  }
  if (envoyes) await ecrire(env, "rdvs", rdvs);
  return { envoyes };
}

/* ---------- photos du site ---------- */
const SITE_PHOTOS = ["cerise", "automne", "bordeaux", "fleurs", "lignes"];
const EMPLACEMENTS = [
  { cle: "presta:Mise en beauté des mains", nom: "Sous « Mise en beauté des mains »" },
  { cle: "presta:Gainage sur ongles naturels", nom: "Sous « Gainage »" },
  { cle: "presta:Pose américaine", nom: "Sous « Pose américaine »" },
  { cle: "presta:Pose au chablon", nom: "Sous « Pose au chablon »" },
  { cle: "presta:Semi-permanent", nom: "Sous « Semi-permanent »" },
  { cle: "presta:Nail art", nom: "Sous « Nail art »" },
  { cle: "accroche", nom: "Grande photo en haut du site" },
  { cle: "galerie:1", nom: "Galerie, grande photo" },
  { cle: "galerie:2", nom: "Galerie, photo 2" },
  { cle: "galerie:3", nom: "Galerie, photo 3" },
  { cle: "galerie:4", nom: "Galerie, photo 4" },
  { cle: "galerie:5", nom: "Galerie, photo 5" }
];
const PHOTOS_DEFAUT = {
  "presta:Mise en beauté des mains": "site:lignes", "presta:Gainage sur ongles naturels": "site:fleurs", "presta:Pose américaine": "site:bordeaux",
  "presta:Pose au chablon": "site:automne", "presta:Semi-permanent": "", "presta:Nail art": "site:cerise", "accroche": "site:cerise",
  "galerie:1": "site:automne", "galerie:2": "site:bordeaux", "galerie:3": "site:fleurs", "galerie:4": "site:lignes", "galerie:5": "site:cerise"
};
async function majPhotos(b, env, json) {
  const r = await lire(env, "reglages", {});
  const medias = (await lire(env, "medias", [])).map(m => m.id);
  const photos = Object.assign({}, r.photos || {});
  for (const { cle } of EMPLACEMENTS) {
    if (!b.photos || !(cle in b.photos)) continue;
    const v = String(b.photos[cle] || "");
    if (v === "" || (v.startsWith("site:") && SITE_PHOTOS.includes(v.slice(5))) || (v.startsWith("media:") && medias.includes(v.slice(6)))) photos[cle] = v;
    else return json({ error: "Photo inconnue pour " + cle }, 400);
  }
  r.photos = photos;
  await ecrire(env, "reglages", r);
  return json({ ok: true, photos: publicReglages(r).photos });
}
async function ajouterMedia(b, env, json) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ""));
  if (!m) return json({ error: "Image illisible" }, 400);
  if (m[2].length > 2_000_000) return json({ error: "Image trop lourde" }, 413);
  const medias = await lire(env, "medias", []);
  if (medias.length >= 80) return json({ error: "80 photos au plus : supprimez-en avant d'en ajouter" }, 409);
  const mid = id();
  await env.KELLY_KV.put("media:" + mid, b.data);
  medias.unshift({ id: mid, cree: new Date().toISOString(), w: Number(b.w) || 0, h: Number(b.h) || 0 });
  await ecrire(env, "medias", medias);
  return json({ ok: true, id: mid });
}
async function supprimerMedia(b, env, json) {
  const medias = await lire(env, "medias", []);
  if (!medias.some(m => m.id === b.id)) return json({ error: "Photo introuvable" }, 404);
  await ecrire(env, "medias", medias.filter(m => m.id !== b.id));
  await env.KELLY_KV.delete("media:" + b.id);
  const r = await lire(env, "reglages", {});
  if (r.photos) { for (const k of Object.keys(r.photos)) if (r.photos[k] === "media:" + b.id) r.photos[k] = ""; await ecrire(env, "reglages", r); }
  return json({ ok: true });
}
async function media(url, env, cors) {
  const v = await env.KELLY_KV.get("media:" + String(url.searchParams.get("id") || "").replace(/[^a-z0-9]/g, ""));
  if (!v) return new Response("Photo introuvable", { status: 404, headers: cors });
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(v);
  const bin = atob(m[2]), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, { headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=86400", ...cors } });
}

/* ---------- comptes clientes ---------- */
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function codeClient() { const a = crypto.getRandomValues(new Uint8Array(6)); return Array.from(a, x => ALPHA[x % ALPHA.length]).join(""); }
async function hashMdp(mdp, sel) {
  const cle = await crypto.subtle.importKey("raw", enc.encode(mdp), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(sel), iterations: 100000, hash: "SHA-256" }, cle, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
async function jetonClient(env, cid) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 60;
  return "cl." + cid + "." + exp + "." + (await hmac(env, "cl:" + cid + ":" + exp));
}
async function checkClient(req, env) {
  if (!env.ADMIN_PASSWORD) return null;
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const [pre, cid, exp, sig] = t.split(".");
  if (pre !== "cl" || !cid || !exp || !sig || Number(exp) < Date.now()) return null;
  return sig === (await hmac(env, "cl:" + cid + ":" + exp)) ? cid : null;
}
async function creerCompte(req, env, json) {
  if (!env.ADMIN_PASSWORD) return json({ error: "Comptes indisponibles pour le moment" }, 503);
  if (!(await limit(env, "compte:" + ip(req), 8, 900))) return json({ error: "Trop d'essais. Réessayez dans 15 minutes." }, 429);
  const b = await req.json().catch(() => ({}));
  const email = txt(b.email, 120).toLowerCase(), code = txt(b.code, 12).toUpperCase().replace(/\s/g, ""), mdp = String(b.password || "");
  if (mdp.length < 8) return json({ error: "Choisissez un mot de passe d'au moins 8 caractères." }, 400);
  const clientes = await lire(env, "clientes", {});
  const c = Object.values(clientes).find(x => x.email === email);
  if (!c || !c.code || c.code !== code) return json({ error: "E-mail ou code incorrect. Le code est dans le mail de confirmation de votre rendez-vous." }, 401);
  const sel = id() + id();
  c.mdp = { sel, hash: await hashMdp(mdp, sel) };
  c.code = codeClient(); // le code ne sert qu'une fois
  c.compteCree = c.compteCree || new Date().toISOString();
  await ecrire(env, "clientes", clientes);
  return json({ ok: true, token: await jetonClient(env, c.id) });
}
async function connexionCompte(req, env, json) {
  if (!env.ADMIN_PASSWORD) return json({ error: "Comptes indisponibles pour le moment" }, 503);
  if (!(await limit(env, "cl-login:" + ip(req), 10, 900))) return json({ error: "Trop d'essais. Réessayez dans 15 minutes." }, 429);
  const b = await req.json().catch(() => ({}));
  const email = txt(b.email, 120).toLowerCase();
  const clientes = await lire(env, "clientes", {});
  const c = Object.values(clientes).find(x => x.email === email);
  const ok = c && c.mdp && (await hashMdp(String(b.password || ""), c.mdp.sel)) === c.mdp.hash;
  if (!ok) return json({ error: "E-mail ou mot de passe incorrect." }, 401);
  return json({ ok: true, token: await jetonClient(env, c.id) });
}
async function monCompte(cid, env, json) {
  const clientes = await lire(env, "clientes", {});
  const c = clientes[cid];
  if (!c) return json({ error: "Compte introuvable" }, 404);
  const rdvs = (await lire(env, "rdvs", [])).filter(r => r.clienteId === cid)
    .map(r => ({ id: r.id, statut: r.statut, date: r.date, heure: r.heure, presta: r.presta, nailart: r.nailart, creneaux: r.creneaux, cree: r.cree, acompteRecu: r.acompteRecu }));
  const n = (c.visites || []).length;
  return json({
    nom: c.nom, email: c.email, credit: c.credit || 0,
    visites: (c.visites || []).map(v => ({ date: v.date, presta: v.presta })),
    carte: { visites: n, tampons: n > 0 && n % 10 === 0 ? 10 : n % 10, cartesCompletes: Math.floor(n / 10) },
    avantages: avantages(c, clientes).avantages, rdvs
  });
}
async function nouveauCode(b, env, json) {
  const clientes = await lire(env, "clientes", {});
  const c = clientes[b.id];
  if (!c) return json({ error: "Fiche introuvable" }, 404);
  c.code = codeClient();
  await ecrire(env, "clientes", clientes);
  return json({ ok: true, code: c.code });
}

/* ---------- connexion ---------- */
async function hmacCle(cle, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// Clé fixe (secret Cloudflare) : jetons des clientes, empreintes de comparaison
const hmac = (env, data) => hmacCle("kelly-admin:" + env.ADMIN_PASSWORD, data);
// Mot de passe de Kelly : celui qu'elle a choisi (haché dans le stockage) sinon celui de Cloudflare
async function mdpStocke(env) { return env.KELLY_KV ? lire(env, "admin:mdp", null) : null; }
// Clé des sessions de Kelly : change quand elle change de mot de passe, ce qui déconnecte les anciennes sessions
async function cleSession(env) { const m = await mdpStocke(env); return "kelly-session:" + env.ADMIN_PASSWORD + ":" + (m ? m.hash : ""); }
async function mdpValide(env, essai) {
  const m = await mdpStocke(env);
  if (m) return (await hashMdp(String(essai || ""), m.sel)) === m.hash;
  return (await hmac(env, "pw:" + String(essai || ""))) === (await hmac(env, "pw:" + env.ADMIN_PASSWORD));
}
async function login(req, env, json) {
  if (!env.ADMIN_PASSWORD) return json({ error: "Mot de passe non configuré sur le relais" }, 503);
  if (!(await limit(env, "login:" + ip(req), 8, 900))) return json({ error: "Trop d'essais. Réessayez dans 15 minutes." }, 429);
  const b = await req.json().catch(() => ({}));
  if (!(await mdpValide(env, b.password))) return json({ error: "Mot de passe incorrect" }, 401);
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30;
  return json({ token: exp + "." + (await hmacCle(await cleSession(env), "tk:" + exp)), exp });
}
async function checkToken(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const [exp, sig] = t.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return sig === (await hmacCle(await cleSession(env), "tk:" + exp));
}
async function changerMdpAdmin(req, b, env, json) {
  if (!(await limit(env, "mdp:" + ip(req), 6, 900))) return json({ error: "Trop d'essais. Réessayez dans 15 minutes." }, 429);
  if (!(await mdpValide(env, b.ancien))) return json({ error: "Mot de passe actuel incorrect" }, 401);
  const n = String(b.nouveau || "");
  if (n.length < 10) return json({ error: "Le nouveau mot de passe doit faire 10 caractères au moins." }, 400);
  if (n === String(b.ancien || "")) return json({ error: "Choisissez un mot de passe différent de l'actuel." }, 400);
  const sel = id() + id();
  await ecrire(env, "admin:mdp", { sel, hash: await hashMdp(n, sel), maj: new Date().toISOString() });
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30;
  return json({ ok: true, token: exp + "." + (await hmacCle(await cleSession(env), "tk:" + exp)) });
}
