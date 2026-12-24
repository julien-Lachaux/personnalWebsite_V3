# Organisation du front V3 : lots, agents, coordination avec le back

Proposition du 19 novembre 2026, validée par Julien le même jour (décisions D1 à D8 comprises). Sources : handoff v6
(`/home/jlachaux/IA_PROJECTS/site-perso/front-handoff-v6/`, `SPEC.md` fait foi), `docs/02`
(stack front), `docs/04-front-donnees.md` (données). Même méthode que le back : un lot = une
branche `lot/F<N>-nom` + un worktree, un agent du dépôt qui livre, recette du chef-de-projet,
fusion `--no-ff` dans `develop` par la session front.

## Décisions (validées le 19 novembre 2026)

| # | Sujet | Proposition |
|---|---|---|
| D1 | Version de Nuxt | `docs/02` dit Nuxt 3 ; la règle « dernière majeure » donne **Nuxt 4.6.4** (`pnpm view nuxt version`, 19 nov. 2026), `@nuxtjs/i18n` 10.6.0. Proposition : Nuxt 4, et mise à jour de `docs/02`. |
| D2 | Rendu | Génération statique (`nuxt generate`) à partir de `GET /cv` pour fr et en, comme `docs/02` ; aucun serveur Node du front en production. |
| D3 | Couverture et mutation | Même règle que le back sur `apps/web/app` : 100 % (Vitest unitaires + composants), aucune exclusion ; mutation Stryker sur `domain/` et `data/`. Les parcours Playwright ne comptent pas dans la couverture. |
| D4 | Accessibilité | WCAG **2.2** AA (spec du handoff ; inclut le 2.1 AA de `docs/02`), axe dans les e2e sur chaque section, deux thèmes et contraste renforcé. |
| D5 | Thème sans flash | Petit script en tête de page qui pose `data-theme` et les réglages depuis localStorage avant l'affichage, autorisé par empreinte dans la CSP. Pas de cookie (rendu statique). |
| D6 | Polices | Auto-hébergées (Space Grotesk, JetBrains Mono, Atkinson Hyperlegible, licences OFL) : CSP stricte, rien vers Google. |
| D7 | Captures de référence | Le handoff entre dans le dépôt sous `apps/web/design/handoff-v6/` (sans les `.dc.html` si on veut alléger) : les tests de régression visuelle et la recette depuis un clone en ont besoin. |
| D8 | Statistiques | Aucune pour l'instant. |

### Décisions du 20 novembre 2026 (recettes F0, F1, F2)

| # | Sujet | Décision |
|---|---|---|
| D9 | Profil en mosaïque 2 colonnes | Pleine hauteur (maquette portable, SPEC § 3.3) ; hauteur de contenu en 3 colonnes. |
| D10 | Poussée des tuiles | La poussée « par le haut » de la maquette complète la SPEC § 4.2 (gauche, droite, bas, haut). |
| D11 | « Réinitialiser » les préférences | Supprime le réglage enregistré : le site suit de nouveau le système (stockage avec suppression). |
| D12 | Bordures des contrôles en thème sombre | Bordure dédiée `#66798A` (≥ 3:1) pour les contrôles soumis à WCAG 1.4.11 (champs, interrupteurs, puces, cadres) ; le `line` décoratif du handoff reste inchangé. |
| D13 | Cache Turborepo partagé entre worktrees | Corrigé dans un mini-lot du lead (F1 bis) ; d'ici là les recettes tournent avec `TURBO_FORCE=true`. Remplacée par D69. |
| D14 | Mutation des composants | Non pour l'instant : la mutation reste sur `domain/` et `data/`. |
| D15 | `/fr` | Redirige vers `/` (F3). |
| D16 | Défauts du script d'intégrité (noms accentués, motif `includes`) | Brief à la session back (`docs/briefs/back-002-integrite.md`). |
| D17 | Puces de techno sur mobile et tablette | 28 px de haut comme la maquette (WCAG 2.2 AA demande 24 px) au lieu de 44 px. |
| D19 | Sélecteur de langue | ~~Langue courante seule~~ remplacé par D21. |
| D21 | Sélecteur de langue (20 nov., remplace D19) | Modèle GOV.UK : « FR \| EN » visibles ; la langue courante n'est pas un lien et porte `aria-current="true"` ; l'autre est un lien dont le texte visible est le nom accessible (WCAG 2.5.3, commande vocale), avec `lang` et `hreflang` de la cible. |
| D22 | CV PDF (20 nov.) | Le PDF fourni par Julien est versionné tel quel dans `apps/web/public/cv/` (métadonnées nettoyées, SPEC § 11) : son e-mail et son téléphone y figurent, exception explicite de Julien à la règle « aucun e-mail ni téléphone dans le dépôt » de CLAUDE.md, limitée à ce fichier. Source hors dépôt : `../front-assets/cv-fr.pdf`. Étendue le 14 déc. 2026 à `cv-en.pdf` (même exception, mêmes limites ; métadonnées : D67). |
| D23 | Tests rendus obsolètes par une décision de Julien (21 nov.) | Pas de triage : le correcteur les met à jour (ou les retire si un autre test couvre le nouveau comportement) sous autorisation « tests », prouve chaque modification test par test, et la recette vérifie qu'aucun n'est affaibli. Le triage reste obligatoire pour tout autre test contesté. |
| D24 | Cartes « autres expériences » (21 nov.) | Opacité 0,9 et texte `--muted` au lieu de 0,6 (maquette) : contraste ≥ 4,5:1 dans les quatre palettes. |
| D25 | Étiquette du champ de filtre (21 nov.) | Nom accessible par `aria-labelledby` (clic sur l'étiquette sans focus) : tranché par la revue d'accessibilité en F10. |
| D26 | Une seule vérification complète par lot (21 nov., priorité : machine saturée) | Les agents de développement et le correcteur ne lancent pas `pnpm check` ni la mutation complète : vérifications ciblées seulement (lint, typecheck, `test:coverage` du paquet, parcours Playwright des fichiers touchés, mutation des fichiers `domain/`/`data/` touchés, `pnpm integrity`). La recette lance l'unique `pnpm check` complet du lot, sur la branche déjà à jour de `develop`, après accord de l'autre session (une seule vérification complète à la fois sur la machine). Pas de nouveau `check` à la fusion si `develop` n'a pas bougé depuis la recette ; la CI reste le filet final. Précisé le 21 nov. : la CI de la PR est l'unique vérification complète ; la recette la lit et fait des contrôles ciblés. |
| D27 | Section IA vide (21 nov.) | Quand l'API ne sert pas de section IA, la tuile et l'onglet IA affichent un placeholder (petit terminal, picto décoratif) au lieu d'une zone vide. |
| D28 | Texte du placeholder IA (22 nov.) | Pour l'instant, le placeholder affiche seulement « placeholder » (identique en fr et en), en attendant le contenu de Julien. |
| D29 | En-tête mobile à 130 % (23 nov.) | L'ellipse du nom de fichier de l'en-tête mobile (`julien-lachaux/<fichier>`) est voulue (SPEC § 3.1) et gardée, même quand le texte agrandi la déclenche (BUG-F2 de la QA F8 écarté). **À vérifier explicitement en revue finale (F10, revue-a11y)** : lisibilité de l'information tronquée à 130 % et 200 %. |
| D30 | Matrice d'accessibilité dans la CI (23 nov.) | La matrice F8 (7 tailles jusqu'au lot 147, 3 depuis le lot 148 : 390, 834, 1920 ; × 2 langues × 4 palettes × texte 100/130 %, axe WCAG 2.2 AA, ~10 min) tourne dans la CI de chaque PR ; à revoir plus tard si la CI devient trop lente. |
| D31 | Adresse de contact en clair (23 nov., RS-2 de la revue F10) | Le bouton « Me contacter » ouvre la fiche `contact.sh` (D87) ; il reste un lien `mailto:`, suivi seulement sans JavaScript (et aux clics modifiés) : l'adresse est forcément en clair dans le HTML, écart accepté à SPEC § 11. En production, `NUXT_PUBLIC_CONTACT_EMAIL` vaut un alias Gmail « plus » de la boîte de Julien (`<identifiant>+contact@gmail.com`, précision de Julien du 23 nov.), posé seulement dans la configuration de production ; le dépôt garde le placeholder `contact@example.org` et ne contient jamais l'adresse réelle. |
| D32 | Nom des liens de langue (23 nov., RA-8 de la revue F10) | Les liens du sélecteur gardent pour nom accessible « FR » et « EN » seuls, comme le prévoit D21 ; pas de texte masqué complémentaire. |
| D33 | CV PDF non balisé (23 nov., RA-10 de la revue F10) | `cv-fr.pdf` reste tel quel pour l'instant ; la déclaration d'accessibilité le mentionne comme contenu non accessible (alternative : la page web), mention retirée quand Julien fournira un PDF balisé. Le même CV français sert aux deux langues jusqu'au CV anglais (lien « in French »). Les deux suites sont dans `docs/front-a-traiter-par-julien.md`. Mise à jour du 14 déc. 2026 : `cv-fr.pdf` et `cv-en.pdf` refaits et balisés (structure, langue, titre), mais non conformes PDF/UA (veraPDF, 6 règles en échec : contenu non marqué en artefact, liens sans description, listes, mappage de rôle, flux XMP absent) ; la mention de la déclaration est reformulée en ce sens et reste jusqu'à la conformité. |
| D34 | Déclaration d'accessibilité (23 nov., revue F10) | La rubrique « Contenus non accessibles » de `/accessibilite` (fr et en) liste tous les défauts connus non corrigés à la publication (au minimum le CV PDF, D33), au lieu de « Aucun défaut recensé » ; elle est tenue à jour à chaque correction. |
| D35 | État pressé des puces de techno (23 nov., RA-7 de la revue F10) | Une puce sélectionnée (`aria-pressed="true"`) porte une coche ✓ devant son nom, décorative (`aria-hidden`), dans tous les thèmes : l'état ne repose plus sur la seule couleur (WCAG 1.4.1). Écart voulu au handoff. |
| D36 | Code mort des préférences (23 nov., RC-3 de la revue F10) | `resetPreferences`, son bloc de test et les réexports de `usePreferencesSync.ts` qui ne servent qu'à ce test sont supprimés, comme tests rendus obsolètes (D23, `Justification-test: RC-3`). Un futur bouton « Réinitialiser » réécrira la fonction avec ses tests. |
| D37 | Imports du domaine dans les composants (23 nov., RC-4 de la revue F10) | Un composant peut importer les fonctions pures de `app/domain/` (testées et mutées à 100 %) ; il n'importe rien de `app/data/`, sauf `components/home/HomePage.vue` (`mapCv`, avec `useCv`). La logique propre au composant reste couverte à 100 % par ses tests de composant, hors mutation. Règle verrouillée par `app/architecture-components.spec.ts` (projet Vitest `nuxt`). |
| D38 | Langue du mot « placeholder » (23 nov., revue F10) | Le texte provisoire de D28 reste sans `lang="en"` sur la page française (écart WCAG 3.1.2 accepté) : il n'apparaît que si la section IA est vide, ce qui n'est pas le cas en production ; à revoir avec le texte définitif. |
| D39 | Fermeture du panneau superposé (23 nov., RA-5 de la revue F10) | `Popover` se ferme quand le focus quitte sa racine (sans reprendre le focus), pour que le focus ne passe jamais sous le panneau (WCAG 2.4.11) ; Échap reste actif. Le test « non modal : reste ouvert quand le focus sort » (`Popover.spec.ts`) est rendu obsolète par cette décision et mis à jour sous D23 (`Justification-test: RA-5`). |
| D40 | Politique CSP du test (23 nov., RC-8 et RS-5 de la revue F10) | En F11 : `apps/web/test/csp.e2e.ts` importe la politique de `scripts/deploy/csp-hashes.mjs` au lieu d'en garder une copie (modification d'un test existant décidée par Julien, `Justification-test: RC-8`), après le brief back qui exporte la fonction et resserre `img-src` à `'self'` (RS-5). |
| D41 | Profil lisible dans la mosaïque (25 nov., retours d'installation, lot F12) | Le Profil n'est plus réduit d'un facteur S dans la mosaïque (écart voulu à SPEC § 4.1) : il garde la taille de texte normale et défile comme les autres tuiles quand son contenu dépasse. Les tailles de texte du Profil (encart « En ce moment / Ce que je recherche » compris) s'alignent sur celles de la section IA, référence choisie par Julien, pour que toutes les sections aient des ordres de grandeur comparables. Les tests qui vérifiaient la réduction S sont rendus obsolètes par cette décision (D23, `Justification-test: F12-XP`, commit qui retire la réduction avec D42). |
| D42 | Tuiles repliées quand une tuile est agrandie (25 nov., lot F12) | Bureau : quand une tuile est agrandie, les tuiles secondaires autres qu'`experience.log` (`recommandations.md`, `ia.md`, ou le Profil) se replient en bas de la colonne et ne montrent que leur barre de titre (nom du fichier et bouton « agrandir ») ; `experience.log` prend la hauteur libérée et sa liste défile. Quand c'est `experience.log` qui est agrandie (précision du 25 nov., revue de la PR 20), le Profil prend sa place en haut de la colonne latérale, sur toute la hauteur libérée, et défile ; `recommandations.md` et `ia.md` se replient en dessous du Profil. Même quand la zone est assez haute (3440 × 1440 notamment), aucune tuile ne s'empile sous la tuile agrandie : Profil et Statut se replient dans la colonne comme les autres (L110-02, D65, qui remplace le choix de Julien du 25 nov.). Écart voulu au handoff (SPEC § 3 et 4). Mobile inchangé (une seule section à la fois). Tests rendus obsolètes : D23, `Justification-test: F12-XP`. Remplacée par D68 (14 déc. 2026) : plus aucune tuile repliée, les autres tuiles sont des aperçus. |
| D43 | Contrôles de l'en-tête (25 nov., lot F12) | Ordre : sélecteur de langue à gauche, puis panneau d'accessibilité et interrupteur de thème côte à côte, dans toutes les barres (bureau, mobile, pages annexes). Dans « FR \| EN », les deux libellés ont la même largeur (le séparateur ne bouge plus au changement de langue) et la langue courante prend la couleur d'accent (contraste ≥ 4,5:1 dans les quatre palettes). Écart voulu au handoff. Tests rendus obsolètes : D23, `Justification-test: F12-ENTETE`. |
| D44 | Menu du CV (25 nov., lot F12, décision de Julien) | Le bouton « CV PDF » devient un menu déroulant qui propose toujours les deux versions : « Version française » et « Version anglaise » sur la page française, « French version » et « English version » sur la page anglaise. Chaque entrée mène au PDF de sa langue (`public/cv/cv-<langue>.pdf`, `hreflang`). Tant qu'un CV manque (liste relevée au build, `runtimeConfig.public.cvFiles`), son entrée reste affichée mais inactive (`aria-disabled`), avec la mention « (bientôt) » / « (coming soon) » ; elle redevient un lien dès que le fichier est ajouté. Remplace la mention de repli « (in French) » de D22 sur le bouton (et donc le débordement de la barre à 1024 px en anglais). Menu accessible au clavier (WCAG 2.2 AA : bouton `aria-expanded`, Échap, focus visible, cibles D17), aucun texte en dur. Tests rendus obsolètes : D23, `Justification-test: F12-CV`. |
| D45 | Tailles de texte d'Expérience (25 nov., lot F12) | Comme le Profil (D41), la section Expérience prend les tailles de la section IA, référence choisie par Julien : texte courant des cartes (`CardIntro`, `ExperienceCard`) en `--font-size-lead` sous 1024 px et `--font-size-body-mobile` au-delà ; petits textes (filtres, technos, tiroir, easter egg) en `--font-size-small` au lieu de `--font-size-meta` ; titre des cartes sur un token de taille au lieu de `1.25rem` écrit en dur. Tests rendus obsolètes : D23, `Justification-test: F12-XPTEXTE`. |
| D46 | Captures de référence du handoff (25 nov., lot F12) | Les captures du dossier `reference` du handoff v6 restent la copie du handoff, non régénérées. Elles ne correspondent plus au site pour les écarts voulus D41 à D45 (en-tête, Profil non réduit, tuiles repliées, menu du CV, tailles d'Expérience) : ces décisions font foi sur les captures. Aucun test ne les compare aujourd'hui ; une future régression visuelle prendra pour référence le site généré, pas ces captures. |
| D47 | Déclaration d'accessibilité et CV anglais (25 nov., lot F12) | La phrase de la déclaration sur le CV PDF (« rédigé en français, y compris depuis la version anglaise du site ») dépend des CV présents au build (`runtimeConfig.public.cvFiles`) : elle n'est affichée que tant que le CV anglais manque ; dès que `cv-en.pdf` est déposé, elle dit que le CV existe en français et en anglais. Le reste du constat (PDF non balisé, D33) est inchangé. Tests rendus obsolètes : D23, `Justification-test: F12-DECLA`. |
| D48 | Panne du serveur (26 nov., lot 35, décision de Julien) | **Page** : la page d'erreur serveur du lot 30 (`/50x.html`, `/en/50x.html`) est refondue en place, et non doublée : elle devient la page « panne du serveur » (« server outage »), au design du site, en fr et en, avec un message clair et rassurant, sans code ni détail technique (une même page pour 500, 502, 503 et 504), une action « Réessayer » au format des boutons du site (lien qui recharge l'adresse servie, la page n'ayant pas d'application) et le retour à l'accueil ; même mécanisme (prérendu par `error.vue`, application retirée, CSP stricte, aucun appel à l'API). **Détection** : dans Caddy seulement, celui de la pile et celui de l'hôte (pile arrêtée), pour 500, 502, 503 et 504 ; aucune bascule dans le front, qui n'appelle jamais l'API pendant la visite (lot 33). **`/api/*`** : quand Caddy produit l'erreur (amont injoignable, délai dépassé, pile arrêtée vue de l'hôte), réponse `application/problem+json` minimale et stable (RFC 9457 : `type` `about:blank`, `title` = libellé HTTP du statut, `status`, `detail` générique), statut d'origine gardé (502, 503 ou 504…), `Cache-Control: no-store`, `Retry-After: 30`, jamais la page HTML ; une erreur produite par l'API elle-même (déjà en problem+json) passe inchangée. Même comportement depuis le Caddy de la pile et depuis celui de l'hôte. Contrat OpenAPI inchangé (réponses du proxy, pas de l'API). Tests rendus obsolètes : D23, `Justification-test: L35-TESTS`. |
| D49 | Mosaïque avant le montage (26 nov., lot F11, F11-02) | Sur le bureau (≥ 1024 px), la page générée dessine déjà la mosaïque de la vue d'ensemble (tuiles avec leur barre de titre, colonnes et hauteurs de `computeLayout`) par CSS et requêtes média, au lieu d'une grille simple de 2 colonnes : le montage ne fait plus que poser les positions calculées, sans saut visible. Sans JavaScript, chaque tuile défile seule et les boutons « agrandir » restent sans effet. |
| D50 | Mesures du JS en CI (26 nov., lot F11, F11-06) | La CI échoue si un script du site généré (`_nuxt/*.js`) contient les schémas Zod ou les fixtures, et si le JS chargé par la page d'accueil (gzip) dépasse le budget : valeur mesurée à la fin du lot F11 plus 10 %. Les mesures (poids total, JS par page) sont affichées dans le résumé du job. |
| D51 | Suites de F11-02 à F11-04 (26 nov., lot F11) | (1) La description SEO de la page « travaux en cours » garde le nom écrit en dur (`workInProgress.description`) : exception à RC-5, pour que la charge utile de cette page reste limitée à l'adresse LinkedIn (lot 31). (2) En passant au module commun `test/support/e2e.ts` (F11-03), les parcours `pages`, `work-in-progress` et `hydration-shift` prennent la vérification axe la plus stricte (`expectAxeClean` : animations terminées, contraste mesuré) ; modification de tests existants, `Justification-test: RC-7`. (3) L'écart de 2,2 px au plus du bas du Profil au montage en 3 colonnes (arrondi de `computeLayout`) est accepté. (4) Polices : le préchargement est sans effet sur le CLS (Space Grotesk l'était déjà depuis F1-02 ; mesure dans `docs/comptes-rendus/lot-F11-lead.md`). À la place, polices de repli `local()` ajustées aux dimensions de Space Grotesk et de JetBrains Mono (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`), rendu final inchangé (choix de Julien du 26 nov.), appliquées au bureau seulement (≥ 1024 px, requête média) : elles y font tomber le CLS (1280 px : 0,055 → 0,006), mais l'augmentent sur mobile (390 px : 0,023 → 0,038, accroche du Profil sur deux lignes dans le repli), où la pile du handoff reste. |
| D20 | Prénom dans le contenu et les fixtures | Normal : c'est le CV de Julien ; seuls e-mail, téléphone et données de contact restent interdits dans le dépôt. |
| D18 | Nom accessible des fenêtres | Nom explicite (« Me contacter »…), le nom de fichier (`contact.sh`) reste le titre visible (F3). |

### Décisions du 9 décembre 2026 (handoff v7, lot 95)

Maquettes validées par Julien le 1er déc. 2026 (page « Validé — à développer ») et corrections de la
review du 9 déc. 2026 (page « Corrections review V6 »), que Julien a demandé de lancer telles
qu'écrites le 9 déc. Paragraphes cités : `apps/web/design/handoff-v7/SPEC.md`.

| # | Sujet | Décision |
|---|---|---|
| D52 | Handoff v7 (9 déc., lot 95) | Le handoff v7 est versé dans `apps/web/design/handoff-v7/` (spec, tokens, composants, décisions ouvertes, 25 planches `.dc.html` sans capture PNG). Sa `SPEC.md` fait foi pour ce qu'elle décrit ; le handoff v6 reste la référence du reste. Les planches `C-*` (9 déc.) priment sur les `V-*` (1er déc.). Règle provisoire, en attendant la réponse de Julien (point ouvert 11 du handoff v7 : « Les décisions D9 à D51 priment-elles sur les planches validées le 1er déc. ? ») : D9 à D51 sont appliquées de préférence aux planches (D41 : Profil non réduit ; D42 : tuiles repliées, point ouvert 6, remplacée par D68 le 14 déc.). Exception : D60 remplace D29 pour le texte de l'en-tête mobile. |
| D53 | Cinq sections (9 déc., validé le 1er déc.) | Menu et ordre des sections : **Profil · Statut · XP · IA · Recos**, pour le menu du haut, les onglets du bas, le glissement entre onglets et l'ordre de lecture. Statut prend la cinquième entrée de navigation que le handoff v6 réservait (SPEC v7 § 2.1). |
| D54 | Couleurs de section (9 déc., validé le 1er déc.) | Statut (ex-« Maintenant », fichier `statut.md`) en rose (`#FF8CC6` en sombre), IA en mandarine (`#FFA552` en sombre) : barre de titre, ombre, préfixe et accents de leur tuile et de leur page. L'entrée active du menu prend la couleur de sa section (rose, mandarine, accent vert pour Profil, XP et Recos), en haut comme en bas (SPEC v7 § 1.2, § 2.2, § 9.2). |
| D55 | Mosaïque v7 (9 déc., validé le 1er déc.) | Bureau : Statut sous le Profil dans la colonne gauche (hauteurs plafonnées, au moins 170 px au Statut), IA en haut à droite (au moins 240 px laissés à Recos), XP au centre ; au petit portable, Profil et Statut à gauche, XP en haut à droite, IA et Recos dessous. La page IA s'ouvre en agrandissant le bloc IA (bouton « Explorer ma méthode IA » ou barre de titre), sur toute la hauteur comme XP. La paire Profil et Statut empilée à l'agrandissement est retirée par D65 (L110-02). La mosaïque plafonne à 1440 px de large (SPEC v7 § 3.3 à 3.5, § 4, § 6). |
| D56 | Mobile et tablette v7 (9 déc., validé le 1er déc.) | Un onglet par section, cinq onglets dont Statut. Le Profil n'a plus l'encadré « en ce moment » / « ce que je recherche », à aucune taille : son contenu passe dans Statut. Les onglets Statut et IA montrent leur titre (SPEC v7 § 3.1, § 3.2, § 5.2, § 7). |
| D57 | Teintes du thème clair (9 déc., correction 1) | En clair, chaque couleur garde la teinte OKLCH du sombre, seule la luminosité baisse : Statut `#B21677`, IA `#8F4F00` (≥ 4,65:1 partout), accent `#215D4B`, néon `#295B43`, violet `#6342AE`, bleu LinkedIn `#0D5DA6`, ombres et contraste renforcé recalculés (`design-tokens.json` v7, SPEC v7 § 9.2). Le contrôle des quatre palettes (règle du dépôt) s'applique aux nouvelles valeurs. |
| D58 | Tuile Statut courte (9 déc., correction 2) | En mosaïque, la tuile Statut ne montre que la pastille de disponibilité et une ligne « format · lieu », sans rien de coupé ; le détail reste dans le bloc agrandi et l'onglet (SPEC v7 § 5.1). Source de la ligne courte : point ouvert 3 du handoff v7. |
| D59 | Flèche « faire défiler » (9 déc., correction 3) | La flèche est posée dans une bande dégradée de 84 px (opaque à partir de 42 %) : plus aucun mot caché sous elle (SPEC v7 § 11). |
| D60 | En-tête mobile (9 déc., correction 4) | Le préfixe `julien-lachaux/` est retiré : l'en-tête mobile affiche `>_ <fichier>` seul. Remplace, pour le texte affiché, le `julien-lachaux/<fichier>` cité par D29 ; l'ellipse de D29 reste la règle si le nom déborde (SPEC v7 § 3.1). |
| D61 | « À relire » et conformité (9 déc., correction 5) | La pastille « proposition du … · à relire » de la page IA est retirée. Le panneau d'accessibilité affiche « Conformité RGAA 4.1 : non conforme (site pas encore audité) » (SPEC v7 § 6.2, § 10.1). |
| D62 | Cible, étiquette, colonne latérale (9 déc., correction 6) | Le lien « Déclaration d'accessibilité » du panneau a une cible de 44 px ; l'étiquette `format` du Statut a le style de `lieu` ; dans la colonne latérale, XP masque sa zone de filtre et montre d'abord le dernier poste, IA masque son schéma (SPEC v7 § 5.2, § 10.1, § 13.6 ; schéma : remplacé par D63). |
| D63 | Schéma IA (11 déc., lot 109, carte Trello 141) | Le schéma animé de l'IA est visible en mosaïque (104 × 56 px, à droite de l'étiquette « méthode · outils / orchestration multi-agents »), dans le bloc agrandi et dans l'onglet IA sous 1024 px (à côté du titre). Le composant ne le masque plus en colonne latérale ; depuis D68, la tuile IA y est un aperçu et le schéma y est visible. En thème sombre seulement (contraste normal ou renforcé), il porte un néon : double halo court en `--ia`, fixe, gardé sous « réduire les animations » ; aucun filtre en clair (SPEC v7 § 6.1, § 13.6). Remplace D62 pour le schéma. |
| D64 | Pastilles néon (11 déc., lot 108, carte Trello « Pastilles néon animées ») | « disponible » (Statut) et le bouton « Explorer ma méthode IA » reprennent le néon de « senior », chacun dans sa couleur. Sombre : contour 1,5 px, fond teinté, halo (rose `0 0 14px` à 50 % + `inset 0 0 8px` à 18 % ; mandarine serré `0 0 4px` à 35 % + `inset 0 0 4px` à 10 %), sans `text-shadow` (texte flou), « senior » garde le sien. Clair : pastille pleine, texte blanc, ombre `2px 2px 0 #14262B`, point de « disponible » blanc. Les trois portent une lueur tournante : arc autour du contour (`::before`, `conic-gradient` tourné par `@property --glow-a`, masqué sur la bordure) et halo flou qui le suit hors de la pastille (`::after`, jamais sous le texte) ; tours 4 s, 4,6 s (−1,5 s), 4,2 s (−3 s) ; halos 0,5/0,3 (sombre/clair), ×0,35 et ×0,25 ; point clair #D9FFF0, #FFE3F1, #FFC891 en sombre, blanc en clair. Durées et décalages dans `tokens.css` (`--dur-glow-*`, `--delay-glow-*`), couleurs dans `control-tokens.css` (`tokens.css` reste le handoff à l'identique) ; arrêtées par « Réduire les animations » et `prefers-reduced-motion` ; sans `@property`, arc fixe. Contraste du texte ≥ 4,65:1 dans les quatre palettes. |
| D65 | Statut agrandi à la hauteur de son contenu (11 déc., lot 110, carte Trello « Tuiles agrandies ») | Agrandi, le Statut prend la hauteur de son contenu rendu en CSS (`height: auto`, classe `tile-grid__tile--fit` décidée par `contentSized` de `domain/layout.ts`), plafonnée à la hauteur disponible (`max-height: calc(100% - 24px)`) ; au-delà seulement, son corps défile. Plus de hauteur mesurée au pixel près (barre de défilement à tort avec les vraies polices). La hauteur calculée reste dans l'attribut `style` : départ et arrivée de l'animation, la hauteur s'anime jusqu'à `auto` par `interpolate-size` (SPEC v7 § 4.4). Plus d'empilement (L110-02) : Profil agrandi, le Statut reste dans la colonne latérale avec XP, IA et Recos, en aperçu (D68) ; Statut agrandi, de même pour le Profil ; sans colonne latérale, l'autre est poussée. Le placement `stacked` n'existe plus. |
| D66 | Aperçus de la colonne latérale (11 déc., lot 111, carte Trello « Colonne latérale ») | Quand une tuile est agrandie, la tuile ouverte de la colonne latérale (`experience.log`, ou le Profil quand XP est agrandie ; toutes les tuiles de la colonne depuis D68) est un aperçu rogné : son corps et la liste d'XP ne défilent plus et n'ont pas de barre (`overflow: hidden`, `scrollbar-width: none` sur `.tile-grid__tile--side`), le fondu du bas marque la coupe ; son bouton l'agrandit comme ailleurs. Remplace « sa liste défile » de D42 ; rien ne change en mosaïque ni pour la tuile agrandie. Étendu par D68 à toutes les tuiles de la colonne, Statut latéral centré compris. |
| D67 | Métadonnées des CV PDF (14 déc., décision de Julien) | `clean-cv-pdf.sh` ne retire plus que les métadonnées de localisation (champs GPS, ville, région, pays et lieu du flux XMP) ; titre, langue, auteur, dates et balisage sont gardés : un CV porte le nom de son auteur, et le titre affiché et la langue déclarée font l'accessibilité du PDF. Vérifié par `app/cv-pdf.spec.ts` (aucune localisation, `/Title`, `/Lang`, `/StructTreeRoot`, `/MarkInfo`, `/DisplayDocTitle`). Remplace la règle « métadonnées nettoyées » de D22 et de SPEC § 11. Tests rendus obsolètes : D23, `Justification-test: CV-META`. |
| D69 | Cache Turborepo commun aux worktrees, pre-commit réduit (14 déc., lot 117, cartes Trello 161 et 162) | Le cache local de Turborepo est commun à tous les worktrees d'une machine : `TURBO_CACHE_DIR`, chemin absolu en clair (jamais `~` ni lien symbolique ; poste : `/home/<utilisateur>/.cache/turbo/siteperso`, droits 700), posée par le lanceur (onglet herdr, terminal de Julien, `spillway-env`) et non par le dépôt ; elle l'emporte sur `cacheDir` de `turbo.json` (vérifié avec Turbo 2.11.14), qui reste le repli par worktree (CI, variable absente). Un worktree neuf rejoue les tâches déjà faites ailleurs sur le même contenu (« cache hit, replaying logs ») : résultat juste, l'empreinte couvrant entrées, dépendances et environnement déclaré ; chemins, durées et heures du journal rejoué peuvent venir d'un autre worktree. `test:coverage`, `test:e2e` et `test:mutation` restent sans cache. Risque accepté : un artefact déposé par un autre worktree (ou tout processus du même compte) est rejoué sans contrôle ; filet : la CI, sans cache partagé. Le pre-commit ne lance plus typecheck et tests que des paquets touchés par les fichiers indexés et de leurs dépendants (`.husky/affected-checks.mjs`) ; la suite unitaire complète passe au pre-push. Procédure : skill `worktree`, `docs/agents-herdr.md`. Remplace D13. |
| D70 | Réglages et délais des parcours Playwright (14 déc., lot 116, décisions de Julien) | Quatre variables, lues dans l'environnement puis dans le `.env` racine, entiers positifs validés (valeur invalide = arrêt), défauts uniques dans `apps/web/test/support/e2e-limits.ts` (celui des workers dans `playwright.config.ts`) ; la CI pose ses propres valeurs dans ses workflows. `TEST_MAX_WORKERS` (entier ou pourcentage) : sans valeur, CI comprise, max(1, floor((cœurs logiques − 2) / 2)) (`os.availableParallelism()`), deux cœurs laissés au lanceur, à `sirv` et au service des navigateurs (`--workers` l'emporte) ; en CI, un worker sur l'exécuteur à 4 cœurs, d'où le délai du job `front-parcours` porté de 20 à 35 min (L116-10), provisoire, à revalider par Julien. `TEST_MAX_TEST_TIMEOUT` : délai d'un test, défaut 60 000 ms (`--timeout` l'emporte) ; seul ce délai change, connexion au service des navigateurs et démarrage de `sirv` restent à 30 s. `TEST_MAX_FAILURES` : arrêt après N échecs (`maxFailures`), défaut 3 (développement, local, VPS), 1 en CI (`ci.yml`). `TEST_MAX_TIMEOUT_RETRIES` : relances après dépassement de délai, défaut 5 (60 s, puis jusqu'à 210 s par test). `test:e2e` passe par `test/support/e2e-run.mjs` : si tous les échecs sont des délais dépassés, il journalise (`apps/web/e2e-runs.log` : délai essayé, tests, durée, charge), sort avec le code 75 et propose la relance des seuls tests en échec (ou de toute la sélection si des tests n'ont pas tourné) avec 30 s de plus (`TEST_TIMEOUT_RETRY` compte les relances) ; l'agent s'arrête et demande à Julien avant de relancer (AGENTS.md). Au-delà du plafond : code 1, plus de relance, ce n'est plus la charge. Pas de code 75 quand le rapport porte une erreur globale (hors d'un test : configuration, serveur e2e) : ce n'est pas un délai dépassé. Exception à la règle des délais d'AGENTS.md, pour la seule cause « délai dépassé » : le délai configuré reste la référence, une réussite obtenue seulement avec un délai allongé se signale au compte rendu du lot. Motif : sous la charge d'une machine partagée, les parcours lourds (axe à plusieurs positions de défilement) dépassaient 30 s sans défaut du site. Tests : `app/playwright-timeout.spec.ts`, `app/playwright-max-failures.spec.ts`, `app/e2e-run.spec.ts`. |
| D71 | Mutation en CI (14 déc., décision de Julien, lot 118, carte Trello 165) | Sur une PR vers `develop`, la mutation ne tourne que pour les paquets concernés par le diff (liste d'exclusion dans `ci.yml`, job `changements`). Toute PR dont la base n'est pas `main` ignore les mutants statiques (`--ignoreStatic`) ; la PR vers `main` garde son run complet, statiques compris. Chaque nuit (cron 2 h 07 UTC : 3 h 07 à Paris l'hiver, 4 h 07 l'été), un run planifié sur `develop` lance la mutation seule, statiques compris, et enregistre les incréments que les PR restaurent. Il compare `develop` au dernier run planifié réussi (`gh api`, `actions: read` sur ce seul job) : seuls les paquets concernés par le diff tournent (aucun commit, rien ne tourne), en incrémental ; tout est rejoué (`--force`) si les dépendances ont changé (`pnpm-lock.yaml`, `package.json` racine, `.nvmrc`, `ci.yml`, configurations Stryker et Vitest des paquets mutés) ou si ce diff est impossible à établir. Pas de fréquence fixe de `--force` ; `workflow_dispatch` a une entrée « force ». Aucun déclenchement sur push vers `develop` (L22-01). Seuils `thresholds.break` inchangés : sur une PR, ils portent sur les mutants non ignorés (le score fusionné de l'API écarte le statut `Ignored`) ; l'incrément passe d'un mode à l'autre. Décision de Julien du 14 déc. : sur ces PR, le score de l'API se calcule hors statiques, mutants purs et mixtes écartés (`MUTATION_IGNORE_STATIC`), car Stryker rejoue un mixte sans recharger le module et sa partie statique survit à tort ; la nuit et la PR vers `main` gardent le score complet. Limite acceptée comme un retard de détection, rattrapé par les runs forcés et par la PR vers `main` (run complet) : l'incrémental ne voit pas qu'un test a changé pour un mutant statique ; pas de run forcé quand un test change (décision de Julien du 14 déc. : seul le test modifié compte, ce que fait déjà l'incrémental pour les autres mutants). Ordre des tests (tueurs de mutants statiques en premier) : abandonné (tueurs dispersés, gain non mesuré). Abandonnés : PostgreSQL gardé ouvert et transaction par test, deux configurations Stryker. |

### Décision du 14 décembre 2026 (lot 115)

| # | Sujet | Décision |
| --- | --- | --- |
| D68 | Aperçus latéraux (14 déc., lot 115, décision de Julien après son test de develop, carte Trello « Colonne latérale : toutes les tuiles en aperçu, plus de tuiles repliées ») | « Quand on focus sur une tuile, je préfère que les autres aient toutes leur version prévisualisation et pas qu'elles soient repliées », comme la dernière maquette (canvas « Site perso V3 — Mosaïque », page « Pastilles animées », planche Desktop 1280). Bureau, colonne latérale présente (au moins 340 px) : les quatre autres tuiles y sont des aperçus, dans l'ordre des sections (Profil, Statut, XP, IA, Recos, moins la tuile agrandie), de même hauteur `(zone − 12 × 5) / 4`, gouttières de 12 px, bornes arrondies au pixel (la colonne finit sur la marge basse ; `domain/layout.ts`). Chaque aperçu est rogné sans défilement ni barre (D66), son corps n'est ni inerte ni arrêt de tabulation : son contenu reste lu et atteignable, son bouton l'agrandit. Statut latéral centré verticalement (`justify-content: safe center` : un contenu trop haut garde son haut visible) ; XP latérale sans zone de filtre (SPEC v7 § 13.6) ; IA latérale avec étiquette, schéma (D63) et bouton, sans accroche ni phrase ; Profil à l'échelle 1 (D41). Pas de hauteur minimale (comme la maquette) : sur une zone basse, le contenu d'un aperçu est rogné dans son corps, rien ne déborde de sa tuile ni ne passe sur une barre de titre. Animation inchangée (position et taille ensemble). Sans colonne latérale, les autres tuiles sont poussées (inchangé). Remplace D42 et le repli de D63 et D65 ; clôt le point ouvert 6 du handoff v7. Tests rendus faux : triage du 14 déc., `Justification-test: L115-01`. |

### Décisions du 14 décembre 2026 (handoff v8, lot 130)

Décisions de Julien du 14 déc. 2026, sur la page « Bilingue — sélecteur de langue » du canvas
(4 planches versées dans `apps/web/design/handoff-v8/design/reference/`), consignées par le lot 130
(carte Trello « [Front] Handoff V8 : verser les maquettes du 14 déc. et consigner les décisions »,
https://trello.com/c/EVrovOd6). Paragraphes cités : `apps/web/design/handoff-v8/SPEC.md`, delta
de la spec v7, qui reste la référence du reste. Écarts relevés, non tranchés :
`handoff-v8/DECISIONS-OUVERTES.md`. Les lignes plus anciennes ne sont pas réécrites : la décision
la plus récente l'emporte là où elles se contredisent. D70 est réservée au lot 116.

| # | Sujet | Décision |
|---|---|---|
| D72 | Statut fusionné dans Profil (14 déc., décision de Julien) | Statut n'est plus une section : plus de tuile, d'onglet mobile ni d'entrée de menu, à aucune taille. Le Profil porte la pastille de disponibilité en tête et un encadré Statut rose (« ce que je cherche », « en ce moment »), en mosaïque comme agrandi et sur mobile ; sa barre de titre reste violette. **Révise** la décision du 30 nov. 2026 (Statut section à part avec onglet mobile) et ce qu'en portent D53, D55, D56, D58 et D65 (`handoff-v8/SPEC.md#V8-1`). Carte de mise en œuvre : à créer. |
| D73 | Navigation identique partout (14 déc., décision de Julien) | Ordre unique Profil · XP · Projets · IA · Recos : cinq onglets mobiles (et tablette) dans cet ordre ; menu du bureau Mosaïque (vue d'ensemble), Profil, XP, Projets, IA, Recos ; glissement et ordre de lecture identiques. **Révise** l'ordre de D53 (`handoff-v8/SPEC.md#V8-2`). Carte de mise en œuvre : à créer. |
| D74 | Section Projets (14 déc., décision de Julien) | Nouvelle section `projets.md` : en mosaïque, tuile sous Expérience (colonne centrale, au plus 45 % de la hauteur) qui montre les projets en cours ; agrandie ou en onglet, deux groupes « en cours » et « terminés » avec leur effectif, part de l'IA par projet (« agents IA », « écrit à la main »), pastilles de technologie non cliquables. Complète la mosaïque de D55 (`handoff-v8/SPEC.md#V8-3`). Carte de mise en œuvre : à créer. |
| D75 | Titre « Ingénieur en IA » (14 déc., décision de Julien) | Le titre du Profil devient « Ingénieur en IA » (« AI Engineer ») avec la pastille « senior », sous-titre « Spécialité systèmes agentiques · Numérique d'intérêt général » (« Agentic systems specialist · Public-interest tech ») (`handoff-v8/SPEC.md#V8-4`). Carte de mise en œuvre : à créer. |
| D76 | Aperçus limités et centrés (14 déc., décision de Julien) | Dans la colonne latérale, chaque tuile montre un aperçu limité, centré, propre à sa section (contenu : carte Trello https://trello.com/c/2Fu6hFEo) ; l'aperçu XP n'a aucune interaction. **Précise** D68 (lot 115 : toutes les tuiles latérales en aperçu), sans la révoquer (`handoff-v8/SPEC.md#V8-5`). Lot 136 : aperçus Profil, XP, IA et Recos (`components/<section>/*Preview.vue`), remis par la page à la mosaïque (slots `<section>-preview` d'`AppShell` et `TileGrid`, bloc `data-preview` à la place du corps, contenu de la tuile monté mais masqué) ; postes récents, nombre d'expériences et citation tirés des données (`domain/previews.ts`, citation désignée par `data/recommendation-preview.ts`) ; texte agrandi ou espacé : aligné en haut et défilant ; bandeau mobile ton sur ton (V8-6, `MobileHeader`, `--dur-header-tone`). Reste : aperçu Projets (lot 138) ; titre « Ingénieur en IA », sous-titre et accroche IA v8, servis par les données (lots 133 et 135) ; Statut, aperçu rogné jusqu'au lot 133 ; à 1280 × 844, les aperçus aux tailles des planches (126 à 200 px) dépassent le corps latéral (111 px) et défilent sans focalisable au texte agrandi (`scrollable-region-focusable`) : points soumis à Julien. |
| D77 | Bandeau mobile ton sur ton (14 déc., décision de Julien) | L'en-tête mobile prend la couleur de la section ouverte : violet pour Profil, XP, Projets et Recos (valeurs des barres de titre `--file-*`), mandarine pour IA ; fondu de 0,2 s au changement de section, coupé par la réduction des animations. Le texte reste celui de D60 (`handoff-v8/SPEC.md#V8-6`). Carte de mise en œuvre : à créer. |
| D78 | Pastilles animées sur mobile (14 déc., décision de Julien) | Les animations de « disponible · immédiatement » et de « senior » (pulsation, lueur tournante de D64) s'appliquent aussi sur mobile et tablette ; arrêtées par « Réduire les animations » et `prefers-reduced-motion`. Étend D64 (`handoff-v8/SPEC.md#V8-7`). Carte de mise en œuvre : à créer. |
| D79 | Section IA réécrite (14 déc., décision de Julien) | La page IA devient une accroche, six parties (01 où j'en suis, 02 ma méthode, 03 deux boucles, 04 mon équipe d'agents, 05 construits avec cette méthode, 06 chez Nopillo) et l'appel final, sans sommaire. **Révise** le découpage en sept parties de la spec v7 (§ 6.2) et du contenu servi (BF-19 à BF-21) (`handoff-v8/SPEC.md#V8-8`). Carte de mise en œuvre : à créer. |
| D80 | Recommandations traduites (14 déc., décision de Julien) | Sur la page anglaise, les recommandations sont traduites par défaut, avec un bouton « Translation / Version originale » qui affiche le texte français. **Révise** la règle « les citations ne sont pas traduites » (`docs/04-front-donnees.md`, Recommandations ; brief back-001) (`handoff-v8/SPEC.md#V8-9`). Carte de mise en œuvre : à créer. |
| D81 | Sélecteur FR / EN (14 déc., décision de Julien) | Changer de langue garde la section ouverte, les filtres d'Expérience et le thème. La forme du bouton (D43) et le moyen de garder l'état entre `/` et `/en` sont des points ouverts du handoff v8 (7 et 8) (`handoff-v8/SPEC.md#V8-10`). Carte de mise en œuvre : à créer. |
| D82 | CV PDF renommés à son nom (15 déc. 2026, décision de Julien du 14 déc., carte 160 ; **provisoire, à revalider par Julien**) | Les PDF téléchargés portent son nom : `CV-Julien-Lachaux-FR.pdf` et `CV-Julien-Lachaux-EN.pdf` dans `apps/web/public/cv/` (adresses renommées, contenu inchangé). Le nom du titulaire n'est jamais écrit dans le code du front : les fixtures ne le contiennent jamais (`cvPath = /cv/cv-<langue>.pdf`). Le fichier d'une langue est celui de `cvFiles` (contenu réel de `public/cv/`) dont le nom finit par `-<langue>.pdf`, casse ignorée (`resolveCvFile`, `app/domain/cv-link.ts`), fonction unique du menu, de `hasEnglishCv` et des redirections ; sans fichier, l'entrée est inactive et son adresse de repli se déduit de `cvPath` (même dossier, même radical). L'API sert le vrai chemin (seed), et un test vérifie que le seed pointe vers un fichier présent. Les anciennes adresses `/cv/cv-fr.pdf` et `/cv/cv-en.pdf` répondent 301 vers les nouvelles : `routeRules` du front (`legacyCvRedirects`, cibles relevées dans `public/cv/`), doublées par les Caddyfile. Le seed `0001_profile.sql` met `cv_path` à jour (upsert rejoué à chaque déploiement : pas de migration 0024). Exception D22 : mise à jour par l'orchestrateur. |

### Décisions provisoires (à revalider par Julien)

| # | Sujet | Décision |
|---|---|---|
| P136-1 | Aperçu latéral qui défile : région atteignable au clavier (15 déc., lot 136, décision provisoire de l'orchestrateur, **à revalider par Julien**) | Au texte agrandi (115 et 130 %) ou espacé, les aperçus de D76 s'alignent en haut et défilent (WCAG 1.4.4, 1.4.10, 1.4.12) ; sans élément focalisable, ils déclenchent la règle axe `scrollable-region-focusable` (WCAG 2.1.1). Un aperçu **qui défile** devient donc une région atteignable au clavier : `tabindex="0"`, `role="region"`, nom accessible tiré du titre de la tuile, posés seulement quand il défile (réglage `overflow-y: auto` et contenu plus haut que sa boîte, mesurés par `TileGrid`) ; sinon, aucun arrêt de tabulation. L'aperçu ne contient toujours aucun lien ni bouton : l'aperçu XP reste « sans interaction » au sens de D76 (aucun contrôle). À la hauteur de 1280 × 844, où les aperçus sont plus hauts que la tuile, la coupe de D68 est gardée. |

### Décision du 15 décembre 2026 (lot 132)

| # | Sujet | Décision |
|---|---|---|
| P122-1 | e2e du front : valeurs de contenu dérivées des données (15 déc., demande de Julien, validée par Julien le 15 déc. ; appliquée à l'API par le lot 122, au front par le lot 132) | Dans un parcours Playwright, une valeur attendue qui vient du contenu (textes, noms, nombres, listes du CV) est lue à la source qui alimente le site généré des parcours (fixtures `app/data/fixtures/cv.<langue>.ts`, données brutes, sans le mapping ni la logique de `domain/` qu'elles servent à tester), jamais recopiée ; un libellé d'interface se lit dans `i18n/locales/<langue>/*.json`. Assistant commun : `apps/web/test/support/content.ts`, exercé par `test/content-support.e2e.ts`. Restent écrits en dur : ce qui n'est pas du contenu (clés de stockage, palettes, tailles d'écran, règles CSP, structure dictée par une décision), les entrées d'un scénario (slugs d'URL, saisies) et un texte qui n'existe que dans un composant. Aucune assertion retirée ni affaiblie : seule change la provenance de la valeur attendue. Passage de `ai-*`, `neon-pills`, `shell`, `status-ai` et `v7-journeys` après les lots 133 et 135. |

### Décision du 15 décembre 2026 (préloader, lot 139)

Carte Trello « Préloader carrés » (décisions de Julien, dernière activité le 14 déc. 2026) ;
maquettes versées dans `apps/web/design/handoff-v8/preloader/` (provenance et empreintes dans
son `LISEZMOI.md`). D82 est prise par le lot 137.

| # | Sujet | Décision |
| --- | --- | --- |
| D83 | Préloader « sauts élastiques » (révision de la décision de Julien, carte Trello 184 du 19 déc. 2026) | À **chaque chargement** de page (pas seulement à la première visite), une surcouche anime des carrés « sauts élastiques » vers la mise en page affichée : un carré vert (style de la pastille « senior » : en sombre, fond opaque `#152C2D` ; en clair, aplat `#295B43` du jeton `--sen-bg`, rendu D83 d'origine ; bordure `--neon`, filet de même couleur) posé au centre fait **trois sauts** (appel, vol en parabole avec ressort amorti et étirement jusqu'à 38 %, écrasement à l'atterrissage 32 % amorti), forme **cercle au sol** (rayon S/2) puis **carré en l'air** (rayon 12 % de S) ; le 3e saut se prolonge en **envol sans atterrissage** vers chaque fenêtre (chute avec gravité vers le bas, courbe de Hermite vers le haut, petits arcs en sinus 18 % de la distance au plus 2,2 S, sens alterné), taille et rayon interpolés jusqu'au rectangle de la fenêtre ; en mobile, les formes sans fenêtre tournent (60°), rétrécissent et disparaissent en 0,55 s. **Filet de pâte en SVG** au décollage (fond et bordure, côtés seulement, s'affine au centre jusqu'à 2 px pendant 20 % du vol puis casse en 10 %). **Pastilles néon** « disponible · immédiatement » et « senior » : invisibles jusqu'à 3,85 s, puis s'allument en 1,3 s (opacité et `filter` seulement, « senior » 0,28 s après), restent dans le DOM et lisibles ; leur animation tournante habituelle reprend ensuite. **Carrés opaques** dans les deux thèmes, contraste renforcé compris. **Chorégraphie et durées** : repos 0,20 s, saut 1 (appel 0,12 s, vol 0,56 s, hauteur 2,4 S, atterrissage 0,30 s), saut 2 (appel 0,12 s, vol 0,62 s, hauteur 2,2 à 3 S, atterrissage 0,30 s), saut 3 + envol (appel 0,10 s, vol 0,48 s, hauteur 1,5 S, envol 0,72 s), décalage 30 ms entre carrés, fondu de 3,36 à 3,90 s, fermeture de secours à 4,9 s (< 5 s). La limite de 5 s vise la **surcouche** : « senior » finit de s'allumer vers 5,43 s, après elle, et les durées de la maquette sont gardées (décision de Julien du 22 déc. 2026). Texte du bas `$ npm run julien-lachaux --cv`, **identique en français et en anglais**, marqué `lang="en"`. **Variante selon la disposition affichée**, jamais selon une largeur écrite en dur : navigation en bas → variante mobile, sinon bureau ; cibles et nombre de carrés relevés dans le DOM (`getBoundingClientRect`, `app/domain/preloader.ts`). `transform`, `opacity`, `border-radius` et `border-width` seulement pour les formes (rayon et bordure divisés par l'échelle, qui les agrandirait sinon), jamais `left/top/width/height` ; aucune dépendance ajoutée. Script de tête séparé (`app/domain/preloader-script.ts`, après celui du thème D5, empreinte `PRELOADER_SCRIPT_SHA256` ajoutée à la CSP par `csp-hashes.mjs`) : il pose la classe `preloading` sur `<html>` avant le premier affichage, seulement si `data-motion="normal"` (rien sous `prefers-reduced-motion` ni « Réduire les animations », rien sans JavaScript, rien dans un navigateur piloté, `navigator.webdriver` : les parcours Playwright ne paient pas l'intro, `preloader.e2e.ts` la rétablit ; décision de Julien du 16 déc. 2026), et la retire au plus tard à 4,9 s, à toute touche (Échap compris) et à tout appui. Surcouche `aria-hidden`, rien de focalisable, le focus n'est jamais déplacé ; position fixe, aucun décalage de mise en page. Sous `prefers-reduced-motion` ou « Réduire les animations », ni surcouche ni animation des pastilles (visibles d'emblée). |
| D85 | Profil sans bouton « Lire mon parcours et ma stack », avec GitHub (décision de Julien du 17 déc. 2026) | **Écart voulu à la maquette v8** (SPEC V8-4) : en mosaïque, la tuile Profil n'a **aucun bouton** « Lire mon parcours et ma stack » (« Read my background and stack ») ; parcours et stack restent dans le bloc agrandi et l'onglet, la tuile s'ouvre par son en-tête comme les autres. Le lien **GitHub** du Profil est servi par la seed `0002_social_links` (`github`, compte GitHub du dépôt), à côté de LinkedIn ; le bouton n'est rendu que si les données servent ce lien. |

### Décision du 16 décembre 2026 (tailles de texte, lot 143)

| # | Sujet | Décision |
| --- | --- | --- |
| D84 | Tailles de texte identiques à la maquette v8 (décision de Julien du 16 déc. 2026, 20 h 09 : « On fait comme sur la maquette. Tout doit être identique à la maquette. ») | Chaque taille de texte est celle de la maquette v8, élément par élément, dans toutes les sections : planche `S-mobile-390` sous 1024 px, planche `S-fullhd-1920` dès 1024 px (`apps/web/design/handoff-v8/design/reference/`, valeurs calculées par `getComputedStyle` dans Chromium). Un élément absent des planches garde sa taille (titre du Profil entre 768 et 1023 px, par exemple). Alignement par des jetons en rem de `tokens.css` : un jeton du handoff garde sa valeur (fidélité vérifiée par `tokens.spec.ts`) et un écart prend un jeton nommé « hors design-tokens.json ». Là où elle contredit l'alignement du Profil (D41) ou de l'Expérience (D45) sur la section IA, la maquette l'emporte ; les tests qui portaient D41 ou D45 ont été modifiés sous autorisation (`Justification-test`, tickets L143-03 et L143-04). Les polices suivent aussi la maquette (décision de Julien du 17 déc. 2026). Tests : `app/components/text-sizes-l143.spec.ts` et `test/text-sizes-l143.e2e.ts`. |

### Décision du 19 décembre 2026 (section Projets, lot 150)

Carte Trello 155 « [Front] Section Projets : tuile, vue agrandie et onglet mobile » (décision de
Julien du 14 déc. 2026, mise en œuvre du `handoff-v8/SPEC.md#V8-3`) ; points ouverts du handoff
(`handoff-v8/DECISIONS-OUVERTES.md`, points 1 et 11) tranchés par ce lot.

| # | Sujet | Décision |
| --- | --- | --- |
| D86 | Section Projets : mosaïque 2 colonnes, compteurs calculés, contour des pastilles (19 déc., lot 150, carte 155 ; **le point 1 est à revalider par Julien**, taille non dessinée par les planches) | (1) Mosaïque 2 colonnes (1024 à 1199 px, non dessinée : `DECISIONS-OUVERTES.md` point 11) : la rangée IA + Recos prend 44 % de la hauteur utile (part du § 3.3 de la v7, **indépendante de Projets**, pour que la page générée et le montage restent d'accord sans saut : `test/hydration-shift.e2e.ts`) ; la colonne centrale (XP + Projets) prend les 56 % moins une gouttière et les empile : Projets à la hauteur de son contenu, plafonnée à 45 % de **cette colonne** (`PROJECTS_MAX_SHARE`, même principe qu'à 3 colonnes où la colonne centrale prend toute la hauteur utile), XP prend le reste. Ces parts sont exactes, non arrondies au pixel : les tuiles partagent leurs bords, sans trou ni recouvrement. (2) Les compteurs et phrases de la tuile en mosaïque sont **calculés depuis les données** (`DECISIONS-OUVERTES.md` point 1, « calculés ou rédigés, à décider ») : « Et {count} projet terminé : {names}. » / « Et {count} projets terminés : {names}. » avec les titres des projets terminés énumérés dans la langue de la page (`domain/projects.ts`, `joinNames`), « Voir les {count} projets », titres de groupe « en cours ({count}) » / « terminés ({count}) » ; aucune phrase rédigée en dur, les libellés d'interface viennent de `i18n/locales/<langue>/projects.json`. (3) Le contour des pastilles de technologie prend `--line-control` (≥ 3:1 dans les deux thèmes, `control-tokens.css`) : la carte 155 exige des contrastes dans les deux thèmes (« contour des pastilles foncé en thème clair, relevé du 14 déc. ») pour ces éléments **non interactifs** ; D12 s'étend donc aux éléments non interactifs qui portent une information de contenu, les séparateurs et cadres de tuiles gardant `--line`. L'étiquette « écrit à la main » de la part de l'IA garde le contour `--line` de la SPEC V8-3 (décoratif, le texte porte l'information). (4) La période d'un projet suit la forme courte des planches (« déc. 2026 – aujourd'hui », « nov. – déc. 2026 », « janv. 2017 », `formatProjectPeriod`) ; les mois restent ceux d'`Intl` en forme courte (la planche anglaise « May – June 2017 » est rédigée à la main ; le front reste systématique, comme les périodes d'expérience). Tests : `app/domain/projects.spec.ts`, `app/domain/format.spec.ts`, `app/data/map-cv-projects.spec.ts`, `app/components/projects/*.spec.ts`, `app/components/shell/TileGrid-premount.spec.ts` (géométrie de la page générée), `app/components/text-sizes-l143.spec.ts` (tailles des planches). |
| D87 | Fiche de contact `contact.sh`, téléphone compris (décisions de Julien des 18 et 19 déc. 2026, carte 182, lot 151) | « Me contacter » n'ouvre plus la messagerie : la page se replie en une fiche modale « Me contacter » (maquettes `design/handoff-v8/contact/`) qui donne, dans cet ordre, LinkedIn (lien des `social_links`, nouvel onglet), l'e-mail (clic : copie) et le téléphone (clic : copie ; sur mobile, sous 768 px, boutons Appeler et SMS). Pas de CV PDF dans la fiche. Sans JavaScript, le bouton reste le lien `mailto:` (D31). **Le téléphone est public** : Julien consent à sa publication dans le HTML. Sa valeur n'est posée qu'en production, par `NUXT_PUBLIC_CONTACT_PHONE` (configuration publique) ; le dépôt ne porte que le placeholder `+33 6 00 00 00 00`. Vide ou de forme non admise, ni ligne ni boutons. L'animation (environ 3,5 s, durée à fixer en recette comme pour D83 ; `transform` et `opacity` seulement, sans dépendance ni changement de CSP) transforme les blocs visibles en cubes, sur une ligne ou en mosaïque carrée de `ceil(√n)` colonnes, qui se posent sur les blocs de la fiche ; la fermeture la rejoue à l'envers, Échap ou un clic la passe. Sous « Réduire les animations » ou `prefers-reduced-motion` : fondu simple. Calculs dans `app/domain/contact-fold.ts`, parcours `test/contact-dialog.e2e.ts`. Les bordures des lignes, des boutons et des blocs d’arrivée prennent `--contact-control` et `--contact-control-ia` (`control-tokens.css`), à 3:1 au moins sur `--card` dans chaque palette (D12) ; le cadre de la fiche prend `--line-control`. |
| D88 | Paragraphes de l'intro du Profil (23 déc. 2026, lot 152, demande de Julien) | Un `<p>` par paragraphe (ligne vide), un retour simple s'affiche comme un retour (`white-space: pre-line`) ; découpage pur `introParagraphs` (`app/domain/profile.ts`), ni `v-html` ni `<br>`. Écart entre paragraphes : jeton `--paragraph-gap` (1em, `control-tokens.css`). Texte de la seed : quatre paragraphes (le dernier avec deux retours simples), mêmes mots, seules les coupures changent. |
| D89 | Défauts de recette sur mobile (24 déc. 2026, lot 153, demandes de Julien) | **Zone de défilement** : sous 1024 px, `<main>` et la liste de l'XP sont positionnés (`position: relative`), ainsi les textes masqués en `position: absolute` n'allongent plus la page, et `overscroll-behavior: contain` retient le défilement au bout d'une section ; le document ne dépasse pas l'écran (`test/document-height.e2e.ts`). Tout `100vh` n'est qu'un repli, redéclaré en `100dvh` juste après : sur un téléphone, `100vh` ignore la barre d'adresse et la page défilerait, ce que les parcours ne voient pas (`app/viewport-height.spec.ts`). Sur les navigateurs sans `dvh`, sous 1024 px, la coquille est fixée aux bords de l'écran (`@supports not (height: 100dvh)`), sauf en fenêtre basse ; les pages annexes défilent par la page (`test/old-browser-viewport.e2e.ts`). **Fiche contact** : « Copier », « Copié » et « Ouvrir » sont posés hors du flux, en haut à droite de la ligne ; copier, survoler ou donner le focus ne change ni la largeur ni les lignes de la valeur, ni la hauteur de la ligne (`test/contact-copy.e2e.ts`). **Arrivée du préloader** : en variante mobile (navigation en bas), la section ouverte vise tout l'écran au-dessus de la navigation, de bord à bord (`test/preloader-mobile.e2e.ts`) ; le bureau et les pages annexes ne changent pas. |
| D90 | CSS lisible par les vieux navigateurs (24 déc. 2026, lot 154, décision de Julien) | **Cible** : `vite.build.cssTarget` vaut Chrome 87, Edge 88, Firefox 78, Safari 14 et iOS 14 ; la cible du JavaScript ne change pas. Sans elle, la construction écrivait `@media (width<=1023px)`, ignoré avant Safari 16.4 et Chrome 104 (aucune règle mobile ne s'appliquait), et supprimait les replis `100vh` : la protection « sans dvh » de D89 était sans effet. iOS 14 garde `-webkit-text-size-adjust`. **Effets** : propriétés logiques et `inset` réécrits en propriétés physiques quand la cible l'exige, sans effet sur les pages en français et en anglais. **Limite** : une valeur `100dvh` qui contient `var()` (menu superposé) n'a pas de repli possible par simple double déclaration. **Test** : le CSS livré, feuilles et `<style>` des pages, est relu (`test/delivered-css.e2e.ts`). |
| D91 | Démarrage sur iOS 15, Safari 15.4 à 15.6 (24 déc. 2026, lot 155, demande de Julien) | **Fonctions remplacées** : `toSorted` (Safari 16, erreur au démarrage) par `sort` sur le tableau neuf rendu par `filter` (`domain/previews.ts`) ; `checkVisibility` (Safari 17.4, erreur à la première tabulation dans la mosaïque), gardé quand il existe, sinon boîte affichée (`getClientRects`) et `visibility` calculée à `visible` (`useTileFocusOrder.ts`). `AbortSignal.timeout` de `data/api-cv-source.ts` ne s'exécute qu'à la génération (module absent du navigateur) : inchangé. Ni la cible du JavaScript ni la construction ne changent. **Test** (`test/safari-15.e2e.ts`) : les fonctions absentes de Safari 15.6 sont retirées avant le premier script, puis `/` et `/en` se montent, se parcourent et ouvrent la fiche contact sans erreur ; les `.js` livrés n'ont ni bloc `static {` ni assertion arrière. **Limites** : le moteur reste Chromium, aucun appareil iOS 15 n'est essayé ; une fonction hors de la liste du test n'est pas détectée. |
| D92 | Nom du bouton de contact et état « copié » (24 déc. 2026, lot 155, demandes de Julien) | **Bouton** : « Me contacter » et « Contact me » (`shell.actions.interview`, aussi titre de la fiche) remplacent « Lancer l'entretien » et « Start the interview » ; écart voulu à la maquette. **Copie** (complète D87 et D89) : plus de mot « Copié » ni, pendant deux secondes, de « Copier » au survol ou au focus : seule l'icône cochée, en couleur d'accent. Le nom accessible du bouton reste celui au repos ; le message d'état (`role="status"`, « ✓ Adresse copiée… »), visible sous les lignes et annoncé, ne change pas. |

### Décision du 15 décembre 2026 (page IA v8 unique, lot 125)

17 déc. 2026 : page IA v8 unique en base, migration 0024.

## Structure d'`apps/web`

```
apps/web/
  app/
    domain/          logique pure (aucun import Vue ni Nuxt) : filtre, mise en page des tuiles,
                     facteur S, préférences, formatage des dates et lieux
    data/            port CvSource, ApiCvSource (GET /cv), FixtureCvSource (fixtures validées par
                     les schémas de @siteperso/contracts), mapping contrat → modèles de vue
    components/base/ éléments de base (Button, TechChip, Accordion, Switch, Window, Popover, Tile…)
    components/<section>/   un dossier par section : profile, experience, recommendations, ai, shell
    composables/     pont entre domain et composants (état, URL, préférences)
    pages/           index, accessibilite, page 404
    assets/css/      tokens.css (du handoff), base, thèmes
  i18n/locales/      fr/ et en/ : common.json et un fichier par section (libellés d'interface ;
                     découpage décidé par Julien le 20 nov. 2026, posé en F0)
  public/            polices, CV PDF, favicon
  test/              e2e Playwright (*.e2e.ts), visuel, axe ; fixtures
```

Règle « modules isolés » transposée : un agent de section n'écrit que dans
`components/<section>/`, ses composables et ses tests. Fichiers partagés réservés au lead :
configuration Nuxt, `app.vue`, `assets/css/`, `components/base/` après le lot F1, i18n communs
(`common.json` ; chaque section a son fichier de libellés),
`data/`.

## Points de rupture et parcours

Depuis le lot 148 (décision de Julien du 17 déc. 2026, brief `docs/briefs/front-001-playwright-trois-tailles.md`),
les parcours Playwright tournent sur trois projets : `mobile-390`, `tablette-834` et `fullhd-1920`
(`viewports` d'`apps/web/playwright.config.ts`). Les projets ne diffèrent que par la taille de la
fenêtre : un test qui vise une autre taille la pose lui-même (`test.use({ viewport })` ou
`page.setViewportSize`) et ne tourne que dans un projet (`pinnedSpecs`, `testIgnore` par projet, jamais
de marqueur de saut). Un nom de projet cité dans un parcours ou dans la CI et absent de `viewports` fait
échouer `apps/web/test/support/check-project-names.mjs`.

Relevé du 19 déc. 2026 (`@media` et `@container` d'`apps/web/app`, seuils de `domain/layout.ts`), sans
les requêtes de préférence (`prefers-*`, `hover`, `scripting`). Une ligne par point de rupture ; chaque
côté doit être couvert par un projet ou par un test ciblé. « À écrire » : couverture que les tickets
PW-2 et PW-3 (qa-front) doivent apporter avant la fusion du lot 148.

| Point de rupture | Où | Côté bas couvert par | Côté haut couvert par |
| --- | --- | --- | --- |
| 768 px (`max-width: 767px`, `min-width: 768px`) : mobile → tablette | `BREAKPOINTS.tablet` ; `HomePage`, `AppShell`, `AnnexPage`, `Window`, `ProfileTitle`, `AccessibilityPanel` | `mobile-390` ; à 320 px : `v7-ai-reflow-320`, `title-overflow` | `tablette-834` |
| 1024 px (`max-width: 1023px`, `min-width: 1024px`) : onglets → mosaïque, pile des polices du bureau, tailles de texte du bureau | `BREAKPOINTS.portable` ; une quarantaine de règles (`AppShell`, `TileGrid`, `tokens.css`, sections) | `tablette-834` | `fullhd-1920` ; plage 1024 à 1199 px sans projet : à écrire (PW-3), en premier |
| 1200 px (`max-width: 1199px`, `min-width: 1200px`) : mosaïque 2 → 3 colonnes | `BREAKPOINTS.desktop`, `computeLayout` ; `TileGrid` (grille avant le montage, D49) | à écrire (PW-3 : mosaïque 2 colonnes, montage sans déplacement) | `fullhd-1920` ; tests en 1280 × 844 (PW-2) |
| 1280 px (`max-width: 1279px`) : barre du haut resserrée | `TopBar` | à écrire (PW-2 : `top-bar-height` à 1024 et 1280 px) | `fullhd-1920` |
| 1244 px (calculé : 868 + 12 + 340 + 2 × 12) : colonne latérale de la tuile agrandie | `computeLayout` (`EXPANDED_MAX_WIDTH`, `SIDE_MIN_WIDTH`, `GAP`) | tests unitaires de `domain/layout` ; parcours : à écrire (PW-3) | `fullhd-1920` ; `side-column-preview`, `side-previews` en 1280 × 844 (PW-2) |
| 1440 px (calculé) : zone de la mosaïque plafonnée et centrée | `PAGE_MAX_WIDTH`, `TileGrid` (`padding-inline`) | tests en 1280 × 844 (PW-2) ; `chip-pressed-mark` (1280 × 900) | `fullhd-1920` |
| 42rem de conteneur (672 px au texte 100 %) : page IA en grille | `@container ai-page` (`AiOverviewPage`, `AiCardList`, `AiLoops`, `AiStepGrid`, `AiTeamDiagram`) | `mobile-390`, `tablette-834` (colonne de 640 px) | `fullhd-1920` (tuile IA agrandie, jusqu'à 868 px) |
| 30rem de haut (480 px) sous 1024 px : écran bas | `AppShell`, `ExperienceSection` (`max-height: 30rem`) | `v7-ai-reflow-320` (320 × 256, onglet IA) ; Expérience : à écrire (PW-3) | `mobile-390`, `tablette-834` |

Plages sans projet : 672 à 767 px, 1024 à 1199 px (nouvelle au lot 148), 1200 à 1279 px. Parcours qui
ne vérifiaient qu'aux tailles retirées (`portable-1024`, `desktop-1280`) et qui se taisaient à 1920 px,
repris par qa-front (PW-2, commits `6fcb199` à `c699223` : chaque test pose sa fenêtre par
`test.use({ viewport })`, plus de sortie muette) : `mosaic` (« cas des captures recalculés », 1024 et 1280), `top-bar-height` (1024
et 1280), `ai-tile-footer` et `ai-tile-footer-text-size` (branche 1024 : 1100 et 1199 px),
`hydration-shift` (montage en 2 colonnes), `side-column-preview`, `side-previews` et les captures
1280 d'`ai-placeholder`.

## Lots

```
F0 fondations ──┬── F1 design system ──┐
                ├── F2 logique pure ───┼── F3 coquille ──┐
                │                      │                 ├── F5 sections (A ∥ B) ── F6 mosaïque ── F7 annexes ── F8 QA ── F10 revues
[back : BF contrats] ──── F4 données ──┴─────────────────┘                                                      F9 déploiement ┘
```

Bloquants back : **F4 attend le lot contrats du brief back-001** ; F9 attend le brief back-005
(service du front dans la pile). F0 à F3 ne dépendent pas du back.

### F0 Fondations front (lead-architecte, Opus)
- F0-01 `apps/web` Nuxt (D1), TypeScript strict, ESM, `@siteperso/contracts` en dépendance.
- F0-02 ESLint (Vue), Prettier, scripts `lint`, `typecheck`, `test`, `test:e2e`, `build` branchés dans Turborepo et `pnpm check`.
- F0-03 Vitest (unitaires + composants, `@nuxt/test-utils`, `@vue/test-utils`), couverture 100 % fusionnée (D3), Stryker sur `domain/` et `data/`.
- F0-04 Playwright + axe, projets par taille d'écran (390, 834, 1024, 1280, 1440, 1920, 3440 ; trois depuis le lot 148, « Points de rupture et parcours »).
- F0-05 i18n FR/EN, URLs `/en/...`, sélecteur de langue.
- F0-06 Garde-fous : hooks et `check-tests-integrity.sh` étendus aux tests d'`apps/web` ; CI : job front.
- F0-07 Les trois nouveaux agents (voir plus bas) et la mise à jour des agents existants.
- F0-08 `CLAUDE.md` : section front (structure, règles, commandes) ; handoff versionné (D7).

### F1 Design system (dev-front)
- F1-01 `tokens.css`, base en `rem`, thèmes sombre et clair, palette contraste renforcé, focus visible.
- F1-02 Polices auto-hébergées (D6), police lisible chargée seulement à l'activation.
- F1-03 Éléments de base : Button et LinkButton (5 variantes), TechChip, SeniorBadge, Accordion, Switch, SegmentedControl.
- F1-04 Window (modale : piège de focus, Échap, voile, retour du focus) et Popover (non modal).
- F1-05 Tile (barre de titre `>_ fichier`, agrandir/réduire, `inert` quand sortie).
- F1-06 `prefers-reduced-motion` et réglage « réduire les animations » sur tous les éléments.

### F2 Logique pure (dev-front, en parallèle de F1)
- F2-01 `filter` : ET strict, mots-clés cachés, compteurs dynamiques, désactivation à 0, suggestions (6), groupes de résultats.
- F2-02 `layout` : mosaïque 2 et 3 colonnes, tuile agrandie, colonne latérale (≥ 340 px), empilement Profil + IA, poussée hors zone, plafond 1440 px.
- F2-03 `fit` : facteur S par dichotomie avec fonction de mesure injectée, bornes 0,6–1, cache par (largeur, hauteur).
- F2-04 `preferences` : thème, taille du texte, interrupteurs ; lecture système et localStorage (erreurs tolérées).
- F2-05 Formatage : période, ligne lieu · mode · contrat, dates des recommandations (fr, en).

### F3 Coquille et navigation (dev-front)
- F3-01 AppShell, lien d'évitement, application des préférences sans flash (D5).
- F3-02 TopBar desktop, MobileHeader, BottomNav (glissement entre sections), ActionBar masquable (seuil 24 px, verrou 360 ms), ScrollHint.
- F3-03 Points de rupture (< 768, 768–1023, 1024–1199, ≥ 1200) et vues mobile/tablette par onglets.
- F3-04 Panneau d'accessibilité (6 réglages, Réinitialiser, lien vers la déclaration).
- F3-05 Boutons Me contacter (`mailto:`, adresse en configuration) et CV PDF.

### F4 Données (dev-front, après le lot contrats du back)
- F4-01 Port `CvSource`, `ApiCvSource` (`GET /cv?lang=`), `FixtureCvSource`.
- F4-02 Fixtures FR/EN tirées du handoff, validées par les schémas des contrats.
- F4-03 Mapping contrat → modèles de vue (`docs/04`).
- F4-04 Génération statique : lecture de l'API au build, échec explicite si l'API ne répond pas ; source choisie par variable d'environnement.

### F5 Sections (deux dev-front en parallèle)
- **F5-A** Profil (titre, pastille, accroches, encadré situation, liens, `FitToHeight`), IA, Recommandations (lien source, citations avec `lang`, état vide si aucune publiée).
- **F5-B** XP : TechFilter (champ à puces, panneau, suggestions, clavier, `aria-live`), cartes en accordéon, groupes de résultats, filtres dans l'URL (`?tech=`), easter egg (« Huile de coude »).

### F6 Mosaïque (dev-front, effort high)
- F6-01 TileGrid branché sur `layout` : agrandir, vue d'ensemble, onglets de la barre du haut.
- F6-02 Animations (550 ms, `visibility` différée), mesures sur clone (`ResizeObserver`, `document.fonts.ready`), aucun recalcul visible.
- F6-03 Profil réduit ou défilant selon le cas (§ 4.1 de la spec), désactivé quand le texte est agrandi.

### F7 Pages annexes et états (dev-front)
- F7-01 Déclaration d'accessibilité (contenu provisoire marqué), page 404, page d'erreur.
- F7-02 Version anglaise complète de l'interface ; contenus EN servis par l'API.
- F7-03 SEO de base : titres, description, `lang`, `hreflang`, plan du site.

### F8 QA front (qa-front)
- F8-01 Parcours Playwright : filtre avec URL, agrandir puis réduire, thème, panneau au clavier, onglets mobile, easter egg.
- F8-02 Matrice taille × thème × langue avec axe ; contraste renforcé.
- F8-03 Régression visuelle contre les captures du handoff. Décision de Julien du 20 nov. 2026 :
  pas de tolérance en F0, on vise une V1 d'abord ; les captures de référence restent protégées
  (oracles des garde-fous depuis F0), la comparaison et sa tolérance sont posées en F8.
- F8-04 Tests en échec attendu pour chaque défaut trouvé.

### F9 Déploiement (dev-devops, après le brief back-005)
- F9-01 Build statique dans l'image, service par Caddy, CSP stricte (empreinte du script de thème), HSTS, en-têtes.
- F9-02 Pile locale complète front + API + Caddy, e2e Playwright contre elle, job CI.
- F9-03 (décidé le 20 nov.) CSP : empreinte du script de thème (`THEME_SCRIPT_SHA256`, F3a), empreintes des scripts en ligne de Nuxt (`importmap`, `window.__NUXT__`) recalculées à chaque génération, `<style>` en ligne ; Caddy : vraie redirection 301 de `/fr` et `/fr/*` vers le chemin sans préfixe (aujourd'hui une page `meta refresh`).

### F11 Optimisation (décidé le 20 nov., en fin de chantier)
- F11-01 Poids du JavaScript client : fixtures et Zod ne servent qu'au build et ne doivent pas partir dans le navigateur (473 ko de JS au total relevés en F3a).
- F11-02 Saut à l'hydratation : mosaïque dessinée avant le montage (D49).
- F11-03 Assistants communs des parcours Playwright (`test/support/`, RC-7 de la revue F10) : module du lead, migration des parcours par le correcteur.
- F11-04 Nom SEO depuis le contrat (RC-5 de la revue F10) : nom affiché dans `ProfileView`, description SEO paramétrée.
- F11-05 `csp.e2e.ts` importe `buildPolicy` de `scripts/deploy/csp-hashes.mjs` (D40), après BF-17.
- F11-06 Mesures du JS en CI (D50).

### F10 Revues et recette (revue-code, revue-securite, revue-a11y, triage, correcteur, chef-de-projet)
- Revues indépendantes, triage, corrections, recette finale depuis un clone neuf.

## Agents

Existants, utilisés tels quels : **chef-de-projet**, **triage**, **correcteur**.
Existants, à étendre au front en F0-07 (une section « front » dans leur fichier) :

| Agent | Ajout |
|---|---|
| lead-architecte | `apps/web` et ses fichiers partagés dans son périmètre |
| dev-devops | build statique du front, Caddy, CSP |
| revue-code | grille Vue/Nuxt : réactivité, fuites d'écouteurs, `v-html` interdit, logique dans `domain/` |
| revue-securite | CSP, dépendances front, liens externes, absence de données personnelles dans le bundle |

Nouveaux :

| Agent | Mission | Écrit | Modèle, effort |
|---|---|---|---|
| **dev-front** | Un élément de base, une section ou un service : composants Vue accessibles, logique pure dans `domain/`, tests unitaires et de composants à 100 %, règle « modules isolés » | ses dossiers | Sonnet, high |
| **qa-front** | Parcours Playwright, matrice taille × thème × langue, axe, régression visuelle, tests en échec attendu des défauts | tests seulement | Sonnet, medium |
| **revue-a11y** | Audit WCAG 2.2 AA / RGAA adversarial en lecture seule : clavier, lecteur d'écran (arbre d'accessibilité), contrastes calculés depuis les tokens, mouvement, zoom 200 %, chaque finding constaté par une commande | `docs/revues/a11y-<date>.md` | Opus, high |

## Coordination avec la session back

But : deux sessions qui ne s'attendent presque jamais et ne se marchent pas dessus.

1. **Territoires.** La session front écrit dans `apps/web/`, `docs/0[4-5]-front-*`, `docs/briefs/`
   et ses comptes rendus. La session back écrit dans `apps/api/`, `db/`, `packages/contracts/`.
   Les fichiers racine partagés (`package.json`, `turbo.json`, CI, hooks, `CLAUDE.md`) ne sont
   touchés par le front qu'en F0, en commits `chore:` dédiés ; la session back évite d'y toucher
   pendant F0.
2. **Demandes par fichiers, jamais modifiés.** Chaque besoin du front est un nouveau brief
   `docs/briefs/back-NNN-sujet.md` avec des tickets `BF-n`. Un brief publié ne se modifie pas :
   une correction est un nouveau brief. Aucun fichier d'état partagé, donc aucun conflit.
3. **Suivi par git.** La session back cite le ticket dans ses commits ; la session front suit avec
   `git log develop --grep BF-`. Les écarts (nom de champ différent…) sont dans le compte rendu du
   lot back.
4. **Le contrat d'abord.** Le back fusionne les schémas Zod et l'OpenAPI avant les migrations ; le
   front travaille sur des fixtures validées par ces schémas, puis bascule sur l'API réelle par une
   variable d'environnement. Si le contrat réel diffère, les fixtures ne valident plus : l'écart se
   voit au test, pas en production.
5. **Pas d'attente.** Tant qu'un BF n'est pas livré, le front avance sur les lots qui n'en
   dépendent pas (F0 à F3 d'abord). Ordre de lancement conseillé côté back : le lot contrats du
   brief back-001 tout de suite.
6. **Branche commune `develop`.** Chaque session fusionne ses lots elle-même, après avoir intégré
   `develop` dans sa branche de lot et relancé `pnpm check`. La session front ne pousse jamais :
   le push de `develop` reste à la session back (ou à Julien).
7. **Docker.** Chaque worktree a ses ports (`.env` racine) ; la session front prend la plage
   58xx pour ne pas croiser les lots back.
8. **Arbitrage.** Un désaccord entre les deux sessions remonte à Julien ; aucune session ne modifie
   le territoire de l'autre pour se débloquer.
