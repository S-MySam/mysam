# Avis clients MySam

Les avis affichés sur l'accueil (section « Témoignages ») viennent du fichier `avis.json` de ce dossier.
La section reste cachée tant que le fichier est vide.

## Comment un avis arrive
1. Après une action réussie (CV scoré, CV créé, entretien terminé, lettre écrite), le site propose « Laisser un avis ».
   Pour un client accompagné (entreprise, commerce, particulier), envoie-lui le lien :
   `https://my-sam.pro/avis.html?apres=Accompagnement%20RH` (remplace la fin par ce que tu as fait pour lui).
2. La personne remplit le formulaire : il ouvre un e-mail prêt à partir vers mysam.officiel@gmail.com.
   Elle peut y joindre sa photo ou le logo de son entreprise.
3. Tu vérifies l'avis, puis tu l'ajoutes ici (ou tu demandes à Claude de le faire).

## Ajouter un avis dans avis.json
Mets la photo ou le logo dans ce dossier (nom simple, sans espace : `claire-d.jpg`, `logo-lumen.png`), puis ajoute un bloc :

```json
[
  {
    "prenom": "Claire",
    "nom": "D",
    "role": "Responsable RH",
    "entreprise": "Nom de l'entreprise",
    "photo": "assets/avis/claire-d.jpg",
    "logo": "assets/avis/logo-entreprise.png",
    "note": 5,
    "texte": "Le texte de l'avis, tel que la personne l'a écrit.",
    "apres": "Accompagnement RH",
    "date": "2026-11-29"
  }
]
```

`photo`, `logo` et `entreprise` sont facultatifs. Seule l'initiale du nom est affichée.
Ne publie que des avis réellement reçus, avec l'accord de la personne (case cochée dans le formulaire).
