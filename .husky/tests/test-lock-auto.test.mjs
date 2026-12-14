// Verrou des tests, places dimensionnées selon la machine (lot 117) : TEST_LOCK_SLOTS=auto donne
// min(cœurs / 4, Go de mémoire / 8), au moins 1. Les cœurs (`nproc`) et la mémoire (`getconf`) sont
// simulés par de faux outils en tête du PATH : le résultat ne dépend pas du poste qui lance le test.
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const script = resolve(import.meta.dirname, '../../scripts/test-lock.sh');
const GB = 1024 * 1024 * 1024;

/** Environnement d'un test : verrou propre, machine simulée (cœurs, mémoire en octets). */
function setup({ slots, cores, memory }) {
  const dir = mkdtempSync(join(tmpdir(), 'test-lock-auto-'));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'nproc'), `#!/bin/sh\necho ${cores}\n`);
  // Pages de 4 Kio : _PHYS_PAGES × PAGESIZE = mémoire simulée.
  writeFileSync(
    join(bin, 'getconf'),
    `#!/bin/sh\ncase "$1" in\n  PAGESIZE) echo 4096 ;;\n  _PHYS_PAGES) echo ${memory / 4096} ;;\n  *) exit 1 ;;\nesac\n`,
  );
  chmodSync(join(bin, 'nproc'), 0o755);
  chmodSync(join(bin, 'getconf'), 0o755);
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TEST_LOCK_FILE: join(dir, 'tests.lock'),
  };
  delete env.TEST_LOCK_HELD;
  delete env.TEST_LOCK;
  delete env.TEST_LOCK_SLOTS;
  if (slots !== undefined) {
    env.TEST_LOCK_SLOTS = slots;
  }
  return { dir, env };
}

function runAsync(env, args, path = script) {
  return new Promise((done) => {
    const child = spawn('bash', [path, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (code) => done({ code, stderr }));
  });
}

/** Nombre maximal de commandes simultanées d'après le journal (« debut » / « fin »). */
function maxConcurrency(log) {
  let running = 0;
  let max = 0;
  for (const line of readFileSync(log, 'utf8').trim().split('\n')) {
    running += line === 'debut' ? 1 : -1;
    max = Math.max(max, running);
  }
  return max;
}

/** Lance `count` commandes d'une seconde en même temps ; rend le parallélisme observé. */
async function concurrency(env, count, path = script) {
  const log = join(env.TEST_LOCK_FILE, '..', 'log');
  const body = `echo debut >> ${log}; sleep 1; echo fin >> ${log}`;
  const results = await Promise.all(
    Array.from({ length: count }, () => runAsync(env, ['bash', '-c', body], path)),
  );
  assert.deepEqual(
    results.map((r) => r.code),
    Array(count).fill(0),
  );
  return maxConcurrency(log);
}

test('auto, 16 cœurs et 31 Go : la mémoire borne, trois places', async () => {
  const { env } = setup({ slots: 'auto', cores: 16, memory: 31 * GB });
  assert.equal(await concurrency(env, 4), 3);
});

test('auto, 8 cœurs et 64 Go : les cœurs bornent, deux places', async () => {
  const { env } = setup({ slots: 'auto', cores: 8, memory: 64 * GB });
  assert.equal(await concurrency(env, 3), 2);
});

test('auto, petite machine (2 cœurs, 4 Go) : au moins une place', async () => {
  const { env } = setup({ slots: 'auto', cores: 2, memory: 4 * GB });
  assert.equal(await concurrency(env, 2), 1);
});

test('auto lu dans le .env racine du worktree', async () => {
  const { dir, env } = setup({ cores: 12, memory: 128 * GB });
  mkdirSync(join(dir, 'scripts'));
  const copy = join(dir, 'scripts', 'test-lock.sh');
  copyFileSync(script, copy);
  writeFileSync(join(dir, '.env'), 'TEST_LOCK_SLOTS=auto\n');
  assert.equal(await concurrency(env, 4, copy), 3);
});

test('seul « auto » exact est accepté', () => {
  for (const value of ['Auto', 'AUTO', 'auto ', 'automatique']) {
    const { env } = setup({ slots: value, cores: 16, memory: 31 * GB });
    const result = spawnSync('bash', [script, 'true'], { env, encoding: 'utf8', timeout: 20000 });
    assert.equal(result.status, 2, `TEST_LOCK_SLOTS=${JSON.stringify(value)}`);
    assert.match(result.stderr, /TEST_LOCK_SLOTS invalide/);
  }
});
