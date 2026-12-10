# Relais Cloudflare « nails-by-kelly »

Site : https://my-sam.pro/nails-by-kelly/ · Espace de Kelly : https://my-sam.pro/nails-by-kelly/espace/
Code à coller dans Cloudflare : `nails-by-kelly-worker.js` (ce dossier).

## Mettre à jour le relais (après une nouvelle version)
Cloudflare → Workers & Pages → nails-by-kelly → Edit code → tout effacer → coller la nouvelle version de `nails-by-kelly-worker.js` → Deploy. Les données (clientes, rendez-vous, photos) restent dans le KV.

## Ce que fait le relais
- Reçoit les demandes de rendez-vous du site (avec 3 photos d'inspiration au plus) et crée la fiche cliente.
- Espace de Kelly, protégé par mot de passe : demandes, rendez-vous, acompte reçu, adresse envoyée, carnet clientes (allergies, état de l'ongle, notes, visites), carte de fidélité (5 € à la 5e, 10e offerte), parrainage (5 € chacune, cumulable avec la première visite), avis et questionnaire, newsletter, réglages du site (tarifs, disponibilités, annonce, pause des demandes).
- Prépare chaque mail (confirmation avec l'IBAN, adresse 24 h avant, annulation, pas de place, questionnaire). Kelly l'ouvre dans sa messagerie en un clic.
- Comptes clientes (my-sam.pro/nails-by-kelly/compte.html) : carte de fidélité à tampons, rendez-vous à venir et passés, réductions du prochain rendez-vous. La cliente crée son compte avec le code personnel du mail de confirmation et choisit son mot de passe (chiffré). Mot de passe oublié : Kelly lui donne un nouveau code depuis sa fiche.
- Photos du site : Kelly choisit la photo de chaque emplacement (sous chaque prestation, grande photo du haut, galerie) parmi les 5 photos de départ et celles qu'elle ajoute (80 au plus).
- Facultatif, plus tard : avec une clé Brevo, il envoie lui-même l'adresse 24 h avant et le questionnaire le lendemain.

Tant que le relais n'est pas en ligne, le site marche quand même : le bouton prépare un mail de demande vers nailsbykelly04@gmail.com.

## Mise en route (une fois, 10 minutes)
1. Cloudflare → Workers & Pages → Create → Create Worker. Nom : **nails-by-kelly** (exactement). Deploy.
2. Edit code : tout effacer, coller `nails-by-kelly-worker.js`, Deploy.
3. Storage & Databases → KV → Create : nom `nails-by-kelly`.
4. Retour sur le worker nails-by-kelly → Settings → Bindings → Add → KV namespace. Variable name : **KELLY_KV**, namespace : `nails-by-kelly`. Deploy.
5. Settings → Variables and Secrets → Add, type **Secret** pour chacun :
   | Nom | Valeur |
   |---|---|
   | `ADMIN_PASSWORD` | le mot de passe de l'espace de Kelly (à lui donner de vive voix) |
   | `ADRESSE` | son adresse exacte (envoyée seulement 24 h avant un rendez-vous confirmé) |
   | `IBAN` | son IBAN pour l'acompte |
   | `TITULAIRE` | le nom du titulaire du compte |
6. Settings → Trigger events → Add → Cron : `0 * * * *` (toutes les heures, sert seulement si Brevo est branché).
7. Ouvrir `https://nails-by-kelly.samuel-mauviard.workers.dev/sante` : on doit lire `"kv":true`, `"admin":true`, `"adresse":true`, `"iban":true`.

Si le sous-domaine workers.dev n'est pas `samuel-mauviard`, changer l'adresse dans `nails-by-kelly/assets/site.js`, `avis.html` et `espace/index.html` (ligne `const API`).

## Plus tard
- Nom de domaine de Kelly (ex. nailsbykelly.fr) : déjà autorisé par le relais. Il faudra un dépôt GitHub à part pour le site, puis mettre `SITE_URL` = `https://nailsbykelly.fr`.
- Mails automatiques : compte Brevo gratuit, expéditeur validé (de préférence sur son nom de domaine), puis secrets `BREVO_API_KEY` et `EXPEDITEUR`.

## Tests
Tests faits par Claude le 10 déc. 2026 (relais simulé en local) : 102 contrôles du relais et 50 du parcours navigateur passent : demandes, refus mineur et sans accord, photos, connexion, confirmation, mails, acompte, adresse, fin de rendez-vous, fidélité 5e/10e, parrainage, crédit, avis à valider, newsletter, réglages, pause des demandes, anti-spam, repli par mail sans relais.

## Sécurité (10 déc. 2026)
- Kelly change son mot de passe dans Réglages. Il est stocké haché ; l'ancien ne marche plus et les autres sessions sont coupées.
- Le secret ADMIN_PASSWORD reste le mot de passe de départ tant qu'elle n'en a pas choisi un autre. Il sert aussi de clé aux sessions des clientes : ne pas le modifier sans raison (les clientes seraient déconnectées, leurs comptes restent).
- Réponses du relais : nosniff, X-Frame-Options DENY, no-referrer, CSP fermée.
- Pages : CSP en balise meta (scripts du site uniquement, relais autorisé), aucun script inline, aucun script tiers.

## Pages du site (10 déc. 2026, soir)
Le site public est en plusieurs pages : accueil, prestations, reserver, realisations, offres, infos (+ compte, avis, mentions).
Elles sont construites par `nails-by-kelly/_gabarit/construire.py` : on modifie le morceau dans `_gabarit/pages/`, puis on relance le script. En-tête, menu, pied et flèches sont communs.
Les anciens liens `…/nails-by-kelly/#rendez-vous` (et #prestations, #offres…) redirigent vers la bonne page.
