---
paths:
  - 'apps/api/**'
  - 'packages/contracts/**'
  - 'db/**'
---

# API, contrats et base de données

## Structure

```
apps/api/                 API NestJS 12 sur Fastify (ESM), architecture hexagonale
  src/domain/             types et règles métier : AUCUNE dépendance Nest, Drizzle, Fastify
  src/application/        cas d'usage et ports (interfaces) : classes pures, pas de décorateur
  src/infrastructure/
    config/               variables d'environnement validées par Zod (APP_CONFIG)
    db/                   Drizzle + driver postgres, implémentation des ports (DATABASE_CLIENT)
    http/                 Nest : create-app.ts, app.module.ts, problem/, health/, docs/,
                          puis un dossier par ressource (profile/, skills/, cv/…)
  src/cli/                points d'entrée Node sans Nest : migrate.ts, seed.ts, reset.ts (scripts db:*),
                          provision-api-role.ts (rôle PostgreSQL de lecture seule de l'API, prod)
  test/                   tests e2e (*.e2e-spec.ts) via app.inject contre le Postgres de test ;
                          test/support/database.ts : resetTestDatabase(), openTestSql()
packages/contracts/       schémas Zod partagés + document OpenAPI 3.2.0 (createOpenApiDocument)
db/migrations/            SQL manuel NNNN_description.sql (source de vérité du schéma)
db/seeds/                 contenu SQL idempotent (upsert sur slug)
```

## Règles hexagonales

- Dépendances dans un seul sens : `infrastructure` → `application` → `domain`. Le domaine
  n'importe rien d'externe ; l'application n'importe que le domaine, `@siteperso/contracts`
  et ses propres ports.
- Nest n'apparaît que dans `infrastructure/http` (et dans les modules Nest de `config`/`db`).
  Les cas d'usage sont des classes sans décorateur, fournis aux modules par `useFactory`
  avec `inject: [PORT_TOKEN]` (voir `health/health.module.ts`).
- Les ports sont des interfaces TypeScript + un jeton `Symbol` dans `application/.../ports/`.
  L'implémentation Drizzle vit dans `infrastructure/db/`. Les dépôts reçoivent
  `DrizzleDatabaseClient` à la construction et utilisent `client.db` ; ce sont des classes sans
  décorateur ni import de Nest (seul `db/database.module.ts` en importe), câblées par les modules de
  `infrastructure/http` en `useFactory` + `inject: [DrizzleDatabaseClient]`. `src/architecture.spec.ts`
  vérifie ces règles d'import.
- Une classe utilisée comme type de paramètre de constructeur Nest s'importe en valeur
  (métadonnées de décorateurs). Journal : `Logger` de Nest dans `infrastructure`, rien dans
  `domain`/`application`.
- Pas de décorateurs métier, pas de pipes de validation magiques : les DTO et query params
  sont des schémas Zod de `@siteperso/contracts`, validés par un appel explicite
  (`Schema.safeParse`) dans le controller.
- Le SQL de `db/migrations` est la source de vérité ; le schéma Drizzle en découle, jamais
  l'inverse. Pas de `drizzle-kit generate`.
- Soft delete partout (docs/01) : chaque table d'entité porte `deleted_at timestamptz null`,
  distinct de `published`. Le seed marque une entité disparue des fichiers et démarque une entité
  revenue ; un dépôt ne sert jamais une ligne marquée (`deleted_at is null` dans toute requête) ni ses
  traductions et liaisons. Aucune suppression physique dans le code : purge manuelle par
  `pnpm db:deleted:list` puis `pnpm db:deleted:purge --older-than <jours> [--confirm]` (simulation sans
  `--confirm`, refusée en production sans `ALLOW_PRODUCTION_PURGE=yes`).
- Repli de langue par ligne (docs/01) : `translated(en, fr, 'champ')` sert la ligne `en` entière
  si elle existe, sinon la ligne `fr` entière ; jamais de mélange dans une entité. Une traduction `en`
  d'une entité publiée doit être complète, le seed échoue sinon.
- Méthode non déclarée sur une route existante : 405 problem+json avec `Allow: GET, HEAD, OPTIONS`,
  produit par l'API (parité dev/prod) ; route inconnue : 404.
- Erreurs : le domaine lève des `DomainError` (`EntityNotFoundError` → 404). Le code HTTP
  lève des `HttpException` Nest. Le filtre global `ProblemDetailsFilter` traduit tout en
  RFC 9457 `application/problem+json` ; une erreur inattendue donne un 500 au détail
  générique, jamais de message ni de pile.
- Réponses JSON stables et décrites dans le contrat OpenAPI. Toute nouvelle route est ajoutée
  dans `packages/contracts/src/openapi/document.ts` (`routes`, `namedSchemas`) avec ses schémas.
- Contrat OpenAPI **3.2.0** (plus haute version qu'`utoipa` 6 émet côté Rust), généré par
  `@asteasolutions/zod-to-openapi` (`OpenApiGeneratorV32`) ; `info.version` 1.0.0 = version du
  contrat. Les noms et descriptions viennent de `.meta({ id, description })` natif de Zod 4 :
  pas d'`extendZodWithOpenApi`, pas de `.openapi()`. Un schéma de réponse n'a pas de `.default()`
  (le générateur rendrait le champ optionnel) : `default` se met en annotation dans `.meta()`.
- Production tout statique : le VPS ne sert que le site généré (`scripts/deploy/deploy-static.sh`,
  `docker/compose.vps-static.yml`), `/api/*` y répond 410 problem+json ; l'API reste l'outil de
  génération du site (CI de la release, développement) et la pile complète (`stack:*`,
  `compose.vps.yml`) reste testée.

## Règle « modules isolés »

Chaque ressource de `docs/01` a déjà son module enregistré dans `AppModule` :
`src/infrastructure/http/<resource>/<resource>.module.ts` + `.controller.ts` (GET en 501).
Pour implémenter une ressource, un agent ne crée ou ne modifie des fichiers QUE dans :

- `apps/api/src/infrastructure/http/<resource>/`
- `apps/api/src/application/<resource>/` (cas d'usage, ports)
- `apps/api/src/domain/<resource>/` (types)
- `apps/api/src/infrastructure/db/<resource>/` (dépôt Drizzle)
- `apps/api/test/<resource>.e2e-spec.ts`
- `packages/contracts/src/<resource>/` (schémas Zod)

Fichiers PARTAGÉS, interdits aux agents de ressource : `app.module.ts`, `create-app.ts`,
`main.ts`, `problem/*`, `config/*`, `db/database.module.ts`, `db/drizzle-database-client.ts`,
`packages/contracts/src/index.ts`, `packages/contracts/src/openapi/document.ts`,
tout fichier de configuration racine. Si une ressource a besoin d'un changement partagé
(export dans `index.ts`, chemin OpenAPI), l'agent le signale dans son compte rendu et
l'orchestrateur l'applique en un commit dédié. Le module `cv` agrège les cas d'usage des
autres ressources : il les importe par leurs modules, sans dupliquer de requête.

## Tests de l'API

- Deux projets Vitest dans `apps/api/vitest.config.ts`, `unit` (`*.spec.ts` à côté du code,
  `pnpm test`) et `e2e` (`test/**/*.e2e-spec.ts`, `pnpm test:e2e`), tous deux transformés avec SWC
  (`unplugin-swc`) : esbuild n'émet pas les métadonnées de décorateurs dont Nest dépend. Un module de
  ressource livre les deux.
- Les fichiers e2e tournent en parallèle, chacun dans la base de son processus
  (`<base>_w<VITEST_POOL_ID>`, copiée d'une base modèle) : un test e2e ne suppose ni l'ordre des
  fichiers ni une base partagée ; s'il modifie la base, il la remet à zéro par
  `resetTestDatabase()`.
- Mutation : les seules exclusions sont les deux motifs de `apps/api/stryker.config.mjs`
  (métadonnées déclaratives du schéma Drizzle, contexte des messages de journal).
- `@siteperso/contracts` est consommé via son `dist/` : Turborepo le compile avant `lint`,
  `typecheck`, `test`, `test:e2e`, `test:coverage` et `build` (`dependsOn: ^build`), et `pnpm dev`
  (ou `pnpm dev:web`) avant de lancer l'API (ou le front). Après une modification des contrats
  pendant `pnpm dev`, relancer `pnpm --filter @siteperso/contracts build`.

## Configuration et données

- Configuration de l'API dans `apps/api/.env` (modèle `.env.example`, à copier, jamais commité).
  Les e2e n'en ont pas besoin : le projet `e2e` pointe par défaut sur le postgres de test.
- `pnpm db:seed` est refusé si une migration est en attente ; `pnpm db:reset` (drop du schéma
  public, migrate, seed) est refusé en production ; `db:migrate` vérifie les checksums, une
  transaction par fichier.
- Traductions EN du contenu : produites dans les seeds et marquées « à relire » pour Julien. Chaque
  traduction produite est listée dans `docs/traductions-a-relire.md` (table, slug, champ, texte FR,
  texte EN proposé) ; Julien relit puis retire les lignes validées. Aucune traduction n'est
  considérée définitive avant.
