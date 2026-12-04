/* MySam — relais Cloudflare (Worker)
 *
 * Routes :
 *   POST /            IA pour Clark et les outils (format Anthropic Messages). Alias : POST /ai
 *   GET  /sante       état du relais (sans secret)
 *   POST /avis        un visiteur dépose un avis → mis en attente (KV), Sam le valide dans l'admin
 *   POST /admin/login                 { password } → { token }
 *   GET  /admin/avis                  avis en attente
 *   POST /admin/avis/decision         { id, action: "publier" | "refuser" }
 *   GET  /admin/abos                  liste privée des abonnements des clients (KV, jamais publiée)
 *   PUT  /admin/abos                  { abos: [...] } → enregistre la liste
 *   GET  /admin/fichier?path=…        lit un fichier de données du site (GitHub)
 *   PUT  /admin/fichier               { path, data, message } → enregistre (commit GitHub)
 *   POST /admin/image                 { nom, base64, type } → enregistre une image (commit GitHub)
 *
 * Secrets / variables (Cloudflare → Worker → Settings → Variables and Secrets) :
 *   ANTHROPIC_API_KEY  (ou GROQ_API_KEY)  clé de l'IA
 *   MODEL              facultatif, modèle Anthropic (défaut claude-haiku-4-5, repli claude-haiku-5-5)
 *   GROQ_MODEL         facultatif (défaut llama-3.3-70b-versatile)
 *   ADMIN_PASSWORD     mot de passe de my-sam.pro/admin
 *   GITHUB_TOKEN       jeton GitHub « fine-grained », droit Contents en écriture sur S-MySam/mysam
 *   GITHUB_REPO        facultatif (défaut S-MySam/mysam), GITHUB_BRANCH facultatif (défaut main)
 *   EXTRA_ORIGINS      facultatif, autres adresses autorisées séparées par des virgules
 * Liaison KV (facultative mais conseillée) : MYSAM_KV  → avis en attente + limites anti-abus
 */

const ORIGINS = ["https://my-sam.pro", "https://www.my-sam.pro", "https://s-mysam.github.io"];
const DATA_FILES = /^(data\/[a-z0-9\-]+\.json|assets\/avis\/avis\.json|assets\/mysam-ia\/apps\.json)$/;
const enc = new TextEncoder();

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const allowed = allowedOrigins(env);
    const okOrigin = allowed.includes(origin);
    const cors = okOrigin
      ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS", "Access-Control-Max-Age": "86400" }
      : { "Vary": "Origin" };
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors } });

    if (req.method === "OPTIONS") return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });

    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (path === "/sante" && req.method === "GET") {
        return json({ ok: true, ia: env.ANTHROPIC_API_KEY ? "anthropic" : env.GROQ_API_KEY ? "groq" : "aucune", admin: !!(env.ADMIN_PASSWORD && env.GITHUB_TOKEN), kv: !!env.MYSAM_KV, origine_autorisee: okOrigin });
      }
      if (!okOrigin) return json({ error: "Origine non autorisée" }, 403);

      if ((path === "/" || path === "/ai") && req.method === "POST") return await ai(req, env, json);
      if (path === "/avis" && req.method === "POST") return await avisDepot(req, env, json);

      if (path === "/admin/login" && req.method === "POST") return await login(req, env, json);
      if (path.startsWith("/admin/")) {
        if (!(await checkToken(req, env))) return json({ error: "Session expirée. Reconnectez-vous." }, 401);
        if (path === "/admin/avis" && req.method === "GET") return await avisListe(env, json);
        if (path === "/admin/avis/decision" && req.method === "POST") return await avisDecision(req, env, json);
        if (path === "/admin/abos" && req.method === "GET") return await abosLire(env, json);
        if (path === "/admin/abos" && req.method === "PUT") return await abosEcrire(req, env, json);
        if (path === "/admin/fichier" && req.method === "GET") return await fichierLire(url, env, json);
        if (path === "/admin/fichier" && req.method === "PUT") return await fichierEcrire(req, env, json);
        if (path === "/admin/image" && req.method === "POST") return await imageEcrire(req, env, json);
      }
      return json({ error: "Route inconnue" }, 404);
    } catch (e) {
      return json({ error: "Erreur du relais", detail: String((e && e.message) || e).slice(0, 300) }, 500);
    }
  }
};

function allowedOrigins(env) {
  const extra = String(env.EXTRA_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return ORIGINS.concat(extra);
}
function ip(req) { return req.headers.get("CF-Connecting-IP") || "inconnue"; }

/* ---------- limites anti-abus (KV pour les actions rares, mémoire du worker pour l’IA :
   le KV gratuit n’accepte que 1 000 écritures par jour) ---------- */
const memo = new Map();
async function limit(env, key, max, seconds, useKV) {
  const k = "rl:" + key;
  if (useKV && env.MYSAM_KV) {
    const n = parseInt((await env.MYSAM_KV.get(k)) || "0", 10);
    if (n >= max) return false;
    await env.MYSAM_KV.put(k, String(n + 1), { expirationTtl: Math.max(60, seconds) });
    return true;
  }
  const now = Date.now();
  const e = memo.get(k);
  if (!e || e.until < now) { memo.set(k, { n: 1, until: now + seconds * 1000 }); return true; }
  if (e.n >= max) return false;
  e.n++;
  return true;
}

/* ---------- IA ---------- */
async function ai(req, env, json) {
  if (!(await limit(env, "ai:" + ip(req) + ":" + new Date().toISOString().slice(0, 10), 200, 86400))) {
    return json({ error: "Limite du jour atteinte. Revenez demain." }, 429);
  }
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.messages) || !body.messages.length) return json({ error: "Requête invalide" }, 400);
  const messages = body.messages.slice(-30).map((m) => ({
    role: m && m.role === "assistant" ? "assistant" : "user",
    content: typeof m.content === "string" ? m.content.slice(0, 40000) : Array.isArray(m.content) ? m.content : String(m.content || "")
  }));
  const system = typeof body.system === "string" ? body.system.slice(0, 20000) : undefined;
  const maxTokens = Math.min(Math.max(parseInt(body.max_tokens, 10) || 800, 50), 3000);

  if (env.ANTHROPIC_API_KEY) {
    const models = [env.MODEL, "claude-haiku-4-5", "claude-haiku-5-5"].filter(Boolean);
    let last = null;
    for (const model of [...new Set(models)]) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: maxTokens, system, messages })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return json(d);
      last = { status: r.status, d };
      const msg = JSON.stringify(d).toLowerCase();
      if (!(r.status === 404 || (r.status === 400 && msg.includes("model")))) break;
    }
    return json({ error: "L’IA a refusé la demande", status: last && last.status, detail: last && last.d && last.d.error && last.d.error.message }, 502);
  }

  if (env.GROQ_API_KEY) {
    const msgs = (system ? [{ role: "system", content: system }] : []).concat(messages.map((m) => ({ role: m.role, content: typeof m.content === "string" ? m.content : JSON.stringify(m.content) })));
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + env.GROQ_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ model: env.GROQ_MODEL || "llama-3.3-70b-versatile", max_tokens: maxTokens, messages: msgs })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: "L’IA a refusé la demande", status: r.status, detail: d && d.error && d.error.message }, 502);
    const text = (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || "";
    return json({ content: [{ type: "text", text }] });
  }

  return json({ error: "Aucune clé d’IA configurée sur le relais" }, 503);
}

/* ---------- avis ---------- */
function clean(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n); }

async function avisDepot(req, env, json) {
  if (!env.MYSAM_KV) return json({ error: "Dépôt d’avis indisponible" }, 503);
  if (!(await limit(env, "avis:" + ip(req) + ":" + new Date().toISOString().slice(0, 10), 5, 86400, true))) return json({ error: "Trop d’avis envoyés aujourd’hui." }, 429);
  const b = await req.json().catch(() => null);
  if (!b || b.site) return json({ ok: true }); // pot de miel
  const a = {
    prenom: clean(b.prenom, 40), nom: clean(b.nom, 40), role: clean(b.role, 60), entreprise: clean(b.entreprise, 80),
    note: Math.min(5, Math.max(1, parseInt(b.note, 10) || 0)), texte: clean(b.texte, 800), apres: clean(b.apres, 80),
    contact: clean(b.contact, 120)
  };
  if (!a.prenom || !a.texte || !a.note || !b.consent) return json({ error: "Avis incomplet" }, 400);
  let image = null;
  if (b.image && typeof b.image === "string" && /^data:image\/(webp|jpeg|png);base64,/.test(b.image) && b.image.length < 420000) image = b.image;
  const id = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14) + "-" + crypto.randomUUID().slice(0, 6);
  await env.MYSAM_KV.put("avis:" + id, JSON.stringify({ id, recu: new Date().toISOString(), avis: a, image, imageType: b.imageType === "logo" ? "logo" : "photo" }), { expirationTtl: 60 * 60 * 24 * 120 });
  return json({ ok: true });
}

async function avisListe(env, json) {
  if (!env.MYSAM_KV) return json({ attente: [], kv: false });
  const l = await env.MYSAM_KV.list({ prefix: "avis:" });
  const out = [];
  for (const k of l.keys) {
    const v = await env.MYSAM_KV.get(k.name);
    if (v) out.push(JSON.parse(v));
  }
  out.sort((x, y) => (x.recu < y.recu ? 1 : -1));
  return json({ attente: out, kv: true });
}

async function avisDecision(req, env, json) {
  const b = await req.json().catch(() => ({}));
  const id = String(b.id || "").replace(/[^\w\-]/g, "");
  if (!env.MYSAM_KV || !id) return json({ error: "Avis introuvable" }, 404);
  const raw = await env.MYSAM_KV.get("avis:" + id);
  if (!raw) return json({ error: "Avis introuvable" }, 404);
  const item = JSON.parse(raw);
  if (b.action === "publier") {
    const a = { ...item.avis, date: new Date().toISOString().slice(0, 10) };
    delete a.contact;
    if (b.modif && typeof b.modif === "object") for (const k of ["prenom", "nom", "role", "entreprise", "texte", "apres"]) if (typeof b.modif[k] === "string") a[k] = clean(b.modif[k], k === "texte" ? 800 : 80);
    if (item.image) {
      const m = item.image.match(/^data:image\/(webp|jpeg|png);base64,(.+)$/);
      if (m) {
        const ext = m[1] === "jpeg" ? "jpg" : m[1];
        const p = "assets/avis/" + id + "." + ext;
        await ghPut(env, p, m[2], "admin : image d’avis");
        a[item.imageType === "logo" ? "logo" : "photo"] = p;
      }
    }
    const f = await ghGet(env, "assets/avis/avis.json");
    const list = f ? JSON.parse(f.text || "[]") : [];
    list.unshift(a);
    await ghPut(env, "assets/avis/avis.json", b64(JSON.stringify(list, null, 2) + "\n"), "admin : avis publié", f && f.sha);
  }
  await env.MYSAM_KV.delete("avis:" + id);
  return json({ ok: true });
}

/* ---------- abonnements des clients (liste privée, dans KV : jamais dans le dépôt public) ---------- */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function txt(v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n); }
async function abosLire(env, json) {
  if (!env.MYSAM_KV) return json({ abos: [], kv: false });
  const raw = await env.MYSAM_KV.get("abos:liste");
  let abos = [];
  try { abos = JSON.parse(raw || "[]"); } catch (e) { abos = []; }
  return json({ abos: Array.isArray(abos) ? abos : [], kv: true });
}
async function abosEcrire(req, env, json) {
  if (!env.MYSAM_KV) return json({ error: "Le stockage privé (KV) n’est pas relié au relais" }, 503);
  const b = await req.json().catch(() => null);
  if (!b || !Array.isArray(b.abos) || b.abos.length > 500) return json({ error: "Liste invalide" }, 400);
  const out = [];
  for (const a of b.abos) {
    if (!a || !txt(a.client, 120)) return json({ error: "Chaque abonnement doit avoir un nom de client" }, 400);
    if (!DATE.test(String(a.debut)) || !DATE.test(String(a.fin))) return json({ error: "Dates invalides (format AAAA-MM-JJ)" }, 400);
    out.push({
      id: txt(a.id, 40) || Math.random().toString(36).slice(2, 10),
      client: txt(a.client, 120), email: txt(a.email, 200), site: txt(a.site, 200),
      formule: a.formule === "annuel" ? "annuel" : "mensuel",
      prix: Math.max(0, Math.min(100000, Number(a.prix) || 0)),
      debut: a.debut, fin: a.fin,
      statut: a.statut === "arrete" ? "arrete" : "actif",
      note: txt(a.note, 500)
    });
  }
  await env.MYSAM_KV.put("abos:liste", JSON.stringify(out));
  return json({ ok: true, abos: out });
}

/* ---------- connexion admin ---------- */
async function hmac(env, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode("mysam-admin:" + env.ADMIN_PASSWORD), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function login(req, env, json) {
  if (!env.ADMIN_PASSWORD) return json({ error: "Mot de passe admin non configuré sur le relais" }, 503);
  if (!(await limit(env, "login:" + ip(req), 8, 900, true))) return json({ error: "Trop d’essais. Réessayez dans 15 minutes." }, 429);
  const b = await req.json().catch(() => ({}));
  const given = String(b.password || "");
  const a = await hmac(env, "pw:" + given), c = await hmac(env, "pw:" + env.ADMIN_PASSWORD);
  if (a !== c) return json({ error: "Mot de passe incorrect" }, 401);
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30;
  return json({ token: exp + "." + (await hmac(env, "tk:" + exp)), exp });
}
async function checkToken(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const [exp, sig] = t.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return sig === (await hmac(env, "tk:" + exp));
}

/* ---------- fichiers du site (GitHub) ---------- */
function b64(str) {
  const bytes = enc.encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function unb64(s) {
  const bin = atob(String(s).replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function gh(env, p, init) {
  const repo = env.GITHUB_REPO || "S-MySam/mysam";
  return fetch("https://api.github.com/repos/" + repo + "/contents/" + p.split("/").map(encodeURIComponent).join("/") + (init && init.method === "PUT" ? "" : "?ref=" + encodeURIComponent(env.GITHUB_BRANCH || "main")), {
    ...init,
    headers: { Authorization: "Bearer " + env.GITHUB_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "mysam-admin", "X-GitHub-Api-Version": "2022-11-28", ...(init && init.body ? { "Content-Type": "application/json" } : {}) }
  });
}
async function ghGet(env, p) {
  if (!env.GITHUB_TOKEN) throw new Error("Jeton GitHub non configuré sur le relais");
  const r = await gh(env, p);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("GitHub " + r.status);
  const d = await r.json();
  return { sha: d.sha, text: unb64(d.content || "") };
}
async function ghPut(env, p, contentB64, message, sha) {
  if (!env.GITHUB_TOKEN) throw new Error("Jeton GitHub non configuré sur le relais");
  if (sha === undefined) { const cur = await ghGet(env, p).catch(() => null); sha = cur ? cur.sha : undefined; }
  const r = await gh(env, p, { method: "PUT", body: JSON.stringify({ message, content: contentB64, branch: env.GITHUB_BRANCH || "main", ...(sha ? { sha } : {}) }) });
  if (!r.ok) throw new Error("GitHub " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}
async function fichierLire(url, env, json) {
  const p = url.searchParams.get("path") || "";
  if (!DATA_FILES.test(p)) return json({ error: "Fichier non autorisé" }, 400);
  const f = await ghGet(env, p);
  return json({ path: p, sha: f ? f.sha : null, data: f ? JSON.parse(f.text || "null") : null });
}
async function fichierEcrire(req, env, json) {
  const b = await req.json().catch(() => ({}));
  const p = String(b.path || "");
  if (!DATA_FILES.test(p)) return json({ error: "Fichier non autorisé" }, 400);
  if (b.data === undefined) return json({ error: "Données manquantes" }, 400);
  const text = JSON.stringify(b.data, null, 2) + "\n";
  if (text.length > 900000) return json({ error: "Fichier trop gros" }, 413);
  const r = await ghPut(env, p, b64(text), clean(b.message || "admin : mise à jour " + p, 120));
  return json({ ok: true, sha: r.content && r.content.sha });
}
async function imageEcrire(req, env, json) {
  const b = await req.json().catch(() => ({}));
  const m = String(b.base64 || "").match(/^data:image\/(webp|jpeg|png|svg\+xml);base64,(.+)$/);
  if (!m) return json({ error: "Image invalide" }, 400);
  if (m[2].length > 2800000) return json({ error: "Image trop lourde" }, 413);
  const ext = { webp: "webp", jpeg: "jpg", png: "png", "svg+xml": "svg" }[m[1]];
  const slug = String(b.nom || "image").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "image";
  const p = "assets/uploads/" + new Date().toISOString().slice(0, 10) + "-" + slug + "-" + crypto.randomUUID().slice(0, 4) + "." + ext;
  await ghPut(env, p, m[2], "admin : image " + slug, null);
  return json({ ok: true, path: p });
}
