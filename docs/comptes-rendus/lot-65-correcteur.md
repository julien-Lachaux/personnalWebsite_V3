# Lot 65 : correcteur (suites non bloquantes des revues)

| Finding | Commit | Ce qui change | Preuve |
| --- | --- | --- | --- |
| L65-01 | 1e6de19 | `scripts/env-orphans.sh` : avec `--confirm`, un projet dont `ps` ne rend aucun conteneur est signalé (« déjà disparu ») et sauté, sans `stop` ni `rm` sans argument | Nouveau `apps/api/test/env-orphans-vanished.e2e-spec.ts` (faux `podman`, `timeout` 30 s, aucun rappel de l'outil simulé) : en échec avant (`stop`, `rm` nus), vert après ; `env-orphans.e2e-spec.ts` inchangé et vert ; `lint:shell` vert |
| L65-02 (RCB-2, purge) | 7c2abfd | `purgeDeletedEntities` contrôle, dans la transaction et avant toute écriture (simulation comprise), qu'aucun groupe de compétences à purger n'est retenu par des compétences qui ne partent pas dans la même purge | Nouveau `apps/api/test/db/deleted-entities-references.e2e-spec.ts` (4 cas) : 3 en échec avant, verts après ; ancien test « annule tout » inchangé et vert ; couverture 100 % du fichier ; lint, typecheck verts |
| L65-03 | 7a91671 | `work-in-progress.e2e.ts` importe `PUBLIC_DIR` de `support/csp-watch.ts` (même valeur) | lint et typecheck du front verts ; Playwright non lancé (brief) ; `Justification-test` dans le commit |

## Décisions
- L65-02 : refus de toute la purge avant d'écrire (et non purge partielle). C'est la solution la plus simple qui garde la
  transaction cohérente : un seul contrôle SQL, pas de purge à moitié. Le message nomme le groupe et les compétences
  qui le retiennent, et garde le préfixe « Purge annulée (rien n'a été supprimé) : » et le nom de la table
  `skill_groups`, que l'ancien test, non modifiable, exige par expression régulière. Le contrôle vaut aussi pour la
  simulation, qui annonce donc le refus que subirait `--confirm`.
- Le contrôle compte comme « retenant » toute compétence non purgeable dans la même purge (active, ou marquée trop
  récemment), pas seulement les actives : c'est la condition exacte de l'échec de la clé `restrict`.

## Non fait / points ouverts
- Mutation de `deleted-entities.ts` : Stryker n'exécute que les unitaires (« No tests were found », `vitest.related`) ;
  ce fichier n'est atteint que par les e2e, donc hors du périmètre de la mutation du dépôt. Rien à relever.
- `test:coverage` complet de l'API : 4 échecs de `test/deploy-scripts.e2e-spec.ts` (`backup.sh`, `update.sh`), aussi sans mes
  changements (vérifié à l'arbre propre) : ces scripts refusent un dépôt hors `main`. Sans lien avec ce lot ; la
  couverture du fichier touché a été mesurée à part (100 %, 52/52 instructions, 23/23 branches).
