import { spawnSync } from 'node:child_process';
import {
  chmodSync,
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
 * scripts/env-orphans.sh exécuté pour de vrai avec un `podman` factice : il affiche des conteneurs
 * étiquetés par projet compose et note ses appels. Aucun conteneur réel n'est lu ni arrêté.
 */

const script = fileURLToPath(new URL('../../../scripts/env-orphans.sh', import.meta.url));

const SYSTEM_TOOLS = [
  'bash',
  'git',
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
let bin: string;
let callLog: string;
let workdir: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), 'siteperso-orphans-'));
  bin = join(workdir, 'bin');
  callLog = join(workdir, 'appels.log');
  mkdirSync(bin);
  for (const tool of SYSTEM_TOOLS) {
    symlinkSync(hostPath(tool), join(bin, tool));
  }
  const file = join(bin, 'podman');
  writeFileSync(
    file,
    [
      `#!${bash}`,
      `if [ "$1" = "--version" ]; then echo "podman version 0.0.0"; exit 0; fi`,
      `printf '%s\\n' "$*" >> "${callLog}"`,
      'if [ "$1" = "ps" ]; then',
      '  case "$*" in',
      '    *label=*) echo "id-1"; echo "id-2" ;;',
      '    *) echo "a=b,com.docker.compose.project=siteperso-v3-zz-orphelin,c=d"',
      '       echo "com.docker.compose.project=siteperso-v3-zz-orphelin"',
      '       echo "com.docker.compose.project=siteperso-v3-prod"',
      '       echo "com.docker.compose.project=siteperso-v3-static"',
      '       echo "com.docker.compose.project=autre-projet"',
      '       echo "org.testcontainers=true" ;;',
      '  esac',
      'fi',
      'exit 0',
      '',
    ].join('\n'),
  );
  chmodSync(file, 0o755);
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

// Entrée standard fermée : voir container-engine.e2e-spec.ts (shells distants de Fedora).
function run(args: string[]) {
  return spawnSync(bash, [script, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: bin, CONTAINER_ENGINE: 'podman' },
  });
}

function calls(): string[] {
  return existsSync(callLog) ? readFileSync(callLog, 'utf8').trim().split('\n') : [];
}

describe('scripts/env-orphans.sh', () => {
  it('liste en simulation les seuls projets siteperso-v3-* sans worktree, sans rien arrêter', () => {
    const result = run([]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(
      'Orphelin (simulation) : siteperso-v3-zz-orphelin (2 conteneur(s))',
    );
    expect(result.stdout).toContain('Simulation : rien n');
    expect(result.stdout).not.toContain('siteperso-v3-prod');
    expect(result.stdout).not.toContain('siteperso-v3-static');
    expect(result.stdout).not.toContain('autre-projet');
    expect(calls().filter((call) => /^(stop|rm)\b/.test(call))).toEqual([]);
  });

  it('avec --confirm, arrête puis supprime les conteneurs du projet orphelin, sans volume', () => {
    const result = run(['--confirm']);
    expect(result.status).toBe(0);
    const actions = calls().filter((call) => /^(stop|rm|volume)\b/.test(call));
    expect(actions).toEqual(['stop id-1 id-2', 'rm id-1 id-2']);
  });

  it('refuse un paramètre inconnu avec le code 2, sans appeler le moteur', () => {
    for (const args of [['--oui'], ['--confirm', '--confirm']]) {
      const result = run(args);
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('Usage');
    }
    expect(calls()).toEqual([]);
  });
});
