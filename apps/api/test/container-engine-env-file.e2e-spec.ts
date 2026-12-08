import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * CONTAINER_ENGINE lu dans le `.env` racine (lot 86) : sur une machine qui a le client docker sans démon
 * (vps-dev-1), `pnpm db:down` et `pnpm e2e:browsers:up` doivent prendre podman d'après le `.env` du
 * worktree, sans variable en préfixe. L'environnement l'emporte ; une valeur invalide du `.env` échoue
 * avec le message de l'environnement ; sans `.env` (CI), le choix reste celui d'avant.
 * Exécution réelle des scripts avec un PATH réduit et des `podman` et `docker` factices.
 */

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const engineScript = root('scripts/container-engine.sh');

const SYSTEM_TOOLS = ['bash', 'sed', 'tail', 'head', 'tr', 'dirname', 'basename', 'grep', 'cat'];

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
let callLog: string;
let envFile: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), 'siteperso-engine-env-'));
  bin = join(workdir, 'bin');
  callLog = join(workdir, 'appels.log');
  envFile = join(workdir, '.env');
  mkdirSync(bin);
  for (const tool of SYSTEM_TOOLS) {
    symlinkSync(hostPath(tool), join(bin, tool));
  }
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

/** Commande factice : note `nom arguments` dans le journal, affiche `version` à `--version`. */
function fake(name: string, version = `${name} version 0.0.0`): void {
  const file = join(bin, name);
  writeFileSync(
    file,
    [
      `#!${bash}`,
      `if [ "$1" = "--version" ]; then echo "${version}"; exit 0; fi`,
      `printf '%s\\n' "${name} $*" >> "${callLog}"`,
      'exit 0',
      '',
    ].join('\n'),
  );
  chmodSync(file, 0o755);
}

function bothEngines(): void {
  fake('docker', 'Docker version 27.0.0');
  fake('podman');
}

// Entrée standard fermée (voir container-engine.e2e-spec.ts : bash de Fedora et ~/.bashrc).
const STDIO = ['ignore', 'pipe', 'pipe'] as const;

/** `container_engine <fichier>` : le chemin est passé en argument positionnel, jamais interpolé. */
function engine(file: string, env: Record<string, string> = {}) {
  return spawnSync(
    bash,
    ['-c', `source "${engineScript}" && container_engine "$1"`, 'bash', file],
    {
      encoding: 'utf8',
      stdio: [...STDIO],
      env: { PATH: bin, ...env },
    },
  );
}

describe('container_engine : CONTAINER_ENGINE du fichier .env', () => {
  it('prend le moteur du .env quand l’environnement ne le pose pas', () => {
    bothEngines();
    writeFileSync(envFile, 'COMPOSE_PROJECT_NAME=siteperso-v3-x\nCONTAINER_ENGINE=podman\n');

    const result = engine(envFile);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe('podman\n');
  });

  it('laisse l’environnement l’emporter sur le .env', () => {
    bothEngines();
    writeFileSync(envFile, 'CONTAINER_ENGINE=podman\n');

    expect(engine(envFile, { CONTAINER_ENGINE: 'docker' }).stdout).toBe('docker\n');
  });

  it('refuse une valeur invalide du .env avec le message de l’environnement', () => {
    bothEngines();
    writeFileSync(envFile, 'CONTAINER_ENGINE=lxc\n');

    const result = engine(envFile);

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('CONTAINER_ENGINE invalide : lxc (podman ou docker)\n');
  });

  it('refuse un moteur du .env introuvable', () => {
    fake('docker', 'Docker version 27.0.0');
    writeFileSync(envFile, 'CONTAINER_ENGINE=podman\n');

    const result = engine(envFile);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('podman est introuvable');
  });

  it('sans .env, sans variable ou avec une valeur vide : docker s’il est installé, comme avant', () => {
    bothEngines();

    expect(engine(envFile).stdout).toBe('docker\n');
    expect(engine('').stdout).toBe('docker\n');

    writeFileSync(envFile, 'COMPOSE_PROJECT_NAME=siteperso-v3-x\n');
    expect(engine(envFile).stdout).toBe('docker\n');

    writeFileSync(envFile, 'CONTAINER_ENGINE=\n');
    expect(engine(envFile).stdout).toBe('docker\n');
  });

  it.each([
    ['guillemets doubles', 'CONTAINER_ENGINE="podman"\n'],
    ['guillemets simples', "CONTAINER_ENGINE='podman'\n"],
    ['fin de ligne Windows', 'CONTAINER_ENGINE=podman\r\n'],
    ['espaces autour', 'CONTAINER_ENGINE=  podman  \n'],
    ['dernière occurrence', 'CONTAINER_ENGINE=docker\nCONTAINER_ENGINE=podman\n'],
  ])('lit la valeur comme compose : %s', (_name, content) => {
    bothEngines();
    writeFileSync(envFile, content);

    expect(engine(envFile).stdout).toBe('podman\n');
  });

  it('ne prend pas une variable dont le nom ne fait que commencer pareil', () => {
    bothEngines();
    writeFileSync(envFile, 'CONTAINER_ENGINE_X=podman\n# CONTAINER_ENGINE=podman\n');

    expect(engine(envFile).stdout).toBe('docker\n');
  });
});

describe('scripts/compose.sh : .env racine du worktree', () => {
  /** Copie de compose.sh et de container-engine.sh dans un faux worktree (`<workdir>/scripts`). */
  function compose(args: string[], env: Record<string, string> = {}) {
    mkdirSync(join(workdir, 'scripts'));
    for (const script of ['compose.sh', 'container-engine.sh']) {
      cpSync(root(`scripts/${script}`), join(workdir, 'scripts', script));
    }
    return spawnSync(bash, [join(workdir, 'scripts/compose.sh'), ...args], {
      encoding: 'utf8',
      stdio: [...STDIO],
      // Dossier courant ailleurs que le worktree : seul l'emplacement du script désigne le `.env`.
      cwd: bin,
      env: { PATH: bin, ...env },
    });
  }

  function calls(): string[] {
    return existsSync(callLog) ? readFileSync(callLog, 'utf8').trim().split('\n') : [];
  }

  it('lance podman compose d’après le .env racine, sans variable en préfixe', () => {
    bothEngines();
    writeFileSync(envFile, 'CONTAINER_ENGINE=podman\n');

    const result = compose(['down']);

    expect(result.status, result.stderr).toBe(0);
    expect(calls()).toEqual(['podman compose down']);
  });

  it('garde docker compose sans .env (CI) et quand l’environnement l’impose', () => {
    bothEngines();

    expect(compose(['ps']).status).toBe(0);
    writeFileSync(envFile, 'CONTAINER_ENGINE=podman\n');
    rmSync(join(workdir, 'scripts'), { recursive: true });
    expect(compose(['ps'], { CONTAINER_ENGINE: 'docker' }).status).toBe(0);

    expect(calls()).toEqual(['docker compose ps', 'docker compose ps']);
  });

  it('échoue sur une valeur invalide du .env sans lancer de moteur', () => {
    bothEngines();
    writeFileSync(envFile, 'CONTAINER_ENGINE=lxc\n');

    const result = compose(['down']);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('CONTAINER_ENGINE invalide : lxc');
    expect(calls()).toEqual([]);
  });
});
