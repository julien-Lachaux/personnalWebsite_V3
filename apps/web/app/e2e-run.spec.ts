/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Enveloppe des parcours Playwright (lot 116, D70) : test/support/e2e-run.mjs lance Playwright, lit le
// rapport JSON de la passe et, si tous les échecs sont des dépassements de délai, sort avec le code 75,
// un message qui demande à l'agent de s'arrêter et une relance proposée à +30 s, dans la limite de
// TEST_MAX_TIMEOUT_RETRIES. Le lanceur est remplacé ici (E2E_PLAYWRIGHT_CLI) par un faux qui écrit le
// rapport donné dans E2E_JSON_REPORT, note ses arguments et sort avec le code donné : le script est
// exécuté tel quel, dans un processus Node séparé. Les variables de réglage sont posées pour chaque cas
// (une valeur vide compte comme absente), donc le résultat ne dépend pas du `.env` du worktree.

const webRoot = resolve(import.meta.dirname, '..');
const script = join(webRoot, 'test/support/e2e-run.mjs');

const FAKE_CLI = `
import { writeFileSync } from 'node:fs';
writeFileSync(process.env.FAKE_ARGS_FILE, JSON.stringify({
  args: process.argv.slice(2),
  jsonReport: process.env.E2E_JSON_REPORT ?? null,
}));
if (process.env.FAKE_REPORT !== '') writeFileSync(process.env.E2E_JSON_REPORT, process.env.FAKE_REPORT);
process.exit(Number(process.env.FAKE_STATUS));
`;

interface FakeTest {
  project: string;
  file: string;
  line: number;
  title: string;
  status: 'expected' | 'unexpected' | 'skipped' | 'flaky';
  results: string[];
}

function report(tests: FakeTest[]): string {
  return JSON.stringify({
    suites: [
      {
        title: 'parcours',
        suites: [
          {
            title: 'groupe',
            specs: tests.map((test) => ({
              title: test.title,
              file: test.file,
              line: test.line,
              tests: [
                {
                  projectName: test.project,
                  status: test.status,
                  results: test.results.map((status) => ({ status })),
                },
              ],
            })),
          },
        ],
      },
    ],
  });
}

const passed: FakeTest = {
  project: 'mobile-390',
  file: 'matrix.e2e.ts',
  line: 10,
  title: 'réussi',
  status: 'expected',
  results: ['passed'],
};
const timedOut: FakeTest = {
  project: 'mobile-390',
  file: 'matrix.e2e.ts',
  line: 70,
  title: 'axe aux positions 1 à 3',
  status: 'unexpected',
  results: ['timedOut'],
};
const failed: FakeTest = {
  project: 'desktop-1280',
  file: 'pages.e2e.ts',
  line: 12,
  title: 'titre de la page',
  status: 'unexpected',
  results: ['failed'],
};
const notRun: FakeTest = {
  project: 'mobile-390',
  file: 'matrix.e2e.ts',
  line: 70,
  title: 'axe aux positions 4 à 6',
  status: 'skipped',
  results: [],
};

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'e2e-run-spec-'));
  writeFileSync(join(dir, 'fake-cli.mjs'), FAKE_CLI);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

interface Run {
  status: number | null;
  stderr: string;
  args: string[];
  jsonReport: string | null;
  log: Record<string, unknown>[];
}

function runWrapper(options: {
  fakeReport: string;
  fakeStatus: number;
  args?: string[];
  env?: Record<string, string>;
}): Run {
  const argsFile = join(dir, 'args.json');
  const logFile = join(dir, 'e2e-runs.log');
  const result = spawnSync(process.execPath, [script, ...(options.args ?? [])], {
    cwd: webRoot,
    env: {
      ...process.env,
      E2E_PLAYWRIGHT_CLI: join(dir, 'fake-cli.mjs'),
      E2E_RUN_LOG: logFile,
      FAKE_ARGS_FILE: argsFile,
      FAKE_REPORT: options.fakeReport,
      FAKE_STATUS: String(options.fakeStatus),
      TEST_MAX_TEST_TIMEOUT: '',
      TEST_MAX_TIMEOUT_RETRIES: '',
      TEST_TIMEOUT_RETRY: '',
      ...options.env,
    },
    encoding: 'utf8',
  });
  const fake = existsSync(argsFile)
    ? (JSON.parse(readFileSync(argsFile, 'utf8')) as { args: string[]; jsonReport: string | null })
    : { args: [], jsonReport: null };
  const log = existsSync(logFile)
    ? readFileSync(logFile, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as Record<string, unknown>)
    : [];
  return { status: result.status, stderr: result.stderr, ...fake, log };
}

describe('test/support/e2e-run.mjs : enveloppe des parcours Playwright', () => {
  it('lance `playwright test` avec les arguments reçus et un chemin de rapport JSON', () => {
    const run = runWrapper({
      fakeReport: report([passed]),
      fakeStatus: 0,
      args: ['--project=mobile-390', 'test/matrix.e2e.ts'],
    });
    expect(run.args).toEqual(['test', '--project=mobile-390', 'test/matrix.e2e.ts']);
    expect(run.jsonReport).toMatch(/report\.json$/);
  });

  it('réussite : code 0, journalisée avec le délai, la durée et la charge', () => {
    const run = runWrapper({ fakeReport: report([passed]), fakeStatus: 0 });
    expect(run.status).toBe(0);
    expect(run.stderr).not.toContain('délai');
    expect(run.log).toHaveLength(1);
    expect(run.log[0]).toMatchObject({
      statut: 'réussite',
      code: 0,
      delaiMs: 60_000,
      relance: 0,
      relancesMax: 5,
      testsDelaiDepasse: [],
      autresEchecs: 0,
      nonLances: 0,
    });
    expect(run.log[0]?.['dureeS']).toEqual(expect.any(Number));
    expect(run.log[0]?.['charge']).toHaveLength(3);
  });

  it('délai dépassé seul : code 75, arrêt demandé à l’agent, relance à +30 s des seuls tests en échec', () => {
    const run = runWrapper({
      fakeReport: report([passed, timedOut]),
      fakeStatus: 1,
      args: ['--project=mobile-390'],
    });
    expect(run.status).toBe(75);
    expect(run.stderr).toContain("délai d'un test dépassé (TEST_MAX_TEST_TIMEOUT=60000 ms");
    expect(run.stderr).toContain('[mobile-390] matrix.e2e.ts:70 › axe aux positions 1 à 3');
    expect(run.stderr).toContain('arrête-toi et demande à Julien');
    expect(run.stderr).toContain(
      'TEST_MAX_TEST_TIMEOUT=90000 TEST_TIMEOUT_RETRY=1 bash scripts/test-lock.sh pnpm --filter @siteperso/web exec node test/support/e2e-run.mjs --last-failed --project=mobile-390',
    );
    expect(run.log[0]).toMatchObject({
      statut: 'délai dépassé',
      code: 75,
      delaiMs: 60_000,
      testsDelaiDepasse: ['[mobile-390] matrix.e2e.ts:70 › axe aux positions 1 à 3'],
    });
  });

  it('délai dépassé avec des tests non lancés : la relance proposée reprend toute la sélection', () => {
    const run = runWrapper({
      fakeReport: report([timedOut, notRun]),
      fakeStatus: 1,
      args: ['test/matrix.e2e.ts'],
      env: { TEST_MAX_TEST_TIMEOUT: '90000', TEST_TIMEOUT_RETRY: '1' },
    });
    expect(run.status).toBe(75);
    expect(run.stderr).toContain('1 test(s) non lancés ou interrompus');
    expect(run.stderr).toContain(
      'TEST_MAX_TEST_TIMEOUT=120000 TEST_TIMEOUT_RETRY=2 bash scripts/test-lock.sh pnpm --filter @siteperso/web exec node test/support/e2e-run.mjs test/matrix.e2e.ts',
    );
    expect(run.stderr).not.toContain('--last-failed');
    expect(run.log[0]).toMatchObject({ nonLances: 1, delaiMs: 90_000, relance: 1 });
  });

  it('plafond de relances atteint : code 1, plus de relance proposée', () => {
    const run = runWrapper({
      fakeReport: report([timedOut]),
      fakeStatus: 1,
      env: { TEST_MAX_TEST_TIMEOUT: '210000', TEST_TIMEOUT_RETRY: '5' },
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('Plafond de 5 relance(s) atteint');
    expect(run.stderr).not.toContain('Relance proposée');
    expect(run.log[0]).toMatchObject({ statut: 'délai dépassé, plafond atteint', code: 1 });
  });

  it('TEST_MAX_TIMEOUT_RETRIES règle le plafond', () => {
    const below = runWrapper({
      fakeReport: report([timedOut]),
      fakeStatus: 1,
      env: { TEST_MAX_TIMEOUT_RETRIES: '7', TEST_TIMEOUT_RETRY: '6' },
    });
    expect(below.status).toBe(75);
    const reached = runWrapper({
      fakeReport: report([timedOut]),
      fakeStatus: 1,
      env: { TEST_MAX_TIMEOUT_RETRIES: '1', TEST_TIMEOUT_RETRY: '1' },
    });
    expect(reached.status).toBe(1);
    expect(reached.stderr).toContain('Plafond de 1 relance(s) atteint');
  });

  it('un autre échec que le délai : code de Playwright, sans relance proposée', () => {
    const run = runWrapper({ fakeReport: report([timedOut, failed]), fakeStatus: 1 });
    expect(run.status).toBe(1);
    expect(run.stderr).not.toContain('délai');
    expect(run.log[0]).toMatchObject({ statut: 'échec', code: 1, autresEchecs: 1 });
  });

  it('délai dépassé avec une erreur globale (webServer, teardown) : code de Playwright, sans relance proposée', () => {
    const withGlobalError = JSON.stringify({
      ...(JSON.parse(report([timedOut])) as object),
      errors: [{ message: 'Error: Timed out waiting 30000ms from config.webServer.' }],
    });
    const run = runWrapper({ fakeReport: withGlobalError, fakeStatus: 1 });
    expect(run.status).toBe(1);
    expect(run.stderr).not.toContain('Relance proposée');
    expect(run.log[0]).toMatchObject({ statut: 'échec', code: 1, erreursGlobales: 1 });
  });

  it('sans rapport (configuration invalide) : code de Playwright, journalisé', () => {
    const run = runWrapper({ fakeReport: '', fakeStatus: 3 });
    expect(run.status).toBe(3);
    expect(run.log[0]).toMatchObject({ statut: 'échec sans rapport', code: 3 });
  });

  it('délai de référence : la variable seule, journalisée et citée au message', () => {
    const run = runWrapper({
      fakeReport: report([timedOut]),
      fakeStatus: 1,
      env: { TEST_MAX_TEST_TIMEOUT: '45000' },
    });
    expect(run.stderr).toContain('TEST_MAX_TEST_TIMEOUT=45000 ms');
    expect(run.stderr).toContain('TEST_MAX_TEST_TIMEOUT=75000 TEST_TIMEOUT_RETRY=1');
    expect(run.log[0]).toMatchObject({ delaiMs: 45_000 });
  });

  it.each([
    ['--timeout 20000', ['--timeout', '20000']],
    ['--timeout=20000', ['--timeout=20000']],
  ])(
    '%s : devient le délai de référence, retiré des arguments de la relance',
    (_form, timeoutArgs) => {
      const run = runWrapper({
        fakeReport: report([timedOut]),
        fakeStatus: 1,
        args: ['--project=mobile-390', ...timeoutArgs, 'test/matrix.e2e.ts'],
        env: { TEST_MAX_TEST_TIMEOUT: '45000' },
      });
      expect(run.args).toEqual([
        'test',
        '--project=mobile-390',
        ...timeoutArgs,
        'test/matrix.e2e.ts',
      ]);
      expect(run.status).toBe(75);
      expect(run.stderr).toContain('TEST_MAX_TEST_TIMEOUT=20000 ms');
      expect(run.stderr).toContain(
        'TEST_MAX_TEST_TIMEOUT=50000 TEST_TIMEOUT_RETRY=1 bash scripts/test-lock.sh pnpm --filter @siteperso/web exec node test/support/e2e-run.mjs --last-failed --project=mobile-390 test/matrix.e2e.ts',
      );
      expect(run.log[0]).toMatchObject({ delaiMs: 20_000 });
    },
  );

  it('--timeout répété : la dernière occurrence l’emporte, toutes sont retirées de la relance', () => {
    const run = runWrapper({
      fakeReport: report([timedOut]),
      fakeStatus: 1,
      args: ['--timeout', '10000', '--timeout=20000', '--workers=2'],
    });
    expect(run.stderr).toContain('TEST_MAX_TEST_TIMEOUT=20000 ms');
    expect(run.stderr).toContain(
      'TEST_MAX_TEST_TIMEOUT=50000 TEST_TIMEOUT_RETRY=1 bash scripts/test-lock.sh pnpm --filter @siteperso/web exec node test/support/e2e-run.mjs --last-failed --workers=2',
    );
    expect(run.log[0]).toMatchObject({ delaiMs: 20_000 });
  });

  it('--timeout avec des tests non lancés : la relance reprend la sélection sans le délai', () => {
    const run = runWrapper({
      fakeReport: report([timedOut, notRun]),
      fakeStatus: 1,
      args: ['--timeout=20000', 'test/matrix.e2e.ts'],
    });
    expect(run.stderr).toContain(
      'TEST_MAX_TEST_TIMEOUT=50000 TEST_TIMEOUT_RETRY=1 bash scripts/test-lock.sh pnpm --filter @siteperso/web exec node test/support/e2e-run.mjs test/matrix.e2e.ts\n',
    );
  });

  it.each([
    ['--timeout=abc', ['--timeout=abc'], 'abc'],
    ['--timeout 0', ['--timeout', '0'], '0'],
    ['--timeout sans valeur', ['--timeout'], ''],
    ['--timeout= vide', ['--timeout='], ''],
  ])('%s : valeur invalide, arrêt avant Playwright', (_form, args, value) => {
    const run = runWrapper({ fakeReport: report([passed]), fakeStatus: 0, args });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain(`--timeout invalide (« ${value} »)`);
    expect(run.args).toEqual([]);
  });

  it.each([
    ['TEST_MAX_TIMEOUT_RETRIES', '0'],
    ['TEST_MAX_TIMEOUT_RETRIES', 'abc'],
    ['TEST_TIMEOUT_RETRY', '-1'],
    ['TEST_TIMEOUT_RETRY', '01'],
  ])('%s invalide (%j) : arrêt avant Playwright', (name, value) => {
    const run = runWrapper({ fakeReport: report([passed]), fakeStatus: 0, env: { [name]: value } });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain(`${name} invalide (« ${value} »)`);
    expect(run.args).toEqual([]);
  });
});
