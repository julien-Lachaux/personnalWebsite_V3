# Brief front-001 : parcours Playwright sur trois tailles d'écran

Lot 148, 19 déc. 2026. Carte Trello : https://trello.com/c/1okPiWVl (177). Décision de Julien du
17 déc. 2026. Le brief remis ce jour-là est introuvable : celui-ci est refait depuis la carte, par
la session principale, le 19 déc. 2026.

## Cadre

- Machine : vps-dev-1. Worktree : `/home/spillway-agent/worktrees/personnalWebsite_V3/lot-148-playwright-trois-tailles`.
- Branche : `lot/148-playwright-trois-tailles`, partie de develop `844f93d`. Ne pas pousser (la
  session principale livre depuis le poste).
- Isolation (`.env` racine) : compose `siteperso-v3-lot148`, ports 6481 (postgres), 6482
  (postgres de test), 6483 (Playwright), 6484 (site des parcours), `CONTAINER_ENGINE=podman`.
- `TEST_RUNNER=runq` : tout ce qui passe par `scripts/test-lock.sh` part sur la file du runner
  (une seule place, partagée avec la recette de la release 3.2.0). Ne jamais combiner avec
  `TEST_LOCK=0` (carte 183). Ne jamais passer de secret dans une commande.
- Ne pas toucher à l'environnement Spillway `recette-develop-3-2-0` ni aux conteneurs
  `siteperso-v3-*` qui ne sont pas ceux du lot.

## But

Les parcours Playwright ne tournent plus que sur `mobile-390`, `tablette-834` et `fullhd-1920`.
`portable-1024`, `desktop-1280`, `grand-1440` et `ultra-3440` sont retirés. Condition : chaque point
de rupture du CSS reste couvert, par un projet ou par un test ciblé, et aucune assertion n'est
perdue.

Mesure du 17 déc. 2026 (8 vCPU, `TEST_MAX_WORKERS=2`) : `pnpm check` 1 h 37, dont environ 90 min de
parcours ; 841 tests sur 7 projets, soit 5 887 exécutions. 1280, 1440, 1920 et 3440 sont du même
côté de tous les points de rupture. Plages sans projet après le retrait : 672 à 767 px et 1200 à
1279 px (déjà le cas), 1024 à 1199 px (nouvelle).

## Tickets

### PW-1 : trois projets (lead-architecte, autorisation « config »)

- `apps/web/playwright.config.ts` : `viewports` réduit à `mobile-390`, `tablette-834`,
  `fullhd-1920`.
- Les fichiers propres au bureau (`test/side-column-preview.e2e.ts`, `test/side-previews.e2e.ts`,
  `test/ai-placeholder.e2e.ts`, et tout autre fichier qui lit `testInfo.project.name`, dont
  `test/v7-ai-reflow-320.e2e.ts`) ne tournent que dans le ou les projets où ils vérifient quelque
  chose, par `testMatch` ou `testIgnore` par projet. Aucun marqueur de saut.

### PW-2 : aucun test muet (qa-front, autorisation « tests », `Justification-test`)

- Les sorties silencieuses `if (testInfo.project.name !== …) return` disparaissent : le fichier ne
  tourne que là où il vérifie (PW-1), et tout test qui tourne vérifie quelque chose.
- Les tests comparés aux planches 1280 se mettent eux-mêmes en 1280 × 844 par
  `test.use({ viewport })`, dans le projet `fullhd-1920`.
- **Interdit** : `test.skip`, `test.fixme`, `test.only` et tout autre marqueur (AGENTS.md, garde-fous
  sans autorisation possible). La carte parlait de `test.skip` : remplacé par ce qui précède,
  décision de Julien du 19 déc. 2026.
- Aucune assertion perdue : liste des déplacements (fichier, test, ancien projet, nouveau projet ou
  viewport) dans le compte rendu.

### PW-3 : couverture des points de rupture (lead-architecte puis qa-front)

- Relevé des points de rupture du CSS (`apps/web/app`, media queries et conteneurs) et tableau
  « point de rupture → projet ou test ciblé qui le couvre », dans `docs/05-front-organisation.md`
  ou à côté des tests (au choix du lead-architecte, renvoi depuis la doc).
- Tests ciblés (`test.use({ viewport })`) pour les plages sans projet, en premier 1024 à 1199 px.
- Garde-fou : un nom de projet cité dans un test ou dans la CI qui n'existe pas dans
  `playwright.config.ts` fait échouer (test unitaire ou script, par exemple à côté de
  `scripts/ci/check-front-matrix.mjs`).

### PW-4 : CI et règles de branche (dev-devops, autorisation « config »)

- `.github/workflows/ci.yml` : matrice du job des parcours réduite aux trois projets ; ce qui
  dépendait de `desktop-1280` (artefacts, condition `matrix.project == 'desktop-1280'`) repris sur
  `fullhd-1920`.
- `docs/github/rulesets/develop.json` et `main.json` : contrôles requis alignés (les quatre
  contrôles retirés ne répondront plus).
- Documentation : `docs/` et skill worktree si les tailles y sont citées.
- **Julien appliquera les nouvelles règles de branche juste avant la fusion** : ne rien appliquer
  sur GitHub.

## Ordre

1. lead-architecte : verse ce brief dans `docs/briefs/front-001-playwright-trois-tailles.md`
   (premier commit, `docs:`), puis PW-1 et le relevé de PW-3 (tableau, garde-fou).
2. qa-front : PW-2 et les tests ciblés de PW-3.
3. dev-devops : PW-4.

Chaque agent ne fait que sa part et s'arrête.

## Vérifications (D26)

- Ciblées : lint, typecheck, `pnpm test:coverage --filter=@siteperso/web` si du code de test ou de
  support change, parcours des fichiers touchés (`pnpm --filter @siteperso/web run test:e2e
  <fichiers>`, par le verrou), `pnpm integrity`, `node scripts/ci/check-front-matrix.mjs`.
- Pas de `pnpm check` ni de suite complète des parcours depuis le lot. La mesure avant et après
  se fait sur la CI : durée des jobs des parcours de la PR contre un run récent de develop.
- Code 75 sur un délai dépassé : s'arrêter et attendre la réponse (AGENTS.md, D70).
- Premier commit et premier push réels avec `TEST_RUNNER=runq` : noter dans le compte rendu la
  durée du pre-commit et ce que montre `runq-remote status` (essai TR-4).

## Fin attendue

Message de fin de 30 lignes au plus dans la session (AGENTS.md, « Compte rendu ») : commits, non
fait, décisions, points ouverts, commandes de preuve avec leur résultat. Puis arrêt. Aucun fichier
de compte rendu.

## Autorisations (accord de Julien du 19 déc. 2026, jusqu'au 20 déc. 9 h 55 UTC)

- `e5b3f74d` : lead-architecte, config, PW-1, `apps/web/playwright.config.ts`.
- `97ee7e26` : qa-front, tests, PW-2, `apps/web/test/side-column-preview.e2e.ts`,
  `side-previews.e2e.ts`, `ai-placeholder.e2e.ts`, `v7-ai-reflow-320.e2e.ts`.
- `9c29c091` : dev-devops, config, PW-4, `.github/workflows/ci.yml` (les rulesets ne sont pas
  protégés).

Ligne de commit : `Justification-test: <identifiant> <raison>`. Un autre fichier protégé à toucher :
s'arrêter et le dire, la session principale demandera l'autorisation.
