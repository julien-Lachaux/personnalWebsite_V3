/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

// Arrêt après N échecs et rapport JSON (lot 116, D70) : playwright.config.ts lit TEST_MAX_FAILURES
// (entier positif, défaut DEFAULT_MAX_FAILURES de test/support/e2e-limits.ts) et la passe à `maxFailures` ;
// E2E_JSON_REPORT, posée par test/support/e2e-run.mjs, ajoute le reporter JSON. Même méthode que
// playwright-workers.spec.ts : un seul processus Node évalue la vraie configuration pour toutes les
// valeurs (`./playwright.config.ts?case=<n>`), un processus à part vérifie l'arrêt de bout en bout.
// TEST_MAX_WORKERS et TEST_MAX_TEST_TIMEOUT sont vidées (valeur vide = absente) pour que le résultat
// ne dépende pas du `.env` du worktree.

const webRoot = resolve(import.meta.dirname, '..');

const EVALUATE_CONFIGS = `
const cases = JSON.parse(process.env.EVALUATED_CASES);
const results = [];
for (const [index, [maxFailures, jsonReport, ci]] of cases.entries()) {
  process.env.TEST_MAX_FAILURES = maxFailures;
  process.env.E2E_JSON_REPORT = jsonReport;
  if (ci) process.env.CI = 'true'; else delete process.env.CI;
  try {
    const config = (await import('./playwright.config.ts?case=' + index)).default;
    results.push({ maxFailures: config.maxFailures ?? null, reporter: config.reporter ?? null });
  } catch (error) {
    results.push({ error: error instanceof Error ? error.message : String(error) });
  }
}
process.stdout.write(JSON.stringify(results));
`;

type Case = [maxFailures: string, jsonReport: string, ci: boolean];
type ConfigResult = { maxFailures: unknown; reporter: unknown } | { error: string };

const invalidValues = ['0', '-1', '1.5', '03', 'abc', '50%', ' 3'];
const cases: Case[] = [
  ['', '', false],
  ['1', '', false],
  ['12', '', false],
  ['', '/tmp/rapport.json', false],
  ['', '', true],
  ['', '/tmp/rapport.json', true],
  ...invalidValues.map((value): Case => [value, '', false]),
];

const testEnv = { ...process.env, TEST_MAX_WORKERS: '', TEST_MAX_TEST_TIMEOUT: '' };

let results: ConfigResult[] = [];

beforeAll(() => {
  const evaluation = spawnSync(process.execPath, ['--input-type=module', '-e', EVALUATE_CONFIGS], {
    cwd: webRoot,
    env: { ...testEnv, EVALUATED_CASES: JSON.stringify(cases) },
    encoding: 'utf8',
  });
  expect(evaluation.status, evaluation.stderr).toBe(0);
  results = JSON.parse(evaluation.stdout) as ConfigResult[];
  expect(results).toHaveLength(cases.length);
});

function resultFor(maxFailures: string, jsonReport = '', ci = false): ConfigResult {
  const index = cases.findIndex(
    ([value, report, inCi]) => value === maxFailures && report === jsonReport && inCi === ci,
  );
  expect(index).toBeGreaterThanOrEqual(0);
  return results[index]!;
}

describe('playwright.config.ts : TEST_MAX_FAILURES', () => {
  it('arrête après 3 échecs sans valeur', () => {
    expect(resultFor('')).toMatchObject({ maxFailures: 3 });
  });

  it('passe un entier positif à maxFailures, en nombre', () => {
    expect(resultFor('1')).toMatchObject({ maxFailures: 1 });
    expect(resultFor('12')).toMatchObject({ maxFailures: 12 });
  });

  it.each(invalidValues)('arrête Playwright sur une valeur invalide (%j)', (value) => {
    const result = resultFor(value);
    expect(result).toHaveProperty('error');
    expect((result as { error: string }).error).toContain(
      `TEST_MAX_FAILURES invalide (« ${value} »)`,
    );
  });

  it('arrête le processus de Playwright sur une valeur invalide (code de sortie, sortie d’erreur)', () => {
    const evaluation = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', "await import('./playwright.config.ts');"],
      { cwd: webRoot, env: { ...testEnv, TEST_MAX_FAILURES: 'abc' }, encoding: 'utf8' },
    );
    expect(evaluation.status).not.toBe(0);
    expect(evaluation.stderr).toContain('TEST_MAX_FAILURES invalide (« abc »)');
  });
});

describe('playwright.config.ts : rapports', () => {
  it('liste seule hors CI, sans rapport JSON demandé', () => {
    expect(resultFor('')).toMatchObject({ reporter: [['list']] });
  });

  it('ajoute le rapport HTML en CI', () => {
    expect(resultFor('', '', true)).toMatchObject({
      reporter: [['list'], ['html', { open: 'never' }]],
    });
  });

  it('ajoute le rapport JSON au chemin donné par E2E_JSON_REPORT', () => {
    expect(resultFor('', '/tmp/rapport.json')).toMatchObject({
      reporter: [['list'], ['json', { outputFile: '/tmp/rapport.json' }]],
    });
    expect(resultFor('', '/tmp/rapport.json', true)).toMatchObject({
      reporter: [
        ['list'],
        ['html', { open: 'never' }],
        ['json', { outputFile: '/tmp/rapport.json' }],
      ],
    });
  });
});
