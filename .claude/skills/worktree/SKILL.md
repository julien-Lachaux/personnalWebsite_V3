---
name: worktree
description: Worktrees de lot et isolation locale - emplacement, identité git du worktree, .env d'isolation des conteneurs (ports, projet compose), moteur de conteneurs (podman ou docker), TEST_MAX_WORKERS et réglages des parcours, cache Turborepo par worktree, arrêt des conteneurs en fin de lot. À utiliser pour créer ou préparer un worktree, isoler des vérifications parallèles ou nettoyer un lot.
---

# Worktrees et isolation locale

## Emplacement

Les worktrees vivent hors du dépôt, dans un dossier commun à tous les projets de Julien :
`$HOME/Projets/WorkTrees/<projet>/lot<N>` (ici `$HOME/Projets/WorkTrees/personnalWebsite_V3/lotN`),
créés par la session principale seule :
`git worktree add -b lot/N-nom $HOME/Projets/WorkTrees/personnalWebsite_V3/lotN develop`.
Écrire `$HOME` et non `~` (le tilde n'est pas développé entre guillemets). Hors du dépôt : rien à
ignorer ni à exclure des outils (Prettier, ESLint, Vitest). Sur le VPS de dev :
`$HOME/Projects/WorkTrees/<projet>/lot<N>`. Un worktree existant reste où il est jusqu'à son retrait.

## Identité git

Chaque worktree de lot porte sa propre identité de commit, posée par l'orchestrateur à la création,
sans toucher à celle du dossier principal (`develop`, identité de Julien) :

```sh
git config extensions.worktreeConfig true          # une fois par clone, portée locale
git -C "$HOME/Projets/WorkTrees/<projet>/lotN" config --worktree user.name "IA Agent (<machine>)"
git -C "$HOME/Projets/WorkTrees/<projet>/lotN" config --worktree user.email "<adresse noreply>"
```

`<machine>` : `poste`, ou le nom de la machine distante (ex. `vps-prod-1-dev`). L'adresse réelle,
fournie par Julien, ne vit que dans la configuration des worktrees, jamais dans le dépôt. Jamais
`user.name` ni `user.email` en `--global` ou `--local` (ils changeraient l'identité du dossier
principal). Exception, le VPS de dev : son clone ne sert qu'aux agents, l'identité y est posée une
fois en `--local`. Sans identité, aucun commit ne passe sur une machine sans configuration globale.

## Isolation des conteneurs

Deux sessions ou agents qui vérifient en même temps (base de test ou navigateurs, ou `pnpm check`
local) isolent leurs conteneurs : chacun crée un `.env` à la racine de SON worktree (gitignoré) avec
`COMPOSE_PROJECT_NAME`, `POSTGRES_PORT` et `POSTGRES_TEST_PORT` propres (ex. `siteperso-v3-b`, 5442,
5443), plus `PLAYWRIGHT_PORT` (serveur de navigateurs) et `WEB_E2E_PORT` (site statique des
parcours du front), et un `apps/api/.env` dont `DATABASE_URL` pointe sur son `POSTGRES_PORT`.
`docker-compose.yml` (postgres :5432, postgres-test :5433 en tmpfs, playwright :3100 par défaut),
`apps/api/vitest.config.ts` et `apps/web/playwright.config.ts` lisent ce `.env` racine ;
`pnpm db:down` n'arrête alors que ses conteneurs. La session front prend la plage 58xx.

Poste : Fedora (KDE), plus WSL2 ; Podman avec un fournisseur compose (`docker-compose` ou
`podman-compose`, que `podman compose` appelle) ou Docker avec `docker compose` ; pnpm >= 12.23.0.
Moteur de conteneurs : les scripts locaux (`db:up`, `db:test:up`, `e2e:browsers:up`, `db:down`,
`stack:*`, `clean-cv-pdf.sh`, `lint:workflows` et `lint:shell` par `scripts/ci/static-analysis.sh`) passent par
`scripts/container-engine.sh` : `CONTAINER_ENGINE=podman|docker` de l'environnement, sinon du `.env`
racine du worktree (client docker sans démon, comme vps-dev-1 : `podman`, aucune variable en préfixe),
sinon docker s'il est installé (CI), sinon podman (poste de Julien) ; un `docker` qui est en fait podman
(`podman-docker`) compte pour podman. Sous podman, la pile locale ajoute `docker/compose.podman.yml`.
Seul le déploiement de production (`scripts/deploy/common.sh`) reste sur docker.

## Charge machine : `TEST_MAX_WORKERS`

Entier positif ou pourcentage des cœurs (`4`, `50%`) : borne les processus Vitest de l'API
(unitaires et e2e ensemble) dans `test`, `test:e2e` et `test:coverage`, et ceux du front, et les
`workers` des parcours Playwright. Dans le `.env` racine du worktree ou l'environnement de la
commande (`TEST_MAX_WORKERS=4 pnpm test:e2e`), qui l'emporte ; Turborepo la transmet sans l'ajouter
à la clé de cache (`passThroughEnv`). Sans valeur, en CI compris : défaut de Vitest (cœurs moins
un) ; pour Playwright, max(1, floor((cœurs logiques − 2) / 2)) (D70). Ignorée sous Stryker ;
`--maxWorkers=<n>` ou `--workers` l'emporte ; une valeur invalide arrête l'outil avec un message.

Autres réglages des parcours Playwright (D70), lus de la même façon (environnement, puis `.env`
racine), entiers positifs validés, transmis par Turborepo ; la CI pose les siens dans ses workflows :
`TEST_MAX_TEST_TIMEOUT` (délai d'un test, 60000 ms), `TEST_MAX_FAILURES` (arrêt après N échecs, 3 ;
1 en CI) et `TEST_MAX_TIMEOUT_RETRIES` (relances proposées après un délai dépassé, 5). Défauts dans
`apps/web/test/support/e2e-limits.ts`. Sur un délai dépassé, `test:e2e` sort avec le code 75 :
s'arrêter et demander à Julien avant de relancer (AGENTS.md, exception aux délais).

## Verrou des tests

Plusieurs agents travaillent en parallèle, mais leurs tests ne tournent jamais ensemble (mémoire et
disque de la machine). Les scripts racine de tests (`test`, `test:e2e`, `test:coverage`,
`test:mutation`, `hooks:test`, `husky:test`, `check`) et le pre-commit passent par
`scripts/test-lock.sh <commande…>` : verrou `flock` exclusif sur
`${TEST_LOCK_FILE:-${XDG_RUNTIME_DIR:-/tmp}/siteperso-tests.lock}`, commun à tous les worktrees de la
machine. Un appel qui trouve le verrou pris attend et affiche une fois qui le tient (worktree, pid,
début, lus dans `<fichier>.info`) ; un appel imbriqué (`check` → `hooks:test`) passe directement
(`TEST_LOCK_HELD=1`, posée par le verrou) ; `TEST_LOCK=0` le désactive (CI si besoin). Testé par
`.husky/tests/test-lock.test.mjs`.

## Cache Turborepo

Chaque worktree a le sien, `.turbo/cache` à sa racine (`cacheDir` de `turbo.json`) : sans lui,
Turborepo partagerait le cache du checkout principal et rejouerait le journal d'un autre worktree.
Un premier `pnpm check` dans un worktree neuf exécute donc tout. Un fichier racine lu par une tâche
en cache s'ajoute à `globalDependencies` (`tsconfig.base.json`, `eslint.config.js`, `.npmrc`,
`pnpm-workspace.yaml`), un fichier ignoré par git qu'elle lit à ses `inputs` (ex.
`apps/web/.env.test` pour `@siteperso/web#test`) : sinon le modifier n'invalide rien. Journaux de
commandes des agents : un nom propre au lot (`check-<lot>.log`), jamais un nom générique partagé.

## Fin de lot

Avant que l'orchestrateur ne retire un worktree : `pnpm db:down` dans ce worktree (et
`pnpm stack:down` après un essai de la pile locale ; `--volumes` supprime aussi sa base), sinon son
PostgreSQL de test et son serveur Playwright tournent encore. `pnpm env:orphans` liste les projets
`siteperso-v3-*` dont le worktree n'existe plus (simulation), `--confirm` les arrête. Sous Podman :
ne jamais tuer un processus podman ni l'interrompre par `timeout`, une seule pile complète à la fois.
Retrait du worktree et de la branche locale : session principale seule (skill `livrer-un-lot`).
