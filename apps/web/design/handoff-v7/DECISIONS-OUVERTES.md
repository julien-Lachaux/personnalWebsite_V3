# Décisions ouvertes et contenu provisoire, v7

État au 9 déc. 2026. Questions posées à Julien sur la carte Trello « réponses de Julien »
(https://trello.com/c/bo6XKJUU). Ce jour-là, Julien a demandé de lancer les cartes telles qu'elles
sont écrites, les six corrections du 9 déc. comprises (`SPEC.md` § 13). Les points ci-dessous ne
sont **pas tranchés** : aucun n'est choisi ici à sa place. Les points ouverts de la v6 qui restent
d'actualité sont dans `../handoff-v6/DECISIONS-OUVERTES.md`.

## Questions de la carte, non tranchées

| # | Sujet | Ce que montrent les planches | Ce qui manque |
|---|---|---|---|
| 1 | Lancement des cartes | — | **tranché** le 9 déc. 2026 : cartes lancées telles qu'écrites, six corrections intégrées |
| 2 | Source du contenu de la page IA | sept parties rédigées dans les planches (méthode, équipe d'agents, garde-fous, outils, exemple, niveau, Nopillo) | où vit ce contenu : API (`aiOverview` ne porte aujourd'hui qu'un titre, « dans le produit » et « au quotidien »), libellés du front, ou autre ; et sa version anglaise |
| 3 | Ligne courte de la tuile Statut | « Temps partiel ou freelance court · Paris, Île-de-France · hybride ou à distance » | d'où vient le format court (le format complet est « Temps partiel (3 jours par semaine) ou missions freelance courtes ») : nouveau champ, dérivé, ou libellé |
| 4 | Résultat Nopillo | `[À COMPLÉTER : un résultat ou un enseignement de cette mission, si tu veux en citer un]` (partie 07) | le texte, ou la décision de ne rien citer |
| 5 | Chiffres de la partie 05 (« exemple concret ») | 13 jours, 941 commits, 43 demandes de fusion, 100 % de couverture, 51 décisions, « relevé du 30 nov. 2026 » | qui les relève, à quelle date, et s'ils sont mis à jour (à la main, au build, jamais) |

## Écarts relevés en versant le handoff, à confirmer

| # | Sujet | Constat | Règle appliquée d'ici là |
|---|---|---|---|
| 6 | Colonne latérale et D42 | Les planches (`C-desktop-statut`) répartissent la hauteur de la colonne latérale à parts égales ; D42 (validée le 25 nov.) replie les tuiles secondaires sur leur barre de titre et donne la hauteur libérée à XP | D42 reste en vigueur (décision de `docs/05`) ; la correction 6 (XP sans zone de filtre, IA sans schéma) s'applique au contenu affiché |
| 7 | Couleurs de section en contraste renforcé | Les planches ne redéfinissent ni `--hl-*` ni `--ia-*` en contraste renforcé : les valeurs normales restent (contrastes ≥ 5,0:1 relevés, `SPEC.md` § 9.2) | valeurs normales ; la carte des tokens vérifie les contrastes dans les quatre palettes |
| 8 | Écarts mobile / bureau dans les tokens | Les planches mobiles ont `--field: #17242D` (sombre) et `--accent-bg` à 0,12 (clair), contre `#101A21` et 0,16 au bureau | les tokens de référence sont ceux du bureau (`design-tokens.json`, `mobileOverrides` pour mémoire) |
| 9 | Réduction `S` du Profil | Les planches réduisent encore le Profil (facteur `S`) | D41 : pas de réduction |
| 10 | Placeholder IA (D27, D28) | Les planches montrent une page IA rédigée | le placeholder reste tant que l'API ne sert pas de section IA ; à revoir avec le point 2 |

## Question fermée pour Julien

| # | Question | Règle provisoire d'ici la réponse |
|---|---|---|
| 11 | **Les décisions D9 à D51 priment-elles sur les planches validées le 1er déc. ?** (oui / non) | oui, D9 à D51 sont appliquées de préférence aux planches (points 6 et 9), **sauf D29** : D60 (correction 4, validée le 9 déc.) remplace D29 pour le texte de l'en-tête mobile |

## Contenu provisoire à remplacer

| Élément | Valeur actuelle | Où |
|---|---|---|
| Résultat Nopillo | `[À COMPLÉTER …]` | page IA, partie 07 (point 4) |
| Chiffres du site | relevé du 30 nov. 2026 | page IA, partie 05 (point 5) |
| Version anglaise | absente des planches | page IA, section Statut, libellés des cinq onglets |
