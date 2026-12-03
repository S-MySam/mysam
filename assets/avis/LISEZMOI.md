# Avis publiés sur my-sam.pro

`avis.json` contient les avis affichés dans la section Témoignages de l'accueil.
La section reste cachée tant que la liste est vide.

## Comment un avis arrive
1. Le visiteur termine une action (score de CV, CV créé, entretien, lettre) ou ouvre le lien
   `https://my-sam.pro/avis.html?apres=Programme%20Aurora` envoyé par Sam.
2. Il remplit le formulaire, avec sa photo ou le logo de sa structure s'il le souhaite.
3. L'avis attend dans l'admin (my-sam.pro/admin, onglet Avis). Sam le publie ou le refuse.
   Si le relais ne répond pas, l'avis part par e-mail vers mysam.officiel@gmail.com.

## Règle
Ne publier que de vrais avis, avec l'accord de la personne.

## Format (rempli par l'admin)
`prenom`, `nom` (seule l'initiale s'affiche), `role`, `entreprise`, `photo` ou `logo` (chemin dans `assets/`), `note` (1 à 5), `texte`, `apres`, `date`.
