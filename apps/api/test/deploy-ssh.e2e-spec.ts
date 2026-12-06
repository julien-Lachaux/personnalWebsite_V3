import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * Déploiement lancé par sshd (lot 76) : la commande forcée scripts/deploy/ssh-deploy.sh, puis
 * deploy-static.sh quand le moteur compose ne répond pas, ou sans DOCKER_HOST. Même banc que
 * deploy-static.e2e-spec.ts : dépôt copié sur `main`, archive en file://, faux moteur compose.
 */
const root = fileURLToPath(new URL('../../../', import.meta.url));

let work: string;
let repo: string;
let home: string;
let deployDir: string;
let releaseDir: string;
let composeLog: string;
let compose: string;
let socketServer: Server;
let runtimeDir: string;

function sh(command: string, cwd: string) {
  const result = spawnSync('bash', ['-c', command], { cwd, encoding: 'utf8' });
  expect(result.status, result.stderr).toBe(0);
}

function publish(version: string) {
  const site = mkdtempSync(join(work, 'site-'));
  mkdirSync(join(site, 'public/en'), { recursive: true });
  mkdirSync(join(site, 'public/_nuxt'), { recursive: true });
  mkdirSync(join(site, 'public/fonts'), { recursive: true });
  for (const page of ['index.html', 'en/index.html', '404.html', '50x.html', 'en/50x.html']) {
    writeFileSync(join(site, 'public', page), `<html>${version} ${page}</html>`);
  }
  writeFileSync(join(site, 'csp.caddy'), `header Content-Security-Policy "default-src 'self'"\n`);
  const archive = `site-${version}.tar.gz`;
  sh(`tar -czf '${releaseDir}/${archive}' public csp.caddy`, site);
  sh(`sha256sum '${archive}' > '${archive}.sha256'`, releaseDir);
}

/** Environnement minimal d'un déploiement ; `extra` ajoute ou remplace des variables. */
function baseEnv(extra: Record<string, string> = {}) {
  return {
    PATH: process.env['PATH'] ?? '',
    DEPLOY_DIR: deployDir,
    DEPLOY_COMPOSE: compose,
    STATIC_RELEASE_BASE_URL: `file://${releaseDir}`,
    STATIC_ERRORS_DIR: join(work, 'inexistant'),
    ...extra,
  };
}

function deploy(args: string[], extra: Record<string, string> = {}) {
  return spawnSync('bash', [join(repo, 'scripts/deploy/deploy-static.sh'), ...args], {
    encoding: 'utf8',
    env: baseEnv(extra),
  });
}

/** La commande forcée telle que sshd la lance : aucun argument, la demande dans l'environnement. */
function forced(request: string | undefined, args: string[] = []) {
  return spawnSync(join(repo, 'scripts/deploy/ssh-deploy.sh'), args, {
    encoding: 'utf8',
    env: {
      PATH: process.env['PATH'] ?? '',
      HOME: home,
      SSH_CONNECTION: '192.0.2.1 50000 192.0.2.2 22',
      XDG_RUNTIME_DIR: runtimeDir,
      ...(request === undefined ? {} : { SSH_ORIGINAL_COMMAND: request }),
    },
  });
}

const site = () => join(deployDir, 'site');
const active = () => readlinkSync(join(site(), 'current'));
const calls = () => (existsSync(composeLog) ? readFileSync(composeLog, 'utf8') : '');

/** Faux moteur : consigne DOCKER_HOST et ses arguments ; `broken` nomme la sous-commande qui échoue. */
function fakeCompose(name: string, broken = 'aucune'): string {
  const path = join(work, name);
  writeFileSync(
    path,
    `#!/bin/sh\nprintf '%s | %s\\n' "\${DOCKER_HOST:-}" "$*" >> '${composeLog}'\ncase "$*" in *" ${broken}") exit 1;; esac\n`,
  );
  chmodSync(path, 0o755);
  return path;
}

beforeAll(async () => {
  work = mkdtempSync(join(tmpdir(), 'sp-ssh-'));
  repo = join(work, 'repo');
  mkdirSync(repo);
  cpSync(join(root, 'scripts/deploy'), join(repo, 'scripts/deploy'), { recursive: true });
  cpSync(join(root, 'docker'), join(repo, 'docker'), { recursive: true });
  sh(
    'git init -q -b main && git -c user.email=a@example.org -c user.name=a commit -q --allow-empty -m init',
    repo,
  );
  composeLog = join(work, 'compose.log');
  runtimeDir = join(work, 'run');
  mkdirSync(join(runtimeDir, 'podman'), { recursive: true });
  socketServer = createServer();
  await new Promise<void>((resolve) => {
    socketServer.listen(join(runtimeDir, 'podman/podman.sock'), resolve);
  });
});

beforeEach(() => {
  deployDir = mkdtempSync(join(work, 'deploy-'));
  releaseDir = mkdtempSync(join(work, 'release-'));
  home = mkdtempSync(join(work, 'home-'));
  mkdirSync(join(home, '.config'));
  rmSync(composeLog, { force: true });
  compose = fakeCompose('compose-ok');
  writeFileSync(
    join(home, '.config/siteperso-deploy.env'),
    `DEPLOY_DIR='${deployDir}'\nDEPLOY_COMPOSE='${compose}'\n` +
      `STATIC_RELEASE_BASE_URL='file://${releaseDir}'\nSTATIC_ERRORS_DIR='${work}/inexistant'\n`,
  );
});

afterAll(() => {
  socketServer.close();
  rmSync(work, { recursive: true, force: true });
});

describe('ssh-deploy.sh : commande forcée', () => {
  it.each([
    ['absente', undefined],
    ['vide', ''],
    ['autre commande', 'id'],
    ['shell', 'bash -i'],
    ['nom du script en préfixe', 'deploy-static.sh 1.0.0'],
    ['argument en trop', '1.0.0 1.0.1'],
    ['version après --rollback', '--rollback 1.0.0'],
    ['autre option', '--help'],
    ['préfixe v', 'v1.0.0'],
    ['version incomplète', '1.0'],
    ['suffixe', '1.0.0-rc1'],
    ['enchaînement', '1.0.0;id'],
    ['substitution', '$(id)'],
    ['chemin', '../1.0.0'],
    ['espace final', '1.0.0 '],
    ['saut de ligne final', '1.0.0\n'],
    ['seconde ligne', '1.0.0\nid'],
    ['chiffres non ASCII', '١.٠.٠'],
  ])('refuse une demande %s sans rien lancer', (_name, request) => {
    publish('1.0.0');

    const result = forced(request);

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('commande refusée');
    expect(existsSync(site())).toBe(false);
    expect(calls()).toBe('');
  });

  it('refuse un argument passé au script lui-même', () => {
    expect(forced('1.0.0', ['--rollback']).status).toBe(2);
    expect(existsSync(site())).toBe(false);
  });

  it('exige le fichier de variables du serveur', () => {
    rmSync(join(home, '.config/siteperso-deploy.env'));

    const result = forced('1.0.0');

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('siteperso-deploy.env');
  });

  it('déploie une version puis revient en arrière, avec le socket Podman en DOCKER_HOST', () => {
    publish('1.0.0');
    publish('1.0.1');

    expect(forced('1.0.0').status).toBe(0);
    const second = forced('1.0.1');
    expect(second.status, second.stderr).toBe(0);
    expect(active()).toBe('releases/1.0.1');
    expect(calls()).toContain(`unix://${runtimeDir}/podman/podman.sock | `);

    const rollback = forced('--rollback');
    expect(rollback.status, rollback.stderr).toBe(0);
    expect(active()).toBe('releases/1.0.0');
  });
});

describe('deploy-static.sh : moteur compose vérifié avant la bascule', () => {
  it.each(['version', 'ps'])('un échec de « %s » laisse la version active intacte', (broken) => {
    publish('1.0.0');
    publish('1.0.1');
    expect(deploy(['1.0.0']).status).toBe(0);
    rmSync(composeLog);

    const result = deploy(['1.0.1'], {
      DEPLOY_COMPOSE: fakeCompose(`compose-${broken}-ko`, broken),
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`« ${broken} »`);
    expect(active()).toBe('releases/1.0.0');
    expect(calls()).not.toContain('up -d');
    expect(calls()).not.toContain('reload');
  });

  it('vérifie aussi le moteur avant un retour arrière', () => {
    publish('1.0.0');
    publish('1.0.1');
    expect(deploy(['1.0.0']).status).toBe(0);
    expect(deploy(['1.0.1']).status).toBe(0);

    const result = deploy(['--rollback'], {
      DEPLOY_COMPOSE: fakeCompose('compose-ps-ko', 'ps'),
    });

    expect(result.status).toBe(1);
    expect(active()).toBe('releases/1.0.1');
  });

  it('rejouer la version active ne change ni le lien current ni les versions', () => {
    publish('1.0.0');
    expect(deploy(['1.0.0']).status).toBe(0);
    const before = lstatSync(join(site(), 'current'), { bigint: true });
    const page = lstatSync(join(site(), 'current/public/index.html'), { bigint: true });

    const result = deploy(['1.0.0']);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('(inchangé)');
    const after = lstatSync(join(site(), 'current'), { bigint: true });
    expect([after.ino, after.mtimeNs]).toEqual([before.ino, before.mtimeNs]);
    expect(lstatSync(join(site(), 'current/public/index.html'), { bigint: true }).mtimeNs).toBe(
      page.mtimeNs,
    );
    expect(readdirSync(join(site(), 'releases'))).toEqual(['1.0.0']);
  });
});

describe('deploy-static.sh : DOCKER_HOST sous sshd', () => {
  const ssh = { SSH_CONNECTION: '192.0.2.1 50000 192.0.2.2 22' };

  it('échoue sans rien créer quand le socket attendu est absent', () => {
    publish('1.0.0');

    const result = deploy(['1.0.0'], { ...ssh, XDG_RUNTIME_DIR: join(work, 'sans-socket') });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('aucun socket');
    expect(existsSync(site())).toBe(false);
  });

  it('sans XDG_RUNTIME_DIR, vise /run/user/<uid>', () => {
    // Faux `id` : un uid sans socket sur aucune machine, que celui de l'hôte ait le sien ou non.
    const bin = mkdtempSync(join(work, 'bin-'));
    writeFileSync(join(bin, 'id'), '#!/bin/sh\necho 999999999\n');
    chmodSync(join(bin, 'id'), 0o755);

    const result = deploy(['1.0.0'], {
      ...ssh,
      DOCKER_HOST: '',
      PATH: `${bin}:${process.env['PATH'] ?? ''}`,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('aucun socket à /run/user/999999999/podman/podman.sock');
    expect(existsSync(site())).toBe(false);
  });

  it('garde un DOCKER_HOST déjà posé, et vérifie son socket', () => {
    publish('1.0.0');
    const absent = deploy(['1.0.0'], { ...ssh, DOCKER_HOST: 'unix:///nulle/part.sock' });
    expect(absent.status).toBe(1);
    expect(absent.stderr).toContain('/nulle/part.sock');

    const tcp = deploy(['1.0.0'], { ...ssh, DOCKER_HOST: 'tcp://127.0.0.1:1' });
    expect(tcp.status, tcp.stderr).toBe(0);
    expect(calls()).toContain('tcp://127.0.0.1:1 | ');
  });

  it('hors sshd, ne pose rien', () => {
    publish('1.0.0');

    expect(deploy(['1.0.0']).status).toBe(0);
    expect(calls()).toMatch(/^ \| /u);
  });
});
