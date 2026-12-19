# Site perso V3 — Spécification, delta v8

Référence visuelle : canvas « Site perso V3 — Mosaïque », page **« Bilingue — sélecteur de
langue »**, 4 planches versées dans `design/reference/` (`S-fullhd-1920-sombre`, `-clair`,
`S-mobile-390-sombre`, `-clair` ; les variantes claire et sombre ne diffèrent que par le thème de
départ). Les planches sont la référence de rendu et de comportement, pas du code à reprendre.
Décisions de Julien du 14 déc. 2026, portées par D72 à D81 de `docs/05-front-organisation.md`.

Portée. Ce document ne décrit que ce que la v8 change. Tout ce qu'il ne cite pas reste régi par la
spec v7 (`../handoff-v7/SPEC.md`), puis par la spec v6 (`../handoff-v6/SPEC.md`). Les décisions de
`docs/05` priment sur les planches (règle de `.claude/rules/front.md`) ; un écart entre planches,
code et décisions est relevé dans `DECISIONS-OUVERTES.md`, sans être tranché ici.

Chaque paragraphe `V8-n` est citable par une carte, un brief ou un commit
(`handoff-v8/SPEC.md#V8-n`). Les textes cités entre guillemets sont ceux des planches, en français
puis en anglais (bouton FR / EN des planches) ; leur source dans les données est un point ouvert
(`DECISIONS-OUVERTES.md`, points 1 à 6).

---

## V8-1 Statut fusionné dans Profil, partout

**Révise** la décision du 30 nov. 2026 (Statut section à part avec son onglet mobile), portée dans
le dépôt par D53, D55, D56, D58 et D65, et les § 2.1, 3, 4.2, 5 de la spec v7.

- Plus de section, de tuile, d'onglet ni d'entrée de menu Statut, à aucune taille. Plus de fichier
  `statut.md`.
- Le Profil (`profil.cv` / `profile.cv`) porte, dans cet ordre : pastille de disponibilité (en
  tête, au-dessus du titre), titre et pastille « senior » (V8-4), sous-titre, intro, **encadré
  Statut**, puis (bloc agrandi et mobile) parcours et stack, enfin liens GitHub et LinkedIn.
- Pastille : « disponible · immédiatement » / « available · immediately », pastille rose de la v7
  (`--hl`, point qui pulse, lueur tournante D64), aussi sur mobile (V8-7).
- **Encadré Statut** : groupe `role="group"` nommé par un `<h2>` masqué visuellement « Statut » /
  « Status », bordure 1,5 px `--hl-line`, fond `--hl-bg`, coins de 12 px, marge intérieure
  14 × 16 px. Deux sous-groupes à titre `<h3>` JetBrains Mono 14 px gras en `--hl` :
  1. « ce que je cherche » / « what I’m looking for » : format (18 px gras) « Temps partiel
     (3 jours par semaine) ou missions courtes » / « Part-time (3 days a week) or short
     assignments », la parenthèse en `--muted` graisse normale ; lieu (16 px, 600) « Paris,
     Île-de-France ou à distance » / « Paris, Île-de-France or remote » ; phrase (16 px) « Auprès
     d’associations, de structures de l’ESS ou du service public, pour mettre ce savoir-faire au
     service du numérique d’intérêt général. » / « With non-profits, social economy organisations
     or public services, to put this know-how to work for public-interest tech. » ;
  2. « en ce moment » / « right now », séparé par un trait pointillé `--hl-line` : « Bénévole deux
     jours par semaine sur un outil d’aide au parcours de soins, et de multiples projets personnels
     développés avec des agents IA. » / « Volunteering two days a week on a tool that supports care
     pathways, plus several personal projects built with AI agents. »
- L'encadré est visible **en mosaïque comme agrandi** et dans l'onglet Profil mobile : c'est le
  Profil qui garde le rose de Statut, dans cet encadré et sa pastille seulement ; la barre de titre
  du Profil reste violette (V8-6).

## V8-2 Navigation identique partout

**Révise** D53 (ordre Profil · Statut · XP · IA · Recos) et le § 2.1 de la spec v7.

- Ordre unique des sections : **Profil · XP · Projets · IA · Recos** (« Profile · XP · Projects ·
  AI · Recs »), pour le menu du haut, les onglets du bas, le glissement entre onglets (64 px, sens
  selon cet ordre) et l'ordre de lecture.
- **Mobile et tablette** : cinq onglets en bas, Profil, XP, Projets, IA, Recos, icône et libellé ;
  en-tête `>_ <fichier>` (D60) : `profil.cv`, `experience.log`, `projets.md`, `ia.md`,
  `recommandations.md` / `profile.cv`, `experience.log`, `projects.md`, `ai.md`,
  `recommendations.md`.
- **Bureau** : menu Mosaïque, Profil, XP, Projets, IA, Recos. L'entrée Mosaïque est, dans les
  planches, un bouton icône (trois rectangles) nommé « Vue d’ensemble » / « Overview », qui revient
  à la mosaïque (`aria-current` sur l'entrée de la tuile agrandie, ou sur la vue d'ensemble).
  Libellé visible : point ouvert 9.
- Entrée active : règle v7 § 2.2 inchangée (couleur de section : mandarine pour IA, accent vert pour
  les autres) ; la variante rose de Statut n'a plus d'usage.
- Actions permanentes inchangées : « Lancer l’entretien » / « Start the interview » et « CV PDF ».

## V8-3 Section Projets

Nouvelle section, fichier `projets.md` / `projects.md`, accent vert (pas de couleur de section),
barre de titre violette (V8-6).

**Mosaïque (bureau)** : tuile **sous Expérience**, dans la colonne centrale (même largeur que XP) ;
hauteur : celle de son contenu, plafonnée à 45 % de la hauteur utile ; XP prend le reste. Contenu :
les projets « en cours » en cartes (grille `auto-fit`, 150 px au moins ; étiquette « en cours » /
« in progress » JetBrains Mono 12 px `--violet`, nom 18 px gras, ligne courte 14 px `--muted`),
puis « Et 3 projets terminés : mon site personnel, de la V1 à la V3. » / « And 3 completed
projects: my personal website, from V1 to V3. » et un bouton « Voir les 6 projets » / « See all 6
projects » qui agrandit la tuile. Agrandie, la tuile prend toute la hauteur, comme XP et IA.

**Bloc agrandi, onglet mobile** : titre « Projets » / « Projects » (`<h2>` masqué au bureau,
visible 30 px sur mobile comme IA), chapeau « Ce que je construis en dehors de mes missions.
L’étiquette indique la part des agents IA dans chaque projet. » / « What I build outside my jobs.
The label shows the share of AI agents in each project. », puis **deux groupes** à titre `<h3>`
JetBrains Mono 14 px `--violet` avec leur effectif : « en cours (3) » / « in progress (3) » et
« terminés (3) » / « completed (3) ». Chaque projet est un `<article>` : nom (`<h4>`, 20 px),
période (JetBrains Mono 14 px `--violet`), présentation ; s'il a des points, un bouton de 44 px
« Voir le détail de <nom> » / « Masquer le détail de <nom> » (`aria-expanded`, `aria-controls`)
déplie la liste (tiret `--accent`, animation 0,32 s de la v6) ; puis la **part de l'IA** ; puis les
technologies ; puis le lien public et la note éventuels.

**Part de l'IA** : une étiquette JetBrains Mono 13 px gras, contour 1,5 px, suivie d'une phrase.
« agents IA » / « AI agents » en `--ia` sur `--ia-bg`, contour `--ia-line` ; « écrit à la main » /
« hand-written » en `--text`, contour `--line`, sans fond ; pas d'étiquette pour les projets
antérieurs à l'usage de l'IA (sites V1 et V2).

**Technologies** : liste `aria-label="Technologies"` de **pastilles non cliquables** (`<li>`,
style des étiquettes du Profil) : contrairement à XP, elles ne filtrent rien.

Contenu des planches (ordre d'affichage) :

| Groupe | Projet | Période | Part de l'IA | Technologies | Lien |
|---|---|---|---|---|---|
| en cours | Rustrello | déc. 2026 – aujourd’hui / Dec 2026 – present | écrit à la main | Rust | aucun ; note « Le code sera rendu public ultérieurement. » / « The code will be made public later. » |
| en cours | Spillway | déc. 2026 – aujourd’hui | agents IA | Bash, Rust, Podman, Traefik, Tailscale, Git worktrees, Bats | `github.com/julien-Lachaux/Spillway`, « Code public sur GitHub » / « Public code on GitHub » |
| en cours | Jarvis | nov. 2026 – aujourd’hui / Nov 2026 – present | agents IA | Rust, Tokio, Claude, Superwhisper, Fedora, KDE Plasma | aucun |
| terminés | Site personnel V3 / Personal website V3 | nov. – déc. 2026 / Nov – Dec 2026 | agents IA | TypeScript, NestJS, Fastify, Nuxt 4, Zod, OpenAPI, PostgreSQL, Drizzle, Vitest, Playwright, Podman, Caddy | `github.com/julien-Lachaux/personnalWebsite_V3` |
| terminés | Site personnel V2 / Personal website V2 | mai – juin 2017 / May – June 2017 | — | HTML, CSS, JavaScript, PHP, MySQL | aucun |
| terminés | Site personnel V1 / Personal website V1 | janv. 2017 / Jan 2017 | — | HTML, CSS, JavaScript | aucun |

Présentations, lignes courtes, points et phrases « part de l'IA » : textes complets FR et EN dans
le tableau `PROJ` des fonctions `valsFr()` et `valsEn()` de `S-fullhd-1920-sombre.dc.html`
(identiques sur mobile). Exemples : Rustrello « Outil de gestion de projet en tableau Kanban, dans
l’esprit de Trello. » / « A Kanban-board project management tool, in the spirit of Trello. », part
de l'IA « Projet d’apprentissage de Rust : des agents IA m’ont aidé à cadrer le projet, le code est
écrit par moi. » / « A project to learn Rust: AI agents helped me scope the project, the code is
written by me. » ; Spillway, ligne courte « « Usine IA » : environnements de développement
multi-agents. » / « “AI factory”: multi-agent development environments. », cinq points
« Aujourd’hui : … » / « En construction : … » ; Jarvis, six points (livré 0.3.0, à venir, à terme,
vie privée, sécurité, accessibilité).

## V8-4 Titre « Ingénieur en IA »

Le titre du Profil devient (`<h1>`, 40 px au bureau) « **Ingénieur** en IA » (« Ingénieur » en
gras, « en IA » graisse normale en `--accent`) / « AI **Engineer** » (« AI » en `--accent`,
« Engineer » en gras), suivi de la **pastille « senior »** (néon de la v7, D64). Dessous, le
sous-titre en `--violet` (16 px, 500), deux éléments précédés d'un point décoratif
(`aria-hidden`) : « Spécialité systèmes agentiques · Numérique d’intérêt général » / « Agentic
systems specialist · Public-interest tech ».

Le reste du Profil (planches) :

- intro, toujours visible : « Je code depuis l’âge de 11 ans, en autodidacte : d’abord en Visual
  Basic et en C, soit plus de vingt ans de pratique. Développeur full-stack senior, en poste depuis
  2017, je conçois aujourd’hui des produits qui intègrent l’IA : agents, lecture automatique de
  documents, automatisation de démarches. » / « I have been coding since I was 11, self-taught:
  first in Visual Basic and C, which makes more than twenty years of practice. A senior full-stack
  developer, working professionally since 2017, I now build products that integrate AI: agents,
  automated document reading, automated administrative procedures. » ;
- bloc agrandi et mobile seulement, deux paragraphes de parcours (Nopillo en 2026, puis « mon fil
  rouge » chez Wynd et Contentsquare ; texte complet dans les planches) et un groupe « stack »
  (`<h2>` JetBrains Mono 14 px `--violet`) : TypeScript, NestJS, Vue.js, Node.js, PostgreSQL,
  Kafka, Kubernetes, Mastra, Docker, et « Rust · en cours d’approfondissement » / « Rust · deepening
  my skills » en contour pointillé ;
- en mosaïque, à la place de ces deux blocs, un bouton « Lire mon parcours et ma stack » / « Read my
  background and stack » (44 px) qui agrandit le Profil ;
- liens « GitHub » et « LinkedIn » (`<nav>` « Réseaux » / « Social links »), inchangés.

Mosaïque (bureau) : le Profil occupe seul la colonne gauche de 420 px, hauteur de son contenu
plafonnée à la hauteur utile (il n'y a plus de Statut dessous).

## V8-5 Aperçus limités et centrés dans la colonne latérale

**Précise D68** (lot 115 : toutes les tuiles de la colonne latérale en aperçu, de même hauteur),
sans la révoquer ; contenu de chaque aperçu : carte Trello https://trello.com/c/2Fu6hFEo (écarts
entre D68, la carte et les planches : `DECISIONS-OUVERTES.md`, point 10).

Quand une tuile est agrandie et que la colonne latérale existe, chacune des quatre autres tuiles y
montre un **aperçu limité** (pas son corps rogné) : un bloc `data-preview` centré verticalement et
horizontalement (`justify-content: center`, `align-items: center`, `text-align: center`), marges
de 12 × 20 px, sans défilement (`overflow: hidden`). Le bouton de sa barre de titre l'agrandit.

| Tuile | Aperçu (planches) |
|---|---|
| Profil | pastille « disponible · immédiatement », titre « Ingénieur en IA » + « senior » (36 px, centré), sous-titre « Spécialité systèmes agentiques · Numérique d’intérêt général » |
| XP | liste « Postes récents » / « Recent positions » : trois cartes (190 px au plus) date `--violet`, poste en gras, employeur `--accent` (2026 Senior Software Engineer @ Nopillo ; 2021 – 2024 Software Engineer @ Contentsquare ; 2019 – 2021 Head of Chapter ETL @ Wynd), puis « 8 expériences depuis 2015 » / « 8 experiences since 2015 » en `--muted` ; **aucune interaction** (ni filtre, ni lien, ni bouton dans l'aperçu) |
| Projets | liste « Projets en cours » / « Projects in progress » : les trois cartes « en cours » (étiquette, nom, ligne courte) |
| IA | schéma animé (104 × 56, D63) à gauche de « J’intègre l’IA dans les produits, *et je code avec une équipe d’agents.* » (18 px, seconde moitié en `--ia`), puis le bouton « Explorer ma méthode IA → » |
| Recos | une citation courte (« Cette mission a été un gros succès pour Contentsquare. », 18 px gras), sa légende « Alexis Coudeyras · CTO, responsable direct de Julien », puis « 3 recommandations publiées sur LinkedIn » en `--violet` |

## V8-6 Bandeau mobile ton sur ton

L'en-tête mobile (52,5 px, D60 pour le texte) prend la couleur de la section ouverte : fond, trait
inférieur, invite `>_` et nom du fichier.

- Profil, XP, Projets, Recos : **violet** (`--g-bar`, `--g-line`, `--g-prompt`, `--g-title` des
  planches) : en sombre fond `#2D2750`, trait `rgba(189,176,242,0.45)`, invite et nom `--violet` ;
  en clair, barre `--bar`, trait `--line`, invite `--accent`, nom `--text`. Ce sont les valeurs
  des barres de titre du bureau (`--file-*` de `control-tokens.css`, L106-08).
- IA : **mandarine** (`--ia-bar`, `--ia-line`, `--ia`).
- Au changement de section, le bandeau **fond** d'une couleur à l'autre
  (`transition: background-color .2s, border-color .2s`), coupé par la réduction des animations.

## V8-7 Pastilles animées sur mobile

La pulsation du point de « disponible · immédiatement » et la lueur tournante (D64) de
« disponible » et de « senior » s'appliquent **aussi sur mobile et tablette**, avec les mêmes durées
(`--dur-glow-*`, `--delay-glow-*`). Elles s'arrêtent avec le réglage « Réduire les animations »
(`data-motion`) et avec `prefers-reduced-motion: reduce` ; restent alors la pastille et son point
fixes.

## V8-8 Section IA réécrite

**Révise** le § 6 de la spec v7 (page IA à sept parties avec sommaire) ; la tuile, son schéma et
son bouton restent (§ 6.1 v7, D63, D64).

**Tuile en mosaïque** : étiquette « méthode · outils / orchestration multi-agents » / « method ·
tools / multi-agent orchestration », titre « J’intègre l’IA dans les produits, *et je code avec
une équipe d’agents.* » / « I build AI into products, *and I code with a team of agents.* », phrase
« Ma méthode, mes deux boucles et ce que je construis avec une équipe d’agents. » / « My method, my
two loops and what I build with a team of agents. », bouton « Explorer ma méthode IA → » /
« Explore my AI method → ».

**Page IA** (bloc agrandi, onglet IA) : une accroche puis **six parties numérotées**, sans sommaire,
puis l'appel final. Découpage relevé dans les planches :

| Partie | Étiquette | Titre `<h3>` | Contenu |
|---|---|---|---|
| accroche (`<h2>`) | — | « L’IA, *dans le produit* et au quotidien » / « AI, *in the product* and in my daily work » | chapeau « Je dirige une équipe d’agents IA : je cadre, ils développent en parallèle, je vérifie et je décide. J’intègre aussi l’IA dans les produits. » / « I lead a team of AI agents: I scope, they develop in parallel, I check and I decide. I also build AI into products. » |
| 01 | « 01 · où j’en suis » / « 01 · where I stand » | « Je dirige une équipe d’agents » / « I lead a team of agents » | échelle de cinq niveaux (`<ol>` « Cinq niveaux d’usage de l’IA en développement ») : poser des questions à une IA, coder avec un assistant, confier une tâche entière à un agent, **diriger une équipe d’agents en parallèle** (« j’en suis là » / « I’m here »), faire tourner une chaîne d’agents en continu (« la suite » / « next ») ; puis « La suite, je la construis : c’est l’objet de Spillway. » |
| 02 | « 02 · ma méthode » / « 02 · my method » | « Quatre étapes, et je garde la main » / « Four steps, and I stay in control » | `<ol>` Cadrer, Déléguer, Vérifier, Décider (Scope, Delegate, Verify, Decide), une phrase chacune |
| 03 | « 03 · deux boucles » / « 03 · two loops » | « Ce qui tourne en continu » / « What runs continuously » | boucle de développement (« à chaque tâche » : brief + tests → code → tests ↺ on recommence) et boucle d'amélioration (« chaque semaine » : quatre points sur les modèles, la matrice modèle / tâche, les consignes, les outils) |
| 04 | « 04 · mon équipe d’agents » / « 04 · my team of agents » | « Un agent qui coordonne, des agents qui exécutent, et moi qui décide » / « One agent that coordinates, agents that execute, and me deciding » | schéma `role="group"` nommé par sa description (moi → agent principal → agents spécialisés : développer, tester, relire), puis trois phrases (rôles, modèle selon la difficulté, onglet visible) |
| 05 | « 05 · exemples » / « 05 · examples » | « Construits avec cette méthode » / « Built with this method » | trois cartes : Ce site, Jarvis, Spillway ; bouton « Voir tous les projets → » / « See all projects → » qui ouvre Projets (V8-3) |
| 06 | « 06 · dans le produit » / « 06 · in the product » | « Chez Nopillo, en 2026 » / « At Nopillo, in 2026 » | trois cartes : lecture automatique de documents, déclarations fiscales pré-remplies, agent de recommandation fiscale |
| appel final | — | « Un projet où l’IA peut aider, sans perdre la main ? » / « A project where AI can help, without losing control? » | bouton « Lancer l’entretien » / « Start the interview » aux couleurs de la section |

Disparaissent par rapport à la v7 : le sommaire, les parties « garde-fous », « outils » et
« exemple concret » chiffré (relevé du 30 nov.) ; Nopillo reste en dernier.

## V8-9 Recommandations en anglais

**Révise** la règle « les citations ne sont pas traduites » (`docs/04-front-donnees.md`,
Recommandations ; brief back-001).

- Sur la page anglaise, les recommandations (rédigées en français) sont affichées **traduites par
  défaut**, rôle et ligne de contexte compris (« Julien’s direct manager · 8 December 2025 »).
- Sous le titre « Recommendations published on LinkedIn », un groupe de deux boutons bascule
  (`role="group"`, nom « Language of the recommendations », `aria-pressed`) : « Translation » et
  « Version originale » (ce dernier en `lang="fr"`). Les citations affichées portent la langue de
  leur texte (`lang` = `en` traduites, `fr` originales).
- Une note suit la bascule : « Translated from French. The original texts are on LinkedIn. » ou
  « Original text, in French, as published on LinkedIn. »
- Sur la page française, rien ne change (textes originaux, pas de bascule).
- Les traductions des trois recommandations sont dans `recoList` (`parasEn`, `roleEn`, `linkEn`)
  de `valsEn()` ; rôles traduits : « CTO », « Interim CTO & CTO as a service », « Technical
  consulting ».

## V8-10 Sélecteur FR / EN

Changer de langue **garde l'état de la page** : la section ouverte (tuile agrandie au bureau,
onglet sur mobile), les filtres d'Expérience et le thème. Dans les planches, le bouton de langue
ne change que la langue ; le focus revient sur lui après la bascule.

Bouton des planches : un seul bouton de 40 px (44 px sur mobile), JetBrains Mono, qui affiche la
langue courante (« FR » ou « EN ») et se nomme « FR : passer le site en anglais » / « EN: switch
the site to French ». Forme du bouton : point ouvert 7 (D43) ; moyen de garder l’état entre les pages `/` et `/en` : point ouvert 8.

---

## Tests attendus (en plus de la spec v7 § 12)

- Aucune trace de Statut comme section : menu, onglets, glissement et clavier suivent l'ordre de
  V8-2 ; l'encadré Statut est dans le Profil à toutes les tailles.
- Projets : tuile sous XP, deux groupes avec leur effectif, part de l'IA, pastilles de technologie
  non interactives (ni bouton ni lien), détail dépliable au clavier.
- Aperçus : centrés, aucune interaction dans l'aperçu XP, bouton de la barre de titre qui agrandit.
- Bandeau mobile : couleur de la section ouverte, transition coupée par la réduction des animations.
- Pastilles : animées sur mobile, arrêtées par `data-motion` et `prefers-reduced-motion`.
- Page IA : accroche, six parties, bouton vers Projets, appel final.
- Recos `/en` : traduction par défaut, bascule avec `aria-pressed`, `lang` des citations.
- Langue : section ouverte, filtres et thème identiques avant et après la bascule.
- Axe sur chaque section, deux thèmes et contraste renforcé.

## Correspondance avec la spec v7

| Paragraphe v8 | Remplace ou complète (v7) |
|---|---|
| V8-1 | § 2.1 (Statut), § 3.1 à 3.4 (Statut), § 4.1, § 4.2, § 4.4 (Statut agrandi), § 5, § 7, § 13.2 |
| V8-2 | § 2.1 (ordre), § 2.2 (variante rose), § 3.1 (cinq onglets) |
| V8-3 | nouveau ; § 3.3 et § 3.4 (place sous XP) |
| V8-4 | § 7 (titre) |
| V8-5 | § 4.4 (colonne latérale), § 13.6 |
| V8-6 | § 3.1 (en-tête mobile, couleur) |
| V8-7 | § 5.3 et D64 (portée mobile) |
| V8-8 | § 6.1 (phrase), § 6.2, § 13.5 (pastille déjà retirée) |
| V8-9 | spec v6 § 7, `docs/04` |
| V8-10 | spec v6 (sélecteur de langue), D43 |
