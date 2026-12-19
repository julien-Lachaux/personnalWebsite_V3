# Brief devops-001 : vérifications déportées sur le runner par la file d'attente

Lot 146, lancé le 18 décembre 2026 par la session principale, sur la demande de Julien du 17 déc.
(carte Trello « [DevOps] Vérifications déportées sur le runner par la file d'attente
(test-lock.sh) », https://trello.com/c/LfX3gHBv). Source : brief remis à Julien le 17 déc.
(`brief-tests-sur-runner.md`, hors dépôt), complété par la carte. Destinataire : lead-architecte
(`scripts/test-lock.sh` et la doc des vérifications sont des fichiers partagés ; `.husky/` et
`.claude/skills/` sont protégés, portée « config »).

## But

Quand le déport est activé sur une machine, toute commande passée par `scripts/test-lock.sh` part
sur le runner, dans sa file (une tâche à la fois, ordre d'arrivée). `test-lock.sh` est déjà le point
de passage unique du pre-commit (typecheck et tests des paquets touchés), du pre-push, de
`pnpm test*` et de `pnpm check`. Le formatage et le lint des fichiers indexés du pre-commit restent
locaux (quelques secondes).

Mesures du 17 déc. 2026 : passe du pre-push 468 s sur `vps-dev-1`, 122 à 125 s par la file du
runner ; `pnpm check` échoue sur `vps-dev-1` par dépassement de délai (processeur volé à 45 %) et
passe sur le runner (1 h 37).

Côté machines, tout est en place hors dépôt : file `runq` sur le runner (projet `siteperso`),
commande `runq-remote`, alias SSH et clé restreinte sur `vps-dev-1`, posés par Spillway.

## Contrat de `runq-remote` (outil hors dépôt)

- `runq-remote [--project P] [--label L] -- <commande…>` : instantané git de l'arbre de travail
  (fichiers suivis modifiés ou non, fichiers nouveaux non ignorés), envoyé au runner, commande
  lancée dans la file, sortie en direct.
- Codes : celui de la commande distante ; 124 délai dépassé sur le runner ; 130 annulée ;
  **69** (EX_UNAVAILABLE) runner injoignable ou instantané non transmis (rien n'a tourné ; décision de Julien du 18 déc. 2026 : un code propre, distinct du 75 de `apps/web/test/support/e2e-run.mjs`, D70, qui reste un code de commande comme les autres) ; 2 usage.
- `runq-remote status`, `runq-remote cancel <tâche>`, `runq-remote log <tâche>`.
- Ne transmet que les arguments, le libellé et le sous-dossier : **ni l'environnement ni les
  fichiers ignorés** (`.env`, `node_modules`, `dist`). Le runner a les siens.
- Sur le runner, la file pose `TEST_LOCK_HELD=1` : pas de boucle possible.

## Tickets

**TR-1, `scripts/test-lock.sh`.** Après le passage direct (`TEST_LOCK=0`, `TEST_LOCK_HELD=1`,
inchangé : jamais de déport dans ces deux cas) et avant la prise d'une place :

- lire `TEST_RUNNER` dans l'environnement puis dans le `.env` racine, comme `TEST_LOCK_SLOTS`
  (même lecture : dernière affectation, guillemets et espaces de bord retirés) ; valeurs : absent,
  vide ou `off` = comportement actuel, **strictement inchangé** ; `runq` = déport ; toute autre
  valeur : message sur la sortie d'erreur, arrêt, code 2 ;
- avec `runq` : lancer `runq-remote --project siteperso -- "$@"` **sans `exec`** (son code doit
  être lu) et rendre son code ; **TR-1 bis** (décision de Julien du 18 déc. 2026, 14 h 57 UTC) :
  `runq-remote --project siteperso -- pnpm exec "$@"`, car la commande déportée n'a pas
  `node_modules/.bin` dans son `PATH` sur le runner (`sh: turbo: not found`, code 127, au
  `pnpm check` de TR-4 ; vert par `pnpm exec`, 64 min) ; la base `origin/develop` part avec
  l'instantané, par `runq-remote` (hors dépôt) ;
- code **69** et lui seul (rien n'a tourné ; un 75 ou tout autre code de la commande distante est rendu tel quel, sans repli) : selon `TEST_RUNNER_FALLBACK` (environnement puis `.env`,
  même lecture), `local` (défaut : message sur la sortie d'erreur, puis suite du script, donc
  verrou local et exécution sur place) ou `fail` (rendre 69) ; autre valeur : code 2 ;
- `runq-remote` absent du `PATH` avec `TEST_RUNNER=runq` : même traitement que 69.

**TR-2, tests.** Nouveau fichier à côté des tests existants de `test-lock.sh`
(`.husky/tests/test-lock-runner.test.mjs`), avec un faux `runq-remote` placé en tête d'un `PATH`
de test : déport quand `TEST_RUNNER=runq` (environnement, puis `.env`) ; arguments transmis tels
quels (espaces, guillemets, arguments vides) ; code de sortie rendu (0, 1, autre) ; repli local sur
69 (la commande tourne sur place, sous le verrou local) ; un 75 rendu par la commande distante est rendu tel quel, sans repli ; `fail` rend 69 ;
`runq-remote` absent = 69 ; valeur invalide de `TEST_RUNNER` ou de
`TEST_RUNNER_FALLBACK` rend 2 ; `off` et vide = comportement actuel ; aucun déport sous
`TEST_LOCK_HELD=1` ni sous `TEST_LOCK=0`. Chaque test isole son `.env` (le script lit celui du
dossier parent de `scripts/` : copier le script dans un dossier temporaire, comme les tests
existants le font pour le `.env`).

**TR-3, documentation.** `.env.example` (les deux variables, commentées, sans valeur active) ;
skill worktree (`.claude/skills/worktree/SKILL.md`, « Verrou des tests ») : `TEST_RUNNER=runq`
dans le `.env` des worktrees de `vps-dev-1` seulement, jamais sur le poste ni en CI ; page de doc
des vérifications (là où vivent déjà les règles des vérifications, sans créer de doublon) :
`runq-remote status`, `cancel`, `log`, lecture d'une attente, ce qui n'est pas transmis, où restent
les rapports. Le `git config runq.project siteperso` du clone de travail de `vps-dev-1` est posé par
la session principale (fait le 18 déc.), hors dépôt.

**TR-4, essais réels** (session principale, après TR-1 à TR-3) : un `pnpm check` lancé depuis
`vps-dev-1` avec `TEST_RUNNER=runq`, durée relevée ; deux vérifications lancées en même temps depuis
deux worktrees, qui passent l'une après l'autre (`runq-remote status` le montre) ; après fusion, un
commit et un push réels d'un lot du backlog. Ce `pnpm check` est le critère explicite de la carte,
lancé par la file du runner : ce n'est pas une vérification d'agent au sens de D26.

## Règles à tenir

- **Comportement strictement inchangé sans `TEST_RUNNER`** : poste de Julien, CI, worktrees sans la
  variable. Les tests existants `.husky/tests/test-lock*.test.mjs` ne se modifient pas : on en
  ajoute.
- **Aucun secret, clé, alias SSH ni adresse de machine dans le dépôt.** Le nom d'hôte du runner
  vient de la configuration de `runq-remote`, hors dépôt. Seul le nom de projet `siteperso` est
  écrit dans le script.
- **Ne jamais faire passer de secret dans une commande déportée** : elle est journalisée sur le
  runner. À rappeler dans la doc.
- `TEST_RUNNER` reste **hors du `.env` du worktree du lot** tant que TR-1 et TR-2 ne sont pas
  verts : les tests existants lancent le vrai script, qui lit le vrai `.env`, et appelleraient le
  vrai `runq-remote`. Pour essayer le déport, passer la variable dans l'environnement de la
  commande.
- Pre-commit : `runq-remote` envoie l'arbre de travail (`git add -A` sur un index temporaire), pas
  le seul contenu de l'index. Avec un indexage partiel, le résultat peut différer d'une exécution
  locale. Point ouvert à signaler au compte rendu, pas à contourner.
- Les rapports écrits par la commande (couverture, traces Playwright) restent sur le runner
  (`~/runq/work/siteperso`). Un besoin de les rapatrier est un besoin nouveau à signaler.
- `pnpm check` déporté monte ses conteneurs sur le runner : les ports du `.env` local ne servent pas
  à la tâche déportée.
- Accessibilité : sans objet (aucune interface).

## Vérifications attendues (D26)

`pnpm husky:test`, `pnpm hooks:test` si un garde-fou est touché, `pnpm lint:shell`, `pnpm lint`,
`pnpm format:check`, `pnpm integrity`. Commits qui touchent `.husky/` ou `.claude/skills/` :
trailer `Justification-test: <identifiant d'autorisation> <raison>`.

## Critères

TR-1 et TR-2 verts ; aucun changement sans `TEST_RUNNER` ; doc à jour ; `pnpm check` vert lancé
depuis `vps-dev-1` avec `TEST_RUNNER=runq` ; deux vérifications concurrentes passées l'une après
l'autre ; durées relevées dans le compte rendu.
