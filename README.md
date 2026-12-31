# Loup-Garou Online

Le **téléphone meneur du jeu** : une adaptation web du jeu Loup-Garou (Androïd Kivy/Python), réécrite en **HTML, CSS et JavaScript** sans aucune dépendance.

Le téléphone appelle les rôles dans l'ordre officiel de la nuit, gère les minuteurs, distribue les rôles en secret, annonce les morts, organise le vote du village, calcule les points et tient les statistiques des joueurs.

## Jouer en ligne

Le jeu est publié sur GitHub Pages : **https://hiyod02.github.io/loup-garou-online/**

Il fonctionne sur mobile comme sur ordinateur. Toutes les données (joueurs, groupes, historique, partie en cours) restent dans le navigateur (`localStorage`) : rien n'est envoyé sur un serveur.

## Fonctionnalités

- **33 rôles** (Villageois, Villageois-Villageois, Loup-Garou, Voyante, Sorcière, Chasseur, Cupidon, Salvateur, Voleur, Petite Fille, Renard, Ange, Joueur de flûte, Loup-Garou Blanc, Infect Père des Loups, Grand Méchant Loup, Ancien, Idiot du Village, Bouc Émissaire, Corbeau, Pyromane, Montreur d'Ours, Gitane, Deux Sœurs, Trois Frères, Juge Bègue, Chevalier à l'Épée Rouillée, Comédien, Servante Dévouée, Abominable Sectaire, Garde Champêtre, Chien-Loup, Enfant Sauvage) avec leurs pouvoirs, leurs camps et leur barème de points.
- **Cartes Événement « Nouvelle Lune »** (36 cartes : 24 Pleine Lune, 7 Premier Croissant, 5 Nouvelle Lune), cartes Esprit et **compositions automatiques** « Modèle Classique » et « Modèle Pacte », de 4 à 30 joueurs.
- **Déroulement complet guidé** : attribution secrète, nuit (intro, rôles, transitions, réveil), jour, vote du village, Chasseur, amoureux, victoire.
- **Minuteurs** par rôle réglables, minuteur de débat, pause, annulation de la dernière action, reprise d'une partie sauvegardée.
- **Mode soirée** : enchaînement de parties, classement cumulé, titres de fin de soirée, ajout d'un invité entre deux parties.
- **Joueurs et groupes** : fiches, statistiques individuelles, classements, historique des parties avec recherche, détail des points, export/import de la sauvegarde.
- **Confort** : thème clair/sombre/contraste renforcé, police lisible (OpenDyslexic), taille du texte, musique et effets sonores, narration vocale (synthèse vocale du navigateur), vibrations, tutoriel du meneur, aide-mémoire des règles.

## Lancer localement

Le jeu est constitué de fichiers statiques. N'importe quel serveur HTTP fait l'affaire (l'ouverture directe en `file://` ne fonctionne pas à cause des modules ES) :

```bash
# Option 1 : Python
python3 -m http.server 3001

# Option 2 : Node
npm start
```

Puis ouvrir <http://localhost:3001/>.

## Tests

Les tests du moteur (rôles, cartes Événement, scores, profils, audio, 1000 parties simulées) se lancent avec Node.js (v18 ou plus) :

```bash
npm test
# ou
node tests/run.mjs
```

## Structure du projet

```
index.html            coquille de l'application (SPA)
css/style.css         styles et thèmes
js/main.js            point d'entrée
js/app.js             contrôleur (écrans, sauvegarde, soirée, pause, annulation)
js/screens-menu.js    écrans d'accueil, préparation, groupes, joueurs, historique, stats, réglages, tutoriel, pause
js/screens-game.js    écrans de jeu (rôles, révélation, amoureux, nuit, chasseur, jour, victoire, bilan de soirée)
js/game.js            moteur de jeu (rôles, tours, morts, pouvoirs, gagnants, annulation)
js/roles.js, js/roles_data.js   description des 33 rôles
js/events.js          cartes Événement Nouvelle Lune
js/statistics.js, js/points_detail.js, js/soiree_badges.js   points, détail, titres de soirée
js/profiles.js        base locale (joueurs, groupes, parties, soirées, réglages)
js/audio.js, js/narration.js   musique, effets sonores, synthèse vocale
js/timers.js, js/current_game.js, js/tutorial.js, js/random.js
js/ui.js, js/widgets.js   aides d'interface (modales, toasts, composants)
assets/               images des rôles, fonds de victoire, polices, sons
tests/                tests Node du moteur
```

## Origine

Projet d'origine : [Hiyod02/loup-garou](https://github.com/Hiyod02/loup-garou) (application Android Kivy/Python, version 1.0.0.8). Cette version web en reprend le moteur et les règles à l'identique.
