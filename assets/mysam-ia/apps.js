/*
  MySam IA — liste des applis affichées sur ia.html

  Pour ajouter une appli : copie un bloc { ... } en haut de la liste et remplis-le.
  La première appli de la liste est mise en avant (grande carte).

  nom          : nom de l'appli
  description  : une ou deux phrases, ce que la personne peut faire avec
  visuel       : capture de l'appli (format paysage 16:10), rangée dans assets/mysam-ia/
  lien         : adresse de l'appli (dossier ia/nom-de-l-appli/) ou du fichier à télécharger
  bouton       : "ouvrir" (s'ouvre dans un nouvel onglet) ou "telecharger" (télécharge le fichier)
  version      : ex. "v1", "v2"
  statut       : petit texte à côté de la version, ex. "En test", "Nouveau"
*/
window.MYSAM_APPS = [
  {
    nom: "Le Globe",
    description: "Faites tourner le globe, cochez les pays que vous avez visités et préparez vos prochains voyages étape par étape.",
    visuel: "assets/mysam-ia/le-globe.webp",
    lien: "ia/le-globe/",
    bouton: "ouvrir",
    version: "v1",
    statut: "En test"
  },
  {
    nom: "Scorer mon CV",
    description: "Déposez votre CV : une note sur 100, ce qui marche déjà et les 3 corrections qui comptent. La lecture est vérifiée comme par un logiciel de recrutement.",
    visuel: "assets/mysam-ia/scorer-mon-cv.webp",
    lien: "particuliers.html#score",
    bouton: "ouvrir",
    version: "v2",
    statut: "Gratuit"
  },
  {
    nom: "Créer mon CV avec l’IA",
    description: "Importez votre CV ou remplissez le formulaire : l’IA reformule, vous choisissez la mise en page et vous téléchargez un PDF d’une page.",
    visuel: "assets/mysam-ia/creer-mon-cv.webp",
    lien: "particuliers.html#cv",
    bouton: "ouvrir",
    version: "v2",
    statut: "Gratuit"
  },
  {
    nom: "M’entraîner à l’entretien",
    description: "Clark, l’IA de MySam, joue le recruteur : 5 questions adaptées au poste, un retour après chaque réponse et un bilan noté sur 10.",
    visuel: "assets/mysam-ia/entretien-clark.webp",
    lien: "particuliers.html#entretien",
    bouton: "ouvrir",
    version: "v1",
    statut: "Avec compte gratuit"
  },
  {
    nom: "The Board",
    description: "Le site du collectif événementiel The Board à Rouen avec la billetterie et le lieu de la soirée.",
    visuel: "assets/mysam-ia/the-board.webp",
    lien: "ia/the-board/",
    bouton: "ouvrir",
    version: "v1",
    statut: "Site"
  },
  {
    nom: "Creator Intelligence · LinkedIn",
    description: "Repérez les sujets qui montent sur LinkedIn et analysez vos posts face à ceux de vos concurrents.",
    visuel: "assets/mysam-ia/creator-intelligence.webp",
    lien: "ia/creator-intelligence/",
    bouton: "ouvrir",
    version: "v2",
    statut: "En test"
  },
  {
    nom: "Creator Intelligence · Instagram",
    description: "Comparez des profils Instagram et suivez les tendances. Les chiffres de cette démo sont simulés.",
    visuel: "assets/mysam-ia/sam-analyser.webp",
    lien: "ia/sam-analyser/",
    bouton: "ouvrir",
    version: "v1",
    statut: "Démo"
  },
  {
    nom: "Concept de site My Sam",
    description: "Une autre façon de présenter MySam où chacun choisit son point de départ. Avec un CV commenté section par section.",
    visuel: "assets/mysam-ia/mon-cv.webp",
    lien: "ia/mon-cv/",
    bouton: "ouvrir",
    version: "v1",
    statut: "Maquette"
  }
];
