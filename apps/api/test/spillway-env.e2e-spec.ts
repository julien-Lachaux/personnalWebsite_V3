import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runCompose } from './support/compose.js';

/**
 * Environnements Spillway (une branche = un environnement sur le serveur de dev) : crochet
 * `.spillway/env.sh` (scripts/deploy/spillway-env.sh), surcharge docker/compose.spillway.yml et
 * docker/Caddyfile.spillway. Contrat du serveur : conteneurs préfixés env-<slug>, point d'entrée web sur le
 * réseau partagé avec Traefik sous l'alias env-<slug>-web, HTTP simple sur le port 80, aucun port publié,
 * base sur un réseau privé, `down` qui supprime tout.
 */

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const read = (path: string) => readFileSync(root(path), 'utf8');
const hook = root('.spillway/env.sh');

interface Service {
  image?: string;
  ports?: unknown[];
  cap_add?: string[];
  cap_drop?: string[];
  read_only?: boolean;
  networks?: Record<string, { aliases?: string[] } | null>;
  volumes?: { source?: string; target?: string }[];
  oom_score_adj?: number;
  mem_limit?: string | number;
  pids_limit?: number;
  security_opt?: string[];
  environment?: Record<string, string>;
}

interface ComposeConfig {
  services: Record<string, Service>;
  networks: Record<string, { internal?: boolean; external?: boolean; name?: string }>;
}

const composeEnv = {
  SITE_DOMAIN: 'demo.dev.example.org',
  POSTGRES_PASSWORD: 'proprietaire',
  API_DB_PASSWORD: 'lecture',
  CORS_ORIGIN: 'https://demo.dev.example.org',
  SPILLWAY_ENV_NAME: 'env-demo',
  SPILLWAY_EDGE_NETWORK: 'edge-essai',
};

/** Résout compose.prod.yml + compose.spillway.yml (profil `build` compris) par le moteur du poste. */
function resolve(env: Record<string, string> = composeEnv) {
  const base = { ...process.env };
  delete base['SPILLWAY_ENV_NAME'];
  delete base['SPILLWAY_EDGE_NETWORK'];
  return runCompose(
    [
      '-p',
      'env-demo',
      '-f',
      root('docker/compose.prod.yml'),
      '-f',
      root('docker/compose.spillway.yml'),
      '--profile',
      'build',
      'config',
      '--format',
      'json',
    ],
    { encoding: 'utf8', env: { ...base, ...env } },
  );
}

/** Corps du site d'un Caddyfile : tout ce qui suit la ligne d'ouverture du bloc de site. */
function siteBody(caddyfile: string, opening: string): string {
  const start = caddyfile.indexOf(`\n${opening}\n`) + 1;
  expect(start, `bloc ${opening} introuvable`).toBeGreaterThan(0);
  return caddyfile.slice(start + opening.length + 1);
}

describe('surcharge docker/compose.spillway.yml', () => {
  let config: ComposeConfig;

  beforeAll(() => {
    const result = resolve();
    expect(result.status, result.stderr).toBe(0);
    config = JSON.parse(result.stdout) as ComposeConfig;
  });

  it('ne publie aucun port sur l’hôte', () => {
    for (const [name, service] of Object.entries(config.services)) {
      expect(service.ports ?? [], `ports de ${name}`).toEqual([]);
    }
  });

  it('place Caddy seul sur le réseau partagé, sous l’alias env-<slug>-web', () => {
    const caddy = config.services['caddy'];

    expect(Object.keys(caddy?.networks ?? {}).sort()).toEqual(['app', 'edge']);
    expect(caddy?.networks?.['edge']?.aliases).toEqual(['env-demo-web']);
    expect(config.networks['edge']).toMatchObject({ external: true, name: 'edge-essai' });
    for (const name of ['api', 'migrate', 'postgres', 'web-build']) {
      expect(Object.keys(config.services[name]?.networks ?? {}), name).not.toContain('edge');
    }
  });

  it('garde la base et l’API sur les réseaux internes de l’environnement', () => {
    expect(config.networks['app']).toMatchObject({ internal: true, name: 'env-demo_app' });
    expect(config.networks['data']).toMatchObject({ internal: true, name: 'env-demo_data' });
    expect(Object.keys(config.services['postgres']?.networks ?? {})).toEqual(['data']);
  });

  it('sert docker/Caddyfile.spillway, en gardant NET_BIND_SERVICE pour le port 80', () => {
    const caddy = config.services['caddy'];

    expect(
      caddy?.volumes?.some(
        (v) =>
          v.target === '/etc/caddy/Caddyfile' && v.source?.endsWith('/docker/Caddyfile.spillway'),
      ),
    ).toBe(true);
    expect(caddy?.cap_add).toEqual(['NET_BIND_SERVICE']);
  });

  it('étiquette les images construites par environnement, et garde les images tierces épinglées', () => {
    expect(config.services['api']?.image).toBe('localhost/siteperso-api:env-demo');
    expect(config.services['migrate']?.image).toBe('localhost/siteperso-api:env-demo');
    expect(config.services['web-build']?.image).toBe('localhost/siteperso-web-build:env-demo');
    expect(config.services['caddy']?.image).toMatch(/^docker\.io\/\S+@sha256:[0-9a-f]{64}$/);
    expect(config.services['postgres']?.image).toMatch(/^docker\.io\/\S+@sha256:[0-9a-f]{64}$/);
  });

  it('garde le durcissement de la production et fixe un oom_score_adj (exec sous Podman)', () => {
    for (const name of ['caddy', 'api', 'migrate', 'postgres']) {
      const service = config.services[name];
      expect(service?.read_only, name).toBe(true);
      expect(service?.cap_drop, name).toEqual(['ALL']);
      expect(service?.security_opt, name).toContain('no-new-privileges:true');
      expect(service?.mem_limit, name).toBeDefined();
      expect(service?.pids_limit, name).toBeGreaterThan(0);
      expect(service?.oom_score_adj, name).toBeDefined();
    }
    expect(config.services['postgres']?.oom_score_adj).toBeLessThan(
      config.services['api']?.oom_score_adj ?? -Infinity,
    );
  });

  it.each(['SPILLWAY_ENV_NAME', 'SPILLWAY_EDGE_NETWORK'])(
    'refuse de se résoudre sans %s',
    (key) => {
      const env: Record<string, string> = { ...composeEnv };
      delete env[key];
      const result = resolve(env);

      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(`${key} requis`);
    },
  );
});

describe('docker/Caddyfile.spillway', () => {
  const file = read('docker/Caddyfile.spillway');

  it('écoute en HTTP simple, sans TLS ni redirection, et croit Traefik (pair privé)', () => {
    expect(file).toContain('\nhttp:// {\n');
    expect(file).toContain('auto_https off');
    expect(file).toMatch(/servers \{\s+trusted_proxies static private_ranges\s+\}/);
    expect(file).not.toMatch(/redir https/);
    expect(file).not.toContain('{$SITE_DOMAIN');
    expect(file).toContain('import /etc/caddy/wip.caddy');
  });

  it('a le même site (CSP, /fr, /api, plafond de corps, erreurs) que docker/Caddyfile', () => {
    const local = siteBody(read('docker/Caddyfile'), '{$SITE_DOMAIN:localhost} {');
    const spillway = siteBody(file, 'http:// {');

    expect(spillway).toBe(local);
    expect(spillway).toContain('max_size 1KB');
    expect(spillway).toContain('import /srv/web/current/csp.*');
  });
});

describe('crochet .spillway/env.sh (scripts/deploy/spillway-env.sh)', () => {
  let directory: string;
  let envFile: string;

  const contract = {
    SPILLWAY_ENV_SLUG: 'demo',
    SPILLWAY_ENV_NAME: 'env-demo',
    SPILLWAY_ENV_HOST: 'demo.dev.example.org',
    SPILLWAY_ENV_URL: 'https://demo.dev.example.org',
    SPILLWAY_EDGE_NETWORK: 'edge-essai',
  };

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'siteperso-spillway-'));
    envFile = join(directory, '.env.local');
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  function env(args: string[], overrides: Record<string, string | undefined> = {}) {
    const merged: Record<string, string | undefined> = {
      ...process.env,
      DRY_RUN: '1',
      SPILLWAY_ENV_FILE: envFile,
      ...contract,
      ...overrides,
    };
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined) delete merged[key];
    }
    return spawnSync('bash', [hook, ...args], { encoding: 'utf8', env: merged });
  }

  it('est exécutable, comme l’exige l’outil du serveur', async () => {
    const info = await stat(hook);

    expect(info.mode & 0o111).toBe(0o111);
  });

  it.each([[[]], [['inconnue']], [['up', 'en-trop']]])(
    'refuse la commande %j avec le code 2',
    (args) => {
      const result = env(args);

      expect(result.status).toBe(2);
      expect(result.stderr).toContain('Usage');
    },
  );

  it.each([
    ['un slug absent', { SPILLWAY_ENV_SLUG: undefined }, 'SPILLWAY_ENV_SLUG invalide'],
    ['un slug hors DNS', { SPILLWAY_ENV_SLUG: 'Demo_1' }, 'SPILLWAY_ENV_SLUG invalide'],
    ['un nom sans le slug', { SPILLWAY_ENV_NAME: 'env-autre' }, 'attendu env-demo'],
    ['un hôte d’un autre slug', { SPILLWAY_ENV_HOST: 'autre.dev.example.org' }, 'ne commence pas'],
    ['une URL en HTTP', { SPILLWAY_ENV_URL: 'http://demo.dev.example.org' }, 'attendu https://'],
    ['un réseau injecté', { SPILLWAY_EDGE_NETWORK: 'edge;rm' }, 'SPILLWAY_EDGE_NETWORK invalide'],
  ])('refuse %s, sans rien écrire', (_label, overrides, message) => {
    const result = env(['up'], overrides);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
    expect(existsSync(envFile)).toBe(false);
  });

  it('up affiche, en simulation, la pile de production surchargée, l’attente de santé et la publication du front', () => {
    const result = env(['up']);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(
      /compose -p env-demo -f \S+\/docker\/compose\.prod\.yml -f \S+\/docker\/compose\.spillway\.yml --env-file \S+ up -d --build --remove-orphans/,
    );
    expect(result.stdout).toContain("attendrait la santé de l'API");
    expect(result.stdout).toContain('compose run --rm web-build');
    expect(result.stdout).toContain('caddy reload');
  });

  it('écrit un fichier d’environnement en 600, aux valeurs du contrat, et garde ses mots de passe', async () => {
    env(['up']);
    const first = readFileSync(envFile, 'utf8');
    env(['up']);
    const second = readFileSync(envFile, 'utf8');
    const info = await stat(envFile);

    expect(info.mode & 0o777).toBe(0o600);
    expect(first).toContain('COMPOSE_PROJECT_NAME=env-demo\n');
    expect(first).toContain('CORS_ORIGIN=https://demo.dev.example.org\n');
    expect(first).toContain('PUBLIC_SITE_URL=https://demo.dev.example.org\n');
    expect(first).toContain('WEB_CONTACT_EMAIL=contact@example.org\n');
    expect(first).toMatch(/^POSTGRES_PASSWORD=[0-9a-f]{48}$/m);
    expect(first).toMatch(/^API_DB_PASSWORD=[0-9a-f]{48}$/m);
    expect(second).toBe(first);
  });

  it.each([
    ['podman quand le client docker n’a pas de démon (serveur Spillway)', 1, 'podman'],
    ['docker quand son démon répond', 0, 'docker'],
  ])('choisit %s', (_label, dockerInfoStatus, engine) => {
    // Faux moteurs en tête du PATH : `docker info` sort avec le code donné, podman répond à tout.
    const bin = join(directory, `bin-${engine}`);
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, 'docker'), `#!/bin/sh\nexit ${dockerInfoStatus}\n`, { mode: 0o755 });
    writeFileSync(join(bin, 'podman'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });

    const result = env(['up'], {
      CONTAINER_ENGINE: undefined,
      PATH: `${bin}:${process.env['PATH'] ?? ''}`,
    });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(`(dry-run) ${engine} compose -p env-demo `);
  });

  it('down supprime volumes, conteneurs orphelins, images de l’environnement et fichier d’environnement', () => {
    const result = env(['down']);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/compose -p env-demo .* down --volumes --remove-orphans/);
    expect(result.stdout).toMatch(
      /image rm --force localhost\/siteperso-api:env-demo localhost\/siteperso-web-build:env-demo/,
    );
    expect(result.stdout).toContain(`rm -f ${envFile}`);
  });
});
