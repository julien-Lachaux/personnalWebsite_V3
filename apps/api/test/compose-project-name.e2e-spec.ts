import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Lecture de COMPOSE_PROJECT_NAME dans un fichier d'environnement (RCB-4, lot 64) : le nom que lit
 * `docker compose` (guillemets retirés, fin de ligne Windows ignorée) est celui que comparent
 * env-orphans.sh, local-stack.sh et vps-stack.sh. Fonction commune : scripts/container-engine.sh.
 */
const root = fileURLToPath(new URL('../../../', import.meta.url));

const SYSTEM_TOOLS = [
  'bash',
  'sed',
  'tail',
  'head',
  'tr',
  'dirname',
  'basename',
  'grep',
  'cat',
  'sort',
];

function hostPath(tool: string): string {
  for (const directory of (process.env['PATH'] ?? '').split(delimiter)) {
    const candidate = join(directory, tool);
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`outil introuvable sur l'hôte : ${tool}`);
}

const bash = hostPath('bash');
let workdir: string;
let bin: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), 'siteperso-project-name-'));
  bin = join(workdir, 'bin');
  mkdirSync(bin);
  for (const tool of SYSTEM_TOOLS) {
    symlinkSync(hostPath(tool), join(bin, tool));
  }
  const podman = join(bin, 'podman');
  writeFileSync(
    podman,
    [
      `#!${bash}`,
      `if [ "$1" = "--version" ]; then echo "podman version 0.0.0"; exit 0; fi`,
      `if [ "$1" = "ps" ]; then echo "com.docker.compose.project=siteperso-v3-zz-vivant"; fi`,
      'exit 0',
      '',
    ].join('\n'),
  );
  chmodSync(podman, 0o755);
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

function readName(content: string): string {
  const file = join(workdir, 'env-file');
  writeFileSync(file, content);
  const result = spawnSync(
    bash,
    [
      '-c',
      `source "${join(root, 'scripts/container-engine.sh')}"; read_compose_project_name "${file}"`,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: bin } },
  );
  expect(result.status, result.stderr).toBe(0);
  return result.stdout;
}

describe('read_compose_project_name', () => {
  it.each([
    ['sans guillemets', 'COMPOSE_PROJECT_NAME=siteperso-v3-b\n'],
    ['entre guillemets doubles', 'COMPOSE_PROJECT_NAME="siteperso-v3-b"\n'],
    ['entre guillemets simples', "COMPOSE_PROJECT_NAME='siteperso-v3-b'\n"],
    ['avec fin de ligne Windows', 'COMPOSE_PROJECT_NAME=siteperso-v3-b\r\n'],
    ['guillemets et fin de ligne Windows', 'COMPOSE_PROJECT_NAME="siteperso-v3-b"\r\n'],
    ['avec des espaces autour de la valeur', 'COMPOSE_PROJECT_NAME=  siteperso-v3-b \n'],
    ['avec des espaces autour des guillemets', 'COMPOSE_PROJECT_NAME= "siteperso-v3-b"  \n'],
    [
      'en dernière occurrence',
      'COMPOSE_PROJECT_NAME=autre\nCOMPOSE_PROJECT_NAME="siteperso-v3-b"\n',
    ],
  ])('lit le nom %s', (_name, content) => {
    expect(readName(content)).toBe('siteperso-v3-b');
  });

  it('renvoie une valeur vide sans la variable ou avec une valeur vide', () => {
    expect(readName('AUTRE=1\n')).toBe('');
    expect(readName('COMPOSE_PROJECT_NAME=\n')).toBe('');
    expect(readName('COMPOSE_PROJECT_NAME=""\n')).toBe('');
  });
});

describe('scripts/env-orphans.sh : nom de projet écrit avec des guillemets', () => {
  /** Dépôt temporaire dont l'unique worktree porte `envContent` dans son `.env`. */
  function orphansWith(envContent: string) {
    const repo = join(workdir, 'repo');
    mkdirSync(join(repo, 'scripts'), { recursive: true });
    cpSync(join(root, 'scripts/env-orphans.sh'), join(repo, 'scripts/env-orphans.sh'));
    cpSync(join(root, 'scripts/container-engine.sh'), join(repo, 'scripts/container-engine.sh'));
    // Faux `git` : l'unique worktree est ce dépôt temporaire (aucun dépôt git réel n'est créé).
    writeFileSync(join(bin, 'git'), `#!${bash}\necho "worktree ${repo}"\n`);
    chmodSync(join(bin, 'git'), 0o755);
    writeFileSync(join(repo, '.env'), envContent);
    return spawnSync(bash, [join(repo, 'scripts/env-orphans.sh')], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: bin, CONTAINER_ENGINE: 'podman' },
    });
  }

  it.each([
    ['guillemets doubles', 'COMPOSE_PROJECT_NAME="siteperso-v3-zz-vivant"\n'],
    ['guillemets simples', "COMPOSE_PROJECT_NAME='siteperso-v3-zz-vivant'\n"],
    ['fin de ligne Windows', 'COMPOSE_PROJECT_NAME=siteperso-v3-zz-vivant\r\n'],
  ])('ne classe pas orphelin le projet vivant (%s)', (_name, content) => {
    const result = orphansWith(content);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).not.toContain('Orphelin');
  });

  it('classe orphelin un projet qu’aucun .env ne nomme (témoin)', () => {
    const result = orphansWith('COMPOSE_PROJECT_NAME="siteperso-v3-autre"\n');

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('Orphelin (simulation) : siteperso-v3-zz-vivant');
  });
});
