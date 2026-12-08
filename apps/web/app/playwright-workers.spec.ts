/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

// Borne du nombre de processus Playwright (lot 43, décision du 25 nov. 2026) : playwright.config.ts
// lit TEST_MAX_WORKERS avec la même validation que vitest.config.ts et la passe à `workers`. La
// configuration est évaluée hors de Vitest, dans un processus Node séparé (Node exécute le TypeScript
// de la configuration), avec la valeur à l'essai dans l'environnement : l'environnement l'emporte sur
// le `.env` racine, et une valeur vide compte comme absente, donc le résultat ne dépend pas du `.env`
// du worktree.
//
// Durée (lot 87, L87-01) : l'import de @playwright/test coûte plus d'une seconde par processus. Un seul
// processus, lancé une fois, évalue donc la vraie configuration pour toutes les valeurs : il pose
// TEST_MAX_WORKERS puis importe `./playwright.config.ts?case=<n>`, une requête différente par valeur,
// ce qui fait charger à Node une nouvelle instance du module (le module est réévalué, @playwright/test
// reste en cache). Un processus à part, pour une valeur invalide, garde l'oracle de bout en bout :
// code de sortie non nul et message sur la sortie d'erreur, ce qui arrête réellement Playwright.

const webRoot = resolve(import.meta.dirname, '..');

const EVALUATE_CONFIG = `
const config = (await import('./playwright.config.ts')).default;
process.stdout.write(JSON.stringify({ workers: config.workers ?? null }));
`;

const EVALUATE_CONFIGS = `
const values = JSON.parse(process.env.EVALUATED_VALUES);
const results = [];
for (const [index, value] of values.entries()) {
  process.env.TEST_MAX_WORKERS = value;
  try {
    const config = (await import('./playwright.config.ts?case=' + index)).default;
    results.push([value, { workers: config.workers ?? null }]);
  } catch (error) {
    results.push([value, { error: error instanceof Error ? error.message : String(error) }]);
  }
}
process.stdout.write(JSON.stringify(results));
`;

interface Evaluation {
  status: number | null;
  stdout: string;
  stderr: string;
}

type ConfigResult = { workers: unknown } | { error: string };

const validValues = ['', '2', '12', '1%', '50%', '100%'];
const invalidValues = ['0', '-1', '1.5', '04', 'abc', '0%', '101%', '50 %', '%', ' 2'];

function evaluateConfig(testMaxWorkers: string): Evaluation {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', EVALUATE_CONFIG], {
    cwd: webRoot,
    env: { ...process.env, TEST_MAX_WORKERS: testMaxWorkers },
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

let results = new Map<string, ConfigResult>();

beforeAll(() => {
  const values = [...validValues, ...invalidValues];
  const evaluation = spawnSync(process.execPath, ['--input-type=module', '-e', EVALUATE_CONFIGS], {
    cwd: webRoot,
    env: { ...process.env, EVALUATED_VALUES: JSON.stringify(values) },
    encoding: 'utf8',
  });
  expect(evaluation.status, evaluation.stderr).toBe(0);
  results = new Map(JSON.parse(evaluation.stdout) as [string, ConfigResult][]);
  expect([...results.keys()]).toEqual(values);
});

function workersFor(testMaxWorkers: string): unknown {
  const result = results.get(testMaxWorkers);
  expect(result).toHaveProperty('workers');
  return (result as { workers: unknown }).workers;
}

describe('playwright.config.ts : TEST_MAX_WORKERS', () => {
  it('ne fixe pas workers sans valeur (défaut de Playwright, CI comprise)', () => {
    expect(workersFor('')).toBeNull();
  });

  it('passe un entier positif à workers, en nombre', () => {
    expect(workersFor('2')).toBe(2);
    expect(workersFor('12')).toBe(12);
  });

  it('passe un pourcentage de 1 à 100 % tel quel', () => {
    expect(workersFor('1%')).toBe('1%');
    expect(workersFor('50%')).toBe('50%');
    expect(workersFor('100%')).toBe('100%');
  });

  it.each(invalidValues)('arrête Playwright sur une valeur invalide (%j)', (value) => {
    const result = results.get(value);
    expect(result).toHaveProperty('error');
    expect((result as { error: string }).error).toContain(
      `TEST_MAX_WORKERS invalide (« ${value} »)`,
    );
  });

  it('arrête le processus de Playwright sur une valeur invalide (code de sortie, sortie d’erreur)', () => {
    const evaluation = evaluateConfig('abc');
    expect(evaluation.status).not.toBe(0);
    expect(evaluation.stderr).toContain('TEST_MAX_WORKERS invalide (« abc »)');
  });
});
