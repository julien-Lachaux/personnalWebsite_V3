import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runCompose } from './support/compose.js';

/**
 * Fiche de contact (D87) dans l'environnement de recette : le fichier écrit par
 * scripts/deploy/spillway-env.sh porte un numéro fictif, que la génération du front reçoit entier.
 * Sans lui, la recette n'aurait ni ligne « Téléphone », ni boutons « Appeler » et « SMS ».
 */

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

describe('téléphone de la fiche de contact dans l’environnement Spillway', () => {
  let directory: string;
  let envFile: string;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'siteperso-spillway-contact-'));
    envFile = join(directory, '.env.local');
    const result = spawnSync('bash', [root('.spillway/env.sh'), 'up'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        DRY_RUN: '1',
        SPILLWAY_ENV_FILE: envFile,
        SPILLWAY_ENV_SLUG: 'demo',
        SPILLWAY_ENV_NAME: 'env-demo',
        SPILLWAY_ENV_HOST: 'demo.dev.example.org',
        SPILLWAY_ENV_URL: 'https://demo.dev.example.org',
        SPILLWAY_EDGE_NETWORK: 'edge-essai',
      },
    });
    expect(result.status, result.stderr).toBe(0);
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('passe le numéro fictif, espaces compris, à la génération du front', () => {
    const env = { ...process.env };
    // Seul le fichier d'environnement fait foi, pas le shell qui lance les tests.
    delete env['WEB_CONTACT_PHONE'];
    const result = runCompose(
      [
        '-p',
        'env-demo',
        '-f',
        root('docker/compose.prod.yml'),
        '-f',
        root('docker/compose.spillway.yml'),
        '--env-file',
        envFile,
        '--profile',
        'build',
        'config',
        '--format',
        'json',
      ],
      { encoding: 'utf8', env },
    );

    expect(result.status, result.stderr).toBe(0);
    const config = JSON.parse(result.stdout) as {
      services: Record<string, { environment?: Record<string, string> }>;
    };
    expect(config.services['web-build']?.environment?.['NUXT_PUBLIC_CONTACT_PHONE']).toBe(
      '+33 6 00 00 00 00',
    );
  });
});
