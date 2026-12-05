// Configuration Vitest de l'API : deux projets, une seule mesure de couverture.
// - `unit` : tests unitaires `src/**/*.spec.ts`, aucun accès réseau ni base de données.
// - `e2e`  : application Nest complète (app.inject de Fastify) contre le PostgreSQL de test
//            de docker-compose (`pnpm db:test:up`), fichiers en parallèle, une base par processus.
// `vitest run --project unit` (pnpm test), `--project e2e` (pnpm test:e2e) ; sans filtre, les deux
// projets tournent et la couverture (`--coverage`, pnpm test:coverage) est fusionnée : 100 % exigé
// sur les quatre métriques, aucun fichier de production exclu, aucun commentaire d'ignore.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Le `.env` racine (celui de docker compose) fixe POSTGRES_TEST_PORT pour les worktrees en
// parallèle ; les variables déjà présentes dans l'environnement gardent la priorité.
const rootEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}
const testPort = process.env['POSTGRES_TEST_PORT'] ?? '5433';

// Test par mutation (Stryker, `pnpm test:mutation`), phase 3 depuis le lot 75 : unitaires ET e2e.
// Stryker lance plusieurs processus en parallèle et pose dans chacun STRYKER_MUTATOR_WORKER, un
// numéro unique jamais réutilisé ; chaque processus crée sa propre instance de Vitest, à un seul
// fil (VITEST_POOL_ID vaut 1 partout). Pour que deux processus ne se partagent pas la base
// `<base>_w1`, chacun reçoit son propre nom de base, `siteperso_test_s<n>` : son globalSetup y
// construit le modèle `siteperso_test_s<n>_model` et la base `siteperso_test_s<n>_w1`
// (test/support/database.ts), sur la même instance PostgreSQL. Sans effet hors Stryker.
const strykerWorker = process.env['STRYKER_MUTATOR_WORKER'];
const mutationRun = strykerWorker !== undefined;

/**
 * URL de la base de test du projet e2e : DATABASE_URL s'il est posé (CI), sinon le PostgreSQL de
 * test de docker-compose ; sous Stryker, nom de base propre au processus (plus haut).
 */
function e2eDatabaseUrl(): string {
  const url = new URL(
    process.env['DATABASE_URL'] ??
      `postgres://siteperso:siteperso@localhost:${testPort}/siteperso_test`,
  );
  if (mutationRun) {
    url.pathname = `/siteperso_test_s${strykerWorker}`;
  }
  return url.toString();
}

// Borne du nombre de processus (L19-03) : TEST_MAX_WORKERS, entier positif ou pourcentage des
// cœurs (`4`, `50%`), lue dans l'environnement puis dans le `.env` racine du worktree (chargé
// plus haut) ; Turborepo la transmet aux tâches test, test:e2e et test:coverage (`passThroughEnv`
// de turbo.json). Sans valeur (absente ou vide) : `maxWorkers` par défaut de Vitest (cœurs moins un
// en `vitest run`), en CI compris. Elle s'applique aux deux projets à la fois : Vitest refuse deux
// `maxWorkers` différents dans un même groupe (L14-15). Ignorée sous Stryker, qui fixe lui-même ses
// processus. `--maxWorkers=<n>` en ligne de commande l'emporte sur elle.
const maxWorkersSetting = process.env['TEST_MAX_WORKERS'] ?? '';
if (maxWorkersSetting !== '' && !/^([1-9]\d*|([1-9]\d?|100)%)$/.test(maxWorkersSetting)) {
  throw new Error(
    `TEST_MAX_WORKERS invalide (« ${maxWorkersSetting} ») : un entier positif ou un pourcentage de 1 à 100 %, ex. 4 ou 50%.`,
  );
}
const maxWorkers =
  maxWorkersSetting === '' || mutationRun
    ? {}
    : {
        maxWorkers: maxWorkersSetting.endsWith('%')
          ? maxWorkersSetting
          : Number.parseInt(maxWorkersSetting, 10),
      };

export default defineConfig({
  plugins: [
    // SWC émet les métadonnées de décorateurs (design:paramtypes) dont l'injection Nest dépend ;
    // esbuild (transformateur par défaut de Vitest) ne le fait pas.
    swc.vite({ module: { type: 'es6' } }),
  ],
  test: {
    ...maxWorkers,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['test/**/*.e2e-spec.ts'],
          // Fichiers en parallèle (L14-15). Le globalSetup construit une fois par run la base modèle
          // (migrations + seeds), puis une base par processus Vitest (`<base>_w<VITEST_POOL_ID>`)
          // copiée du modèle ; `resetTestDatabase()` la recopie à chaque remise à zéro
          // (test/support/database.ts). Nombre de processus : `maxWorkers` par défaut de Vitest
          // (cœurs disponibles moins un en `vitest run`), le même pour les deux projets. Un
          // `maxWorkers` propre à e2e exigerait un `sequence.groupOrder` distinct (Vitest refuse deux
          // valeurs dans un même groupe) : unitaires et e2e ne partageraient plus les processus dans
          // `pnpm test:coverage`. Borne commune aux deux projets : TEST_MAX_WORKERS (plus haut).
          globalSetup: ['test/support/global-setup.ts'],
          environment: 'node',
          testTimeout: 15_000,
          hookTimeout: 30_000,
          env: {
            NODE_ENV: 'test',
            PORT: process.env['PORT'] ?? '3000',
            CORS_ORIGIN: process.env['CORS_ORIGIN'] ?? 'http://localhost:3001',
            DATABASE_URL: e2eDatabaseUrl(),
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['**/*.spec.ts'],
      reporter: ['text', 'text-summary', 'json-summary', 'lcov'],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
