// Parcours navigateur du front (docs/05, D4 ; F0-04) : Playwright + axe contre le site statique
// produit par `nuxt generate` (`.output/public`), servi sur l'hôte par sirv.
//
// Navigateurs en Docker (rien d'installé sur l'hôte) : service `playwright` de docker-compose.yml
// (`pnpm e2e:browsers:up`), image officielle de la même version que @playwright/test. Le lanceur
// tourne sur l'hôte et s'y connecte par WebSocket ; `exposeNetwork: '<loopback>'` fait passer les
// requêtes du navigateur vers localhost par l'hôte, où sirv sert le site.
//
// Un projet par taille d'écran des maquettes (handoff v6, SPEC § 3) ; schémas de couleur et langues
// dans les tests. Les parcours (`test/**/*.e2e.ts`) ne comptent pas dans la couverture (D3).
//
// Configuration protégée (oracle « config » des garde-fous, Justification-test exigée).
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';

import { defineConfig, type Project, type ReporterDescription } from '@playwright/test';

import {
  DEFAULT_MAX_FAILURES,
  DEFAULT_TEST_TIMEOUT,
  POSITIVE_INTEGER,
} from './test/support/e2e-limits.ts';

// Le `.env` racine (celui de docker compose) fixe les ports des worktrees en parallèle ; les
// variables déjà présentes dans l'environnement gardent la priorité.
const rootEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}
const browserPort = process.env['PLAYWRIGHT_PORT'] ?? '3100';
const sitePort = process.env['WEB_E2E_PORT'] ?? '4173';
const ci = process.env['CI'] !== undefined;

// Borne du nombre de processus (lot 43, décision du 25 nov. 2026, même règle que Vitest, L19-03) :
// TEST_MAX_WORKERS, entier positif ou pourcentage des cœurs logiques (`2`, `50%`), lue dans
// l'environnement puis dans le `.env` racine chargé ci-dessus (l'environnement l'emporte ; une valeur
// vide compte comme absente). Sans valeur (lot 116, D70, décision de Julien du 14 déc. 2026) :
// max(1, floor((cœurs logiques − 2) / 2)), `os.availableParallelism()`, CI comprise : deux cœurs
// restent au lanceur, à sirv et au service des navigateurs. `--workers` en ligne de commande
// l'emporte. Une valeur invalide arrête Playwright.
const workersSetting = process.env['TEST_MAX_WORKERS'] ?? '';
if (workersSetting !== '' && !/^([1-9]\d*|([1-9]\d?|100)%)$/.test(workersSetting)) {
  throw new Error(
    `TEST_MAX_WORKERS invalide (« ${workersSetting} ») : un entier positif ou un pourcentage de 1 à 100 %, ex. 4 ou 50%.`,
  );
}
const workers = {
  workers:
    workersSetting === ''
      ? Math.max(1, Math.floor((availableParallelism() - 2) / 2))
      : workersSetting.endsWith('%')
        ? workersSetting
        : Number.parseInt(workersSetting, 10),
};

// Délai d'un test (lot 116, D70, décision de Julien du 14 déc. 2026) : TEST_MAX_TEST_TIMEOUT, entier
// positif de millisecondes, lue comme TEST_MAX_WORKERS (environnement, puis `.env` racine ; une
// valeur vide compte comme absente). Défaut : DEFAULT_TEST_TIMEOUT (test/support/e2e-limits.ts), en CI
// comprise ; `--timeout` en ligne de commande l'emporte. Une valeur invalide arrête Playwright. Ne
// règle que le délai d'un test : les délais de connexion aux navigateurs et de démarrage de sirv
// (30 s) restent fixes.
const testTimeoutSetting = process.env['TEST_MAX_TEST_TIMEOUT'] ?? '';
if (testTimeoutSetting !== '' && !POSITIVE_INTEGER.test(testTimeoutSetting)) {
  throw new Error(
    `TEST_MAX_TEST_TIMEOUT invalide (« ${testTimeoutSetting} ») : un entier positif de millisecondes, ex. 60000.`,
  );
}
const testTimeout =
  testTimeoutSetting === '' ? DEFAULT_TEST_TIMEOUT : Number.parseInt(testTimeoutSetting, 10);

// Arrêt après N échecs (lot 116, D70, décision de Julien du 14 déc. 2026) : TEST_MAX_FAILURES, entier
// positif, lue comme TEST_MAX_WORKERS. Défaut : DEFAULT_MAX_FAILURES (test/support/e2e-limits.ts) ; la CI
// pose sa valeur dans ses workflows. `--max-failures` (ou `-x`) l'emporte. Une valeur invalide arrête
// Playwright.
const maxFailuresSetting = process.env['TEST_MAX_FAILURES'] ?? '';
if (maxFailuresSetting !== '' && !POSITIVE_INTEGER.test(maxFailuresSetting)) {
  throw new Error(
    `TEST_MAX_FAILURES invalide (« ${maxFailuresSetting} ») : un entier positif, ex. 3.`,
  );
}
const maxFailures =
  maxFailuresSetting === '' ? DEFAULT_MAX_FAILURES : Number.parseInt(maxFailuresSetting, 10);

// Rapport JSON des résultats, écrit seulement quand E2E_JSON_REPORT donne son chemin : l'enveloppe
// `test/support/e2e-run.mjs` y lit les tests en échec par délai dépassé (D70).
const jsonReport = process.env['E2E_JSON_REPORT'] ?? '';
const reporters: ReporterDescription[] = [
  ['list'],
  ...(ci ? [['html', { open: 'never' }] as ReporterDescription] : []),
  ...(jsonReport === '' ? [] : [['json', { outputFile: jsonReport }] as ReporterDescription]),
];

/** Tailles d'écran des maquettes v6 (nom de capture de référence : `<écran>-<largeur>`). */
export const viewports = [
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablette-834', width: 834, height: 1112 },
  { name: 'portable-1024', width: 1024, height: 768 },
  { name: 'desktop-1280', width: 1280, height: 844 },
  { name: 'grand-1440', width: 1440, height: 900 },
  { name: 'fullhd-1920', width: 1920, height: 1080 },
  { name: 'ultra-3440', width: 3440, height: 1440 },
] as const;

const projects: Project[] = viewports.map(({ name, width, height }) => ({
  name,
  use: { browserName: 'chromium', viewport: { width, height } },
}));

export default defineConfig({
  testDir: 'test',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  ...workers,
  // Un `.only` oublié fait échouer la passe au lieu de taire les autres tests.
  forbidOnly: true,
  retries: 0,
  timeout: testTimeout,
  maxFailures,
  reporter: reporters,
  use: {
    baseURL: `http://localhost:${sitePort}`,
    connectOptions: {
      wsEndpoint: `ws://127.0.0.1:${browserPort}/`,
      exposeNetwork: '<loopback>',
      timeout: 30_000,
    },
    trace: 'retain-on-failure',
  },
  projects,
  webServer: {
    command: `sirv .output/public --port ${sitePort} --host 127.0.0.1 --quiet`,
    // sirv-cli fait passer PORT et HOST de l'environnement avant --port et --host ; le `.env` racine
    // chargé ci-dessus les pose pour l'API (3000, 0.0.0.0) : on les fixe pour le seul serveur e2e.
    env: { PORT: sitePort, HOST: '127.0.0.1' },
    url: `http://127.0.0.1:${sitePort}/`,
    // Un serveur déjà présent sur ce port (autre worktree) fait échouer au lieu d'être testé.
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
