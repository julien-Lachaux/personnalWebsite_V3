/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

// Délai d'un test Playwright (lot 116, D70) : playwright.config.ts lit TEST_MAX_TEST_TIMEOUT
// (entier positif de millisecondes, défaut 60 000) et la passe à `timeout`. Même méthode que
// playwright-workers.spec.ts : un seul processus Node évalue la vraie configuration pour toutes les
// valeurs (`./playwright.config.ts?case=<n>`, une instance du module par valeur) ; un processus à
// part, pour une valeur invalide, vérifie l'arrêt de bout en bout. La valeur à l'essai est posée dans
// l'environnement, qui l'emporte sur le `.env` racine ; TEST_MAX_WORKERS y est vidée (valeur vide =
// absente) pour que le résultat ne dépende pas du `.env` du worktree.

const webRoot = resolve(import.meta.dirname, '..');

const EVALUATE_CONFIG = `
const config = (await import('./playwright.config.ts')).default;
process.stdout.write(JSON.stringify({ timeout: config.timeout ?? null }));
`;

const EVALUATE_CONFIGS = `
const values = JSON.parse(process.env.EVALUATED_VALUES);
const results = [];
for (const [index, value] of values.entries()) {
  process.env.TEST_MAX_TEST_TIMEOUT = value;
  try {
    const config = (await import('./playwright.config.ts?case=' + index)).default;
    results.push([value, {
      timeout: config.timeout ?? null,
      connectTimeout: config.use?.connectOptions?.timeout ?? null,
      webServerTimeout: config.webServer?.timeout ?? null,
    }]);
  } catch (error) {
    results.push([value, { error: error instanceof Error ? error.message : String(error) }]);
  }
}
process.stdout.write(JSON.stringify(results));
`;

interface Timeouts {
  timeout: unknown;
  connectTimeout: unknown;
  webServerTimeout: unknown;
}

type ConfigResult = Timeouts | { error: string };

const validValues = ['', '1', '60000', '120000'];
const invalidValues = ['0', '-1', '1.5', '060000', 'abc', '50%', '6e4', ' 60000', '60000 '];

const testEnv = { ...process.env, TEST_MAX_WORKERS: '' };

let results = new Map<string, ConfigResult>();

beforeAll(() => {
  const values = [...validValues, ...invalidValues];
  const evaluation = spawnSync(process.execPath, ['--input-type=module', '-e', EVALUATE_CONFIGS], {
    cwd: webRoot,
    env: { ...testEnv, EVALUATED_VALUES: JSON.stringify(values) },
    encoding: 'utf8',
  });
  expect(evaluation.status, evaluation.stderr).toBe(0);
  results = new Map(JSON.parse(evaluation.stdout) as [string, ConfigResult][]);
  expect([...results.keys()]).toEqual(values);
});

function timeoutsFor(testMaxTestTimeout: string): Timeouts {
  const result = results.get(testMaxTestTimeout);
  expect(result).toHaveProperty('timeout');
  return result as Timeouts;
}

describe('playwright.config.ts : TEST_MAX_TEST_TIMEOUT', () => {
  it('fixe le délai d’un test à 60 000 ms sans valeur (CI comprise)', () => {
    expect(timeoutsFor('').timeout).toBe(60_000);
  });

  it('passe un entier positif de millisecondes à timeout, en nombre', () => {
    expect(timeoutsFor('1').timeout).toBe(1);
    expect(timeoutsFor('60000').timeout).toBe(60_000);
    expect(timeoutsFor('120000').timeout).toBe(120_000);
  });

  it('ne change ni la connexion aux navigateurs ni le démarrage de sirv (30 s)', () => {
    for (const value of validValues) {
      expect(timeoutsFor(value).connectTimeout).toBe(30_000);
      expect(timeoutsFor(value).webServerTimeout).toBe(30_000);
    }
  });

  it.each(invalidValues)('arrête Playwright sur une valeur invalide (%j)', (value) => {
    const result = results.get(value);
    expect(result).toHaveProperty('error');
    expect((result as { error: string }).error).toContain(
      `TEST_MAX_TEST_TIMEOUT invalide (« ${value} »)`,
    );
  });

  it('arrête le processus de Playwright sur une valeur invalide (code de sortie, sortie d’erreur)', () => {
    const evaluation = spawnSync(process.execPath, ['--input-type=module', '-e', EVALUATE_CONFIG], {
      cwd: webRoot,
      env: { ...testEnv, TEST_MAX_TEST_TIMEOUT: 'abc' },
      encoding: 'utf8',
    });
    expect(evaluation.status).not.toBe(0);
    expect(evaluation.stderr).toContain('TEST_MAX_TEST_TIMEOUT invalide (« abc »)');
  });
});
