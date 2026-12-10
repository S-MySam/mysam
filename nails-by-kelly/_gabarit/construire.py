"""Construit les pages publiques de Nails by Kelly à partir des morceaux de _gabarit/pages.

Lancer depuis n'importe où :  python3 nails-by-kelly/_gabarit/construire.py
- Les pages de _gabarit/pages/ reçoivent l'en-tête, le pied, les boutons flottants.
- compte.html, avis.html et mentions-legales.html gardent leur contenu : seuls l'en-tête
  (et les boutons flottants) sont remplacés.
Le dossier _gabarit n'est pas publié (GitHub Pages ignore les dossiers qui commencent par _).
"""
import pathlib, re

ICI = pathlib.Path(__file__).resolve().parent
SITE = ICI.parent
API = "https://nails-by-kelly.samuel-mauviard.workers.dev"
CSP = (f"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: {API}; "
       f"connect-src 'self' {API}; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'")

NAV = [("prestations", "prestations.html", "Prestations"), ("realisations", "realisations.html", "Réalisations"),
       ("offres", "offres.html", "Offres"), ("infos", "infos.html", "Infos pratiques")]
FL = '<svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
ICONE_COMPTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'
INSTA = "https://www.instagram.com/nails_by_kelly04/"


def entete(actif):
    liens = "\n".join(f'      <a href="{h}"{" aria-current=\"page\"" if k == actif else ""}>{t}</a>' for k, h, t in NAV)
    menu = "\n".join(f'      <li><a href="{h}"{" aria-current=\"page\"" if k == actif else ""}>{t}{FL}</a></li>' for k, h, t in NAV)
    rdv = "" if actif == "reserver" else '\n      <a class="btn btn-plein btn-rdv" href="reserver.html">Réserver</a>'
    return f'''<header class="entete" id="entete">
  <div class="wrap">
    <a class="logo" href="./" aria-label="Nails by Kelly, accueil"><img src="assets/img/logo.png" alt="Nails by Kelly" width="900" height="584"></a>
    <nav class="nav" aria-label="Navigation principale">
{liens}
    </nav>
    <div class="entete-droite">
      <a class="compte-lien" href="compte.html"{" aria-current=\"page\"" if actif == "compte" else ""} aria-label="Mon espace cliente">{ICONE_COMPTE}<span>Mon espace</span></a>{rdv}
      <button class="burger" id="burger" type="button" aria-expanded="false" aria-controls="menu"><span class="sr">Menu</span><i></i><i></i></button>
    </div>
  </div>
  <div class="menu" id="menu" hidden>
    <ul class="menu-liens">
      <li><a href="./"{" aria-current=\"page\"" if actif == "accueil" else ""}>Accueil{FL}</a></li>
{menu}
      <li><a href="compte.html"{" aria-current=\"page\"" if actif == "compte" else ""}>Mon espace cliente{FL}</a></li>
    </ul>
    <div class="menu-bas">
      <a class="btn btn-plein" href="reserver.html">Prendre rendez-vous</a>
      <a class="menu-insta" href="{INSTA}" target="_blank" rel="noopener">@nails_by_kelly04</a>
    </div>
  </div>
</header>'''


def flottants(actif):
    bas = "" if actif in ("reserver", "compte") else '''
  <a class="flottant" id="vers-rdv" href="reserver.html" aria-label="Aller à la prise de rendez-vous" title="Prendre rendez-vous"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></a>'''
    return f'''<div class="flottants">
  <button class="flottant" id="vers-haut" type="button" aria-label="Revenir en haut de la page" title="Revenir en haut" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>{bas}
</div>'''


APPEL = f'''
<section class="appel" aria-label="Prendre rendez-vous">
  <div class="wrap">
    <p>Envie de nouveaux ongles ?</p>
    <a class="btn btn-clair" href="reserver.html">Prendre rendez-vous{FL}</a>
  </div>
</section>
'''

PIED = f'''<footer class="pied">
  <div class="wrap">
    <div class="pied-marque"><img src="assets/img/logo.png" alt="Nails by Kelly" width="900" height="584"><p>Prothésiste ongulaire à Rouen</p></div>
    <ul>
      <li><a href="prestations.html">Prestations</a></li>
      <li><a href="realisations.html">Réalisations</a></li>
      <li><a href="offres.html">Offres</a></li>
      <li><a href="infos.html">Infos pratiques</a></li>
      <li><a href="reserver.html">Prendre rendez-vous</a></li>
    </ul>
    <ul>
      <li><a href="compte.html">Mon espace cliente</a></li>
      <li><a href="mailto:nailsbykelly04@gmail.com">nailsbykelly04@gmail.com</a></li>
      <li><a href="{INSTA}" target="_blank" rel="noopener">Instagram</a></li>
      <li><a href="avis.html">Donner mon avis</a></li>
      <li><a href="mentions-legales.html">Mentions légales</a></li>
    </ul>
    <form class="nl" id="form-nl" novalidate>
      <label for="nl-email">Les nouveautés et les offres, une fois de temps en temps</label>
      <div class="nl-ligne"><input id="nl-email" type="email" autocomplete="email" placeholder="Votre e-mail" required><button class="btn" type="submit">S'inscrire</button></div>
      <label class="case"><input type="checkbox" id="nl-accord"> J'accepte de recevoir les e-mails de Nails by Kelly. Désinscription à tout moment.</label>
      <input class="piege" type="text" id="nl-site" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="nl-statut" id="nl-statut" role="status" aria-live="polite"></p>
    </form>
    <div class="bas"><span>© 2026 Nails by Kelly</span><span>Site réalisé par <a href="https://my-sam.pro" target="_blank" rel="noopener">MySam</a></span></div>
  </div>
</footer>'''

SEARCH = ("Site vitrine d'une prothésiste ongulaire à Rouen, Nails by Kelly. Plusieurs pages courtes : accueil, prestations, "
          "réalisations, offres, infos pratiques et prise de rendez-vous en étapes. Design clair et épuré en vert sapin et vert pastel. "
          "Site de salon d'ongles, onglerie, nail art.")

PAGES = [
    # fichier, morceau, clé de nav, titre, description, scripts, bandeau d'appel
    ("index.html", "accueil.html", "accueil", "Nails by Kelly · Prothésiste ongulaire à Rouen",
     "Prothésiste ongulaire diplômée dans le centre-ville de Rouen. Mise en beauté des mains, gainage, pose américaine, pose au chablon, semi-permanent et nail art. Sur rendez-vous uniquement.", [], True),
    ("prestations.html", "prestations.html", "prestations", "Prestations · Nails by Kelly",
     "Les prestations de Nails by Kelly à Rouen : mise en beauté des mains, gainage, pose américaine, pose au chablon, semi-permanent, nail art. Tarifs et durées.", [], True),
    ("reserver.html", "reserver.html", "reserver", "Prendre rendez-vous · Nails by Kelly",
     "Demandez un rendez-vous chez Nails by Kelly, prothésiste ongulaire à Rouen, en quatre étapes.", ["assets/reserver.js"], False),
    ("realisations.html", "realisations.html", "realisations", "Réalisations · Nails by Kelly",
     "Les poses récentes de Nails by Kelly, prothésiste ongulaire à Rouen.", [], True),
    ("offres.html", "offres.html", "offres", "Offres et fidélité · Nails by Kelly",
     "Première visite, parrainage et carte de fidélité chez Nails by Kelly à Rouen.", ["assets/carte.js"], True),
    ("infos.html", "infos.html", "infos", "Infos pratiques · Nails by Kelly",
     "Avant et pendant le rendez-vous, accès en TEOR, parking et contact de Nails by Kelly à Rouen.", [], True),
]


def page(fichier, morceau, cle, titre, desc, scripts, appel):
    corps = (ICI / "pages" / morceau).read_text().rstrip() + "\n"
    js = "\n".join(f'<script src="{s}"></script>' for s in ["assets/commun.js", *scripts])
    preload = '\n<link rel="preload" href="assets/fonts/fraunces-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>'
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{titre}</title>
<meta name="claude:search" content="{SEARCH}">
<meta name="color-scheme" content="light">
<meta name="description" content="{desc}">
<meta name="theme-color" content="#1F4A2C">
<link rel="icon" href="assets/img/logo.png">{preload}
<link rel="stylesheet" href="assets/style.css">
</head>
<body data-page="{cle}">
<!-- Page construite par _gabarit/construire.py : modifier le morceau dans _gabarit/pages/{morceau} -->
<a class="skip" href="#contenu">Aller au contenu</a>

{entete(cle)}

<main id="contenu">
<p class="annonce" id="annonce" hidden></p>

{corps}{APPEL if appel else ""}
</main>

{PIED}

{flottants(cle)}

{js}
</body>
</html>
'''


def remplacer_entete(fichier, cle):
    p = SITE / fichier
    s = p.read_text()
    s, n = re.subn(r'<header class="entete[^"]*"[^>]*>.*?</header>', entete(cle), s, count=1, flags=re.S)
    assert n == 1, fichier
    s = re.sub(r'\n<div class="flottants">.*?\n</div>\n', "\n", s, flags=re.S)
    s = s.replace("</body>", flottants(cle) + "\n</body>", 1)
    if 'src="assets/commun.js"' not in s:
        s = s.replace("</body>", '<script src="assets/commun.js"></script>\n</body>', 1)
    s = s.replace('href="./#rendez-vous"', 'href="reserver.html"')
    s = re.sub(r'<body(?![^>]*data-page)', f'<body data-page="{cle}"', s, count=1)
    p.write_text(s)


def versionner():
    """Ajoute ?v=<empreinte> aux CSS et JS : un téléphone recharge le fichier dès qu'il change."""
    import hashlib
    for html in SITE.glob("*.html"):
        s = html.read_text()
        def v(m):
            f = SITE / m.group(1)
            return m.group(1) + ("?v=" + hashlib.sha256(f.read_bytes()).hexdigest()[:8] if f.exists() else "")
        s = re.sub(r'(assets/[\w-]+\.(?:css|js))(?:\?v=\w+)?', v, s)
        html.write_text(s)


if __name__ == "__main__":
    for args in PAGES:
        (SITE / args[0]).write_text(page(*args))
    for f, c in [("compte.html", "compte"), ("avis.html", "avis"), ("mentions-legales.html", "mentions")]:
        remplacer_entete(f, c)
    versionner()
    print("Pages construites :", ", ".join(a[0] for a in PAGES), "+ en-têtes de compte, avis, mentions")
