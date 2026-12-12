# Site perso V3 — Spécification fonctionnelle et d'interface, v7

Référence visuelle : canvas « Site perso V3 — Mosaïque », pages **« Validé — à développer »**
(planches `V-*`, 1er déc. 2026) et **« Corrections review V6 »** (planches `C-*`, 9 déc. 2026),
versées dans `design/reference/`. Quand une planche `C-*` et une planche `V-*` montrent le même
écran, la `C-*` prime. Les planches sont la référence de rendu et de comportement, pas du code à
reprendre.

Portée. Cette spec décrit les évolutions de la v7 et reprend tout ce qu'elles touchent. Ce qu'elle
ne cite pas reste régi par la spec v6 (`../handoff-v6/SPEC.md`), en particulier le filtre XP (§ 5),
la carte d'expérience (§ 6), les fenêtres (§ 8), la sécurité (§ 11). **Règle provisoire, en
attendant la réponse de Julien** (`DECISIONS-OUVERTES.md`, point 11) : les décisions D9 à D51 de
`docs/05-front-organisation.md` (écarts voulus au handoff v6 : Profil non réduit D41, tuiles
repliées D42, contrôles de l'en-tête D43, menu du CV D44, tailles D45…) sont appliquées de
préférence aux planches. **Exception** : D60 (correction 4, validée) remplace D29 pour le texte de
l'en-tête mobile (§ 3.1, § 13.4). Les décisions D52 à D62 portent les évolutions de cette spec. Une
contradiction entre spec et planches remonte à Julien (`DECISIONS-OUVERTES.md`).

Chaque paragraphe numéroté (§ 2.1, § 5.2…) est citable par une carte ou un commit. La table du § 14
relie les cartes de la série aux paragraphes.

Fichiers associés : `design-tokens.json` / `tokens.css` (valeurs), `COMPOSANTS.md`,
`DECISIONS-OUVERTES.md`, `design/reference/LISEZMOI.md` (index des planches).

---

## 1. Principes

### 1.1 Inchangés
Mobile first ; identité « terminal / fenêtres » (barres de titre avec nom de fichier, ombre décalée,
Space Grotesk et JetBrains Mono) ; cible associations, ONG, ESS, service public ; deux thèmes au même
caractère ; WCAG 2.2 AA (spec v6 § 1).

### 1.2 Couleurs de section
Deux sections ont leur couleur propre, qui remplace l'accent vert dans leur tuile, leur onglet et
leur page : **Statut en rose**, **IA en mandarine** (§ 9.2). Profil, XP et Recos gardent l'accent
vert. La couleur d'une section est une mise en avant, jamais le seul porteur d'une information.

## 2. Contenu et navigation

### 2.1 Cinq sections, dans cet ordre
**Profil · Statut · XP · IA · Recos.** Cet ordre est celui du menu du haut (bureau), des onglets
du bas (mobile, tablette), du glissement entre onglets et de la lecture au clavier. Statut prend la
cinquième entrée de navigation que la v6 réservait.

| Section | Fichier affiché | Contenu |
|---|---|---|
| Profil | `profil.cv` | titre, pastille senior, accroches, mission, intro, liens GitHub / LinkedIn ; **plus d'encadré « en ce moment »** (§ 7) |
| Statut | `statut.md` | pastille « disponible · … », « ce que je recherche » (format, lieu), « en ce moment » (§ 5) ; ex-« Maintenant » (`maintenant.md` des explorations v7 à v9) |
| XP | `experience.log` | filtre par techno + expériences en accordéon (spec v6 § 5 et 6) |
| IA | `ia.md` | accroche en mosaïque, page IA complète en bloc agrandi ou en onglet (§ 6) |
| Recos | `recommandations.md` | inchangé (spec v6 § 7) |

Actions permanentes inchangées : **Lancer l'entretien** et **CV PDF** (menu, D44).

### 2.2 Entrée active du menu
L'entrée active (menu du haut et onglets du bas, `aria-current="true"`) prend la couleur de sa
section : rose pour Statut, mandarine pour IA, accent vert pour les trois autres.

- Menu du haut (bureau) : texte en couleur de section, gras, fond léger de la même couleur
  (`--hl-bg`, `--ia-bg`, `--accent-bg`), trait de 3 px en bas (`inset 0 -3px 0`).
- Onglets du bas (mobile, tablette) : texte et icône en couleur de section, gras, trait de 3 px en
  haut (`inset 0 3px 0`), sans fond.
- Entrées inactives : `--muted`, graisse 500 ; `--text` au survol.

## 3. Mise en page par taille d'écran

### 3.1 Mobile (< 768 px)
- **Cinq onglets** en bas (64 px) : Profil, Statut, XP, IA, Recos, icône et libellé (§ 2.2).
- En-tête 52,5 px : `>_ <fichier de l'onglet>` en JetBrains Mono 12 px gras, **sans le préfixe
  `julien-lachaux/`** (§ 13.4) ; ellipse si trop long ; puis les contrôles (ordre D43).
- Une section plein écran à la fois, glissement de 64 px entre onglets selon l'ordre du § 2.1.
- Titres : XP et Recos gardent un `<h2>` masqué visuellement ; les onglets **Statut et IA montrent
  leur titre** (`<h2>` visible, 30 px), comme les planches.
- Barre d'actions (66 px) masquable au défilement et flèche « faire défiler » : § 11.

### 3.2 Tablette (768–1023 px)
Même structure que le mobile, cinq onglets, colonne centrée de 640 px
(`max(32px, (100% - 640px) / 2)` de marge). Planches `V-tablette-834-*`.

### 3.3 Petit portable (1024–1199 px), mosaïque
- Colonne gauche 360 px : **Profil en haut, Statut dessous** (§ 4.2).
- À droite : XP en haut (56 % de la hauteur utile), puis **IA et Recos côte à côte** (44 %, deux
  moitiés égales). Planche `C-portable-mosaique`.

### 3.4 Desktop (≥ 1200 px), mosaïque 3 colonnes
- Colonne gauche 420 px : **Profil en haut, Statut dessous** (§ 4.2).
- Colonne centrale : XP sur toute la hauteur (`100% - 848px` de large).
- Colonne droite 380 px : **IA en haut** (§ 4.3), Recos dessous sur la hauteur restante.
- Marges et gouttières de 12 px. Planches `C-desktop-mosaique`, `C-desktop-mosaique-clair`.

### 3.5 Grands écrans (> 1440 px)
**La mosaïque plafonne à 1440 px de large**, centrée ; seuls le fond et les bords vides de la barre
du haut s'étirent ; le contenu de la barre s'aligne sur les bords de la zone (inchangé depuis la v6,
confirmé par `V-grand-1440`, `V-fullhd-1920`, `V-ultra-3440`).

## 4. Tuiles (portable et bureau)

### 4.1 Profil
Hauteur : celle de son contenu à la largeur de la colonne, plafonnée pour laisser au Statut au
moins 170 px (`AH - 12 - 170`, `AH` = hauteur utile de la zone moins les marges). Lisible sans
réduction (D41, appliquée de préférence à la réduction `S` encore dessinée dans les planches,
règle provisoire, point ouvert 11) ; défile si son
contenu dépasse.

### 4.2 Statut, sous le Profil
Même largeur que le Profil, 12 px sous lui ; hauteur : celle de son contenu, plafonnée à la place
restante dans la colonne (`AH - hauteur du Profil - 12`). Barre de titre `>_ statut.md` en rose
(fond `--hl-bar`, trait `--hl-line`, préfixe et nom en `--hl` / `--hl-title`), ombre `--hl-sh`.
Contenu court : § 5.1.

### 4.3 IA, en haut à droite
Hauteur : celle de son contenu plus 72 px, plafonnée pour laisser au moins 240 px à Recos
(`AH - 12 - 240`) ; Recos prend le reste. Sans mesure, IA et Recos se partagent la colonne à parts
égales. Barre de titre `>_ ia.md` en mandarine (`--ia-bar`, `--ia-line`, `--ia`), ombre `--ia-sh`.
Contenu : § 6.1.

### 4.4 Agrandir une tuile
Règles de la spec v6 § 4.2 (largeur `min(largeur dispo, 868 px)`, colonne latérale si au moins
340 px restent, poussée sinon, animation 550 ms), avec ces changements :

- **Hauteur de la tuile agrandie** : toute la hauteur pour **XP et IA** (la page IA est longue) ;
  la hauteur de son contenu pour Profil, Statut et Recos.
  Statut agrandi (L110-01, décision de Julien du 11 déc. 2026, D65) : la hauteur de son contenu
  rendu (`height: auto` en CSS, pas de mesure), plafonnée à la hauteur disponible
  (`max-height: calc(100% - 24px)`) ; au-delà seulement, son contenu défile. Jamais étirée jusqu'en
  bas, et l'animation d'agrandissement et de repli reste celle des autres tuiles.
- **Pas de tuile partenaire** (L110-02, décision de Julien du 11 déc. 2026, D65) : rien ne se pose
  sous la tuile agrandie. Profil agrandi, le Statut reste dans la colonne latérale avec XP, IA et
  Recos (replié sur sa barre de titre, D42) ; Statut agrandi, de même pour le Profil. Sans colonne
  latérale, l'autre est poussée hors de la zone comme les autres tuiles.
- **Colonne latérale** : les planches répartissent la hauteur à parts égales entre les tuiles de la
  colonne. D42 (tuiles secondaires repliées sur leur barre de titre, XP prend la hauteur libérée)
  reste en vigueur tant que Julien n'en a pas décidé autrement (`DECISIONS-OUVERTES.md`, point 6).
  Ce que montre une tuile dans la colonne : § 13.6.
- Le menu du haut agrandit la tuile de sa section ; « vue d'ensemble » revient à la mosaïque.

## 5. Section Statut

### 5.1 Tuile courte en mosaïque
Deux éléments seulement, rien de coupé (§ 13.2) :

1. la **pastille** « disponible · immédiatement » : JetBrains Mono 14 px gras, texte et contour
   `--hl`, fond `--hl-bg`, coins ronds 999 px, point de 9 px qui pulse (§ 5.3) ;
2. **une ligne** « format · lieu » : format court en gras (« Temps partiel ou freelance court »),
   puis « · lieu » en `--muted` (« · Paris, Île-de-France · hybride ou à distance »), 15 px.

Le détail (« ce que je recherche », « en ce moment ») n'apparaît que dans le bloc agrandi ou
l'onglet. La source de la ligne courte est un point ouvert (`DECISIONS-OUVERTES.md`, point 3).

### 5.2 Bloc agrandi et onglet Statut
Dans l'ordre, colonne de 820 px au plus :

1. la pastille (§ 5.1) ;
2. groupe « **ce que je recherche** » (`role="group"`, titre `<h2>` JetBrains Mono 14 px en
   `--hl`), liste de définitions : `format` (valeur 19 px gras, précision entre parenthèses en
   `--muted`) et `lieu` (16 px, graisse 600) ; les deux étiquettes ont le **même style** (§ 13.6) ;
3. groupe « **en ce moment** », séparé par un trait pointillé : l'activité en cours (16 px).

Sur mobile et tablette, l'onglet Statut reprend ce contenu sous un titre visible « Statut » (§ 3.1),
pastille à 15 px.

### 5.3 Pulsation de la pastille
Halo `--hl-glow` qui s'étend de 0 à 8 px puis s'efface, 2,2 s, en boucle. Coupée par
`prefers-reduced-motion` et par le réglage « Réduire les animations ». Décorative (`aria-hidden`).

## 6. Section IA

### 6.1 Tuile en mosaïque
Une accroche qui mène à la page IA :

- étiquette JetBrains Mono 13 px en `--ia` : « méthode · outils / orchestration multi-agents » ;
- à droite, un petit schéma animé (un nœud qui distribue vers quatre agents, flux en pointillés),
  décoratif, 104 × 56 px ; **visible en mosaïque**, dans le bloc agrandi et dans l'onglet IA sous
  1024 px (à côté du titre), avec un néon en thème sombre (§ 13.6) ; plus masqué par le composant en
  colonne latérale, où la tuile IA reste repliée sur sa barre de titre (docs/05 D42), schéma non
  visible : son affichage dans une colonne latérale ouverte est renvoyé au lot 111 ;
- titre (20 px) « J'intègre l'IA dans les produits, *et je code avec une équipe d'agents.* »
  (seconde moitié en `--ia`) et une phrase en `--muted` ;
- bouton plein « **Explorer ma méthode IA →** » (fond `--ia`, texte `--ia-on`, 46 px de haut,
  flèche qui oscille de 4 px) : il **agrandit le bloc IA**, comme le bouton de la barre de titre.

### 6.2 Page IA (bloc agrandi, onglet IA)
**La page IA s'ouvre en agrandissant le bloc** sur le bureau, et dans l'onglet IA sur mobile et
tablette ; pas de route dédiée. Contenu (planches `C-desktop-ia-clair`, `C-mobile-390-ia-clair`) :

1. titre « L'IA, *dans le produit* et au quotidien » (36 px au bureau) et chapeau ;
2. **sommaire** (`<nav>` nommé « Sommaire de la page IA ») : sept pastilles-liens vers les parties
   (44 px de haut sur mobile et tablette, 36 px au bureau, au-dessus des 24 px de WCAG 2.5.8) ;
3. sept parties numérotées, chacune avec une étiquette JetBrains Mono (« 01 · ma méthode ») et un
   titre `<h3>` de 22 px au bureau, 24 px sous 1024 px (planches, décision de Julien du 11 déc. 2026) : 01 méthode (cinq étapes), 02 équipe d'agents (schéma des rôles), 03
   garde-fous, 04 outils, 05 exemple concret (ce site, chiffres relevés à une date), 06 niveau
   (échelle de 1 à 5, position marquée), 07 dans le produit (Nopillo, **en dernier**) ;
4. appel final « Un projet où l'IA peut aider, sans perdre la main ? » et bouton « Lancer
   l'entretien » aux couleurs de la section (`--ia`, `--ia-on`).

La **pastille « proposition du … · à relire » est retirée** (§ 13.5). Les textes des planches sont
la proposition de contenu ; leur source dans les données, le résultat Nopillo et les chiffres de la
partie 05 sont des points ouverts (`DECISIONS-OUVERTES.md`, points 2, 4 et 5).

### 6.3 Animations de la section
Flux du schéma (pointillés 4/8, 1,4 s), oscillation de la flèche du bouton (1,6 s), pulsation du
dernier nœud : toutes décoratives, coupées par `prefers-reduced-motion` et « Réduire les
animations ».

## 7. Profil
Le Profil perd l'encadré « en ce moment » / « ce que je recherche », passé dans Statut (§ 5), **à
toutes les tailles**. Il garde : titre et pastille senior, accroches, mission, intro, liens GitHub
et LinkedIn.

## 8. XP, Recos, fenêtres
Inchangés (spec v6 § 5 à 8), sauf : XP dans la colonne latérale (§ 13.6) et flèche de défilement
de Recos (§ 11, § 13.3).

## 9. Thèmes et couleurs

### 9.1 Inchangé
`data-theme="sombre" | "clair"`, valeur initiale `prefers-color-scheme`, choix mémorisé ; rôles :
vert accent (actions, liens), violet (méta), néon (pastille senior, filtres), bleu (LinkedIn).

### 9.2 Couleurs de section et teintes du thème clair
- Sombre : Statut `#FF8CC6`, IA `#FFA552`.
- Clair : **même teinte qu'en sombre, seule la luminosité baisse** (OKLCH : Statut 349,7°, IA
  60,8°) : Statut `#B21677`, IA `#8F4F00`, au moins 4,65:1 sur tous leurs fonds.
- Même règle pour toutes les couleurs du thème clair : accent 170,1° (`#215D4B`), néon 160,7°
  (`#295B43`), violet 293,2° (`#6342AE`), bleu LinkedIn 252,3° (`#0D5DA6`) ; ombres décalées en
  `#215D4B` (et `#B21677`, `#8F4F00` pour Statut et IA) ; contraste renforcé recalculé (accent
  `#123E31` / `#9AEDD0`, violet `#4C2195` / `#DAD2FF`, bleu `#0A4780` / `#A8CFFC`).
- Valeurs complètes : `design-tokens.json` (§ 13.1).

Contrastes relevés (WCAG, texte) : Statut clair 6,41 sur `--card`, 5,01 sur `--hl-bar`, 5,31 sur
`--bg` ; IA clair 6,39 / 5,13 / 5,29 ; Statut sombre 7,40 sur `--card`, 6,78 sur `--hl-bar` ; IA
sombre 8,11 / 6,92 ; `--ia-on` sur `--ia` 9,03 (sombre), 6,39 (clair). Les règles du dépôt
s'appliquent en plus (≥ 4,5:1 dans les quatre palettes, bordures de contrôle D12).

## 10. Accessibilité

### 10.1 Panneau d'accessibilité
Inchangé (spec v6 § 10.1 ; D11, D39), sauf :

- le lien « **Déclaration d'accessibilité** » a une cible de **44 px** de haut (§ 13.6) ;
- la mention de conformité devient « Conformité RGAA 4.1 : **non conforme (site pas encore
  audité)** » au lieu de « [à compléter après audit] » (§ 13.5).

### 10.2 Exigences générales
Inchangées (spec v6 § 10.2). En plus : les couleurs de section respectent les contrastes du § 9.2
dans les quatre palettes ; toute animation ajoutée (pulsation, flux, oscillation, rebond de la
flèche) est décorative et coupée avec les autres.

## 11. Flèche « faire défiler » (mobile, tablette)
- La flèche (bouton rond de 44 px, contour et icône `--accent`, fond `--card`, nom « Faire défiler
  vers le bas ») est posée **dans une bande dégradée** de 84 px en bas de la zone de contenu :
  transparent en haut, `--bg` opaque à partir de 42 %. La bande ne capte pas les clics
  (`pointer-events: none`), la flèche oui.
- Flèche à 2 px du bas de la bande ; icône qui rebondit (−2 à 3 px, 1,4 s), coupée par la
  réduction des animations.
- Elle n'apparaît que si du contenu reste caché ; **aucun mot n'est caché sous elle** : le texte
  passe sous le dégradé, jamais sous la flèche seule (§ 13.3).
- En fin de contenu, une bande collante de 28 px (`--bg`) adoucit la sortie du texte.

## 12. Tests attendus (en plus de la spec v6 § 12)
- Ordre des cinq sections identique dans le menu, les onglets, le glissement et le clavier.
- Entrée active du menu en couleur de sa section ; contrastes des couleurs de section dans les
  quatre palettes.
- Géométrie : Statut sous le Profil (hauteurs plafonnées), IA en haut à droite, paire
  Profil + Statut à l'agrandissement, plafond de 1440 px.
- Tuile Statut : pastille et une ligne, rien de coupé à 1024 et 1280 px.
- Page IA : ouverture par le bouton de la tuile, sommaire, sept parties ; schéma absent en colonne
  latérale.
- En-tête mobile sans préfixe ; bande de défilement sans mot caché ; lien de déclaration de 44 px ;
  axe sur chaque section, deux thèmes et contraste renforcé.

## 13. Corrections de la review du 9 déc. 2026
Note de la page « Corrections review V6 », six points, intégrés aux paragraphes ci-dessus.

### 13.1 Teintes du thème clair
Même teinte qu'en sombre, seule la luminosité baisse ; valeurs et contrastes au § 9.2.

### 13.2 Tuile Statut courte
Pastille et une ligne « format · lieu », plus rien de coupé ; détail dans le bloc agrandi (§ 5.1).

### 13.3 Flèche dans une bande dégradée
Plus de mot caché sous la flèche « faire défiler » (§ 11).

### 13.4 En-tête mobile sans préfixe
« julien-lachaux/ » retiré : `>_ <fichier>` seul (§ 3.1).

### 13.5 « À relire » et conformité
Pastille « à relire » de la page IA retirée (§ 6.2) ; panneau : « non conforme (site pas encore
audité) » (§ 10.1).

### 13.6 Cible, étiquette, colonne latérale
Lien « Déclaration d'accessibilité » à 44 px (§ 10.1) ; l'étiquette `format` a le même style que
`lieu` (§ 5.2) ; dans la colonne latérale, **XP masque sa zone de filtre et montre d'abord le
dernier poste** (§ 6.1). Schéma IA (décision de Julien du 11 déc. 2026, docs/05 D63) : **visible**
en mosaïque (104 × 56 px, à droite de l'étiquette), dans le bloc agrandi et dans l'onglet IA sous
1024 px (à côté du titre) ; plus masqué par le composant en colonne latérale, où la tuile IA reste
repliée sur sa barre de titre (docs/05 D42) : son affichage dans une colonne latérale ouverte est
renvoyé au lot 111 ; en thème sombre seulement, néon fixe (double halo court en
`--ia`), gardé sous « réduire les animations ».

## 14. Cartes de la série et paragraphes
| Carte `[Front]` | Paragraphes |
|---|---|
| Tokens | § 1.2, § 9.2, § 13.1, `design-tokens.json`, `tokens.css` |
| Coquille à cinq sections | § 2.1, § 2.2, § 3.1 à 3.5, § 4.1 à 4.4, § 7 |
| Section Statut | § 4.2, § 5.1 à 5.3, § 13.2, § 13.6 (étiquettes) |
| Section IA | § 4.3, § 6.1 à 6.3, § 13.5 (pastille), § 13.6 (schéma) |
| En-tête mobile et bande de défilement | § 3.1, § 11, § 13.3, § 13.4 |
| Panneau d'accessibilité | § 10.1, § 13.5 (conformité), § 13.6 (lien) |
| Recette | § 12, et pour chaque écran la planche du `design/reference/LISEZMOI.md` |
