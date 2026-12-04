# Relais Cloudflare MySam (`mysam.samuel-mauviard.workers.dev`)

Ce dossier n'est pas publié sur le site (GitHub Pages ignore les dossiers qui commencent par `_`).
Le code à coller dans Cloudflare est `mysam-worker.js`.

## Ce que fait le relais
- **IA** : Clark et les outils Particuliers (score de CV, CV IA, entretien, lettre). Il ne répond qu'à my-sam.pro.
- **Admin** : my-sam.pro/admin enregistre les actualités, réalisations, partenaires, applis MySam IA, avis, chiffres et tarifs directement dans GitHub. Le site se met à jour en 1 à 2 minutes.
- **Abonnements des clients** : l'onglet Abonnements de l'admin garde la liste dans le stockage KV, jamais dans le dépôt public (noms et e-mails de clients). Il met en orange les abonnements qui se terminent dans 7 jours ou moins et prépare le message à envoyer au client.
- **Avis** : un avis laissé sur le site attend dans le stockage KV jusqu'à ce que Sam le publie ou le refuse dans l'admin.

## Réglages dans Cloudflare (Workers & Pages → mysam → Settings)
Secrets (Variables and Secrets → Add → type « Secret ») :

| Nom | Valeur |
|---|---|
| `ANTHROPIC_API_KEY` | la clé de console.anthropic.com (déjà là si l'ancien relais l'utilisait, sinon `GROQ_API_KEY`) |
| `ADMIN_PASSWORD` | le mot de passe de l'admin, choisi par Sam |
| `GITHUB_TOKEN` | jeton GitHub « fine-grained » : dépôt S-MySam/mysam, permission **Contents : Read and write** |

Stockage des avis (Bindings → Add → KV namespace) : créer un espace KV `mysam-avis` (il sert aussi à la liste des abonnements) et le lier sous le nom **`MYSAM_KV`**.

Facultatif : `MODEL` (modèle Anthropic), `GROQ_MODEL`, `EXTRA_ORIGINS` (ex. `http://127.0.0.1:8765` pour tester en local).

## Vérifier
Ouvrir `https://mysam.samuel-mauviard.workers.dev/sante` : on doit voir `"ia":"anthropic"` (ou `groq`), `"admin":true`, `"kv":true`.

## Tests
Les tests locaux (IA simulée, GitHub simulé, KV simulé) passent : routes IA, refus des autres sites, connexion admin, limites d'essais, dépôt et publication d'avis avec photo, lecture et écriture des fichiers autorisés, envoi d'images.
