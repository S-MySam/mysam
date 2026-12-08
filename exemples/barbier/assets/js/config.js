/* L'Atelier Marcel — exemple fictif MySam. Mode démo : aucun envoi, aucune donnée enregistrée. */
window.BW = {
  // URL du back-end Google Apps Script (finit par /exec). Vide = mode démo, aucun SMS envoyé.
  API_URL: '',

  // Adresse du site une fois en ligne (sans / à la fin)
  SITE_URL: 'https://my-sam.pro/exemples/barbier',

  // Lien « laisser un avis » de la fiche Google du salon (vide = bouton masqué)
  REVIEW_URL: '',

  // Mesure d'audience Cloudflare Web Analytics, sans cookie (vide = désactivée)
  CF_ANALYTICS_TOKEN: '',

  SALON: "L'Atelier Marcel",
  PHONE: '01 00 00 00 00',
  PHONE_LINK: '+33100000000',
  ADDRESS: "12 rue de l'Exemple, ville imaginaire",
  MAPS_URL: '#',

  // 0 = dimanche … 6 = samedi. null = fermé.
  HOURS: { 0: null, 1: ['10:30', '19:30'], 2: ['10:30', '19:30'], 3: ['10:30', '19:30'], 4: ['10:30', '19:30'], 5: ['10:30', '19:30'], 6: ['10:30', '19:30'] },

  SLOT_STEP: 15,        // un créneau toutes les 15 min
  MIN_NOTICE_MIN: 60,   // réservation au plus tard 1 h avant
  MAX_DAYS: 30,         // réservation jusqu'à 30 jours à l'avance
  CANCEL_LIMIT_H: 2,    // annulation en ligne jusqu'à 2 h avant

  BARBERS: [
    { id: 'marcel', name: 'Marcel' },
    { id: 'leo', name: 'Léo' }
  ],

  GROUPS: [
    { id: 'coupe', name: 'La coupe' },
    { id: 'barbe', name: 'La barbe' },
    { id: 'forfait', name: 'Coupe et barbe' },
    { id: 'visage', name: 'Soins du visage' }
  ],

  SERVICES: [
    { id: 'coupe-tondeuse', g: 'coupe', name: 'Coupe tondeuse', desc: 'Nette et uniforme, à la tondeuse.', price: 20, dur: 20 },
    { id: 'coupe-coiffage', g: 'coupe', name: 'Coupe + coiffage', desc: 'Coupe sur mesure, dégradé précis et finitions.', price: 25, dur: 30 },
    { id: 'coupe-ciseaux', g: 'coupe', name: 'Coupe 100 % ciseaux', desc: 'Entièrement réalisée aux ciseaux.', price: 30, dur: 30 },
    { id: 'etudiant-ciseaux', g: 'coupe', name: 'Coupe étudiant 100 % ciseaux', desc: 'Entièrement aux ciseaux, tarif étudiant.', price: 25, dur: 30 },
    { id: 'etudiant-coiffage', g: 'coupe', name: 'Coupe étudiant + coiffage', desc: 'Coupe tendance, coiffage et finitions.', price: 20, dur: 30 },
    { id: 'enfant', g: 'coupe', name: 'Coupe enfant (moins de 12 ans)', desc: 'Adaptée aux enfants, avec finitions.', price: 18, dur: 30 },
    { id: 'taille-barbe', g: 'barbe', name: 'Taille de barbe', desc: 'Contours nets, longueur maîtrisée.', price: 15, dur: 20 },
    { id: 'barbe-serviette', g: 'barbe', name: 'Entretien de barbe + serviette chaude', desc: 'Contours précis, puis serviette chaude.', price: 20, dur: 25 },
    { id: 'coupe-barbe', g: 'forfait', name: 'Coupe-coiffage + taille de barbe', desc: 'La coupe et la barbe en un seul passage.', price: 35, dur: 40 },
    { id: 'ciseaux-barbe', g: 'forfait', name: 'Coupe 100 % ciseaux + taille de barbe', desc: 'Coupe aux ciseaux et barbe taillée.', price: 40, dur: 45 },
    { id: 'rituel', g: 'forfait', name: 'Rituel coupe, barbe et serviette chaude', desc: 'Coupe-coiffage, taille de barbe, serviette chaude.', price: 49, dur: 55 },
    { id: 'soin-visage', g: 'visage', name: 'Soin du visage complet', desc: 'Nettoyage et soin pour une peau nette.', price: 30, dur: 30 },
    { id: 'epilation-visage', g: 'visage', name: 'Épilation complète du visage', desc: 'Oreilles, nez et pommettes.', price: 20, dur: 30 },
    { id: 'epilation-fil', g: 'visage', name: 'Épilation au fil', desc: '', price: 8, dur: 10 }
  ]
};
