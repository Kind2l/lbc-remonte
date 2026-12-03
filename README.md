# LBC Remonte

Extension Chrome open-source permettant d'automatiser la remontée de vos annonces sur Leboncoin : sauvegarde locale des textes et photos, suppression des anciennes annonces et republication guidée étape par étape.

## Fonctionnalités

- **Sauvegarde complète en mémoire locale :** Récupère automatiquement le titre, la description, le prix, la catégorie et les photos en haute définition de chacune de vos annonces actives.
- **Suppression automatisée :** Supprime vos anciennes annonces avant republication afin d'éviter les blocages liés aux doublons.
- **Republication pas à pas :** Remplit automatiquement les champs du formulaire de dépôt (titre, description, prix, injection directe des photos).
- **Suivi en temps réel :** Interface claire affichant l'étape en cours et un journal d'activité détaillé, accompagné d'un bandeau discret directement sur la page.
- **Assistance manuelle intelligente :** Si Leboncoin demande une sélection spécifique (catégorie complexe ou attribut particulier), l'extension se met en pause, vous indique l'ancienne catégorie utilisée et reprend automatiquement dès que vous avez validé l'étape.
- **100 % local et privé :** Aucune donnée n'est envoyée vers un serveur externe. Tout transite uniquement dans la mémoire locale de votre navigateur (`chrome.storage.local`).

---

## Installation (Mode Développeur Chrome / Edge / Brave)

1. Téléchargez ce dépôt : cliquez sur le bouton vert **Code** en haut de cette page, puis sur **Download ZIP**.
2. Décompressez l'archive dans un dossier fixe sur votre ordinateur (par exemple `C:\LBC-Remonte`).
3. Ouvrez votre navigateur et accédez à la page des extensions :
   - Chrome : `chrome://extensions/`
   - Edge : `edge://extensions/`
   - Brave : `brave://extensions/`
4. Activez le **Mode développeur** (interrupteur en haut à droite).
5. Cliquez sur **Charger l'extension non empaquetée** (en haut à gauche) et sélectionnez le dossier décompressé.
6. Épinglez l'extension **LBC Remonte** dans votre barre d'outils.

---

## Utilisation

1. Connectez-vous à votre compte Leboncoin et rendez-vous sur votre page **Mes annonces** (`https://www.leboncoin.fr/compte/part/mes-annonces`).
2. Cliquez sur l'icône **LBC Remonte** dans la barre d'extensions, puis sur **Lancer la remontée**.
3. Laissez l'onglet ouvert au premier plan pendant que l'extension sauvegarde, supprime puis republie vos annonces une à une.
4. Si un bandeau orange apparaît pour vous demander de choisir une catégorie ou un attribut obligatoire (taille, état, kilométrage...), sélectionnez-le manuellement : l'extension reprendra automatiquement la suite.

---

## Avertissement

Ce projet est fourni à des fins éducatives et personnelles. L'automatisation d'actions sur des plateformes tierces doit être utilisée avec modération afin de respecter les conditions d'utilisation du service et d'éviter toute limitation temporaire de compte.

## Licence

Distribué sous licence MIT. Voir le fichier `LICENSE` pour plus d'informations.
