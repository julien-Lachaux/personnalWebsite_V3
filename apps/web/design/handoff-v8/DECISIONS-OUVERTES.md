# Décisions ouvertes et écarts relevés, v8

État au 15 déc. 2026 (lot 130). Écarts relevés en versant le handoff v8, entre les planches
(`design/reference/`), le code actuel d'`apps/web`, les seeds (`db/seeds/`), le handoff v7,
`docs/04-front-donnees.md`, `docs/05-front-organisation.md` et les décisions existantes. **Aucun
point n'est tranché ici** : chacun attend Julien (ou la carte de mise en œuvre qui le lui pose). Les
points ouverts de la v7 qui restent d'actualité sont dans `../handoff-v7/DECISIONS-OUVERTES.md`.

## Contenu et source des données

| # | Sujet | Constat |
|---|---|---|
| 1 | Source du contenu de Projets (V8-3) | Nouvelle section sans équivalent dans le contrat (`packages/contracts`), le modèle (`docs/01`) ni les seeds. Le 10 déc., Julien a placé le contenu de la page IA dans l'API (v7, point 2) ; rien ne dit encore si Projets suit la même voie (nouvelle ressource en lecture seule, brief back) ou un autre support. Les compteurs et phrases de la tuile (« Et 3 projets terminés… », « Voir les 6 projets ») sont écrits en dur dans les planches : calculés ou rédigés, à décider. |
| 2 | Profil : nouveau contenu (V8-4) | Seeds actuels (`0001_profile.sql`) : titre « Développeur full-stack », deux accroches (« NestJS, Vue.js — données, ETL et analytics »…), intro et mission différentes. Planches : titre « Ingénieur en IA », sous-titre « Spécialité systèmes agentiques · Numérique d’intérêt général », intro et deux paragraphes de parcours nouveaux. Le groupe « stack » (avec « Rust · en cours d’approfondissement ») n'a aucun champ dans le contrat. Mise à jour des seeds FR et EN, ou de nouveaux champs : à décider. |
| 3 | Statut dans le Profil : textes et champs (V8-1) | Seeds : « Temps partiel (3 jours par semaine) ou missions **freelance** courtes », lieu « Paris, Île-de-France **· hybride** ou à distance », titre « ce que je **re**cherche ». Planches : « … ou missions courtes », « Paris, Île-de-France ou à distance », « ce que je cherche », plus la phrase « Auprès d’associations… » (proche de `mission` des seeds, mais placée dans Statut) et un « en ce moment » réécrit. La ligne courte `seekingFormatShort` (BF-18, D58) n'a plus d'usage dans les planches : garder, retirer ou laisser inutilisé le champ, à décider. Côté front, le dossier `components/status/` et les libellés `status.json` deviennent une partie du Profil (découpage à décider par le lead à la mise en œuvre). |
| 4 | Page IA : découpage (V8-8) | Le contenu actuel (`aiOverview.page`, BF-19 à BF-21, seed `0007_ai_overview.sql`) suit les sept parties de la v7 (méthode, équipe, garde-fous, outils, exemple chiffré, niveau, Nopillo) et un sommaire. Les planches ont une accroche, six parties (où j'en suis, méthode, deux boucles, équipe, exemples, Nopillo) et pas de sommaire. Le contrat et les seeds sont à revoir (nouveau brief back) ; les chiffres « relevé du 30 nov. » (v7, point 5) disparaissent. |
| 5 | Recommandations traduites (V8-9) | `docs/04` : « Les citations ne sont pas traduites », la ligne `fr` sert en `/en` avec `lang="fr"` ; brief back-001 : seeds FR seulement ; seeds en `published = false` tant que l'accord des auteurs n'est pas obtenu. Où stocker les traductions (ligne `en` de `recommendations`, autre champ), qui les relit, et si l'accord des auteurs couvre une traduction : à décider. Le bouton « Version originale » est un libellé français dans la page anglaise (`lang="fr"` dans la planche) : à garder tel quel ou à traduire, à confirmer. |
| 6 | Expériences et autres contenus | Les planches sont alignées sur le profil LinkedIn relu le 14 déc. 2026 ; leurs textes d'expérience, de recommandations et de compétences n'ont pas été comparés ligne à ligne aux seeds dans ce lot. Les planches font-elles foi sur les seeds, comme les planches v7 sur la page IA (`docs/04`) ? |

## Interface

| # | Sujet | Constat |
|---|---|---|
| 7 | Sélecteur de langue (V8-10) et D43 | D43 : « FR \| EN », deux libellés de même largeur, langue courante en accent. Planches : un seul bouton qui affiche la langue courante (« FR » ou « EN »), nommé « FR : passer le site en anglais ». D43 reste-t-elle la règle ? |
| 8 | Conservation de l'état à la bascule (V8-10) | Le site est généré en pages distinctes (`/` et `/en/…`, `prefix_except_default`) ; la planche change de langue sans changer de page. Moyen de transmettre la section ouverte (paramètre, fragment, stockage) : à décider. Les filtres d'XP sont déjà dans l'URL (`?tech=`), mais leurs libellés diffèrent selon la langue (« Diagnostic en production » / « Production troubleshooting ») : la correspondance doit passer par une clé commune. Le thème est déjà mémorisé (D5). |
| 9 | Entrée « Mosaïque » du menu (V8-2) | Les décisions du 14 déc. nomment l'entrée « Mosaïque » ; la planche montre un bouton icône sans texte nommé « Vue d’ensemble » / « Overview » (comme la v6 et le code actuel). Libellé visible et nom accessible : à confirmer. |
| 10 | Aperçus latéraux (V8-5) et D68 | D68 (lot 115) n'est **pas encore fusionné** dans `develop` à la date de ce lot ; V8-5 le précise par anticipation. D68 décrit des aperçus rognés du contenu des tuiles (Profil à l'échelle 1, IA avec étiquette, schéma et bouton, XP sans filtre) ; les planches v8 montrent des aperçus **dédiés** (Profil : pastille, titre, sous-titre ; XP : trois postes récents ; IA : schéma, titre et bouton, sans étiquette). Le contenu exact de chaque aperçu est sur la carte Trello https://trello.com/c/2Fu6hFEo, non lue dans ce lot (carte privée) : la carte fait foi sur ce tableau si elle diffère. |
| 11 | Petit portable, tablette, grands écrans | Les planches v8 ne dessinent que 1920 × 1080 et 390 × 844. Place de Projets au petit portable (1024–1199 px : v7 met XP en haut à droite, IA et Recos dessous), colonne de la tablette, plafond de 1440 px : non dessinés. |
| 12 | Profil réduit (facteur `S`) | Les planches gardent la réduction `S` du Profil (`pScale`) ; D41 (pas de réduction) s'applique jusqu'à décision contraire, comme en v7 (point 9). |
| 13 | Lien GitHub du Profil | La planche pointe vers `#github` (substitut) ; le site actuel garde son lien public. Aucune décision attendue sauf si Julien veut changer de cible. |

## Tokens

| # | Sujet | Constat |
|---|---|---|
| 14 | Barres violettes | Les planches nomment `--g-bar`, `--g-line`, `--g-prompt`, `--g-title` ce que le site appelle `--file-bar`, `--file-line`, `--file-prompt`, `--file-title` (`control-tokens.css`, L106-08) : **mêmes valeurs** (sombre `#2D2750`, `rgba(189,176,242,0.45)`, `--violet` ; clair `--bar`, `--line`, `--accent`, `--text`). Aucune valeur de token changée : pas de `tokens.css` v8. |
| 15 | Écarts mobile / bureau | Comme en v7 (point 8) : `--field: #17242D` en sombre et `--accent-bg` à 0,12 en clair sur les planches mobiles, contre `#101A21` et 0,16 au bureau. Les tokens de référence restent ceux du bureau. |
| 16 | Rose de Statut | `--hl-*` ne sert plus qu'à la pastille de disponibilité et à l'encadré Statut du Profil ; la variante rose de l'entrée de menu (`data-tone="now"`) reste dans la CSS des planches sans usage. Les contrastes de la v7 (§ 9.2) s'appliquent sur `--hl-bg` sur `--card`. |
