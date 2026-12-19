import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * Job « Déploiement » de release.yml (lot 76, amendé au lot 142) : ses réglages, puis son script `run:` tel qu'écrit, joué avec
 * de faux `ssh-keyscan` et `ssh` (aucun réseau) et le vrai `ssh-keygen` pour l'empreinte.
 */
const workflow = readFileSync(
  fileURLToPath(new URL('../../../.github/workflows/release.yml', import.meta.url)),
  'utf8',
);
const job = workflow.slice(workflow.indexOf('\n  deploiement:\n') + 1);
const script = job
  .slice(job.indexOf('        run: |\n') + '        run: |\n'.length)
  .replace(/^ {10}/gmu, '');

let work: string;
let bin: string;
let temp: string;
let sshLog: string;
let hostKey: string;
let fingerprint: string;
let scans: string;

function run(env: Record<string, string> = {}) {
  // `--norc` : stdin étant un socket, bash lirait sinon ~/.bashrc, qui peut remettre les vrais binaires devant les
  // doublures dans PATH.
  return spawnSync('bash', ['--norc', '-e', '-c', script], {
    encoding: 'utf8',
    env: {
      PATH: `${bin}:${process.env['PATH'] ?? ''}`,
      TMPDIR: temp,
      VERSION: '1.2.3',
      SSH_KEY: 'CLE-FACTICE',
      SSH_HOST: 'hote.example.org',
      SSH_PORT: '',
      SSH_USER: 'app',
      SSH_FINGERPRINT: fingerprint,
      ...env,
    },
  });
}

function fake(name: string, body: string) {
  writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
}

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'sp-deploy-job-'));
  bin = join(work, 'bin');
  temp = join(work, 'tmp');
  mkdirSync(bin);
  mkdirSync(temp);
  const key = join(work, 'host');
  expect(spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', key]).status).toBe(0);
  const publicKey = readFileSync(`${key}.pub`, 'utf8').split(' ').slice(0, 2).join(' ');
  hostKey = `hote.example.org ${publicKey.trim()}`;
  fingerprint =
    spawnSync('ssh-keygen', ['-l', '-f', `${key}.pub`], { encoding: 'utf8' }).stdout.split(
      ' ',
    )[1] ?? '';
  sshLog = join(work, 'ssh.log');
  scans = join(work, 'scans');
});

beforeEach(() => {
  rmSync(sshLog, { force: true });
  rmSync(scans, { force: true });
  fake('sleep', 'true');
  fake('ssh-keyscan', `echo '${hostKey}'`);
  fake('ssh', `printf '%s\\n' "$@" > '${sshLog}'`);
});

/** Faux `ssh-keyscan` qui compte ses appels et reste muet aux `silent` premiers. */
function fakeSlowKeyscan(silent: number) {
  fake(
    'ssh-keyscan',
    `n=$(( $(cat '${scans}' 2>/dev/null || echo 0) + 1 ))
echo "$n" > '${scans}'
[ "$n" -le ${String(silent)} ] || echo '${hostKey}'`,
  );
}

afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

describe('release.yml : réglages du job « Déploiement »', () => {
  it('suit la publication, avec la seule permission id-token et la seule action du tailnet, dans l’environnement vps-prod-1', () => {
    expect(job).toContain('name: Déploiement');
    expect(job).toContain('needs: [etiquette, publier]');
    expect(job).not.toContain('permissions: {}');
    expect(/\n {4}permissions:\n((?: {6}\S.*\n)+)/u.exec(job)?.[1]).toBe('      id-token: write\n');
    expect(job).toContain('environment: vps-prod-1');
    expect(job).toContain('timeout-minutes: 15\n');
    expect(job.match(/uses:.*/gu)).toEqual([
      'uses: tailscale/github-action@064b10558093f38325e838ddea35486bdc6b1d5c # v4.4.0',
    ]);
    // Le seul `run:` du job est celui de l'étape de déploiement : c'est lui que `script` extrait.
    expect(job.match(/run: \|/gu)).toHaveLength(1);
    expect(job.indexOf('        run: |\n')).toBeGreaterThan(
      job.indexOf('- name: Déploiement de la version sur le VPS'),
    );
    // Aucune expression dans le script : les valeurs passent par l'environnement.
    expect(script).not.toContain('${{');
  });
});

describe('release.yml : script du déploiement', () => {
  it('se connecte avec la clé d’hôte épinglée et n’envoie que la version', () => {
    const result = run();

    expect(result.status, result.stdout + result.stderr).toBe(0);
    const args = readFileSync(sshLog, 'utf8').trimEnd().split('\n');
    expect(args).toContain('StrictHostKeyChecking=yes');
    expect(args).toContain('GlobalKnownHostsFile=/dev/null');
    expect(args.slice(-3)).toEqual(['--', 'app@hote.example.org', '1.2.3']);
    // Clé et known_hosts retirés en fin de script.
    const keyFile = args[args.indexOf('-i') + 1] ?? '';
    expect(keyFile.startsWith(temp)).toBe(true);
    expect(existsSync(keyFile)).toBe(false);
  });

  it('échoue sans se connecter quand l’empreinte est fausse', () => {
    const result = run({ SSH_FINGERPRINT: `SHA256:${'A'.repeat(43)}` });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain('empreinte');
    expect(existsSync(sshLog)).toBe(false);
  });

  it.each([
    ['aucune clé', 'true'],
    ['deux clés', 'echo a; echo b'],
    ['un échec de ssh-keyscan', 'exit 1'],
  ])('échoue sans se connecter avec %s', (_name, body) => {
    fake('ssh-keyscan', body);

    expect(run().status).not.toBe(0);
    expect(existsSync(sshLog)).toBe(false);
  });

  it('attend que l’hôte réponde, arrête les sondes à la première clé, puis déploie', () => {
    fakeSlowKeyscan(2);

    const result = run();

    expect(result.status, result.stdout + result.stderr).toBe(0);
    // Deux sondes muettes, la sonde qui reçoit la clé, puis le scan qui fait foi.
    expect(readFileSync(scans, 'utf8')).toBe('4\n');
    expect(readFileSync(sshLog, 'utf8').trimEnd().split('\n').at(-1)).toBe('1.2.3');
  });

  it('échoue sans se connecter après cinq scans muets', () => {
    fakeSlowKeyscan(Number.MAX_SAFE_INTEGER);

    expect(run().status).not.toBe(0);
    expect(readFileSync(scans, 'utf8')).toBe('5\n');
    expect(existsSync(sshLog)).toBe(false);
  });

  it.each(['SSH_KEY', 'SSH_HOST', 'SSH_USER', 'SSH_FINGERPRINT'])(
    'échoue quand %s manque',
    (name) => {
      const result = run({ [name]: '' });

      expect(result.status).toBe(1);
      expect(result.stdout).toContain('requis');
      expect(existsSync(sshLog)).toBe(false);
    },
  );

  it('refuse une version mal formée', () => {
    expect(run({ VERSION: '1.2.3;id' }).status).toBe(1);
    expect(existsSync(sshLog)).toBe(false);
  });

  it('échoue quand le déploiement distant échoue', () => {
    fake('ssh', 'exit 1');

    expect(run().status).toBe(1);
  });
});
