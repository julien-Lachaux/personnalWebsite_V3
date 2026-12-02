// Verrou des tests (lot 58) : scripts/test-lock.sh, avec un fichier de verrou propre à chaque test.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const script = resolve(import.meta.dirname, '../../scripts/test-lock.sh');

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'test-lock-'));
  const env = { ...process.env, TEST_LOCK_FILE: join(dir, 'tests.lock') };
  delete env.TEST_LOCK_HELD;
  delete env.TEST_LOCK;
  return { dir, env };
}

function run(env, args) {
  return spawnSync('bash', [script, ...args], { env, encoding: 'utf8', timeout: 20000 });
}

function runAsync(env, args) {
  return new Promise((done) => {
    const child = spawn('bash', [script, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (code) => done({ code, stderr }));
  });
}

test('deux commandes simultanées passent l’une après l’autre', async () => {
  const { dir, env } = setup();
  const log = join(dir, 'log');
  const body = `echo debut >> ${log}; sleep 0.6; echo fin >> ${log}`;
  const results = await Promise.all([
    runAsync(env, ['bash', '-c', body]),
    runAsync(env, ['bash', '-c', body]),
  ]);
  assert.deepEqual(
    results.map((r) => r.code),
    [0, 0],
  );
  assert.equal(readFileSync(log, 'utf8'), 'debut\nfin\ndebut\nfin\n');
  assert.equal(results.filter((r) => r.stderr.includes('attente')).length, 1);
});

test('un appel imbriqué ne se bloque pas', () => {
  const { env } = setup();
  const result = run(env, ['bash', script, 'echo', 'interne']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), 'interne');
});

test('le code de sortie de la commande est rendu', () => {
  const { env } = setup();
  assert.equal(run(env, ['bash', '-c', 'exit 7']).status, 7);
});

test('TEST_LOCK=0 n’attend pas', async () => {
  const { env } = setup();
  const holder = runAsync(env, ['sleep', '1.5']);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(isFree(env), false);
  const start = Date.now();
  const result = run({ ...env, TEST_LOCK: '0' }, ['echo', 'libre']);
  assert.equal(result.status, 0);
  assert.ok(Date.now() - start < 1000);
  await holder;
});

/** Vrai si le verrou est libre à cet instant. */
function isFree(env) {
  return spawnSync('flock', ['-n', env.TEST_LOCK_FILE, 'true'], { timeout: 5000 }).status === 0;
}

test('un processus détaché par la commande ne garde pas le verrou', () => {
  const { env } = setup();
  const result = run(env, ['bash', '-c', 'sleep 3 >/dev/null 2>&1 &']);
  assert.equal(result.status, 0);
  assert.equal(isFree(env), true);
});

test('sans argument, l’usage est rappelé avec le code 2', () => {
  const { env } = setup();
  const result = run(env, []);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /usage : test-lock\.sh/);
});

test('l’attente nomme le détenteur', async () => {
  const { env } = setup();
  const holder = runAsync(env, ['sleep', '1.5']);
  await new Promise((r) => setTimeout(r, 400));
  const result = run(env, ['true']);
  assert.equal(result.status, 0);
  assert.match(result.stderr, /attente… \(worktree=.+ pid=\d+ depuis=.+\)/);
  await holder;
});

test('le fichier .info est supprimé à la fin, même après un échec', () => {
  const { env } = setup();
  const info = `${env.TEST_LOCK_FILE}.info`;
  assert.equal(run(env, ['test', '-f', info]).status, 0);
  assert.equal(existsSync(info), false);
  assert.equal(run(env, ['false']).status, 1);
  assert.equal(existsSync(info), false);
});
