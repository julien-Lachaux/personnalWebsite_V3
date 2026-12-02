import { fileURLToPath } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';

import { runCompose } from './support/compose.js';

/**
 * Healthchecks des environnements Spillway (lot 68) : sur le serveur de dev, `podman exec` peut prendre
 * plus de 20 s quand le disque est saturé ; docker/compose.spillway.yml porte le délai à 60 s sans changer
 * la commande ni la cadence de la production.
 */

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

interface Healthcheck {
  test?: string[];
  interval?: string;
  timeout?: string;
  retries?: number;
  start_period?: string;
}

interface ComposeConfig {
  services: Record<string, { healthcheck?: Healthcheck }>;
}

const composeEnv = {
  SITE_DOMAIN: 'demo.dev.example.org',
  POSTGRES_PASSWORD: 'proprietaire',
  API_DB_PASSWORD: 'lecture',
  CORS_ORIGIN: 'https://demo.dev.example.org',
  SPILLWAY_ENV_NAME: 'env-demo',
  SPILLWAY_EDGE_NETWORK: 'edge-essai',
};

function resolve(files: string[]): ComposeConfig {
  const result = runCompose(
    [
      '-p',
      'env-demo',
      ...files.flatMap((file) => ['-f', root(file)]),
      'config',
      '--format',
      'json',
    ],
    { encoding: 'utf8', env: { ...process.env, ...composeEnv } },
  );
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout) as ComposeConfig;
}

describe('healthchecks de docker/compose.spillway.yml', () => {
  let production: ComposeConfig;
  let spillway: ComposeConfig;

  beforeAll(() => {
    production = resolve(['docker/compose.prod.yml']);
    spillway = resolve(['docker/compose.prod.yml', 'docker/compose.spillway.yml']);
  });

  it.each(['postgres', 'api'])('%s attend jusqu’à 60 s chaque contrôle de santé', (name) => {
    expect(spillway.services[name]?.healthcheck?.timeout).toBe('1m0s');
  });

  it.each(['postgres', 'api'])(
    '%s garde la commande, la cadence et les essais de la production',
    (name) => {
      const { timeout: prodTimeout, ...prodRest } = production.services[name]?.healthcheck ?? {};
      const { timeout, ...rest } = spillway.services[name]?.healthcheck ?? {};

      expect(prodTimeout).toBe('3s');
      expect(timeout).not.toBe(prodTimeout);
      expect(rest).toEqual(prodRest);
      expect(rest.test?.length).toBeGreaterThan(0);
    },
  );
});
