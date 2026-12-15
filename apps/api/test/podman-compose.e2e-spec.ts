import { fileURLToPath } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';

import { runCompose } from './support/compose.js';

/**
 * Surcharge docker/compose.podman.yml de la pile locale (BF-33) : la configuration fusionnée avec
 * compose.prod.yml doit être acceptée par compose et ne porter aucune option `security_opt` en double
 * (sinon `pnpm stack:up` sort en code 15 sous Podman : « array items[0,1] must be unique »).
 */

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

interface ComposeConfig {
  services: Record<string, { security_opt?: string[] }>;
}

const composeEnv = {
  SITE_DOMAIN: 'localhost',
  POSTGRES_PASSWORD: 'proprietaire',
  API_DB_PASSWORD: 'lecture',
  CORS_ORIGIN: 'https://localhost:8443',
};

describe('pile locale sous Podman : compose.prod.yml + compose.podman.yml', () => {
  let result: ReturnType<typeof runCompose>;

  beforeAll(() => {
    result = runCompose(
      [
        '-p',
        'podman-config',
        '-f',
        root('docker/compose.prod.yml'),
        '-f',
        root('docker/compose.podman.yml'),
        '--profile',
        'build',
        'config',
        '--format',
        'json',
      ],
      { encoding: 'utf8', env: { ...process.env, ...composeEnv } },
    );
  });

  const services = () => {
    expect(result.status, String(result.stderr)).toBe(0);
    return (JSON.parse(String(result.stdout)) as ComposeConfig).services;
  };

  it('ne répète aucune option security_opt dans aucun service', () => {
    const entries = Object.entries(services());

    expect(entries.length).toBeGreaterThan(0);
    for (const [name, service] of entries) {
      const options = service.security_opt ?? [];
      expect(options, name).toEqual([...new Set(options)]);
    }
  });

  it('garde no-new-privileges partout et lève l’étiquetage SELinux pour Caddy seul', () => {
    for (const [name, service] of Object.entries(services())) {
      expect(service.security_opt, name).toContain('no-new-privileges:true');
      expect(service.security_opt?.includes('label=disable'), name).toBe(name === 'caddy');
    }
  });
});
