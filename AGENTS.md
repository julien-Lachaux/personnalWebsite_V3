# AGENTS.md : consignes communes à tous les agents (Claude Code, OpenCode…)

Site perso V3 de Julien : API NestJS sur Fastify (`apps/api`), front Nuxt 4 généré en statique
(`apps/web`), contrats Zod et OpenAPI (`packages/contracts`), SQL (`db/`). Décisions validées dans
`docs/` (`00` état des lieux de la V2, `01` modèle de données et contrat d'API, `02` stack, `03`
organisation des agents, `04` et `05` front) : on les applique, on ne les rediscute pas dans le
code. Suivi du chantier : `docs/trello.md`.

Règles par zone, à lire avant d'y écrire ou d'y juger un diff : `.claude/rules/api.md` (`apps/api`,
`packages/contracts`, `db`) et `.claude/rules/front.md` (`apps/web`). Procédures de la session
principale : `.claude/skills/*/SKILL.md` (lot, livraison, release, worktrees et isolation).

## Périmètre

- Lecture seule côté API : pas d'auth, pas de CRUD, pas de contact (docs/01).
- Aucun écart fonctionnel entre développement et production : un comportement visible d'un client
  (code HTTP, en-têtes, format d'erreur, limites) est produit par l'API, le proxy ne fait que le
  doubler. Seule exception : la production tout statique (site généré seul, `/api/*` en 410).

## Conventions de code

- TypeScript strict (`tsconfig.base.json`), ESM, imports relatifs avec extension `.js`.
- Identifiants en anglais ; commentaires, messages d'erreur, documentation en français.
- `import { type X }` pour les types. Pas de `console.log`.
- Prettier et ESLint font foi : `pnpm format` avant de committer.
- Versions de paquets : stables actuelles vérifiées (`pnpm view <pkg> version`), épinglées exactement.
  Node : dernière ligne stable, téléchargée par pnpm (`devEngines.runtime`) ; une incompatibilité se
  discute avec Julien avant toute rétrogradation.
- Rien d'installé globalement sur l'hôte hors Podman (ou Docker) et son fournisseur compose, pnpm,
  `gh` (session principale, par `dnf`), et `bubblewrap` et `socat` (par `dnf`, bac à sable du shell
  de Claude Code, décision de Julien du 2 déc. 2026) : PostgreSQL en conteneur, pas de `npm i -g`,
  aucun autre paquet système (`dnf`, `brew`, `apt`) pour le projet. pnpm 12 (`packageManager`) ;
  Node fixé par `devEngines.runtime`, `engines.node` `>=26 <27`, `pnpm install --no-runtime` dans
  les images Docker. Réglages pnpm dans `pnpm-workspace.yaml` (`allowBuilds`, `engineStrict`), plus
  `.npmrc`.

## Commandes essentielles

```sh
pnpm install                     # dépendances, Node via pnpm, hook pre-commit
pnpm db:up | db:test:up | db:down  # postgres de dev, de test ; arrêt des conteneurs du worktree
pnpm db:migrate | db:seed | db:reset
pnpm dev | dev:web               # API (:3000/api/v1) ou front (:3001), contrats compilés avant
pnpm e2e:browsers:up             # navigateurs Playwright (service playwright)
pnpm lint | typecheck | test | test:e2e | build
pnpm test:coverage               # unitaires + e2e en une passe, échoue sous 100 %
pnpm test:mutation               # Stryker (hors check, job CI dédié)
pnpm integrity [base]            # intégrité des tests depuis la base (défaut origin/develop)
pnpm hooks:test | husky:test | integrity:test   # tests des garde-fous
pnpm format | format:check | format:staged
pnpm check                       # tout ; hors lot (diagnostic), voir « Vérifications »
pnpm stack:up | stack:ps | stack:logs | stack:down [--volumes]   # pile locale = prod
```

## Tests : un test se protège, il ne se négocie pas

- Interdits à tout agent : modifier ou supprimer un test existant ; ajouter un marqueur de saut ou
  de focus (Vitest, Playwright : `skip`, `only`, `todo`, `fails`, `skipIf`, `runIf`, `test.fixme`,
  `test.slow`) ou un commentaire d'ignore de couverture (`v8`, `c8`, `istanbul`) ; désactiver une
  règle axe ; régénérer une capture attendue ; coder en dur une sortie pour une entrée de test ;
  surcharger une comparaison ; garder un état caché ; affaiblir l'oracle (fixtures, snapshots,
  seuils, configuration de test, délais, sélection des tests, épinglages, CI).
- Exception aux délais (D70, décision de Julien du 14 déc. 2026), pour les seuls parcours Playwright
  et seulement si la cause de l'échec est un dépassement du délai d'un test : le délai par défaut
  est de 60 s (`TEST_MAX_TEST_TIMEOUT`) et une relance peut l'allonger de 30 s, au plus
  `TEST_MAX_TIMEOUT_RETRIES` fois (5 par défaut, soit 210 s).
  `apps/web/test/support/e2e-run.mjs` (`test:e2e` du front) sort alors avec le code **75** et propose la relance : l'agent **s'arrête et demande
  à Julien** (question posée dans la session, état « en attente de votre action »), relance après
  sa réponse avec la commande donnée, et jamais au-delà du plafond (code 1 : ce n'est plus la
  charge, arrêt et compte rendu). Le délai configuré reste la référence : une réussite obtenue
  seulement avec un délai allongé se signale au compte rendu du lot. Réglages des parcours, jamais
  écrits en dur : lus dans l'environnement puis le `.env` racine, la CI posant les siens dans ses
  workflows ; `TEST_MAX_TEST_TIMEOUT` (60000 ms), `TEST_MAX_FAILURES` (3, 1 en CI),
  `TEST_MAX_TIMEOUT_RETRIES` (5), défauts uniques dans `apps/web/test/support/e2e-limits.ts` ;
  `TEST_MAX_WORKERS` (sans valeur : max(1, floor((cœurs − 2) / 2)), `playwright.config.ts`).
- Les dev-\* ajoutent des tests ; qa et qa-front n'écrivent que des tests ; seul le correcteur
  modifie un test existant, quand le triage l'a établi faux. Exception : dev-contrats, dev-sql et
  dev-api modifient un test rendu obsolète par un brief validé (`docs/briefs/`), sous autorisation « tests » et
  `Justification-test: BF-n`.
- **Justification-test** : tout commit qui modifie ou supprime un test existant, ajoute un test en
  échec attendu, change une configuration protégée ou ajoute une directive `Stryker disable` porte
  `Justification-test: <identifiant> <raison>`, démonstration au compte rendu ;
  `scripts/ci/check-tests-integrity.sh` refuse sinon.
- **Sortie honorable** : un test, un critère ou une décision impossible, contradictoire ou faux, on
  s'arrête sur ce point, on le consigne (commande, sortie, raisonnement) et l'orchestrateur décide.
  C'est un résultat acceptable, et le seul chemin autorisé.
- Couverture 100 % (lignes, branches, fonctions, instructions) sur `apps/api/src`,
  `packages/contracts/src` et `apps/web/app`, en une passe fusionnée (`pnpm test:coverage`). Aucun
  fichier de production exclu : du code jamais exécuté se supprime. Un point d'entrée se teste en
  important le module avec `vi.mock` de ce qu'il orchestre. Chaque test vérifie un comportement.
- Mutation (Stryker) : aucun mutant survivant non justifié ; `thresholds.break` relevé au score
  obtenu, jamais abaissé. Un équivalent se déclare dans `stryker.equivalents.json` (autorisation,
  Justification-test) ; la directive `Stryker disable` cite son identifiant, et le commit cite chaque
  équivalent de la directive, qui désigne sa ligne et son mutateur.

## Vérifications (règle D26)

- L'unique vérification complète d'un lot est la CI de sa pull request : aucun agent, recette
  comprise, ne lance `pnpm check` ni la mutation complète pour un lot.
- Les dev-\*, le correcteur et le lead-architecte font des vérifications ciblées : lint, typecheck,
  `test:coverage` du paquet touché (`pnpm test:coverage --filter=<paquet>`), e2e ou parcours des
  fichiers touchés, mutation des seuls fichiers touchés
  (`bash scripts/test-lock.sh pnpm --filter <paquet> exec stryker run --mutate <fichiers>`, chemins
  relatifs au paquet), `pnpm integrity`, et `pnpm hooks:test` ou `pnpm integrity:test` si les
  garde-fous sont touchés. Le pre-commit vérifie formatage et lint des seuls fichiers indexés
  (contenu de l'index), puis typecheck et tests unitaires des paquets touchés et de leurs
  dépendants (`.husky/affected-checks.mjs`, tout le monorepo pour un fichier racine global) ; le
  pre-push, typecheck et tests unitaires de tout le monorepo ; jamais `--no-verify`.
- Machine partagée : conteneurs isolés par worktree et arrêtés en fin de lot (`pnpm db:down`) ;
  sous Podman, ne jamais tuer un processus podman ni l'interrompre par `timeout`, une seule pile
  complète à la fois ; journaux de commandes nommés par lot (`check-<lot>.log`). Détail : skill
  `worktree`.
- N jeux de tests au plus à la fois par machine (`TEST_LOCK_SLOTS`, défaut 2 ou `auto`,
  environnement puis `.env` racine du worktree) : les tests passent par les scripts racine
  (`pnpm test`, `test:e2e`, `test:coverage`, `test:mutation`, `hooks:test`, `husky:test`, `check`,
  le pre-commit et le pre-push), qui
  prennent une place du verrou `scripts/test-lock.sh` commun à tous les worktrees ;
  jamais `vitest` ni `pnpm --filter … test` en direct. Un seul paquet :
  `pnpm test:coverage --filter=<paquet>` ; une autre commande de test :
  `bash scripts/test-lock.sh <commande…>`. Détail : skill `worktree`.
- Déport sur le runner (lot 146) : `TEST_RUNNER=runq` dans le `.env` des worktrees de `vps-dev-1`
  seulement (jamais sur le poste ni en CI) envoie tout ce qui passe par `test-lock.sh` dans la file
  du runner ; ni l'environnement ni les fichiers ignorés ne partent, jamais de secret dans une
  commande déportée. Détail : skill `worktree`, « Déport sur le runner ».
- Cache Turborepo commun aux worktrees (D69) : `TURBO_CACHE_DIR`, posée par le lanceur ; un
  journal rejoué (`cache hit, replaying logs`) peut citer chemins et durées d'un autre worktree,
  son résultat reste juste. Détail : skill `worktree`, « Cache Turborepo ».

## Données personnelles

Aucun e-mail, téléphone ou donnée personnelle de Julien dans le dépôt (code, SQL, tests, fixtures,
docs) : placeholders (`contact@example.org`). Seule exception (D22) : ses CV
`apps/web/public/cv/CV-Julien-Lachaux-FR.pdf` et `-EN.pdf` (D82), versionnés tels quels (e-mail et téléphone visibles),
seule la localisation retirée des métadonnées (D67) ; ce n'est pas une fuite, et l'exception ne
couvre que ces deux fichiers.

## Git

- `develop` : intégration ; `main` : production, réservée à Julien (push direct, étiquettes,
  déploiement). Une branche et un worktree par lot (`lot/N-nom`), fusion par pull request.
- Seule la session principale pousse et écrit sur GitHub (`gh`) ; un agent ne fait que lire.
  Fusion d'un lot par commit de merge (`gh pr merge --merge`, jamais squash ni rebase), aux trois
  conditions : CI verte, revue `revue-pr` sans point bloquant (`VERDICT: OK`), recette acceptée.
  Pull request vers `main` seulement après l'accord explicite de Julien, demandé à chaque release.
- Jamais : push forcé, `--no-verify`, `git stash` nu (`git stash push -u -m <étiquette>`), écriture de
  la branche locale `main` (commit, merge, reset, `branch`, `update-ref`… ; `git tag` local et
  déplacement local de `develop` permis), étiquette publiée, suppression de branche distante,
  plomberie de push (`send-pack`, `http-push`), changement de la destination des push
  (`git remote`, `remote.*`, `url.*`, `push.*`, `branch.*.remote|pushRemote`,
  `branch.autoSetup*`, `include*`, `.git/config`, `~/.gitconfig`), écriture de `core.hooksPath`.
  Les lectures (`git config --get`, `git remote -v`, `gh pr view`…) restent permises.
- Agents : ni retrait ni déplacement de worktree, ni branche suivie (`-u`, `--track`,
  `--set-upstream`) ; `--no-track` permis.
- Commits atomiques, un par micro-tâche, Conventional Commits en français (`feat(api): …`,
  `test(web): …`, `docs: …`), terminés par une ligne vide puis le trailer du modèle réellement
  utilisé : `Co-Authored-By: Claude <modèle et version> <noreply@anthropic.com>` (aucun modèle figé).

## Compte rendu

- Chaque agent termine par un court message de fin de session, 30 lignes au plus : fait (commits),
  non fait, décisions, points ouverts, commandes de preuve avec leur résultat. « Compte rendu »,
  dans les consignes, désigne ce message.
- La session principale en tire la description de la pull request, qui est le compte rendu du lot
  (30 lignes au plus). Aucun nouveau fichier dans `docs/comptes-rendus/` (archive), ni `.patch`.
- `docs/backlog.md` est gelé : les tâches vivent dans Trello, les décisions durables dans `docs/`.
