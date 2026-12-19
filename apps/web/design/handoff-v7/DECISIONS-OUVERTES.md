# Décisions ouvertes et contenu provisoire, v7

État au 10 déc. 2026. Questions posées à Julien sur la carte Trello « réponses de Julien »
(https://trello.com/c/bo6XKJUU). Le 9 déc., Julien a demandé de lancer les cartes telles qu'elles
sont écrites, les six corrections du 9 déc. comprises (`SPEC.md` § 13) ; le 10 déc., il a tranché
les points 2 à 5, appliqués par le brief `docs/briefs/back-007-statut-ia.md`. Les autres points ne
sont **pas tranchés** : aucun n'est choisi ici à sa place. Les points ouverts de la v6 qui restent
d'actualité sont dans `../handoff-v6/DECISIONS-OUVERTES.md`.

## Questions de la carte

| # | Sujet | Ce que montrent les planches | Décision |
|---|---|---|---|
| 1 | Lancement des cartes | — | **tranché** le 9 déc. 2026 : cartes lancées telles qu'écrites, six corrections intégrées |
| 2 | Source du contenu de la page IA | sept parties rédigées dans les planches (méthode, équipe d'agents, garde-fous, outils, exemple, niveau, Nopillo) | **tranché** le 10 déc. 2026 : contenu dans l'API et la base (modèle, contrat OpenAPI, seeds), pas dans les libellés du front ; `aiOverview.tile` et `aiOverview.page` (BF-19 à BF-21), version anglaise dans les seeds, « à relire » |
| 3 | Ligne courte de la tuile Statut | « Temps partiel ou freelance court · Paris, Île-de-France · hybride ou à distance » | **tranché** le 10 déc. 2026 : nouveau champ servi par l'API, `profile.seekingFormatShort` (BF-18) ; le lieu est `seekingLocation` |
| 4 | Résultat Nopillo | `[À COMPLÉTER : un résultat ou un enseignement de cette mission, si tu veux en citer un]` (partie 07) | **tranché** le 10 déc. 2026 : la page sort **sans cette phrase** ; rien d'inventé, aucun champ (`docs/front-a-traiter-par-julien.md`) |
| 5 | Chiffres de la partie 05 (« exemple concret ») | 13 jours, 941 commits, 43 demandes de fusion, 100 % de couverture, 51 décisions, « relevé du 30 nov. 2026 » | **tranché** le 10 déc. 2026 : gardés tels quels, datés du 30 nov. 2026, sans mise à jour automatique |

## Écarts relevés en versant le handoff, à confirmer

| # | Sujet | Constat | Règle appliquée d'ici là |
|---|---|---|---|
| 6 | Colonne latérale et D42 | Les planches (`C-desktop-statut`) répartissent la hauteur de la colonne latérale à parts égales ; D42 (validée le 25 nov.) replie les tuiles secondaires sur leur barre de titre et donne la hauteur libérée à XP | Clos le 14 déc. 2026 (`docs/05` D68, décision de Julien) : parts égales comme les planches, toutes les tuiles de la colonne en aperçu, plus de repli ; XP sans zone de filtre, IA avec son schéma (D63) |
| 7 | Couleurs de section en contraste renforcé | Les planches ne redéfinissent ni `--hl-*` ni `--ia-*` en contraste renforcé : les valeurs normales restent (contrastes ≥ 5,0:1 relevés, `SPEC.md` § 9.2) | valeurs normales ; la carte des tokens vérifie les contrastes dans les quatre palettes |
| 8 | Écarts mobile / bureau dans les tokens | Les planches mobiles ont `--field: #17242D` (sombre) et `--accent-bg` à 0,12 (clair), contre `#101A21` et 0,16 au bureau | les tokens de référence sont ceux du bureau (`design-tokens.json`, `mobileOverrides` pour mémoire) |
| 9 | Réduction `S` du Profil | Les planches réduisent encore le Profil (facteur `S`) | D41 : pas de réduction |
| 10 | Placeholder IA (D27, D28) | Les planches montrent une page IA rédigée | revu le 10 déc. 2026 avec le point 2 : la page IA rédigée vient de l'API (`aiOverview.tile`, `aiOverview.page`) dès la fusion du brief back-007 ; le placeholder ne reste que l'état de `aiOverview: null` (section absente ou supprimée) |

## Question fermée pour Julien

| # | Question | Règle provisoire d'ici la réponse |
|---|---|---|
| 11 | **Les décisions D9 à D51 priment-elles sur les planches validées le 1er déc. ?** (oui / non) | oui, D9 à D51 sont appliquées de préférence aux planches (points 6 et 9), **sauf D29** : D60 (correction 4, validée le 9 déc.) remplace D29 pour le texte de l'en-tête mobile |

## Contenu provisoire à remplacer

| Élément | Valeur actuelle | Où |
|---|---|---|
| Résultat Nopillo | aucune phrase (point 4) ; à fournir par Julien s'il en veut une | page IA, partie 07 |
| Chiffres du site | relevé du 30 nov. 2026, gardé tel quel (point 5) | page IA, partie 05 |
| Version anglaise | absente des planches ; seeds « à relire » (page IA, Statut), libellés du front (onglets) | page IA, section Statut, libellés des cinq onglets |
