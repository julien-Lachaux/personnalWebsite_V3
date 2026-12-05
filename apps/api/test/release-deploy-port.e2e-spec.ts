import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Job « Déploiement » de release.yml : `DEPLOY_SSH_PORT` différent de 22. Son script `run:` tel qu'écrit, joué
 * avec de faux `ssh-keyscan` et `ssh` (aucun réseau) qui relèvent leurs arguments.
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
let scanLog: string;
let sshLog: string;
let fingerprint: string;

function fake(name: string, body: string) {
  writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
}

const logged = (file: string) => readFileSync(file, 'utf8').trimEnd().split('\n');

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'sp-deploy-port-'));
  bin = join(work, 'bin');
  mkdirSync(bin);
  scanLog = join(work, 'scan.log');
  sshLog = join(work, 'ssh.log');
  const key = join(work, 'host');
  expect(spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', key]).status).toBe(0);
  const publicKey = readFileSync(`${key}.pub`, 'utf8').split(' ').slice(0, 2).join(' ').trim();
  fingerprint =
    spawnSync('ssh-keygen', ['-l', '-f', `${key}.pub`], { encoding: 'utf8' }).stdout.split(
      ' ',
    )[1] ?? '';
  fake(
    'ssh-keyscan',
    `printf '%s\\n' "$@" > '${scanLog}'\necho '[hote.example.org]:2222 ${publicKey}'`,
  );
  fake('ssh', `printf '%s\\n' "$@" > '${sshLog}'`);
});

afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

describe('release.yml : port SSH du déploiement', () => {
  it('passe DEPLOY_SSH_PORT à ssh-keyscan et à ssh', () => {
    const result = spawnSync('bash', ['-e', '-c', script], {
      encoding: 'utf8',
      env: {
        PATH: `${bin}:${process.env['PATH'] ?? ''}`,
        TMPDIR: work,
        VERSION: '1.2.3',
        SSH_KEY: 'CLE-FACTICE',
        SSH_HOST: 'hote.example.org',
        SSH_PORT: '2222',
        SSH_USER: 'app',
        SSH_FINGERPRINT: fingerprint,
      },
    });

    expect(result.status, result.stdout + result.stderr).toBe(0);
    for (const args of [logged(scanLog), logged(sshLog)]) {
      expect(args[args.indexOf('-p') + 1]).toBe('2222');
      expect(args.filter((arg) => arg === '-p')).toHaveLength(1);
    }
  });
});
