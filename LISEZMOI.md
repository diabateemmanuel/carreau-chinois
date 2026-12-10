# Carreau Chinois Online

Jeu multijoueur (Web, Android, iOS) — React Native + Expo + TypeScript.

## Démarrer
1. Installer Node.js LTS (https://nodejs.org) si ce n'est pas fait.
2. Double-cliquer sur **INSTALLER.bat** (une seule fois, quelques minutes).
3. Double-cliquer sur **LANCER.bat**.
   - Téléphone : installer **Expo Go**, scanner le QR code.
   - PC : appuyer sur **W** pour ouvrir dans le navigateur.

## Modes de jeu
- **Partie à deux** sur le même appareil, en match de 10 parties (V / N / D comptés).
- **Contre l'ordi** : facile, moyen, difficile. Tu as les pions noirs.
- **En ligne** : 2 appareils, salle privée avec code, coups en temps réel, reconnexion, match en 10 parties.

## En partie
- **Annuler** le dernier coup (contre l'ordi : ton coup et sa réponse).
- **Indice** contre l'ordi : le meilleur coup s'allume en jaune.
- Le dernier coup joué est marqué sur le plateau, la ligne gagnante clignote.
- Quitter un match en cours demande une confirmation.

## Enchaînement des parties
Après chaque partie, un bandeau montre le résultat et le score, puis la suivante démarre seule
(1,8 s après une victoire, 1,2 s après un nul ; toucher l'écran pour passer tout de suite).
La musique continue pendant tout le match et s'arrête à la fin des 10 parties.

## Réactions rapides (parties en ligne)
8 réactions au choix (Salut !, Bien joué !, Joli coup, Je réfléchis…, Oups !, 😂, 🔥, Revanche ?), affichées en bulle
sur la carte du joueur. Liste fixe vérifiée par le serveur, 12 par minute au maximum, effacées après 10 minutes.

## Chat vocal (parties en ligne, version navigateur)
- Bouton micro pendant la partie : le navigateur demande l'autorisation la première fois.
- Bouton haut-parleur : couper le son de l'adversaire chez soi. Vumètres : ton micro et la voix de l'adversaire.
- La voix va directement d'un joueur à l'autre, chiffrée, et n'est jamais enregistrée.
- Base : lancer `supabase/005_voix.sql` (mise en relation fiable, même sans canaux privés).
- **Relais (fortement conseillé)** : entre deux réseaux différents (Wi-Fi ↔ 4G), la voix a souvent besoin
  d'un relais TURN. Gratuit : compte sur metered.ca (Open Relay, 20 Go/mois) → TURN Server → copier
  l'adresse « credentials » dans `.env` : `EXPO_PUBLIC_METERED_TURN_URL=...`, puis relancer PUBLIER_WEB.bat.

## Sauvegardé sur l'appareil
Noms des joueurs, réglages du son, vibrations, historique des 100 derniers matchs (écran Statistiques).

## Contenu
- `app/` : écrans (accueil, ordi, lobby, salles, partie, statistiques, paramètres)
- `src/engine/` : règles (`game.ts`), plateau (`board.ts`), ordinateur (`ai.ts`)
- `src/store/` : sauvegarde des réglages et de l'historique
- `src/audio/` : musique de fond (playlist Himra) et effets sonores
- `src/components/` : boutons, commandes musique
- `assets/audio/` : tous les sons

## Avancement
- [x] Phase 2 : structure du projet
- [x] Phase 6 : système audio
- [x] Phase 1 : règles (voir ci-dessous)
- [x] Phases 3-5 : moteur, plateau, mode local à 2
- [x] Phase 9 (local) : statistiques et historique
- [x] Bonus : mode contre l'ordinateur
- [x] Phases 7-8 : Supabase, salles en ligne, temps réel, reconnexion

Musique Himra : usage test uniquement tant que l'autorisation du label n'est pas obtenue.

## Règles appliquées (morpion)
1. Grille de 9 cases. Le joueur 1 joue les X, le joueur 2 les O.
2. Chacun place son symbole à son tour dans une case libre (le premier à jouer change à chaque partie).
3. Le premier qui aligne 3 symboles (ligne, colonne ou diagonale) gagne.
4. Les 9 cases remplies sans alignement : match nul.
Réglages dans `src/engine/game.ts` (RULES) et côté serveur dans `supabase/006_morpion.sql`.

## Publier la version Web sur GitHub Pages
1. Double-cliquer sur **PUBLIER_WEB.bat** et taper le nom du dépôt GitHub (ex. `carreau-chinois`).
   Le site est construit dans le dossier `docs/`.
2. Créer le dépôt sur github.com (même nom), puis avec **GitHub Desktop** :
   File > Add local repository > choisir ce dossier > Publish repository (décocher « Keep this code private » si compte gratuit).
3. Sur GitHub : **Settings > Pages > Branch : main, dossier /docs > Save**.
4. Après 1 à 2 minutes : `https://TON-COMPTE.github.io/carreau-chinois/`
5. À chaque modification : relancer PUBLIER_WEB.bat, puis Commit et Push dans GitHub Desktop.

Ne pas envoyer le dossier `node_modules` (déjà exclu par `.gitignore`) ni le fichier `.env`.
Autre option : Vercel (`vercel.json` est prêt).

## Multijoueur en ligne (Supabase)
Projet : `https://lbekkewfpdktriirloga.supabase.co` (clé publique dans `.env` et `src/services/supabase.ts`).
1. SQL Editor, dans l'ordre : `schema.sql`, `002_parties.sql`, `003_securite.sql`, `004_regles.sql`, `005_voix.sql`, `006_morpion.sql`, **`007_reactions.sql`** → Run.
2. Authentication > Sign In / Providers : **Anonymous sign-ins** activé (jeu en invité).
3. Créer une salle sur un appareil, rejoindre avec le code sur l'autre.
Le serveur vérifie chaque coup. Si un joueur perd le réseau, la partie reprend à son retour.

## Sécurité
- Aucune clé secrète dans le code. `.env` (clés Supabase) n'est jamais envoyé sur GitHub (`.gitignore`).
- Ne jamais utiliser la clé `service_role` dans l'appli : uniquement la clé publique `anon`.
- Base Supabase : RLS activé partout. Les parties et les coups ne s'écrivent que via `join_room`
  et `play_move`, qui vérifient l'identité, le tour et les règles côté serveur.
  Testé contre : visiteur non connecté, salle créée avec un invité imposé, modification directe
  d'une salle ou d'une partie, vol de profil, réouverture d'une salle terminée, lecture des parties d'un autre.
- Données locales (réglages, historique) vérifiées au chargement : une valeur abîmée est ignorée.
- Codes de salle filtrés (lettres A-Z et chiffres 2-9 uniquement).
- Salles créées uniquement par `create_room()` : code tiré au hasard côté serveur (pgcrypto),
  1 seule salle en attente par joueur, même message d'erreur pour tout code refusé.
- Fonctions serveur avec `search_path` vide (protection contre le détournement de fonctions).
- Aucune permission micro : le jeu lit des sons, il n'enregistre rien.
- Version Web vérifiée : pas de chemin du PC, pas de clé, pas de fichier de débogage (.map).
- Anti force brute : 10 codes testés par minute et par joueur, 6 salles créées par minute.
  Un code refusé renvoie toujours la même réponse.
- Salles abandonnées supprimées automatiquement (2 h en attente, 7 jours sans partie).
- Temps réel en canaux privés : seuls les 2 joueurs d'une salle reçoivent et envoient ses messages.
- Site Web : politique CSP ajoutée par PUBLIER_WEB.bat (scripts du site uniquement, connexion
  seulement vers le serveur Supabase du jeu).

## Avant une exploitation commerciale
- Compléter les informations de l'éditeur dans `app/legal.tsx` (nom, adresse, contact, responsable).
- Obtenir et mentionner les autorisations pour chaque musique (titres Himra notamment).
- Faire relire la page « Confidentialité et mentions » par un juriste selon le pays d'exploitation.
- Option : un nom de domaine à soi (GitHub Pages > Custom domain).

## Identité visuelle
- Couleurs : crème #FFF7E8, terracotta #E4572E, ambre #F2A541, bois #9A5B2E, encre #1D1D1F (`src/constants/theme.ts`).
- Police : Bricolage Grotesque (Google Fonts, licence OFL, usage commercial libre).
- Partage sur les réseaux : `public/og-image.png`. Installation sur téléphone : `public/manifest.webmanifest`.
