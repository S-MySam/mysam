/* Clark — le guide MySam, sur toutes les pages
   - comprend la question avec l'IA (relais Cloudflare) et renvoie vers la bonne page avec des boutons
   - si l'IA ne répond pas : recherche locale par sens proche (mots et synonymes) + rendez-vous
   - garde la conversation d'une page à l'autre (sessionStorage) */
(function () {
  "use strict";
  if (window.MySamClark) return;
  window.MySamClark = true;

  var M = window.MySam || {};
  var ROOT = M.ROOT || (document.currentScript ? document.currentScript.src.replace(/assets\/clark\.js.*$/, "") : "");
  var WORKER = M.WORKER || "https://mysam.samuel-mauviard.workers.dev";
  var TEL = "06 69 25 53 04";
  var KEY = "mysam:clark";
  var PAGE = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  /* ---------- ce que Clark sait du site ---------- */
  var PAGES = [
    { url: "particuliers.html#score", titre: "Scorer mon CV", resume: "Note sur 100 et les 3 corrections à faire. Gratuit.", mots: "cv note noter scorer score analyser analyse corriger correction evaluer relire relecture ats logiciel recrutement tri candidature refuse reponse" },
    { url: "particuliers.html#cv", titre: "Créer mon CV avec l’IA", resume: "L’IA rédige le CV et on le télécharge en PDF. Gratuit, 2 générations par jour.", mots: "cv creer rediger faire generer generation modele pdf premier mise en page ia ecrire" },
    { url: "particuliers.html#entretien", titre: "M’entraîner à l’entretien", resume: "Clark joue le recruteur, 5 questions et un bilan noté sur 10. Gratuit avec un compte.", mots: "entretien embauche preparer preparation questions recruteur simulation oral stress oral jury stage alternance" },
    { url: "particuliers.html#ecrire", titre: "Lettre de motivation ou profil LinkedIn", resume: "L’IA aide à écrire la lettre ou le profil LinkedIn. Gratuit avec un compte.", mots: "lettre motivation linkedin profil candidature candidater resume titre" },
    { url: "particuliers.html#bilan", titre: "Faire le point sur mon parcours", resume: "Bilan de parcours avec un expert MySam. Payant, sur rendez-vous.", mots: "bilan parcours reconversion orientation competences changer metier perdu motivation projet professionnel evolution" },
    { url: "particuliers.html#humain", titre: "Être accompagné par un expert", resume: "Séances avec un expert MySam payées à l’heure.", mots: "coach coaching expert accompagnement accompagne humain conseiller seance heure aide personnalisee" },
    { url: "entreprises.html#domaines", titre: "Entreprises : nos domaines", resume: "RH et conseil, communication et digital, sites web.", mots: "entreprise societe pme tpe startup association organisation dirigeant equipe salaries solutions domaines" },
    { url: "rh-conseil.html", titre: "RH & Conseil stratégique", resume: "Diagnostic, stratégie RH, accompagnement au changement et formation des équipes.", mots: "rh ressources humaines strategie diagnostic organisationnel changement formation equipe management manager recrutement recruter marque employeur attractivite onboarding integration fidelisation turnover qvt climat social entretien annuel competences gpec" },
    { url: "communication.html", titre: "Communication & Digital", resume: "Présence en ligne, contenus, réseaux sociaux et communication interne.", mots: "communication interne externe reseaux sociaux contenu contenus linkedin instagram tiktok image marque employeur notoriete newsletter digital visibilite post publication" },
    { url: "sites-web.html", titre: "Création et refonte de sites web", resume: "UX/UI, développement, référencement et maintenance.", mots: "site internet web refonte creation creer seo referencement ux ui maintenance landing page vitrine boutique en ligne" },
    { url: "independants.html", titre: "Indépendants et micro-entrepreneurs", resume: "Site vitrine à partir de 290 €, visibilité, communication et appui pour une première embauche.", mots: "independant independants micro entrepreneur auto entrepreneur freelance artisan petit commerce profession liberale site vitrine visibilite premiere embauche" },
    { url: "demande-site.html", titre: "Demander mon site internet", resume: "Pour micro-entrepreneurs, indépendants, commerçants et associations : sélection des options, avec prix et délai affichés en direct.", mots: "demande demander site internet micro entrepreneur auto entrepreneur independant freelance lancer lance activite commerce commercant artisan association vitrine options devis abonnement reservation avis google parrainage" },
    { url: "commerces.html", titre: "Commerces : programme Aurora", resume: "Faire entrer plus de clients en boutique : diagnostic, agencement, supports visuels.", mots: "commerce commercant boutique magasin vitrine facade enseigne clients passage ventes local quartier restaurant salon" },
    { url: "aurora-en-detail.html", titre: "Aurora étape par étape", resume: "Premier échange, diagnostic, plan d’action, formation de l’équipe et bilan.", mots: "aurora diagnostic etapes comment fonctionne marche plan action formation equipe deroule" },
    { url: "zodiac.html", titre: "Programme Zodiac", resume: "Pour les personnes très éloignées de l’emploi. En construction.", mots: "zodiac insertion reinsertion eloigne emploi chomage longue duree rsa precarite remobilisation structure social fragile" },
    { url: "ia.html", titre: "MySam IA", resume: "Les applis et projets d’étude sur l’IA construits avec la communauté.", mots: "ia intelligence artificielle applis appli application outils projets communaute test globe" },
    { url: "realisations.html", titre: "Réalisations", resume: "Des exemples concrets de projets menés.", mots: "exemples exemple realisations realisation references projets concrets clients portfolio travaux" },
    { url: "actualites.html", titre: "Actualités", resume: "Les articles MySam : lancement bêta, Zodiac.", mots: "actualites actualite articles article blog nouveautes beta lancement news" },
    { url: "index.html#pricing", titre: "Tarifs", resume: "Les prix pour les particuliers et les entreprises.", mots: "prix tarif tarifs cout combien payer paiement gratuit abonnement devis budget cher" },
    { url: "rendezvous.html", titre: "Prendre rendez-vous", resume: "Choisir un créneau avec MySam.", mots: "rendez vous rdv creneau rencontrer appeler appel disponibilite reserver visio" },
    { url: "contact.html", titre: "Nous contacter", resume: "Envoyer un message à MySam.", mots: "contact contacter ecrire message email mail telephone question" }
  ];
  var RDV = { titre: "Prendre rendez-vous", url: "rendezvous.html" };

  /* ---------- styles (même look que sur l'accueil) ---------- */
  var css =
    ".clark-wrap{position:fixed;right:20px;bottom:160px;z-index:300;display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}" +
    ".clark-thread{width:1.5px;height:40px;background:linear-gradient(to bottom,transparent,rgba(90,47,163,.6));margin:0 auto;animation:clkthread 4s ease-in-out infinite}" +
    "@keyframes clkthread{0%,100%{height:40px}50%{height:56px}}" +
    ".clark-icon{width:72px;height:72px;display:flex;align-items:center;justify-content:center;animation:clkbob 4s ease-in-out infinite;transition:filter .3s;position:relative;filter:drop-shadow(0 6px 8px rgba(26,16,48,.35));border-radius:50%;outline:none}" +
    ".clark-icon:hover{filter:drop-shadow(0 8px 14px rgba(26,16,48,.5))}" +
    ".clark-icon:focus-visible{box-shadow:0 0 0 3px #fff,0 0 0 5px #5A2FA3}" +
    "@keyframes clkbob{0%,100%{transform:translateY(0)}50%{transform:translateY(12px)}}" +
    ".clark-icon svg{position:relative;z-index:1}" +
    ".clark-badge{background:#3B1F6B;color:#fff;border-radius:50px;padding:3px 9px;font:700 .65rem/1.4 Inter,system-ui,sans-serif;margin-top:5px;letter-spacing:.04em;box-shadow:0 2px 8px rgba(59,31,107,.3)}" +
    ".clark-modal{position:fixed;bottom:230px;right:20px;width:310px;background:#fff;border-radius:20px;box-shadow:0 20px 60px rgba(59,31,107,.2);z-index:600;display:none;flex-direction:column;overflow:hidden;max-height:min(480px,calc(100vh - 260px));border:1px solid #E0D8F5;font-family:Inter,system-ui,sans-serif;color:#1A1030;text-align:left}" +
    ".clark-modal.open{display:flex}" +
    ".clark-mhead{background:linear-gradient(135deg,#3B1F6B,#5A2FA3);padding:14px 18px;display:flex;align-items:center;gap:10px}" +
    ".clark-mhead-ico{width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center;flex-shrink:0}" +
    ".clark-mhead h3{color:#fff;font-size:.92rem;font-weight:700;margin:0;line-height:1.3;font-family:Inter,system-ui,sans-serif}" +
    ".clark-mhead p{color:rgba(255,255,255,.75);font-size:.72rem;margin:0}" +
    ".clark-mclose{background:none;border:none;color:rgba(255,255,255,.8);font-size:1.1rem;cursor:pointer;padding:4px 8px;border-radius:6px;margin-left:auto;line-height:1}" +
    ".clark-mclose:hover,.clark-mclose:focus-visible{background:rgba(255,255,255,.15);color:#fff;outline:none}" +
    ".clark-online{width:8px;height:8px;border-radius:50%;background:#4ade80;display:inline-block;margin-right:4px}" +
    ".clark-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;min-height:120px}" +
    ".clark-msg{max-width:88%;border-radius:14px;padding:9px 13px;font-size:.84rem;line-height:1.55;overflow-wrap:anywhere}" +
    ".clark-msg.bot{background:#EDE7FF;color:#1A1030;align-self:flex-start;border-bottom-left-radius:3px}" +
    ".clark-msg.user{background:#5A2FA3;color:#fff;align-self:flex-end;border-bottom-right-radius:3px}" +
    ".clark-msg a{color:inherit}" +
    ".clark-typing{display:flex;gap:4px;align-items:center;padding:6px 0}" +
    ".clark-dot{width:6px;height:6px;border-radius:50%;background:#8270AA;animation:clkdot 1.2s ease-in-out infinite}" +
    ".clark-dot:nth-child(2){animation-delay:.2s}.clark-dot:nth-child(3){animation-delay:.4s}" +
    "@keyframes clkdot{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}" +
    ".clark-links{display:flex;flex-direction:column;gap:6px;align-self:stretch}" +
    ".clark-opt{display:block;background:#FAF9FF;border:1.5px solid #E0D8F5;border-radius:10px;padding:9px 13px;font:500 .82rem/1.35 Inter,system-ui,sans-serif;color:#3B1F6B;cursor:pointer;text-align:left;text-decoration:none;transition:background .15s,color .15s,border-color .15s}" +
    ".clark-opt:hover,.clark-opt:focus-visible{background:#5A2FA3;color:#fff;border-color:#5A2FA3;outline:none}" +
    ".clark-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px}" +
    ".clark-chip{background:#fff;border:1.5px solid #C9B8F0;border-radius:999px;padding:6px 11px;font:600 .76rem/1.2 Inter,system-ui,sans-serif;color:#3B1F6B;cursor:pointer}" +
    ".clark-chip:hover,.clark-chip:focus-visible{background:#EDE7FF;outline:none}" +
    ".clark-input-row{display:flex;gap:8px;padding:10px 14px;border-top:1px solid #E0D8F5;margin:0}" +
    ".clark-input{flex:1;min-width:0;padding:9px 12px;border:1.5px solid #E0D8F5;border-radius:10px;font:400 16px/1.3 Inter,system-ui,sans-serif;outline:none;transition:border-color .2s;color:#1A1030;background:#fff}" +
    "@media(min-width:769px){.clark-input{font-size:.84rem}}" +
    ".clark-input:focus{border-color:#5A2FA3}" +
    ".clark-send{padding:9px 14px;background:#5A2FA3;color:#fff;border:none;border-radius:10px;cursor:pointer;font:600 .84rem/1 Inter,system-ui,sans-serif;transition:background .2s}" +
    ".clark-send:hover,.clark-send:focus-visible{background:#3B1F6B;outline:none}" +
    ".clark-send:disabled{opacity:.6;cursor:default}" +
    "@media(max-width:768px){.clark-wrap{right:12px;bottom:140px}.clark-modal{right:12px;width:min(300px,calc(100vw - 24px));bottom:200px;max-height:calc(100vh - 290px);max-height:calc(100dvh - 290px)}}" +
    "@media(prefers-reduced-motion:reduce){.clark-icon,.clark-thread,.clark-dot{animation:none}}";
  var st = document.createElement("style");
  st.id = "clark-css";
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- markup ---------- */
  var SYMBOL = "<symbol id=\"clark-sp\" viewBox=\"0 0 100 100\"><defs><radialGradient id=\"csp-ab\" cx=\"44%\" cy=\"32%\" r=\"72%\"><stop offset=\"0\" stop-color=\"#46375f\"/><stop offset=\".5\" stop-color=\"#1f1630\"/><stop offset=\"1\" stop-color=\"#0f0a17\"/></radialGradient><radialGradient id=\"csp-ce\" cx=\"50%\" cy=\"28%\" r=\"78%\"><stop offset=\"0\" stop-color=\"#3d2f55\"/><stop offset=\"1\" stop-color=\"#140e1e\"/></radialGradient><linearGradient id=\"csp-ch\" x1=\"0\" y1=\"0\" x2=\".9\" y2=\"1\"><stop offset=\"0\" stop-color=\"#d9cef5\"/><stop offset=\".3\" stop-color=\"#8f63e0\"/><stop offset=\".7\" stop-color=\"#3b1f6b\"/><stop offset=\"1\" stop-color=\"#1f7a63\"/></linearGradient><radialGradient id=\"csp-ey\" cx=\"36%\" cy=\"30%\" r=\"72%\"><stop offset=\"0\" stop-color=\"#5b4a7a\"/><stop offset=\".4\" stop-color=\"#0c0812\"/><stop offset=\"1\" stop-color=\"#000\"/></radialGradient></defs><g fill=\"none\" stroke=\"#17101f\" stroke-linecap=\"round\"><path d=\"M41.0 36.0Q38.7 26.8 32.0 20.0\" stroke-width=\"3.40\"/><path d=\"M32.0 20.0Q24.2 16.0 19.0 9.0\" stroke-width=\"2.45\"/><path d=\"M59.0 36.0Q61.3 26.8 68.0 20.0\" stroke-width=\"3.40\"/><path d=\"M68.0 20.0Q75.8 16.0 81.0 9.0\" stroke-width=\"2.45\"/><path d=\"M38.5 40.0Q31.9 32.9 23.0 29.0\" stroke-width=\"2.90\"/><path d=\"M23.0 29.0Q15.6 31.0 8.0 30.0\" stroke-width=\"2.09\"/><path d=\"M61.5 40.0Q68.1 32.9 77.0 29.0\" stroke-width=\"2.90\"/><path d=\"M77.0 29.0Q84.4 31.0 92.0 30.0\" stroke-width=\"2.09\"/><path d=\"M38.5 45.0Q31.0 50.3 22.0 52.0\" stroke-width=\"2.80\"/><path d=\"M22.0 52.0Q14.4 58.0 9.0 66.0\" stroke-width=\"2.02\"/><path d=\"M61.5 45.0Q69.0 50.3 78.0 52.0\" stroke-width=\"2.80\"/><path d=\"M78.0 52.0Q85.6 58.0 91.0 66.0\" stroke-width=\"2.02\"/><path d=\"M40.5 50.0Q36.9 58.6 30.0 65.0\" stroke-width=\"3.00\"/><path d=\"M30.0 65.0Q24.6 76.0 22.0 88.0\" stroke-width=\"2.16\"/><path d=\"M59.5 50.0Q63.1 58.6 70.0 65.0\" stroke-width=\"3.00\"/><path d=\"M70.0 65.0Q75.4 76.0 78.0 88.0\" stroke-width=\"2.16\"/></g><g fill=\"none\" stroke=\"#5a4a78\" stroke-linecap=\"round\" opacity=\".55\"><path d=\"M41.0 36.0Q38.7 26.8 32.0 20.0\" stroke-width=\"1.09\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M32.0 20.0Q24.2 16.0 19.0 9.0\" stroke-width=\"0.78\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M59.0 36.0Q61.3 26.8 68.0 20.0\" stroke-width=\"1.09\" transform=\"translate(0.35 -0.35)\"/><path d=\"M68.0 20.0Q75.8 16.0 81.0 9.0\" stroke-width=\"0.78\" transform=\"translate(0.35 -0.35)\"/><path d=\"M38.5 40.0Q31.9 32.9 23.0 29.0\" stroke-width=\"0.93\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M23.0 29.0Q15.6 31.0 8.0 30.0\" stroke-width=\"0.67\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M61.5 40.0Q68.1 32.9 77.0 29.0\" stroke-width=\"0.93\" transform=\"translate(0.35 -0.35)\"/><path d=\"M77.0 29.0Q84.4 31.0 92.0 30.0\" stroke-width=\"0.67\" transform=\"translate(0.35 -0.35)\"/><path d=\"M38.5 45.0Q31.0 50.3 22.0 52.0\" stroke-width=\"0.90\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M22.0 52.0Q14.4 58.0 9.0 66.0\" stroke-width=\"0.65\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M61.5 45.0Q69.0 50.3 78.0 52.0\" stroke-width=\"0.90\" transform=\"translate(0.35 -0.35)\"/><path d=\"M78.0 52.0Q85.6 58.0 91.0 66.0\" stroke-width=\"0.65\" transform=\"translate(0.35 -0.35)\"/><path d=\"M40.5 50.0Q36.9 58.6 30.0 65.0\" stroke-width=\"0.96\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M30.0 65.0Q24.6 76.0 22.0 88.0\" stroke-width=\"0.69\" transform=\"translate(-0.35 -0.35)\"/><path d=\"M59.5 50.0Q63.1 58.6 70.0 65.0\" stroke-width=\"0.96\" transform=\"translate(0.35 -0.35)\"/><path d=\"M70.0 65.0Q75.4 76.0 78.0 88.0\" stroke-width=\"0.69\" transform=\"translate(0.35 -0.35)\"/></g><g opacity=\".8\"><circle cx=\"32.0\" cy=\"20.0\" r=\"1.43\" fill=\"#4b3d66\"/><circle cx=\"68.0\" cy=\"20.0\" r=\"1.43\" fill=\"#4b3d66\"/><circle cx=\"23.0\" cy=\"29.0\" r=\"1.22\" fill=\"#4b3d66\"/><circle cx=\"77.0\" cy=\"29.0\" r=\"1.22\" fill=\"#4b3d66\"/><circle cx=\"22.0\" cy=\"52.0\" r=\"1.18\" fill=\"#4b3d66\"/><circle cx=\"78.0\" cy=\"52.0\" r=\"1.18\" fill=\"#4b3d66\"/><circle cx=\"30.0\" cy=\"65.0\" r=\"1.26\" fill=\"#4b3d66\"/><circle cx=\"70.0\" cy=\"65.0\" r=\"1.26\" fill=\"#4b3d66\"/></g><path d=\"M40.7 35.0l-3.59 -0.13M40.1 33.0l-3.31 -0.02M39.4 31.1l2.62 -2.27M38.5 29.2l2.07 -2.23M37.6 27.4l2.41 -2.62M36.5 25.6l1.51 -2.28M35.4 24.0l-2.98 0.82M34.1 22.3l1.27 -2.48M32.7 20.8l-2.60 0.92M30.9 19.4l0.43 -3.07M28.8 18.2l0.43 -2.72M26.8 16.8l-2.07 0.95M24.9 15.3l0.45 -2.23M23.0 13.6l0.77 -2.37M21.4 11.9l1.11 -2.48M19.8 10.0l-2.65 0.69M59.3 35.0l2.78 -0.36M59.9 33.0l3.05 -0.11M60.6 31.1l3.22 0.14M61.5 29.2l3.15 0.31M62.4 27.4l-2.29 -2.55M63.5 25.6l-1.97 -2.58M64.6 24.0l-1.63 -2.56M65.9 22.3l3.22 1.24M67.3 20.8l2.62 0.93M69.1 19.4l-0.23 -2.70M71.2 18.2l-0.51 -2.85M73.2 16.8l-0.63 -2.71M75.1 15.3l2.17 0.87M77.0 13.6l-0.68 -2.28M78.6 11.9l-0.82 -2.22M80.2 10.0l-1.17 -2.33M37.8 39.2l1.36 -2.85M36.2 37.7l-2.54 1.09M34.7 36.3l-2.65 1.40M33.0 34.9l-2.26 1.11M31.3 33.7l0.92 -3.20M29.6 32.5l-2.49 1.84M27.8 31.4l0.18 -2.50M25.9 30.4l-2.28 2.02M24.0 29.4l-2.04 1.79M21.9 29.3l-0.45 2.82M19.8 29.7l-0.76 1.94M17.7 30.0l-0.83 2.22M15.5 30.2l-1.25 -2.16M13.4 30.3l-1.12 -2.51M11.2 30.3l-0.98 -2.54M9.1 30.1l-1.31 2.02M62.2 39.2l-0.87 -2.37M63.8 37.7l-0.98 -2.64M65.3 36.3l-1.17 -3.05M67.0 34.9l-1.02 -3.09M68.7 33.7l-0.78 -3.00M70.4 32.5l-0.63 -3.02M72.2 31.4l-0.62 -3.28M74.1 30.4l2.02 1.52M76.0 29.4l2.02 1.74M78.1 29.3l0.66 1.97M80.2 29.7l0.72 2.18M82.3 30.0l0.86 2.02M84.5 30.2l1.25 -2.28M86.6 30.3l1.13 -2.69M88.8 30.3l1.20 2.15M90.9 30.1l0.87 -2.25M37.7 45.6l0.35 2.47M36.0 46.7l0.21 2.45M34.2 47.7l-2.46 -2.21M32.5 48.6l0.01 2.55M30.6 49.4l0.06 2.95M28.8 50.2l-1.77 -1.63M26.9 50.8l-1.85 -2.23M25.0 51.3l-0.37 2.94M23.0 51.8l-1.69 -2.73M20.9 52.9l0.33 2.13M18.8 54.7l0.96 2.72M16.9 56.5l0.75 2.33M15.0 58.5l-2.62 -0.93M13.1 60.5l0.96 2.26M11.4 62.7l0.75 1.97M9.8 64.9l-2.64 -0.52M62.3 45.6l2.38 -1.55M64.0 46.7l-0.45 2.84M65.8 47.7l-0.52 3.24M67.5 48.6l1.99 -1.58M69.4 49.4l-0.12 3.10M71.2 50.2l2.11 -2.55M73.1 50.8l0.21 3.04M75.0 51.3l1.73 -2.30M77.0 51.8l0.57 2.67M79.1 52.9l-0.58 2.43M81.2 54.7l2.39 -1.01M83.1 56.5l-0.98 2.56M85.0 58.5l2.54 -0.86M86.9 60.5l-0.74 2.07M88.6 62.7l2.31 -0.39M90.2 64.9l-1.57 2.45M40.1 51.0l2.04 2.11M39.2 52.8l-3.12 -0.34M38.2 54.6l1.81 2.28M37.2 56.4l2.13 2.64M36.1 58.1l1.28 2.24M34.9 59.7l-2.63 -0.65M33.6 61.3l-2.68 -0.85M32.2 62.8l1.34 2.77M30.8 64.3l-2.69 -1.20M29.2 66.6l1.87 2.10M27.8 69.8l-2.84 -0.02M26.5 73.0l-2.91 0.05M25.3 76.3l-2.50 0.29M24.2 79.6l-2.45 0.40M23.2 82.9l1.52 1.55M22.4 86.3l1.94 1.58M59.9 51.0l-2.27 2.21M60.8 52.8l-2.40 2.44M61.8 54.6l-1.55 2.14M62.8 56.4l3.17 -0.70M63.9 58.1l-1.71 2.54M65.1 59.7l2.97 -0.91M66.4 61.3l2.54 -0.73M67.8 62.8l-0.90 2.36M69.2 64.3l-1.14 2.76M70.8 66.6l-1.54 1.94M72.2 69.8l-1.97 2.04M73.5 73.0l-1.30 1.68M74.7 76.3l-1.60 1.72M75.8 79.6l-2.11 1.80M76.8 82.9l2.26 0.53M77.6 86.3l2.80 0.47\" stroke=\"#9d8cc4\" stroke-width=\".38\" stroke-linecap=\"round\" fill=\"none\" opacity=\".75\"/><path d=\"M65.0 67.2l1.83 -0.08M64.9 70.3l1.71 0.22M64.7 71.8l1.49 0.32M64.3 73.4l1.94 0.60M64.2 73.7l0.96 0.32M63.5 75.8l1.82 0.88M62.7 77.7l1.39 0.89M61.9 79.0l0.80 0.62M61.6 79.3l1.29 1.05M60.8 80.5l0.64 0.62M59.1 82.3l0.94 1.22M58.3 83.0l1.04 1.57M56.6 84.2l0.39 0.79M56.3 84.3l0.36 0.78M55.2 84.9l0.50 1.34M54.0 85.3l0.55 1.98M52.7 85.7l0.22 1.24M50.0 86.0l-0.00 1.65M49.8 86.0l-0.02 1.19M48.0 85.8l-0.26 1.91M46.7 85.5l-0.26 1.12M45.3 85.1l-0.63 1.93M43.5 84.2l-0.90 1.89M42.4 83.5l-0.55 0.93M41.8 83.1l-0.76 1.16M40.8 82.2l-0.76 0.98M39.5 80.8l-0.98 0.99M39.0 80.2l-0.90 0.83M38.2 79.1l-1.48 1.17M36.8 76.5l-1.50 0.81M36.6 76.0l-1.03 0.51M36.2 74.9l-1.34 0.56M35.4 72.4l-0.90 0.23M35.1 70.5l-1.02 0.14M35.0 69.3l-1.11 0.08M35.0 67.6l-2.19 -0.05M35.0 66.6l-1.39 -0.11M35.2 65.0l-0.92 -0.15M35.5 63.4l-1.23 -0.32M35.9 61.7l-1.67 -0.62M36.4 60.4l-1.38 -0.65M37.0 59.1l-1.86 -1.06M37.5 58.0l-1.73 -1.16M38.4 56.5l-1.56 -1.29M39.2 55.5l-0.85 -0.82M41.1 53.5l-0.62 -0.85M42.1 52.7l-1.03 -1.65M43.4 51.9l-0.77 -1.57M44.7 51.1l-0.48 -1.28M45.4 50.9l-0.46 -1.45M46.7 50.5l-0.28 -1.23M47.7 50.2l-0.30 -1.90M48.9 50.1l-0.16 -2.05M50.3 50.0l0.02 -0.82M51.4 50.1l0.11 -1.16M53.5 50.5l0.26 -1.08M54.3 50.8l0.28 -0.93M55.2 51.1l0.76 -2.06M57.0 52.1l0.97 -1.84M58.4 53.1l0.48 -0.71M59.6 54.2l1.35 -1.62M60.9 55.6l0.84 -0.80M61.0 55.7l1.54 -1.43M62.2 57.6l1.26 -0.89M62.6 58.3l1.20 -0.77M63.6 60.5l1.07 -0.49M64.2 62.2l2.07 -0.71M64.3 62.4l0.79 -0.26M64.8 64.8l2.13 -0.39M64.9 66.4l1.14 -0.10M63.0 40.9l1.32 -0.01M62.9 42.5l1.31 0.17M62.7 43.6l1.54 0.36M62.1 45.3l0.87 0.35M61.9 45.7l0.78 0.35M61.2 46.8l1.35 0.79M60.0 48.4l0.58 0.48M58.7 49.5l1.13 1.24M57.8 50.2l0.37 0.49M56.8 50.8l0.82 1.34M55.7 51.3l0.29 0.59M54.1 51.9l0.32 0.97M52.9 52.2l0.37 1.63M51.3 52.4l0.14 1.35M50.6 52.5l0.04 0.80M48.8 52.5l-0.05 0.60M47.3 52.2l-0.20 0.94M45.1 51.7l-0.36 0.89M44.9 51.6l-0.61 1.45M43.4 50.9l-0.41 0.69M42.1 50.1l-0.42 0.55M41.0 49.3l-0.91 0.95M40.0 48.4l-1.11 0.93M39.3 47.5l-1.24 0.85M38.5 46.4l-1.10 0.58M37.8 44.9l-0.87 0.32M37.3 43.4l-0.68 0.15M37.0 41.8l-1.54 0.10M37.0 41.4l-1.58 0.05M37.1 39.4l-1.24 -0.18M37.4 38.1l-1.35 -0.35M37.7 37.2l-0.86 -0.30M38.4 35.9l-0.68 -0.34M39.2 34.6l-1.15 -0.78M39.8 33.8l-0.84 -0.67M41.0 32.7l-0.80 -0.83M42.3 31.7l-0.84 -1.15M43.2 31.2l-0.79 -1.27M43.8 30.9l-0.65 -1.19M46.1 30.0l-0.42 -1.32M47.7 29.7l-0.23 -1.29M48.0 29.6l-0.10 -0.64M50.2 29.5l0.02 -1.66M51.3 29.6l0.11 -1.09M52.3 29.7l0.11 -0.61M54.3 30.2l0.29 -0.82M55.4 30.5l0.45 -1.00M56.4 31.0l0.80 -1.41M58.5 32.3l0.46 -0.53M59.2 32.9l1.01 -1.00M60.1 33.8l1.16 -0.93M61.2 35.2l0.74 -0.43M61.9 36.3l0.78 -0.35M62.3 37.4l1.05 -0.35M62.8 38.8l0.67 -0.13M63.0 40.2l0.91 -0.07\" stroke=\"#8f80b8\" stroke-width=\".42\" stroke-linecap=\"round\" fill=\"none\" opacity=\".8\"/><ellipse cx=\"50\" cy=\"68\" rx=\"15\" ry=\"18\" fill=\"url(#csp-ab)\"/><path d=\"M37 41c0-8 5.5-12.5 13-12.5S63 33 63 41c0 6.5-5.5 11.5-13 11.5S37 47.5 37 41z\" fill=\"url(#csp-ce)\"/><path d=\"M50 55.5c2.6 0 4.6 2.4 4.2 5.2-.3 2.3-2.2 3.4-4.2 4.6-2-1.2-3.9-2.3-4.2-4.6-.4-2.8 1.6-5.2 4.2-5.2z\" fill=\"#f2ecff\" opacity=\".92\"/><path d=\"M41.8 69.6c1.6-1.2 3.6-.7 4 .8.4 1.4-1.2 2.6-2.8 2.4-1.6-.2-2.4-2-1.2-3.2zM58.2 69.6c-1.6-1.2-3.6-.7-4 .8-.4 1.4 1.2 2.6 2.8 2.4 1.6-.2 2.4-2 1.2-3.2z\" fill=\"#f2ecff\" opacity=\".85\"/><ellipse cx=\"45.4\" cy=\"77.8\" rx=\"1.6\" ry=\"1.2\" fill=\"#ff8a5c\" opacity=\".8\"/><ellipse cx=\"54.6\" cy=\"77.8\" rx=\"1.6\" ry=\"1.2\" fill=\"#ff8a5c\" opacity=\".8\"/><path d=\"M38.4 30.2c-1.8-2-1.6-5 .4-6 1.8-.8 3.4.8 3.4 3-.1 1.8-1.6 3.6-3.8 3z\" fill=\"#2c2140\"/><path d=\"M61.6 30.2c1.8-2 1.6-5-.4-6-1.8-.8-3.4.8-3.4 3 .1 1.8 1.6 3.6 3.8 3z\" fill=\"#2c2140\"/><circle cx=\"38.8\" cy=\"24.6\" r=\"1.3\" fill=\"#e6dcff\" opacity=\".75\"/><circle cx=\"61.2\" cy=\"24.6\" r=\"1.3\" fill=\"#e6dcff\" opacity=\".75\"/><path d=\"M46.2 23c2 0 3.3 2.2 3.1 5.2-.2 2.4-1.2 4-3 4-1.9 0-3.1-2-3.1-4.6 0-2.8 1.1-4.6 3-4.6zM53.8 23c-2 0-3.3 2.2-3.1 5.2.2 2.4 1.2 4 3 4 1.9 0 3.1-2 3.1-4.6 0-2.8-1.1-4.6-3-4.6z\" fill=\"url(#csp-ch)\"/><circle cx=\"44.5\" cy=\"34.4\" r=\"4.7\" fill=\"url(#csp-ey)\" stroke=\"#4a2d82\" stroke-width=\".5\"/><circle cx=\"55.5\" cy=\"34.4\" r=\"4.7\" fill=\"url(#csp-ey)\" stroke=\"#4a2d82\" stroke-width=\".5\"/><ellipse cx=\"43\" cy=\"32.6\" rx=\"1.35\" ry=\"1.1\" fill=\"#fff\"/><ellipse cx=\"54\" cy=\"32.6\" rx=\"1.35\" ry=\"1.1\" fill=\"#fff\"/><circle cx=\"46\" cy=\"36.2\" r=\".45\" fill=\"#fff\" opacity=\".6\"/><circle cx=\"57\" cy=\"36.2\" r=\".45\" fill=\"#fff\" opacity=\".6\"/><circle cx=\"37.6\" cy=\"36.6\" r=\"2.2\" fill=\"url(#csp-ey)\"/><circle cx=\"62.4\" cy=\"36.6\" r=\"2.2\" fill=\"url(#csp-ey)\"/><circle cx=\"37.1\" cy=\"35.9\" r=\".6\" fill=\"#fff\"/><circle cx=\"61.9\" cy=\"35.9\" r=\".6\" fill=\"#fff\"/><circle cx=\"40.2\" cy=\"46\" r=\"1.1\" fill=\"#06030a\"/><circle cx=\"59.8\" cy=\"46\" r=\"1.1\" fill=\"#06030a\"/></symbol>";
  var holder = document.createElement("div");
  holder.innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">' + SYMBOL + "</svg>" +
    '<div class="clark-wrap" id="clark-wrap">' +
      '<div class="clark-thread"></div>' +
      '<div class="clark-icon" id="clark-btn" role="button" tabindex="0" aria-haspopup="dialog" aria-expanded="false" aria-controls="clark-modal" aria-label="Ouvrir Clark, guide du site">' +
        '<svg viewBox="0 0 100 100" width="72" height="72" aria-hidden="true"><use href="#clark-sp"/></svg>' +
      "</div>" +
      '<div class="clark-badge" aria-hidden="true">Clark, guide du site</div>' +
    "</div>" +
    '<div class="clark-modal" id="clark-modal" role="dialog" aria-label="Clark, guide du site">' +
      '<div class="clark-mhead">' +
        '<div class="clark-mhead-ico"><svg viewBox="0 0 100 100" width="26" height="26" aria-hidden="true"><use href="#clark-sp"/></svg></div>' +
        '<div><h3>Clark, guide du site</h3><p><span class="clark-online"></span>Je vous guide — en ligne</p></div>' +
        '<button class="clark-mclose" id="clark-close" type="button" aria-label="Fermer Clark">&#10005;</button>' +
      "</div>" +
      '<div class="clark-msgs" id="clark-msgs" aria-live="polite"></div>' +
      '<div class="clark-chips" id="clark-chips"></div>' +
      '<form class="clark-input-row" id="clark-form" autocomplete="off">' +
        '<label for="clark-text" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Votre question</label>' +
        '<input class="clark-input" id="clark-text" placeholder="Posez votre question…" maxlength="500" enterkeyhint="send">' +
        '<button class="clark-send" id="clark-sendbtn" type="submit">Envoyer</button>' +
      "</form>" +
    "</div>";
  while (holder.firstChild) document.body.appendChild(holder.firstChild);

  var btn = document.getElementById("clark-btn");
  var modal = document.getElementById("clark-modal");
  var msgsEl = document.getElementById("clark-msgs");
  var chipsEl = document.getElementById("clark-chips");
  var form = document.getElementById("clark-form");
  var input = document.getElementById("clark-text");
  var sendBtn = document.getElementById("clark-sendbtn");

  /* ---------- état ---------- */
  var state = { log: [], history: [] };
  try { var saved = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (saved && saved.log) state = saved; } catch (e) {}
  function save() {
    state.log = state.log.slice(-24);
    state.history = state.history.slice(-10);
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  function href(u) { return /^(https?:|tel:|mailto:)/.test(u) ? u : ROOT + u; }
  function knownUrl(u) {
    u = String(u || "").replace(/^\.?\//, "").replace(/^https?:\/\/(www\.)?my-sam\.pro\//, "");
    if (/^tel:|^mailto:/.test(u)) return u;
    var base = u.split("#")[0].toLowerCase();
    for (var i = 0; i < PAGES.length; i++) if (PAGES[i].url.split("#")[0] === base) return u;
    if (/^(index|particuliers|entreprises|commerces|aurora|zodiac|ia|contact|rendezvous|actualites|realisations|connexion|rh-conseil|communication|sites-web|demande-site|independants|aurora-en-detail)\.html(#[\w-]+)?$/.test(u)) return u;
    return null;
  }

  /* ---------- affichage ---------- */
  function bubble(text, who) {
    var d = document.createElement("div");
    d.className = "clark-msg " + who;
    d.innerHTML = esc(text).replace(/\n/g, "<br>");
    msgsEl.appendChild(d);
    return d;
  }
  function linksBlock(links) {
    if (!links || !links.length) return;
    var w = document.createElement("div");
    w.className = "clark-links";
    links.forEach(function (l) {
      var a = document.createElement("a");
      a.className = "clark-opt";
      a.href = href(l.url);
      a.textContent = l.titre + " →";
      if (/^https?:/.test(l.url)) { a.target = "_blank"; a.rel = "noopener"; }
      a.addEventListener("click", function () {
        var here = location.pathname.split("/").pop() || "index.html";
        var target = l.url.split("#")[0];
        if (target === here && l.url.indexOf("#") > -1) modal.classList.remove("open"), btn.setAttribute("aria-expanded", "false");
      });
      w.appendChild(a);
    });
    msgsEl.appendChild(w);
  }
  function render(entry) {
    bubble(entry.t, entry.w);
    if (entry.l) linksBlock(entry.l);
  }
  function scroll() { msgsEl.scrollTop = msgsEl.scrollHeight; }
  function say(text, links) {
    var e = { w: "bot", t: text, l: links || null };
    state.log.push(e); save(); render(e); scroll();
  }
  function typing() {
    var d = document.createElement("div");
    d.className = "clark-msg bot";
    d.innerHTML = '<div class="clark-typing"><div class="clark-dot"></div><div class="clark-dot"></div><div class="clark-dot"></div></div>';
    msgsEl.appendChild(d); scroll();
    return d;
  }

  /* ---------- données (tarifs, contact) ---------- */
  var site = null;
  var siteP = (M.data ? M.data("site") : fetch(ROOT + "data/site.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }))
    .then(function (s) { site = s; return s; }).catch(function () { return null; });
  function euros(n) { return (Math.round(Number(n) * 100) / 100).toString().replace(".", ",") + " €"; }
  function tarifsTexte() {
    var t = site && site.tarifs;
    if (!t) return "";
    var lines = [];
    (t.particulier || []).forEach(function (p) { lines.push("Particulier · " + p.nom + " : " + (p.prix ? euros(p.prix) + " " + (p.unite || "") : "gratuit") + (p.points ? " (" + p.points.join(", ") + ")" : "")); });
    (t.entreprise || []).forEach(function (p) { lines.push("Entreprise · " + p.nom + " : " + euros(p.prix) + " " + (p.unite || "") + (p.prixAnnuel ? " ou " + euros(p.prixAnnuel) + " par mois en annuel" : "") + (p.points ? " (" + p.points.join(", ") + ")" : "")); });
    return lines.join("\n");
  }
  function tarifsCourt() {
    var t = site && site.tarifs;
    if (!t) return "Les outils en ligne sont gratuits. Les tarifs des experts sont sur la page des tarifs.";
    var h = t.tauxHoraire ? euros(t.tauxHoraire) + " de l’heure" : "à l’heure";
    var ent = (t.entreprise || []).map(function (p) { return Number(p.prix); }).filter(function (n) { return n > 0; });
    var min = ent.length ? Math.min.apply(null, ent) : null;
    return "Pour les particuliers les outils en ligne sont gratuits et un expert MySam coûte " + h + ". " +
      (min ? "Pour les entreprises on commence à " + euros(min) + "." : "");
  }

  /* ---------- réponses rapides (sans IA) ---------- */
  var L = function (url) { for (var i = 0; i < PAGES.length; i++) if (PAGES[i].url === url) return { titre: PAGES[i].titre, url: url }; return { titre: url, url: url }; };
  var QUICK = {
    emploi: { q: "Je cherche un emploi", a: function () { return ["Commencez par les outils gratuits. Scorez votre CV puis entraînez-vous à l’entretien.", [L("particuliers.html#score"), L("particuliers.html#cv"), L("particuliers.html#entretien")]]; } },
    entreprise: { q: "Je suis une entreprise", a: function () { return ["On intervient en RH, en communication et sur les sites web. On commence par un diagnostic pour poser vos priorités.", [L("entreprises.html#domaines"), L("index.html#pricing"), L("contact.html")]]; } },
    commerce: { q: "J’ai un commerce", a: function () { return ["Aurora aide les commerces à faire entrer plus de clients. Le diagnostic à distance est gratuit.", [L("aurora-en-detail.html"), L("commerces.html"), L("contact.html")]]; } },
    tarifs: { q: "Les tarifs", a: function () { return [tarifsCourt(), [L("index.html#pricing"), RDV]]; } },
    humain: { q: "Parler à quelqu’un", a: function () { return ["Appelez le " + TEL + " du lundi au samedi de 9 h à 18 h ou prenez rendez-vous.", [RDV, L("contact.html"), { titre: "Appeler le " + TEL, url: "tel:+33669255304" }]]; } },
    domaines: { q: "Vos domaines", a: function () { return ["Trois domaines : RH et conseil, communication et digital, création de sites web.", [L("rh-conseil.html"), L("communication.html"), L("sites-web.html")]]; } },
    expert: { q: "Parler à un expert", a: function () { return ["Un expert MySam relit votre CV, vous fait passer un entretien blanc ou fait le point sur votre parcours. " + tarifsCourt().split(". ")[0] + ".", [L("particuliers.html#humain"), L("particuliers.html#bilan"), RDV]]; } },
    aurora: { q: "Comment marche Aurora", a: function () { return ["Cinq étapes : un premier échange, le diagnostic, le plan d’action, la formation de l’équipe puis le bilan.", [L("aurora-en-detail.html"), L("contact.html")]]; } },
    diag: { q: "Le diagnostic est gratuit ?", a: function () { return ["Oui à distance, en visio avec des photos de votre façade. Sur place il est payant et le prix vous est donné avant le déplacement.", [L("aurora-en-detail.html"), L("contact.html")]]; } },
    zodiac: { q: "C’est quoi Zodiac", a: function () { return ["Un programme pour les personnes très éloignées de l’emploi. On le construit en ce moment.", [L("zodiac.html"), L("actualites.html")]]; } },
    structure: { q: "Je suis une structure", a: function () { return ["On construit Zodiac avec les structures de terrain. Écrivez-nous pour en parler.", [L("contact.html"), RDV]]; } }
  };
  function chipsFor(page) {
    if (/^(entreprises|rh-conseil|communication|sites-web)\.html$/.test(page)) return ["domaines", "tarifs", "humain"];
    if (/^particuliers\.html$/.test(page)) return ["emploi", "expert", "humain"];
    if (/^(commerces|aurora|aurora-en-detail)\.html$/.test(page)) return ["aurora", "diag", "humain"];
    if (/^zodiac\.html$/.test(page)) return ["zodiac", "structure", "humain"];
    return ["emploi", "entreprise", "commerce", "tarifs"];
  }
  function showChips() {
    chipsEl.innerHTML = "";
    chipsFor(PAGE).forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "clark-chip"; b.textContent = QUICK[k].q;
      b.addEventListener("click", function () {
        siteP.then(function () {
          var user = { w: "user", t: QUICK[k].q };
          state.log.push(user); render(user);
          var r = QUICK[k].a();
          state.history.push({ role: "user", content: QUICK[k].q }, { role: "assistant", content: r[0] });
          say(r[0], r[1]);
        });
      });
      chipsEl.appendChild(b);
    });
  }

  /* ---------- recherche locale (si l'IA ne répond pas) ---------- */
  var SYN = {
    boulot: "emploi travail", job: "emploi travail", taf: "emploi travail", chomage: "emploi insertion",
    recrutement: "recruter rh marque employeur", recruter: "recrutement rh", candidats: "recrutement rh",
    salaries: "equipe rh management", collaborateurs: "equipe rh management", turnover: "fidelisation rh",
    marque: "marque employeur communication image", employeur: "marque employeur rh", image: "communication marque",
    reseaux: "reseaux sociaux communication", insta: "instagram communication", linkedin: "linkedin communication profil",
    site: "site internet web", website: "site internet web", seo: "referencement site",
    magasin: "commerce boutique", boutique: "commerce boutique vitrine", vitrine: "commerce vitrine facade",
    prix: "tarif", tarif: "prix", combien: "prix tarif", cher: "prix tarif",
    rdv: "rendez vous", appeler: "telephone rendez vous", telephone: "contact appeler"
  };
  var STOP = " les des une pour par avec dans sur pas plus moi mon mes ton tes son ses notre nos votre vos nous vous ils elle elles est sont etre avoir fait faire peut veux voudrais aimerais cherche besoin comment quoi quel quelle quels quelles est-ce que qui sans chez tout tous toute aussi bien tres donc mais alors comme cette ces cet ete etait suis avez ont bonjour salut merci svp ";
  function localAnswer(q) {
    var n = norm(q);
    var words = n.split(" ").filter(function (w) { return w.length > 2 && STOP.indexOf(" " + w + " ") < 0; });
    var extra = [];
    words.forEach(function (w) { if (SYN[w]) extra = extra.concat(SYN[w].split(" ")); });
    var all = words.concat(extra);
    var scored = PAGES.map(function (p) {
      var bag = norm(p.titre + " " + p.resume + " " + p.mots);
      var s = 0;
      // expressions entières (ex. « marque employeur »)
      for (var i = 0; i < words.length - 1; i++) { if (bag.indexOf(words[i] + " " + words[i + 1]) > -1) s += 3; }
      all.forEach(function (w) {
        if ((" " + bag + " ").indexOf(" " + w + " ") > -1) s += 2;
        else if (w.length > 4 && bag.indexOf(w.slice(0, 5)) > -1) s += 1;
      });
      return { p: p, s: s };
    }).filter(function (x) { return x.s > 1; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3);
    if (!scored.length) return ["Je n’ai pas trouvé la bonne page pour ça. Le plus simple est d’en parler directement : " + TEL + " du lundi au samedi de 9 h à 18 h.", [RDV, L("contact.html")]];
    var links = scored.map(function (x) { return { titre: x.p.titre, url: x.p.url }; });
    if (links.length < 3 && !links.some(function (l) { return l.url === RDV.url; })) links.push(RDV);
    return ["Voilà ce qui correspond le mieux à votre demande :", links];
  }

  /* ---------- IA ---------- */
  function systemPrompt() {
    var c = (site && site.contact) || {};
    return [
      "Tu es Clark, le guide du site MySam (my-sam.pro). MySam est une petite structure de conseil RH et digital en version bêta. Elle aide les particuliers (CV, entretien, orientation), les entreprises (RH, communication, sites web), les commerces (programme Aurora) et les personnes éloignées de l’emploi (programme Zodiac, en construction).",
      "Le visiteur est sur la page : " + PAGE + ".",
      "Pages du site (url | titre | contenu) :",
      PAGES.map(function (p) { return p.url + " | " + p.titre + " | " + p.resume; }).join("\n"),
      "Tarifs actuels :\n" + (tarifsTexte() || "voir index.html#pricing"),
      "Contact : téléphone " + (c.telephone || TEL) + ", e-mail " + (c.email || "mysam.officiel@gmail.com") + ", " + (c.horaires || "du lundi au samedi de 9 h à 18 h") + ".",
      "Règles :",
      "- Comprends le sens de la demande même si les mots exacts ne sont pas sur le site. Exemple : « stratégie marque employeur » concerne rh-conseil.html et communication.html.",
      "- Réponds en français, en vouvoyant, en 1 à 3 phrases courtes et simples. Pas de jargon, pas de formule toute faite.",
      "- Propose 1 à 3 liens, uniquement des url de la liste ci-dessus.",
      "- N’invente jamais un prix, un chiffre, un client, un partenaire ou un délai. Si tu ne sais pas, propose le rendez-vous ou le téléphone.",
      "- Si la question n’a rien à voir avec MySam, dis-le gentiment et ramène vers ce que MySam propose.",
      'Réponds UNIQUEMENT avec un objet JSON valide sur une ligne : {"reponse":"…","liens":[{"titre":"…","url":"…"}]}'
    ].join("\n");
  }
  function parseAI(text) {
    var s = String(text || "").replace(/```(?:json)?/gi, "");
    var a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a > -1 && b > a) {
      try {
        var o = JSON.parse(s.slice(a, b + 1));
        var links = (Array.isArray(o.liens) ? o.liens : []).map(function (l) {
          var u = l && knownUrl(l.url);
          return u ? { titre: String(l.titre || u).slice(0, 60), url: u } : null;
        }).filter(Boolean).slice(0, 3);
        if (o.reponse) return [String(o.reponse).slice(0, 600), links];
      } catch (e) {}
    }
    return s.trim() ? [s.trim().slice(0, 600), []] : null;
  }
  function ask(q) {
    var user = { w: "user", t: q };
    state.log.push(user); render(user); scroll();
    state.history.push({ role: "user", content: q });
    save();
    var t = typing();
    sendBtn.disabled = true;
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    siteP.then(function () {
      return fetch(WORKER, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ system: systemPrompt(), messages: state.history.slice(-10), max_tokens: 400 }),
        signal: ctrl ? ctrl.signal : undefined
      });
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        var txt = res.ok && res.d && res.d.content && res.d.content[0] && res.d.content[0].text;
        var parsed = txt && parseAI(txt);
        if (!parsed) throw new Error("vide");
        return parsed;
      })
      .catch(function () {
        var la = localAnswer(q);
        return [la[0], la[1], true];
      })
      .then(function (r) {
        clearTimeout(timer);
        t.remove();
        sendBtn.disabled = false;
        state.history.push({ role: "assistant", content: r[0] });
        say(r[0], r[1]);
      });
  }

  /* ---------- ouverture ---------- */
  var started = false;
  function open() {
    modal.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    if (!started) {
      started = true;
      if (state.log.length) { state.log.forEach(render); }
      else say("Bonjour, je suis Clark, le guide du site. Posez votre question avec vos mots ou choisissez ci-dessous.");
      showChips();
      scroll();
    }
    setTimeout(function () { if (window.matchMedia("(min-width:769px)").matches) input.focus(); }, 50);
  }
  function close() {
    modal.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
  }
  btn.addEventListener("click", function () { modal.classList.contains("open") ? close() : open(); });
  btn.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); btn.click(); } });
  document.getElementById("clark-close").addEventListener("click", function () { close(); btn.focus(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal.classList.contains("open")) { close(); btn.focus(); } });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q || sendBtn.disabled) return;
    input.value = "";
    ask(q);
  });

  window.MySamClarkAPI = { open: open, ask: ask, localAnswer: localAnswer };
})();
