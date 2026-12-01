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
 * scripts/env-orphans.sh avec un `podman` factice (aucun conteneur réel) dont un projet orphelin
 * a disparu entre la liste des projets et celle de ses conteneurs : `ps` ne rend alors aucun
 * identifiant. Le script ne doit lancer ni `stop` ni `rm` sans argument, et passer au projet suivant.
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
  workdir = mkdtempSync(join(tmpdir(), 'siteperso-orphans-vanished-'));
  bin = join(workdir, 'bin');
  callLog = join(workdir, 'appels.log');
  mkdirSync(bin);
  for (const tool of SYSTEM_TOOLS) {
    symlinkSync(hostPath(tool), join(bin, tool));
  }
  const file = join(bin, 'podman');
  // Le faux moteur ne rappelle aucun outil : il écrit dans le journal et affiche des lignes fixes.
  writeFileSync(
    file,
    [
      `#!${bash}`,
      `if [ "$1" = "--version" ]; then echo "podman version 0.0.0"; exit 0; fi`,
      `printf '%s\\n' "$*" >> "${callLog}"`,
      'if [ "$1" = "ps" ]; then',
      '  case "$*" in',
      '    *label=com.docker.compose.project=siteperso-v3-zz-disparu*) ;;',
      '    *label=*) echo "id-1" ;;',
      '    *) echo "com.docker.compose.project=siteperso-v3-zz-disparu"',
      '       echo "com.docker.compose.project=siteperso-v3-zz-present" ;;',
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

describe('scripts/env-orphans.sh, projet disparu entre-temps', () => {
  it('avec --confirm, ne lance ni stop ni rm sans argument et traite le projet suivant', () => {
    const result = spawnSync(bash, [script, '--confirm'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: bin, CONTAINER_ENGINE: 'podman' },
      timeout: 30_000,
    });
    expect(result.status).toBe(0);
    const calls = existsSync(callLog) ? readFileSync(callLog, 'utf8').trim().split('\n') : [];
    expect(calls.filter((call) => /^(stop|rm)\b/.test(call))).toEqual(['stop id-1', 'rm id-1']);
    expect(result.stdout).toContain('siteperso-v3-zz-disparu');
  });
});
