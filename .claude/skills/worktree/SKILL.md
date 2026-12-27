---
name: worktree
description: Worktrees de lot et isolation locale - emplacement, identité git du worktree, .env d'isolation des conteneurs (ports, projet compose), moteur de conteneurs (podman ou docker), TEST_MAX_WORKERS et réglages des parcours, verrou des tests, cache Turborepo commun (TURBO_CACHE_DIR) et sa purge, pre-commit et pre-push, arrêt des conteneurs en fin de lot. À utiliser pour créer ou préparer un worktree, isoler des vérifications parallèles ou nettoyer un lot.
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

Plusieurs agents travaillent en parallèle, mais N jeux de tests au plus tournent ensemble (mémoire et
disque de la machine). Les scripts racine de tests (`test`, `test:e2e`, `test:coverage`,
`test:mutation`, `hooks:test`, `husky:test`, `check`), le pre-commit et le pre-push passent par
`scripts/test-lock.sh <commande…>` : sémaphore à `TEST_LOCK_SLOTS` places (fichiers `flock`,
place 1 `${TEST_LOCK_FILE:-${XDG_RUNTIME_DIR:-/tmp}/siteperso-tests.lock}`, place n `<fichier>.n`),
commun à tous les worktrees de la machine. `TEST_LOCK_SLOTS` : environnement, puis `.env` racine du
worktree ; entier positif, défaut 2, ou `auto` = min(cœurs / 4, Go de mémoire / 8), au moins 1 (un
jeu avec `TEST_MAX_WORKERS=2` : unitaires complets mesurés à 2,6 Go le 14 déc., 8 Go réservés pour
les plus lourds, couverture avec e2e, Playwright, mutation ; poste, 16 cœurs et 31 Go : 3 places).
Un appel qui ne trouve aucune place attend et affiche une fois les détenteurs (worktree, pid, début,
lus dans `<fichier>.info`) ; un appel imbriqué (`check` → `hooks:test`) passe directement
(`TEST_LOCK_HELD=1`, posée par le verrou) ; `TEST_LOCK=0` le désactive (CI si besoin). Testé par
`.husky/tests/test-lock*.test.mjs`.

### Déport sur le runner (`TEST_RUNNER`, lot 146)

- `TEST_RUNNER=runq` (environnement, puis `.env` racine, même lecture que `TEST_LOCK_SLOTS`) : tout
  ce qui passe par `test-lock.sh` (pre-commit hors formatage et lint des fichiers indexés, pre-push,
  `pnpm test*`, `hooks:test`, `husky:test`, `check`) part par
  `runq-remote --project siteperso -- pnpm exec <commande…>` dans la file du runner (une tâche à la fois,
  ordre d'arrivée, tous worktrees et machines confondus), sortie en direct, code de la commande
  distante rendu (124 délai dépassé sur le runner, 130 annulée ; un 75 de `e2e-run.mjs`, D70, est
  rendu tel quel). Absent, vide ou `off` : verrou local, comportement inchangé ; autre valeur :
  code 2. Jamais de déport sous `TEST_LOCK=0` ni dans un appel imbriqué (`TEST_LOCK_HELD=1`, posée
  aussi par la file du runner).
- `pnpm exec` (décision de Julien du 18 déc. 2026) : sur le runner, la commande déportée n'a pas
  `node_modules/.bin` dans son `PATH` (le `sh -c` de `pnpm check` y rendait
  `sh: turbo: not found`, code 127) ; `pnpm exec` l'y ajoute, comme un script pnpm en local.
- Où le poser : dans le `.env` des worktrees de `vps-dev-1` seulement (processeur partagé : pre-push
  468 s sur place, 122 à 125 s par la file ; `pnpm check` n'y tient pas ses délais), jamais sur le
  poste de Julien ni en CI. Pour un essai, dans l'environnement de la commande
  (`TEST_RUNNER=runq pnpm husky:test`). `runq-remote`, l'hôte du runner et la clé sont hors dépôt
  (posés par Spillway) ; seul le nom de projet `siteperso` est dans le script.
- Runner indisponible (`runq-remote` rend 69, rien n'a tourné, ou est absent du `PATH`) :
  `TEST_RUNNER_FALLBACK` (même lecture) `local`, défaut, annonce le repli et lance la commande sur
  place sous le verrou local (avec `TEST_RUNNER=off`, pour qu'un `test-lock.sh` lancé par la
  commande ne reparte pas vers le runner), ou `fail`, code 69 ; autre valeur : code 2.
- Code 69 ambigu : `test-lock.sh` ne distingue pas le 69 de `runq-remote` (rien n'a tourné) d'une
  commande déportée qui sort elle-même en 69 (rare, `EX_UNAVAILABLE`). Elle a alors tourné : la
  sortie montre déjà `runq : démarrage de …` puis `runq : fin de … : code 69` avant le message de
  repli, et la commande est relancée sur place (ou 69 rendu avec `fail`). Ce n'est pas une panne
  du runner : lire l'échec dans la sortie distante, relancer au besoin avec `TEST_RUNNER=off` dans
  l'environnement de la commande. La levée de l'ambiguïté revient à `runq-remote` (hors dépôt) : à
  signaler, pas à contourner dans le script.
- `TEST_LOCK=0` ne se combine jamais avec un `TEST_RUNNER=runq` venu du `.env` :
  `TEST_LOCK=0 pnpm husky:test` tourne sur place, mais `.husky/tests/test-lock.test.mjs` lance le
  vrai script en ne retirant que `TEST_LOCK` et `TEST_LOCK_HELD` ; le script relit `TEST_RUNNER=runq`
  dans le `.env` et chaque cas part au vrai runner. Pour tester le verrou sans le runner :
  `TEST_RUNNER=off pnpm husky:test`.
- Transmis : l'instantané git de l'arbre de travail (fichiers suivis modifiés ou non, fichiers
  nouveaux non ignorés) avec la base `origin/develop` (pour `pnpm integrity`, ajout de `runq-remote`,
  hors dépôt), les arguments, un libellé (`<worktree>@<branche>`) et le sous-dossier.
  **Non transmis** : l'environnement et les fichiers ignorés (`.env`, `node_modules`, `dist`) ; le
  runner a les siens, et ses conteneurs (`pnpm check` y monte sa base et ses navigateurs : les ports
  du `.env` local n'y servent pas). La commande est journalisée sur le runner : **jamais de secret**
  dans une commande déportée.
- Pre-commit : l'instantané est l'arbre de travail (`git add -A` sur un index temporaire), pas le
  seul contenu de l'index ; avec un indexage partiel, typecheck et tests peuvent voir des
  modifications non indexées, contrairement à une exécution locale.
- Les rapports écrits par la commande (couverture, traces et captures Playwright, Stryker) restent
  sur le runner (`~/runq/work/siteperso`) ; les rapatrier serait un besoin nouveau, à remonter.
- Suivre la file : `runq-remote status` liste les tâches, une ligne chacune
  (`<rang>. <tâche> (<libellé>) | projet … | en cours depuis N min | … | <commande>` pour la
  tâche en cours, les suivantes attendent dans l'ordre) ; « File vide » sinon. La sortie de
  l'appel affiche `runq : démarrage de <tâche> (<libellé>) après N s d'attente` puis
  `runq : fin de <tâche> : code C, terminée, N s` : une attente longue avant le démarrage signifie
  qu'une tâche d'un autre worktree occupe le runner (la nommer par `status`), pas un blocage local.
  `runq-remote log <tâche>` relit la sortie d'une tâche, `runq-remote cancel <tâche>` l'annule
  (code 130 pour l'appelant) ; interrompre l'appel local (Ctrl-C) arrête aussi la tâche distante.

## Pre-commit et pre-push

- Pre-commit (`.husky/pre-commit`) : formatage et lint des seuls fichiers indexés (contenu de
  l'index), puis typecheck et tests unitaires des paquets touchés par les fichiers indexés et de
  leurs dépendants (`.husky/affected-checks.mjs` : un fichier des contrats retient contrats, API et
  front ; de l'API, l'API seule ; `db/`, l'API ; documentation et garde-fous seuls, rien, annoncé ;
  un fichier racine global, `turbo.json`, `tsconfig.base.json`, lockfile, `package.json` racine ou
  inconnu, tout le monorepo). Paquets entiers, jamais une sélection de tests dans un paquet ; un
  échec bloque. Journaux des seules tâches en échec (`--output-logs=errors-only`), complets.
- Pre-push (`.husky/pre-push`) : typecheck et tests unitaires de tout le monorepo, sous le verrou ;
  presque gratuit avec le cache commun quand rien n'a changé. E2e, couverture, lint complet :
  `pnpm check` (diagnostic) et la CI, filet complet.
- Husky lance les fichiers de `core.hooksPath` : s'il désigne le `.husky/_` du checkout principal,
  ce sont les hooks de la branche qui y est extraite (`develop`) qui tournent, pas ceux du worktree
  (pour essayer ceux du worktree : `sh -e .husky/pre-commit`). Le pre-commit garde l'ancienne passe
  complète dans un worktree sans `.husky/affected-checks.mjs`. `TEST_LOCK_SLOTS=auto` se pose
  dans le `.env` d'un worktree à jour, jamais dans l'environnement global : un `test-lock.sh`
  antérieur au lot 117 le refuserait (code 2).

## Cache Turborepo

Cache local commun à tous les worktrees de la machine (D69, remplace D13) :
`TURBO_CACHE_DIR=<chemin absolu>`, qui l'emporte sur `cacheDir` de `turbo.json` (vérifié avec
Turbo 2.11.14 : un worktree neuf sur le même commit rejoue ses 7 tâches, `FULL TURBO`, sans dossier
`.turbo`). `cacheDir` (`.turbo/cache` du worktree) reste le repli quand la variable manque (CI).

- Valeur : chemin absolu en clair, jamais `~` (non développé dans l'`env` d'un lanceur), jamais un
  lien symbolique ; dossier en droits 700. Poste : `/home/<utilisateur>/.cache/turbo/siteperso`.
- Où la poser (Turbo ne lit pas le `.env`) : environnement du lanceur. Onglet herdr de chaque agent
  (`env` de l'`argv` de `tab.new`, `docs/agents-herdr.md`), terminal de Julien (profil du shell),
  `spillway-env` sur vps-dev-1 ; ces deux derniers vivent hors du dépôt.
- Journaux rejoués : `cache hit, replaying logs` veut dire résultat repris d'une exécution sur le
  même contenu ; chemins, durées et heures affichés peuvent venir d'un autre worktree. Le résultat
  est juste (l'empreinte couvre entrées, dépendances, environnement déclaré) : ne pas conclure à
  un mauvais dossier, ne pas citer ces durées. `test:coverage`, `test:e2e`, `test:mutation` sont en
  `cache: false`.
- Sécurité : aucun `outputs` ne met en cache un `.env` ou un secret (`dist/**` des paquets ;
  `.output/**` du site statique, généré depuis `apps/web/.env`, qui ne porte aucun secret : source
  et URL de l'API, adresse de contact en placeholder ; `coverage/**` sans cache). Un artefact déposé par
  un autre worktree, ou tout processus du même compte, est rejoué sans contrôle : filet, la CI, qui
  n'a pas de cache partagé.
- Purge (proposition N = 14 jours, à trancher par Julien) : une entrée = trois fichiers
  (`<empreinte>.tar.zst`, `-meta.json`, `-manifest.json`) écrits ensemble ; l'âge est celui de
  l'écriture (`-mtime`), pas du dernier usage (pas de mise à jour à la relecture, `atime` peu fiable
  sous `relatime`) : au pire, une entrée encore utile est recalculée. Simulation puis suppression,
  chemin en clair :

  ```sh
  find /home/<utilisateur>/.cache/turbo/siteperso -type f -mtime +14 -print
  find /home/<utilisateur>/.cache/turbo/siteperso -type f -mtime +14 -delete
  du -sh /home/<utilisateur>/.cache/turbo/siteperso
  ```

Un fichier racine lu par une tâche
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
