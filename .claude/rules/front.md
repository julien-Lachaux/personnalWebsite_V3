---
paths:
  - 'apps/web/**'
---

# Front (`apps/web`, docs/05)

Nuxt 4 (`@siteperso/web`), TypeScript strict (options de `tsconfig.base.json` reportées dans
`nuxt.config.ts`), génération statique (`nuxt generate` → `.output/public`) : aucun serveur Node du
front en production. Référence du design : `apps/web/design/handoff-v8/` (delta de la v7, D72 à D81 :
cinq sections Profil · XP · Projets · IA · Recos, Statut fusionné dans Profil), puis
`apps/web/design/handoff-v7/` (D52 : couleurs de section, corrections du 9 déc. 2026 ; `SPEC.md` v7
fait foi pour ce que la v8 ne change pas, planches `.dc.html` de `design/reference/`, sans
capture), puis `apps/web/design/handoff-v6/` pour le reste (copie versionnée du handoff v6, D7 ;
captures de `design/reference/` = oracles de régression visuelle) ; les décisions de docs/05
priment sur les trois ; dossiers exclus de Prettier et d'ESLint.

```
apps/web/
  nuxt.config.ts          modules, i18n, prérendu, runtimeConfig (fichier partagé)
  app/
    app.vue               lang, hreflang, canonical (useLocaleHead), lien d'évitement,
                          usePreferencesSync() une seule fois, useSiteSeo(), <NuxtLayout> ;
                          fichier partagé
    error.vue             page d'erreur (404 et autres statuts), rendue À LA PLACE d'app.vue : refait
                          lang, lien d'évitement, préférences ; noindex, sans canonique (partagé)
    layouts/annex.vue     en-tête des pages annexes (lien vers l'accueil, accessibilité, langue,
                          thème) ; `routeRules` `appLayout: 'annex'` (nuxt.config.ts), et
                          `<NuxtLayout name="annex">` dans error.vue
    plugins/              localized-error-page.server.ts : page 404 anglaise prérendue (partagé)
    architecture.spec.ts  règles d'import des couches, vérifiées par le code
    domain/               logique pure : AUCUN import de vue, nuxt, #imports, #app, ni des
                          composants, composables ou données ; testée sans Nuxt (projet unit)
    data/                 port CvSource, ApiCvSource, FixtureCvSource, mapping contrat → vue
                          (docs/04) ; n'importe aucun composant ni aucune page
    components/base/      éléments de base (partagés, lead-architecte)
    components/<section>/ un dossier par section : profile, experience, projects, ai,
                          recommendations, shell ; status ne garde que StatusPill, la pastille de
                          disponibilité du Profil (D72)
    components/shell/AppShell.vue   coquille de la page : en-têtes selon le mode, <main id="contenu">,
                          onglets et glissement, un slot par section (partagé, lead)
    components/home/      HomePage : CV lu au build (useCv), mapCv, sections dans AppShell (partagé)
    components/annex/     AnnexPage : <main id="contenu">, retour à l'accueil, fenêtre `>_ fichier`
                          des pages annexes (partagé, lead)
    composables/          pont entre domain et composants (état, URL, préférences) ;
                          sous-dossier par section importé explicitement ; use-cv.ts (partagé) :
                          seul lien entre data/ et useAsyncData ; seo/useSeo.ts (partagé) :
                          useSiteSeo (défauts de la langue), usePageSeo (titre, description),
                          useUnindexedPage (page hors index, lue par app.vue : useIndexedPage)
    pages/                index, accessibilite (`/accessibilite`, `/en/accessibility` par
                          `i18n.pages` de nuxt.config.ts), travaux (`/travaux`,
                          `/en/work-in-progress`, hors index) ; fichiers partagés
    assets/css/           fonts.css (@font-face), tokens.css (tokens du handoff, thèmes, interface
                          des préférences), control-tokens.css (tokens ajoutés par décision :
                          bordure des contrôles D12, cible minimale D17), base.css (reset, focus,
                          réglages), motion.css (@keyframes partagés : glissement des onglets ;
                          durées hors handoff --dur-slide, --dur-egg-line, --dur-egg-bar,
                          --dur-preloader-*…, réduites avec les autres) ; fichiers partagés
  i18n/locales/<langue>/  libellés d'interface, fr/ et en/ : common.json (partagé) et un fichier
                          par section (shell, profile, status, experience, projects, recommendations,
                          ai) qui ne porte que son espace de clés ; mêmes clés dans les deux langues
                          (app/i18n-messages.spec.ts)
  public/                 fonts/<police>/ (woff2 + OFL.txt, D6), cv/CV-Julien-Lachaux-FR.pdf et
                          cv/CV-Julien-Lachaux-EN.pdf (D22, D82)
  scripts/clean-cv-pdf.sh nettoyage des métadonnées d'un CV PDF (qpdf en conteneur)
  test/                   parcours Playwright (*.e2e.ts) et leur support ;
                          support/e2e.ts : assistants communs des parcours (axe WCAG 2.2 AA,
                          préférences, palettes, tabsMode, gotoMounted, waitForHydration,
                          waitForSettledAnimations), exercés par e2e-support.e2e.ts ;
                          un nouveau parcours les importe au lieu d'en recopier une version
```

- **Couches** : la logique décide dans `domain/`, le composable relie l'état, le composant affiche.
  Un composant peut importer une fonction pure de `domain/`, jamais `data/` (sauf `HomePage`, `mapCv`) :
  D37, vérifié par `app/architecture-components.spec.ts`.
  Les auto-imports de Nuxt ne servent pas dans `domain/` ni `data/` : ces dossiers sont testés dans
  le projet Vitest `unit`, sans Nuxt, où un `ref()` non importé échoue. Les contenus viennent de
  l'API (`GET /cv?lang=` au build) ou de fixtures validées par `@siteperso/contracts`, jamais de
  `site-content.json` à l'exécution.
- **Règle « modules isolés » du front** : un agent de section n'écrit que dans
  `components/<section>/`, `composables/<section>/`, ses tests et ses fichiers de libellés
  `i18n/locales/{fr,en}/<section>.json` ; les fichiers partagés (configuration Nuxt, `app.vue`,
  `error.vue`, `layouts/`, `plugins/`, `components/annex/`, `composables/seo/`, `pages/`,
  `assets/css/`, `components/base/`, `data/`, `common.json`, configurations de test et de lint)
  sont réservés au lead-architecte (détail dans `.claude/agents/dev-front.md`).
- **i18n** : `@nuxtjs/i18n`, FR par défaut sans préfixe, EN sous `/en/...`
  (`prefix_except_default`), pas de redirection selon le navigateur ; `useLocaleHead` pose `lang`,
  `hreflang` (fr, en, x-default) et `canonical` en URL absolue (`NUXT_PUBLIC_I18N_BASE_URL`).
  Toute chaîne visible passe par `t()`, dans les deux langues au même commit : un texte ou un nom
  accessible écrit en dur dans un gabarit, ou un libellé anglais recopié du français hors liste des
  mots identiques, fait échouer `app/i18n-hardcoded.spec.ts` ; `test/pages.e2e.ts` cherche les
  libellés français dans les pages `/en`. Chemin anglais propre à une page : `i18n.pages`
  de nuxt.config.ts (`customRoutes: 'config'`, clé = nom de la route), liens par
  `localePath('/chemin-fr')`. Pas de `definePageMeta` dans une page : il laisse une branche que les
  tests de composants n'exécutent pas (gabarit par `routeRules` `appLayout`).
- **Référencement et pages annexes** : chaque page pose son titre et sa description par
  `usePageSeo` (pas de description par défaut : `useSiteSeo` n'en pose pas) ; l'accueil tire les
  siens de la vue du CV (`CvView.name`, `profile.title`, `seo.description` paramétrée) :
  aucun nom du titulaire écrit dans un libellé qu'une page peut lire au CV ; `og:title` suit le
  titre (`%s`), `og:url` et `og:locale` viennent de `useLocaleHead` ; pas d'`og:image`. `sitemap.xml`
  et `robots.txt` sont écrits à la fin du prérendu (`nuxt.config.ts`) depuis les canoniques et
  hreflang des pages générées (`domain/sitemap.ts`) : une page sans canonique (redirection, erreur)
  n'y entre pas, aucune liste de routes à tenir. Une page hors index (page « travaux en cours »)
  appelle `useUnindexedPage` : `noindex`, et app.vue n'y pose ni canonique, ni hreflang, ni
  `og:url`, ni `og:locale` ; une page qu'aucun lien n'atteint s'ajoute à `nitro.prerender.routes`.
  Pages 404 : `/404.html` (Nuxt, `experimental.prerenderErrorPages`) et `/en/404.html`
  (`domain/error-pages.ts`), servies par le proxy avec le statut 404 (le `sirv` des parcours répond
  404 sans corps ; `page.route` reproduit le proxy). Pages d'erreur serveur : `/50x.html` et
  `/en/50x.html` (`domain/server-error-page.ts`), rendues par `error.vue` puis privées de
  l'application au prérendu (seul le script de thème reste) : aucune hydratation, servies par le
  proxy pour 500, 502, 503 et 504 avec ce statut, à l'adresse demandée.
- **Accessibilité** : WCAG 2.2 AA (D4, SPEC § 10) ; vrais `button`, `a`, `input` + `label`, jamais
  de clic sur un `div` ; focus visible ; cibles de 44 px sur mobile et tablette, sauf les puces de
  techno (D17 : hauteur de la maquette, au moins 24 × 24 px par `--target-min`, WCAG 2.5.8) ;
  contrastes ≥ 4,5:1 dans les deux thèmes et en contraste renforcé ; une bordure qui identifie un
  contrôle (piste, contour de puce, segment, bouton secondaire, champ, panneau superposé) prend
  `--line-control` ou `--border-control` (≥ 3:1, D12, `control-tokens.spec.ts`), le `--line` du
  handoff restant décoratif ; `prefers-reduced-motion` ; tailles en `rem`. ESLint (`eslint-plugin-vue`, `eslint-plugin-vuejs-accessibility`, zéro avertissement)
  interdit `v-html` ; axe tourne dans chaque parcours Playwright (étiquettes WCAG 2.2 AA).
- **Préférences → CSS** : la seule interface est un jeu d'attributs posés sur `<html>`
  (détail en tête de `app/assets/css/tokens.css`) ; aucun composant ne calcule une couleur ou une
  taille en JS. `data-theme="sombre|clair"` (absent : suit `prefers-color-scheme`, repli sans JS ;
  le script de thème D5 le pose toujours), `data-contrast="renforce"` (avec `data-theme`),
  `data-text-size="100|115|130"` (facteur de la taille racine, tout en `rem`), `data-font="lisible"`
  (Atkinson Hyperlegible, téléchargée seulement alors), `data-spacing="augmente"` (WCAG 1.4.12),
  `data-links="soulignes"`, `data-motion="reduit|normal"` (absent : suit `prefers-reduced-motion` ;
  `normal` = choix explicite de garder les animations). Les composants utilisent les variables
  (`--bg`, `--text`, `--accent`…, `--font-sans`, `--font-mono`, `--font-size-*`, `--dur-*`,
  `--ease-*`), jamais une couleur, une police ou une durée écrite en dur ; aucune taille de texte en
  px (vérifié par `app/assets/css/tokens.spec.ts`, avec la fidélité au handoff et les contrastes des
  quatre palettes). Classes globales : `.skip-link` (lien d'évitement, visible au focus) et
  `.visually-hidden`. Polices dans `public/fonts/` (Fontsource 5.3.0, OFL), aucune requête tierce ;
  Space Grotesk et JetBrains Mono (sous-ensembles latins) préchargées par `nuxt.config.ts`.
  Polices de repli ajustées (D51 (4)) : faces `local()` de `fonts.css` (« Space Grotesk
  Fallback », « … Fallback Roboto », « JetBrains Mono Fallback »), descripteurs calculés par capsize
  et recalculés par `fonts-fallback.spec.ts` (jamais réglés à l'œil) ; citées par les piles
  `--font-sans` et `--font-mono` au bureau seulement, dans l'unique règle
  `@media (min-width: 1024px) { :root { … } }` de `tokens.css` (police du handoff, replis, générique
  du handoff : `fonts-desktop-stack.spec.ts`) ; sous 1024 px et dans `:root`, la pile du handoff
  reste (`tokens.spec.ts`). Une face de repli ajoutée à `fonts.css` se nomme « <police> Fallback… »
  et entre dans la pile du bureau.
- **Configuration et données personnelles** : valeurs publiques en `NUXT_PUBLIC_*`, figées au build,
  modèle `apps/web/.env.example` (à copier en `apps/web/.env`, jamais commité). L'adresse du bouton
  « Me contacter » est `NUXT_PUBLIC_CONTACT_EMAIL` (`useRuntimeConfig().public.contactEmail`) :
  jamais de vraie adresse dans le dépôt (code, tests, fixtures), placeholder `contact@example.org` ;
  vide ou invalide, la génération échoue (`AppShell`). Source du contenu en configuration privée
  (absente des pages) : `NUXT_CV_SOURCE` (`api` par défaut, ou `fixtures`) et `NUXT_API_BASE_URL`
  (sans `/api/v1`) ; une API injoignable fait échouer `nuxt generate` avec sa cause, jamais de repli
  sur les fixtures. Liens externes en `rel="noopener noreferrer"`.
- **CV PDF (D22, D82)** : seule exception à la règle des données personnelles, décidée par Julien :
  `apps/web/public/cv/CV-Julien-Lachaux-FR.pdf` et `CV-Julien-Lachaux-EN.pdf` sont ses CV tels quels,
  e-mail et téléphone visibles compris ; ce n'est pas une fuite et aucune revue ne le signale comme
  telle. Seule la localisation est
  retirée des métadonnées, titre, langue et balisage gardés (D67 ;
  `bash apps/web/scripts/clean-cv-pdf.sh <source> <destination>`, vérifié par `app/cv-pdf.spec.ts`).
  Le bouton « CV PDF » est un menu des deux versions (D44) : une version absente de `public/cv/`
  (liste relevée au build, `runtimeConfig.public.cvFiles`) reste affichée, inactive, avec
  « (bientôt) » (`app/domain/cv-link.ts`, `useCvLink`).
- **Thème sans flash (D5)** : script en ligne en tête (`app/domain/theme-script.ts`, posé par
  `nuxt.config.ts`) qui pose les attributs de `<html>` avant le premier affichage avec la table
  unique de `app/domain/root-attributes.ts` (partagée avec `usePreferencesSync`). Toute modification
  du script change son empreinte `THEME_SCRIPT_SHA256` (vérifiée par un test) ; la CSP la reçoit
  par `scripts/deploy/csp-hashes.mjs`, qui relève les empreintes sur les pages générées.
- **Préloader (D83)** : second script de tête (`app/domain/preloader-script.ts`, posé juste après
  celui du thème, empreinte `PRELOADER_SCRIPT_SHA256` vérifiée par un test) : classe `preloading`
  posée sur `<html>` seulement si `data-motion="normal"` et hors navigateur piloté
  (`navigator.webdriver` : les parcours du préloader le remettent à faux), retirée au plus tard après
  `PRELOADER_ELASTIC_MAX_MS` (5 485 ms, `app/domain/preloader.ts`), à toute touche et à tout appui ;
  surcouche `components/base/SitePreloader.vue` (app.vue, après `<NuxtLayout>`), plan calculé dans
  `app/domain/preloader.ts` depuis le DOM affiché. Formes en tracés SVG calculés image par image
  (`app/domain/preloader-morph.ts`), du centre de l'écran vers leur cible ; pastilles néon en
  `opacity` et `filter` ; aucun élément de la page ne change de place (surcouche en position fixe) ;
  la commande du bas s'efface d'un coup avant le fondu, jamais en opacité partielle (contraste relevé
  par axe, surcouche affichée). Parcours : `test/preloader.e2e.ts`, `preloader-blocks.e2e.ts`,
  `preloader-elastic.e2e.ts`, `preloader-mobile.e2e.ts` et `preloader-morph.e2e.ts`.
- **Mosaïque avant le montage (D49, D93)** : tant que la coquille n'a pas de mode (page générée,
  sans JavaScript), `AppShell` rend `TileGrid`, que sa CSS place en grille aux rectangles de
  `computeLayout` avec le Profil ouvert (px, `round()`) : dès 1244 px (`EXPANDED_MAX_WIDTH`,
  `SIDE_MIN_WIDTH` et `GAP`), Profil à gauche et quatre aperçus à droite ; de 1024 à 1243 px, Profil
  seul et centré ; sous 1024 px, les cinq contenus complets dans le flux, sans décor de tuile ni
  aperçu. Sans JavaScript au bureau, les cinq tuiles côte à côte, contenu complet, chacune défile
  (`scripting: none`, repli sur l'absence de `data-js`, D91). Le montage ne déplace rien au bureau
  (`tile-grid--placed`, positions calculées) et remplace la grille par les onglets sous 1024 px.
  Toute modification de la géométrie de `computeLayout` (ou de cette CSS) se reporte dans
  l'autre : `TileGrid-premount.spec.ts` évalue la CSS livrée et la compare à `computeLayout`,
  `test/hydration-shift.e2e.ts` compare avant et après le montage. La page générée n'a aucun
  attribut `style` (CSP). Un style de section qui surcharge celui d'un élément de base le fait par
  un sélecteur plus fort, jamais à spécificité égale : l'ordre des styles diffère entre la page
  générée (styles en ligne) et l'application chargée.
- **CSP stricte** : le site tourne sous `script-src 'self'` et `style-src 'self'` plus les
  empreintes des seuls éléments en ligne du HTML généré, sans `'unsafe-inline'` ni `'unsafe-eval'`.
  Donc rien dans le navigateur n'appelle `eval` ou `new Function` (Zod 4 le sonde à la construction de
  ses schémas : `@siteperso/contracts` n'est évalué qu'au build, source du CV importée à la demande
  dans `data/fetch-cv.ts` ; le build client de `nuxt generate` remplace
  `data/select-cv-source.ts` par `data/browser-cv-source.ts`, greffon de `nuxt.config.ts`, donc ni
  Zod, ni lecture de l'API, ni fixtures dans `_nuxt/`, vérifié par `test/client-bundle.e2e.ts` ; hors
  de `select-cv-source.ts`, le code du navigateur n'importe de `@siteperso/contracts` que des types, et
  n'importe ni `parse-cv.ts`, ni `api-cv-source.ts`, ni `fixture-cv-source.ts`), et aucun `<script>` ni `<style>` n'est injecté à l'exécution (`useHead`
  avec `innerHTML`, page d'erreur par défaut de Nuxt). Vérifié par `test/csp.e2e.ts` (politique
  recalculée sur les pages générées, document servi par `page.route`, témoin).
- **Tests** : deux projets Vitest dans `apps/web/vitest.config.ts`, `unit` (`app/domain/`,
  `app/data/`, `app/architecture.spec.ts`, environnement Node) et `nuxt` (tout autre
  `app/**/*.spec.ts` : composants, composables, pages, montés par `mountSuspended` de
  `@nuxt/test-utils`, application de test sur les fixtures avec l'adresse placeholder ; un test qui
  veut une autre configuration la pose par `useRuntimeConfig()`) ; `*.spec.ts` à côté du code.
  Couverture 100 % sur `apps/web/app` (`.ts` et
  `.vue`), mêmes règles que le back, dans `pnpm test:coverage`. Mutation Stryker sur `app/domain/` et
  `app/data/` (seuil 100). Parcours Playwright `test/**/*.e2e.ts` contre le site généré : un projet
  par taille d'écran (`mobile-390`, `tablette-834`, `fullhd-1920`, lot 148 ; les plages sans projet
  sont couvertes par des tests ciblés, `test.use({ viewport })`, tableau de `docs/05`), schémas clair
  et sombre, fr et en ; ils ne comptent pas dans la couverture (D3). Navigateurs dans le service
  docker `playwright` (image officielle épinglée par digest, même version que `@playwright/test`),
  le lanceur et le serveur statique (`sirv`) sur l'hôte ; `test:e2e` génère le site sur les
  fixtures (`pnpm --filter @siteperso/web generate:fixtures` : `NUXT_CV_SOURCE=fixtures`, adresse
  placeholder).
- Préchauffage (lot 83) : le `globalSetup` du projet `nuxt`, `test/support/warm-nuxt-app.ts`,
  transforme une fois, avant les workers, le graphe de l'application de test Nuxt (fichiers de
  préparation, dépendances ; dans `node_modules`, seuls les paquets de `server.deps.inline`), sinon
  payé à froid dans le `beforeAll` (10 s) des premiers fichiers (`HookTimeoutError`). Ne pas le
  retirer ; un paquet à transformer par Vitest s'ajoute à `server.deps.inline` du projet, que le
  préchauffage lit, jamais par une autre voie qu'il ne suit pas.
- Après un changement de `nuxt.config.ts` (module, i18n), relancer
  `pnpm --filter @siteperso/web exec nuxt prepare` (fait aussi par `pnpm install`, `dev` et
  `generate`) pour régénérer `.nuxt/` (types et tsconfig lus par le lint et le typecheck).
- Configuration du front dans `apps/web/.env` (modèle `apps/web/.env.example`), facultatif si
  l'environnement fournit les mêmes variables : `nuxt.config.ts` laisse l'adresse de contact et l'URL
  de l'API vides ; sans l'adresse, ou sans l'URL avec la source `api`, la génération échoue.
- `TEST_MAX_WORKERS` (entier positif ou pourcentage des cœurs) borne aussi les projets `unit` et
  `nuxt` de `apps/web/vitest.config.ts` (environnement, transmis par `passThroughEnv` de
  `turbo.json`, puis `.env` racine, dont c'est la seule clé lue) et les `workers` de
  `apps/web/playwright.config.ts` (environnement puis `.env` racine ; `--workers` l'emporte ; sans
  valeur, CI comprise, max(1, floor((cœurs logiques − 2) / 2)) ; invalide, Playwright s'arrête :
  `app/playwright-workers.spec.ts`).
- Réglages des parcours (D70), lus comme `TEST_MAX_WORKERS`, entiers positifs validés, défauts dans
  `apps/web/test/support/e2e-limits.ts`, valeurs de la CI dans ses workflows : `TEST_MAX_TEST_TIMEOUT`
  (délai d'un test, 60000 ms ; `--timeout` l'emporte), `TEST_MAX_FAILURES` (`maxFailures`, 3 ; 1 en
  CI), `TEST_MAX_TIMEOUT_RETRIES` (5). `test:e2e` passe par `test/support/e2e-run.mjs` : délai
  dépassé = code 75, journal `apps/web/e2e-runs.log`, relance proposée à +30 s, l'agent s'arrête et
  demande à Julien (AGENTS.md) ; au-delà du plafond, code 1. Pas de code 75 quand le rapport porte
  une erreur globale (hors d'un test) : ce n'est pas un délai dépassé.

```sh
pnpm --filter @siteperso/web generate        # pages statiques fr et en dans apps/web/.output/public
# Tests : toujours par les scripts racine, sous le verrou scripts/test-lock.sh (AGENTS.md)
pnpm test --filter=@siteperso/web            # unitaires + composants (projets unit et nuxt)
pnpm test:coverage --filter=@siteperso/web   # idem avec couverture, échoue sous 100 %
pnpm test:e2e --filter=@siteperso/web        # lint, typecheck, test:coverage, puis site généré
                                             # sur fixtures, Playwright + axe (navigateurs démarrés)
pnpm test:mutation --filter=@siteperso/web   # Stryker sur app/domain et app/data (CI, hors lot)
# Mutation des seuls fichiers touchés (chemins relatifs à apps/web) :
bash scripts/test-lock.sh pnpm --filter @siteperso/web exec stryker run --mutate <fichiers>
```

Parcours Playwright de quelques fichiers : pas d'arguments après `--`
(`pnpm --filter … test:e2e -- <args>` les ignore, `docs/agents-herdr.md` ; sous
`pnpm test:e2e --filter=…`, `turbo --dry=json` les montre remis aussi aux tâches dont dépend
`test:e2e` : build, lint, typecheck, test:coverage) ; générer le site
(`pnpm --filter @siteperso/web generate:fixtures`, et `generate:without-ai` pour
`test/ai-placeholder.e2e.ts`), puis (chemins relatifs à `apps/web`) :

```sh
bash scripts/test-lock.sh pnpm --filter @siteperso/web exec playwright test --workers=2 <fichiers>
```
