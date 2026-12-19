// Verrou des tests à plusieurs places (L114-03) : scripts/test-lock.sh avec TEST_LOCK_SLOTS, un
// fichier de verrou propre à chaque test.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const script = resolve(import.meta.dirname, '../../scripts/test-lock.sh');

function setup(slots) {
  const dir = mkdtempSync(join(tmpdir(), 'test-lock-slots-'));
  const env = { ...process.env, TEST_LOCK_FILE: join(dir, 'tests.lock') };
  delete env.TEST_LOCK_HELD;
  delete env.TEST_LOCK;
  delete env.TEST_LOCK_SLOTS;
  if (slots !== undefined) {
    env.TEST_LOCK_SLOTS = slots;
  }
  return { dir, env };
}

function run(env, args, path = script) {
  return spawnSync('bash', [path, ...args], { env, encoding: 'utf8', timeout: 20000 });
}

function runAsync(env, args, path = script) {
  return new Promise((done) => {
    const child = spawn('bash', [path, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (code) => done({ code, stderr }));
  });
}

/** Vrai si le fichier de verrou est libre à cet instant. */
function isFree(file) {
  return spawnSync('flock', ['-n', file, 'true'], { timeout: 5000 }).status === 0;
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

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

test('deux places : deux commandes simultanées passent ensemble, sans attente', async () => {
  const { dir, env } = setup('2');
  const log = join(dir, 'log');
  const body = `echo debut >> ${log}; sleep 1; echo fin >> ${log}`;
  const results = await Promise.all([
    runAsync(env, ['bash', '-c', body]),
    runAsync(env, ['bash', '-c', body]),
  ]);
  assert.deepEqual(
    results.map((r) => r.code),
    [0, 0],
  );
  assert.equal(readFileSync(log, 'utf8'), 'debut\ndebut\nfin\nfin\n');
  assert.equal(results.filter((r) => r.stderr.includes('attente')).length, 0);
});

test('deux places : la troisième commande attend une place libre', async () => {
  const { dir, env } = setup('2');
  const log = join(dir, 'log');
  const body = `echo debut >> ${log}; sleep 1; echo fin >> ${log}`;
  const results = await Promise.all([
    runAsync(env, ['bash', '-c', body]),
    runAsync(env, ['bash', '-c', body]),
    runAsync(env, ['bash', '-c', body]),
  ]);
  assert.deepEqual(
    results.map((r) => r.code),
    [0, 0, 0],
  );
  assert.equal(readFileSync(log, 'utf8').split('debut').length - 1, 3);
  assert.equal(maxConcurrency(log), 2);
  const waiting = results.filter((r) => r.stderr.includes('attente'));
  assert.equal(waiting.length, 1);
  // L'attente est affichée une fois et nomme les deux détenteurs.
  assert.equal(waiting[0].stderr.split('attente').length - 1, 1);
  assert.match(waiting[0].stderr, /attente… \(worktree=.+ pid=\d+ depuis=.+ ; worktree=.+ pid=\d+/);
});

/** Copie du script dans un worktree jetable (<dir>/scripts/test-lock.sh), sans `.env` au départ. */
function isolatedCopy(dir) {
  mkdirSync(join(dir, 'scripts'));
  const copy = join(dir, 'scripts', 'test-lock.sh');
  copyFileSync(script, copy);
  return copy;
}

test('sans valeur (ni environnement ni .env) : deux places par défaut', async () => {
  const { dir, env } = setup();
  const copy = isolatedCopy(dir);
  const log = join(dir, 'log');
  const body = `echo debut >> ${log}; sleep 1; echo fin >> ${log}`;
  await Promise.all([1, 2, 3].map(() => runAsync(env, ['bash', '-c', body], copy)));
  assert.equal(maxConcurrency(log), 2);
});

test('la place 1 est l’ancien fichier de verrou, la place 2 un fichier distinct', async () => {
  const { env } = setup('2');
  const first = runAsync(env, ['sleep', '1.5']);
  await pause(400);
  assert.equal(isFree(env.TEST_LOCK_FILE), false);
  assert.equal(isFree(`${env.TEST_LOCK_FILE}.2`), true);
  await first;
});

test('un détenteur de l’ancien script (place 1) compte comme une place', async () => {
  const { env } = setup('2');
  // L'ancien script ne prend que le fichier de la place 1 : flock seul le simule.
  const legacy = spawn('flock', [env.TEST_LOCK_FILE, 'sleep', '1.5']);
  await pause(300);
  const start = Date.now();
  const second = run(env, ['true']);
  assert.equal(second.status, 0);
  assert.doesNotMatch(second.stderr, /attente/);
  assert.ok(Date.now() - start < 1000);
  const single = run({ ...env, TEST_LOCK_SLOTS: '1' }, ['true']);
  assert.equal(single.status, 0);
  assert.match(single.stderr, /attente… \(détenteur inconnu\)/);
  legacy.kill();
});

test('valeur invalide : arrêt avec un message, commande non lancée', () => {
  for (const value of ['0', '-1', 'abc', '1.5', ' 2', '02']) {
    const { dir, env } = setup(value);
    const marker = join(dir, 'lancee');
    const result = run(env, ['touch', marker]);
    assert.equal(result.status, 2, `TEST_LOCK_SLOTS=${JSON.stringify(value)}`);
    assert.match(result.stderr, /TEST_LOCK_SLOTS invalide/);
    assert.equal(spawnSync('test', ['-e', marker]).status, 1);
  }
});

test('valeur lue dans le .env racine du worktree, l’environnement l’emporte', async () => {
  const { dir, env } = setup();
  const copy = isolatedCopy(dir);
  writeFileSync(join(dir, '.env'), 'AUTRE=1\nTEST_LOCK_SLOTS="3"\n');
  const log = join(dir, 'log');
  const body = `echo debut >> ${log}; sleep 1; echo fin >> ${log}`;
  await Promise.all([1, 2, 3].map(() => runAsync(env, ['bash', '-c', body], copy)));
  assert.equal(maxConcurrency(log), 3);

  writeFileSync(join(dir, '.env'), 'TEST_LOCK_SLOTS=zero\n');
  const invalid = run(env, ['true'], copy);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /TEST_LOCK_SLOTS invalide \(« zero »\)/);
  assert.equal(run({ ...env, TEST_LOCK_SLOTS: '1' }, ['true'], copy).status, 0);
});

test('un appel imbriqué passe même quand toutes les places sont prises', async () => {
  const { env } = setup('1');
  const holder = runAsync(env, ['sleep', '1.5']);
  await pause(400);
  const start = Date.now();
  const result = run({ ...env, TEST_LOCK_HELD: '1' }, ['echo', 'interne']);
  assert.equal(result.stdout.trim(), 'interne');
  assert.ok(Date.now() - start < 1000);
  await holder;
});

test('chaque place a son fichier .info, supprimé à la fin', async () => {
  const { env } = setup('2');
  const info2 = `${env.TEST_LOCK_FILE}.2.info`;
  const first = runAsync(env, ['sleep', '1.5']);
  await pause(400);
  const second = run(env, ['cat', info2]);
  assert.equal(second.status, 0);
  assert.match(second.stdout, /^worktree=.+ pid=\d+ depuis=.+$/m);
  assert.equal(spawnSync('test', ['-e', info2]).status, 1);
  await first;
});
