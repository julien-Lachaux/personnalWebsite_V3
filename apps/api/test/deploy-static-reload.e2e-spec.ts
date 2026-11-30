import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * deploy-static.sh, volets de l'ordre des étapes (TRI-1) et de la forme de `csp.caddy` (RSB-2), lot 64.
 * Même banc que deploy-static.e2e-spec.ts (archive factice en file://, dépôt copié sur `main`), avec un
 * second faux moteur compose dont `exec` échoue (le rechargement de Caddy).
 */
const root = fileURLToPath(new URL('../../../', import.meta.url));
const CSP_LINE = `header Content-Security-Policy "default-src 'self'; script-src 'self' 'sha256-abc='"\n`;

let work: string;
let repo: string;
let deployDir: string;
let errorsDir: string;
let releaseDir: string;
let workingCompose: string;
let failingReloadCompose: string;

function sh(command: string, cwd: string) {
  const result = spawnSync('bash', ['-c', command], { cwd, encoding: 'utf8' });
  expect(result.status, result.stderr).toBe(0);
}

/** Écrit site-<version>.tar.gz et sa somme dans releaseDir ; `csp` : contenu de csp.caddy. */
function publish(version: string, csp: string = CSP_LINE) {
  const site = mkdtempSync(join(work, 'site-'));
  mkdirSync(join(site, 'public/en'), { recursive: true });
  mkdirSync(join(site, 'public/_nuxt'), { recursive: true });
  mkdirSync(join(site, 'public/fonts'), { recursive: true });
  for (const page of ['index.html', 'en/index.html', '404.html', '50x.html', 'en/50x.html']) {
    writeFileSync(join(site, 'public', page), `<html>${version} ${page}</html>`);
  }
  writeFileSync(join(site, 'public/_nuxt/app.js'), `// ${version}`);
  writeFileSync(join(site, 'public/fonts/police.woff2'), 'police');
  writeFileSync(join(site, 'csp.caddy'), csp);
  const archive = `site-${version}.tar.gz`;
  sh(`tar -czf '${releaseDir}/${archive}' public csp.caddy`, site);
  sh(`sha256sum '${archive}' > '${archive}.sha256'`, releaseDir);
}

function run(args: string[], compose: string = workingCompose) {
  return spawnSync('bash', [join(repo, 'scripts/deploy/deploy-static.sh'), ...args], {
    encoding: 'utf8',
    env: {
      PATH: process.env['PATH'] ?? '',
      DEPLOY_DIR: deployDir,
      DEPLOY_COMPOSE: compose,
      STATIC_RELEASE_BASE_URL: `file://${releaseDir}`,
      STATIC_ERRORS_DIR: errorsDir,
    },
  });
}

const site = () => join(deployDir, 'site');
const releases = () => readdirSync(join(site(), 'releases')).sort();
const active = () => readlinkSync(join(site(), 'current'));

function fakeCompose(name: string, script: string): string {
  const path = join(work, name);
  writeFileSync(path, `#!/bin/sh\n${script}\n`);
  chmodSync(path, 0o755);
  return path;
}

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'siteperso-static-reload-'));
  repo = join(work, 'repo');
  mkdirSync(repo);
  cpSync(join(root, 'scripts/deploy'), join(repo, 'scripts/deploy'), { recursive: true });
  cpSync(join(root, 'docker'), join(repo, 'docker'), { recursive: true });
  sh(
    'git init -q -b main && git -c user.email=a@example.org -c user.name=a commit -q --allow-empty -m init',
    repo,
  );
  workingCompose = fakeCompose('compose-ok', 'exit 0');
  failingReloadCompose = fakeCompose('compose-reload-ko', 'case "$*" in *" exec "*) exit 1;; esac');
});

beforeEach(() => {
  deployDir = mkdtempSync(join(work, 'deploy-'));
  errorsDir = mkdtempSync(join(work, 'errors-'));
  releaseDir = mkdtempSync(join(work, 'release-'));
});

afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

describe('deploy-static.sh : échec du rechargement de Caddy (TRI-1)', () => {
  it('sort en erreur sans élaguer aucune version, et une relance du même déploiement réussit', () => {
    for (const version of ['1.0.0', '1.0.1', '1.0.2']) {
      publish(version);
      expect(run([version]).status, version).toBe(0);
    }
    publish('1.0.3');

    const failed = run(['1.0.3'], failingReloadCompose);

    expect(failed.status).toBe(1);
    expect(releases()).toEqual(['1.0.0', '1.0.1', '1.0.2', '1.0.3']);
    expect(active()).toBe('releases/1.0.3');
    // Pages de secours de l'hôte : celles de la version précédente, la copie n'a pas eu lieu.
    expect(readFileSync(join(errorsDir, '_nuxt/app.js'), 'utf8')).toBe('// 1.0.2');

    const retried = run(['1.0.3']);

    expect(retried.status, retried.stderr).toBe(0);
    expect(readFileSync(join(errorsDir, '_nuxt/app.js'), 'utf8')).toBe('// 1.0.3');
    expect(releases()).toEqual(['1.0.1', '1.0.2', '1.0.3']);
  });
});

describe('deploy-static.sh : forme de csp.caddy (RSB-2)', () => {
  it('refuse un csp.caddy de deux lignes et laisse la version active en place', () => {
    publish('1.0.0');
    expect(run(['1.0.0']).status).toBe(0);
    publish('1.0.1', `${CSP_LINE}header X-Evil "1"\n`);

    const result = run(['1.0.1']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('csp.caddy');
    expect(active()).toBe('releases/1.0.0');
    expect(releases()).toEqual(['1.0.0']);
  });

  it.each([
    ['accolades', `header Content-Security-Policy "default-src 'self'" { x }\n`],
    ['accolade dans la valeur', `header Content-Security-Policy "default-src {'self'}"\n`],
    ['texte après la valeur', `header Content-Security-Policy "default-src 'self'" extra\n`],
  ])('refuse un csp.caddy avec %s', (_name, csp) => {
    publish('1.0.0', csp);

    const result = run(['1.0.0']);

    expect(result.status).toBe(1);
    expect(existsSync(join(site(), 'current'))).toBe(false);
  });

  it('accepte la ligne unique produite par csp-hashes.mjs', () => {
    publish('1.0.0');

    expect(run(['1.0.0']).status).toBe(0);
  });
});
