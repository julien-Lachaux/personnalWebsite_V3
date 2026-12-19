// Déport des vérifications sur le runner (lot 146, TR-2) : scripts/test-lock.sh avec TEST_RUNNER et
// TEST_RUNNER_FALLBACK. Chaque test copie le script dans un worktree jetable (son propre `.env`) et
// place un faux runq-remote en tête d'un PATH de test.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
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

/**
 * Worktree jetable : <dir>/scripts/test-lock.sh, `.env` facultatif, faux runq-remote dans <dir>/bin
 * (sauf `fake: false`) qui écrit ses arguments, un par ligne en JSON, dans <dir>/remote-args et
 * sort avec le code `remoteCode`.
 */
function setup({ dotenv, remoteCode = 0, fake = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'test-lock-runner-'));
  mkdirSync(join(dir, 'scripts'));
  const copy = join(dir, 'scripts', 'test-lock.sh');
  copyFileSync(script, copy);
  if (dotenv !== undefined) {
    writeFileSync(join(dir, '.env'), dotenv);
  }
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  if (fake) {
    const fakeRemote = join(bin, 'runq-remote');
    writeFileSync(
      fakeRemote,
      `#!/usr/bin/env node
const { writeFileSync } = require('node:fs');
writeFileSync(${JSON.stringify(join(dir, 'remote-args'))}, process.argv.slice(2).map((a) => JSON.stringify(a)).join('\\n') + '\\n');
process.stderr.write('faux runq-remote\\n');
process.exit(${remoteCode});
`,
    );
    chmodSync(fakeRemote, 0o755);
  }
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TEST_LOCK_FILE: join(dir, 'tests.lock'),
  };
  for (const name of [
    'TEST_LOCK_HELD',
    'TEST_LOCK',
    'TEST_LOCK_SLOTS',
    'TEST_RUNNER',
    'TEST_RUNNER_FALLBACK',
  ]) {
    delete env[name];
  }
  return { dir, copy, env };
}

/** PATH sans aucun runq-remote : le faux n'est pas créé, et le vrai (~/.local/bin) est retiré. */
function pathWithoutRemote(env) {
  return env.PATH.split(':')
    .filter((part) => part !== '' && !existsSync(join(part, 'runq-remote')))
    .join(':');
}

function run(copy, env, args) {
  return spawnSync('bash', [copy, ...args], { env, encoding: 'utf8', timeout: 20000 });
}

/** Arguments reçus par le faux runq-remote, ou null s'il n'a pas été appelé. */
function remoteArgs(dir) {
  const file = join(dir, 'remote-args');
  if (!existsSync(file)) {
    return null;
  }
  return readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

/** Commande locale qui laisse une trace : <dir>/local contient TEST_LOCK_HELD et TEST_RUNNER vus. */
function localCommand(dir) {
  const out = join(dir, 'local');
  return [
    'bash',
    '-c',
    `printf 'held=%s runner=%s\\n' "\${TEST_LOCK_HELD-}" "\${TEST_RUNNER-}" > ${out}`,
  ];
}

const ranLocally = (dir) => existsSync(join(dir, 'local'));

/** Arguments attendus par runq-remote : projet, puis la commande sous `pnpm exec` (lot 146, TR-1 bis). */
const remoteCall = (args) => ['--project', 'siteperso', '--', 'pnpm', 'exec', ...args];

test('la commande déportée commence par pnpm exec, suivie des arguments intacts', () => {
  const { dir, copy, env } = setup();
  const args = ['sh', '-c', 'turbo run lint && echo "fin"'];
  const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, args);
  assert.equal(result.status, 0);
  const received = remoteArgs(dir);
  const command = received.slice(received.indexOf('--') + 1);
  assert.deepEqual(command.slice(0, 2), ['pnpm', 'exec']);
  assert.deepEqual(command.slice(2), args);
});

test('TEST_RUNNER=runq dans l’environnement : déport, commande non lancée sur place', () => {
  const { dir, copy, env } = setup();
  const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, localCommand(dir));
  assert.equal(result.status, 0);
  assert.deepEqual(remoteArgs(dir), remoteCall(localCommand(dir)));
  assert.equal(ranLocally(dir), false);
  assert.match(result.stderr, /faux runq-remote/);
});

test('TEST_RUNNER=runq lu dans le .env (guillemets, espaces, dernière affectation)', () => {
  const { dir, copy, env } = setup({
    dotenv: 'TEST_RUNNER=off\nAUTRE=1\n  TEST_RUNNER = "runq"  \n',
  });
  const result = run(copy, env, ['true']);
  assert.equal(result.status, 0);
  assert.deepEqual(remoteArgs(dir), remoteCall(['true']));
});

test('l’environnement l’emporte sur le .env', () => {
  for (const value of ['off', '']) {
    const { dir, copy, env } = setup({ dotenv: 'TEST_RUNNER=runq\n' });
    const result = run(copy, { ...env, TEST_RUNNER: value }, localCommand(dir));
    assert.equal(result.status, 0);
    assert.equal(remoteArgs(dir), null, `TEST_RUNNER=${JSON.stringify(value)}`);
    assert.equal(ranLocally(dir), true);
  }
});

test('arguments transmis tels quels : espaces, guillemets, arguments vides', () => {
  const { dir, copy, env } = setup();
  const args = ['node', '-e', 'console.log("a b")', '', "l'apostrophe", '  bords  ', '$HOME', '*'];
  const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, args);
  assert.equal(result.status, 0);
  assert.deepEqual(remoteArgs(dir), remoteCall(args));
});

test('le code de la commande distante est rendu (0, 1, autre), sans repli', () => {
  for (const code of [0, 1, 3, 124, 130]) {
    const { dir, copy, env } = setup({ remoteCode: code });
    const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, localCommand(dir));
    assert.equal(result.status, code, `code ${code}`);
    assert.equal(ranLocally(dir), false, `code ${code}`);
    assert.doesNotMatch(result.stderr, /exécution locale/);
  }
});

test('un 75 de la commande distante (relance D70) est rendu tel quel, sans repli', () => {
  const { dir, copy, env } = setup({ remoteCode: 75 });
  const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, localCommand(dir));
  assert.equal(result.status, 75);
  assert.equal(ranLocally(dir), false);
});

test('69 : repli local par défaut, la commande tourne sur place sous le verrou local', () => {
  const { dir, copy, env } = setup({ remoteCode: 69 });
  const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, localCommand(dir));
  assert.equal(result.status, 0);
  assert.notEqual(remoteArgs(dir), null);
  assert.match(result.stderr, /runner indisponible, exécution locale sous le verrou/);
  // Sous le verrou (TEST_LOCK_HELD=1 posée par la prise de place), sans nouveau déport imbriqué.
  assert.equal(readFileSync(join(dir, 'local'), 'utf8'), 'held=1 runner=off\n');
});

test('69 avec repli local : le code de la commande locale est rendu', () => {
  const { copy, env } = setup({ remoteCode: 69 });
  const result = run(copy, { ...env, TEST_RUNNER: 'runq', TEST_RUNNER_FALLBACK: 'local' }, [
    'bash',
    '-c',
    'exit 4',
  ]);
  assert.equal(result.status, 4);
});

test('69 avec le repli local, la place prise est celle du verrou local', () => {
  const { dir, copy, env } = setup({ remoteCode: 69 });
  const info = `${env.TEST_LOCK_FILE}.info`;
  const result = run(copy, { ...env, TEST_RUNNER: 'runq' }, ['cat', info]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^worktree=.+ pid=\d+ depuis=.+$/m);
  assert.equal(existsSync(info), false);
  assert.notEqual(remoteArgs(dir), null);
});

test('69 avec TEST_RUNNER_FALLBACK=fail (environnement ou .env) : 69, rien sur place', () => {
  const fromEnv = setup({ remoteCode: 69 });
  const result = run(
    fromEnv.copy,
    { ...fromEnv.env, TEST_RUNNER: 'runq', TEST_RUNNER_FALLBACK: 'fail' },
    localCommand(fromEnv.dir),
  );
  assert.equal(result.status, 69);
  assert.equal(ranLocally(fromEnv.dir), false);
  assert.match(result.stderr, /rien n'a tourné/);

  const fromFile = setup({
    remoteCode: 69,
    dotenv: "TEST_RUNNER=runq\nTEST_RUNNER_FALLBACK='fail'\n",
  });
  const second = run(fromFile.copy, fromFile.env, localCommand(fromFile.dir));
  assert.equal(second.status, 69);
  assert.equal(ranLocally(fromFile.dir), false);
});

test('runq-remote absent du PATH : traité comme 69 (repli local ou fail)', () => {
  const { dir, copy, env } = setup({ fake: false });
  const bare = { ...env, PATH: pathWithoutRemote(env), TEST_RUNNER: 'runq' };
  const local = run(copy, bare, localCommand(dir));
  assert.equal(local.status, 0);
  assert.match(local.stderr, /runq-remote absent du PATH/);
  assert.equal(ranLocally(dir), true);

  const other = setup({ fake: false });
  const failed = run(
    other.copy,
    { ...bare, TEST_LOCK_FILE: other.env.TEST_LOCK_FILE, TEST_RUNNER_FALLBACK: 'fail' },
    localCommand(other.dir),
  );
  assert.equal(failed.status, 69);
  assert.equal(ranLocally(other.dir), false);
});

test('valeur invalide de TEST_RUNNER : code 2, rien de lancé', () => {
  for (const value of ['on', 'RUNQ', ' runq', 'local', '1']) {
    const { dir, copy, env } = setup();
    const result = run(copy, { ...env, TEST_RUNNER: value }, localCommand(dir));
    assert.equal(result.status, 2, `TEST_RUNNER=${JSON.stringify(value)}`);
    assert.match(result.stderr, /TEST_RUNNER invalide/);
    assert.equal(remoteArgs(dir), null);
    assert.equal(ranLocally(dir), false);
  }
  const fromFile = setup({ dotenv: 'TEST_RUNNER=ssh\n' });
  const result = run(fromFile.copy, fromFile.env, localCommand(fromFile.dir));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /TEST_RUNNER invalide \(« ssh »\)/);
});

test('valeur invalide de TEST_RUNNER_FALLBACK : code 2, rien de lancé', () => {
  for (const value of ['abort', 'LOCAL', 'off']) {
    const { dir, copy, env } = setup({ remoteCode: 69 });
    const result = run(
      copy,
      { ...env, TEST_RUNNER: 'runq', TEST_RUNNER_FALLBACK: value },
      localCommand(dir),
    );
    assert.equal(result.status, 2, `TEST_RUNNER_FALLBACK=${JSON.stringify(value)}`);
    assert.match(result.stderr, /TEST_RUNNER_FALLBACK invalide/);
    assert.equal(remoteArgs(dir), null);
    assert.equal(ranLocally(dir), false);
  }
});

test('off, vide ou absent : comportement actuel, exécution locale sous le verrou', () => {
  for (const runner of [undefined, '', 'off']) {
    for (const where of ['env', 'dotenv']) {
      const dotenv =
        where === 'dotenv' && runner !== undefined ? `TEST_RUNNER=${runner}\n` : undefined;
      const { dir, copy, env } = setup({ dotenv });
      const runEnv =
        where === 'env' && runner !== undefined ? { ...env, TEST_RUNNER: runner } : env;
      const result = run(copy, runEnv, localCommand(dir));
      const label = `${where} ${JSON.stringify(runner)}`;
      assert.equal(result.status, 0, label);
      assert.equal(result.stderr, '', label);
      assert.equal(remoteArgs(dir), null, label);
      // Variable transmise telle quelle à la commande : aucune trace du déport.
      const seen = where === 'env' && runner !== undefined ? runner : '';
      assert.equal(readFileSync(join(dir, 'local'), 'utf8'), `held=1 runner=${seen}\n`, label);
    }
  }
});

test('aucun déport sous TEST_LOCK_HELD=1 ni sous TEST_LOCK=0', () => {
  for (const extra of [{ TEST_LOCK_HELD: '1' }, { TEST_LOCK: '0' }]) {
    const { dir, copy, env } = setup({ dotenv: 'TEST_RUNNER=runq\n' });
    const result = run(copy, { ...env, ...extra, TEST_RUNNER: 'runq' }, localCommand(dir));
    assert.equal(result.status, 0, JSON.stringify(extra));
    assert.equal(remoteArgs(dir), null, JSON.stringify(extra));
    assert.equal(ranLocally(dir), true, JSON.stringify(extra));
  }
  // Même une valeur invalide est ignorée : le passage direct précède toute lecture.
  const { dir, copy, env } = setup();
  const nested = run(copy, { ...env, TEST_LOCK_HELD: '1', TEST_RUNNER: 'n-importe' }, ['true']);
  assert.equal(nested.status, 0);
  assert.equal(remoteArgs(dir), null);
});
