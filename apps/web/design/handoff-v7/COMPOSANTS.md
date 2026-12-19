# Liste des composants — site perso V3, v7

Découpage de la v6 (`../handoff-v6/COMPOSANTS.md`) mis à jour pour les maquettes v7. Seuls les
changements sont listés ; le reste est inchangé. Les noms sont indicatifs : dans le dépôt, la
coquille, les dossiers de section et la règle « modules isolés » de `.claude/rules/front.md` font
foi.

## Structure

| Composant | Changement v7 | Spec |
|---|---|---|
| `TopBar` (bureau) | cinq entrées, ordre Profil · Statut · XP · IA · Recos ; entrée active en couleur de section | § 2.1, § 2.2 |
| `MobileHeader` | `>_ <fichier>` sans `julien-lachaux/` ; fichier `statut.md` pour l'onglet Statut | § 3.1, § 13.4 |
| `BottomNav` | **5 onglets** (icône + libellé), entrée active en couleur de section, trait en haut | § 2.2, § 3.1 |
| `ScrollHint` | flèche dans une bande dégradée de 84 px, rebond, rien de caché sous elle | § 11 |

## Mosaïque

| Composant | Changement v7 | Spec |
|---|---|---|
| `TileGrid` / service de géométrie | Statut sous le Profil (colonne gauche), IA en haut à droite, paire Profil + Statut, XP et IA agrandies sur toute la hauteur | § 3.3, § 3.4, § 4 |
| `Tile` | variantes de couleur de barre et d'ombre : Statut (`--hl-*`), IA (`--ia-*`) ; contenu réduit en colonne latérale | § 4.2, § 4.3, § 13.6 |

## Sections

| Composant | Contenu | Spec |
|---|---|---|
| `ProfileSection` | sans `SituationCard` : titre, pastille senior, accroches, mission, intro, liens | § 7 |
| `StatusSection` (nouveau) | `StatusPill` ; vue courte (pastille + ligne format · lieu) en mosaïque ; vue complète (« ce que je recherche », « en ce moment ») agrandie et en onglet | § 5 |
| `StatusPill` (nouveau) | pastille « disponible · … », point qui pulse (décoratif) | § 5.1, § 5.3 |
| `AiSection` | vue d'accroche en mosaïque (étiquette, schéma, titre, bouton « Explorer ma méthode IA ») ; page complète agrandie et en onglet | § 6 |
| `AiTeaser` (nouveau) | accroche de la tuile ; schéma masqué en colonne latérale ; bouton qui agrandit le bloc | § 6.1 |
| `AiPage` (nouveau) | titre, sommaire (`nav`), sept parties `<h3>`, appel final « Lancer l'entretien » | § 6.2 |
| `ExperienceSection` | en colonne latérale : zone de filtre masquée, liste en premier | § 13.6 |

## Éléments de base et fenêtres

| Composant | Changement v7 | Spec |
|---|---|---|
| `AccessibilityPanel` | lien de déclaration de 44 px ; « non conforme (site pas encore audité) » | § 10.1 |
| `Button` | variante pleine aux couleurs de section (`--ia` / `--ia-on`) | § 6.1, § 6.2 |

## Données (voir `docs/04-front-donnees.md`, section v7)
- Statut lit les champs « ce que je recherche » et « en ce moment » que lisait le Profil.
- La page IA demande un contenu plus riche que `aiOverview` : source à trancher
  (`DECISIONS-OUVERTES.md`).

## États non dessinés à prévoir
- Statut sans disponibilité ni activité renseignée (champ vide) : la tuile ne doit pas montrer de
  pastille vide.
- Page IA en anglais (planches en français seulement).
- Libellés anglais des cinq onglets et de « Explorer ma méthode IA ».
- Placeholder de la section IA (D27, D28) une fois la page IA servie : à revoir.
