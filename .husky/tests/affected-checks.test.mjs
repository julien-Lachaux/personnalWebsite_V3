// Typecheck et tests des seuls paquets touchés, au pre-commit (lot 117) :
// `.husky/affected-checks.mjs` lancé dans un dépôt git jetable (contrats, API et front comme ici ; l'API dépend des contrats en
// `dependencies`, le front en `devDependencies`). `scripts/test-lock.sh` y est remplacé par un faux
// qui note ses arguments et rend le code de sortie demandé (FAKE_STATUS).
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const script = resolve(import.meta.dirname, '../affected-checks.mjs');
const fakeLock = 'printf "%s\\n" "$@" > lock-args\nexit "${FAKE_STATUS:-0}"\n';
const base = ['bash', 'scripts/test-lock.sh', 'pnpm', 'turbo', 'run', 'typecheck', 'test'];
const withDependents = [...base, '--filter=@x/api', '--filter=@x/contracts', '--filter=@x/web'];
const globalFiles = ['turbo.json', 'tsconfig.base.json', 'package.json', 'pnpm-lock.yaml', 'x.ts'];

function write(root, file, content = 'x\n') {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), content);
}

function git(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

/** Dépôt jetable, un commit initial ; rend sa racine. */
function repo() {
  const root = mkdtempSync(join(tmpdir(), 'affected-checks-'));
  write(root, 'pnpm-workspace.yaml', "packages:\n  - apps/*\n  - 'packages/*'\n\nallowBuilds:\n");
  write(root, 'package.json', '{ "name": "racine", "private": true }\n');
  write(root, 'turbo.json', '{}\n');
  write(root, 'tsconfig.base.json', '{}\n');
  write(root, 'README.md');
  write(root, 'packages/contracts/package.json', '{ "name": "@x/contracts" }\n');
  write(root, 'packages/contracts/src/index.ts');
  write(
    root,
    'apps/api/package.json',
    '{ "name": "@x/api", "dependencies": { "@x/contracts": "workspace:*", "zod": "4.0.0" } }\n',
  );
  write(root, 'apps/api/src/main.ts');
  write(
    root,
    'apps/web/package.json',
    '{ "name": "@x/web", "devDependencies": { "@x/contracts": "workspace:*" } }\n',
  );
  write(root, 'apps/web/app/app.vue');
  write(root, 'apps/web/test/fixture.json');
  write(root, 'db/migrations/0001_init.sql');
  write(root, 'docs/notes.md');
  write(root, '.claude/rules/api.md');
  write(root, 'scripts/test-lock.sh', fakeLock);
  mkdirSync(join(root, '.husky'));
  copyFileSync(script, join(root, '.husky/affected-checks.mjs'));
  git(root, 'init', '-q');
  git(root, 'add', '.');
  git(root, '-c', 'user.name=t', '-c', 'user.email=t@example.org', 'commit', '-qm', 'init');
  return root;
}

function run(root, args = [], env = {}) {
  return spawnSync('node', ['.husky/affected-checks.mjs', ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    timeout: 20000,
  });
}

/** Commande prévue (`--dry-run`) après indexation de `files`. */
function planned(root, files) {
  for (const file of files) {
    write(root, file, `modifié ${file}\n`);
  }
  git(root, 'add', '-A');
  const result = run(root, ['--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  return { command: JSON.parse(result.stdout), stderr: result.stderr };
}

test('un fichier de l’API : l’API seule', () => {
  const { command, stderr } = planned(repo(), ['apps/api/src/main.ts']);
  assert.deepEqual(command, [...base, '--filter=@x/api']);
  assert.match(stderr, /typecheck et tests unitaires de @x\/api/);
});

test('un fichier du front, configuration ou fixture comprise : le front seul', () => {
  const root = repo();
  assert.deepEqual(planned(root, ['apps/web/app/app.vue']).command, [...base, '--filter=@x/web']);
  const fixture = repo();
  assert.deepEqual(planned(fixture, ['apps/web/test/fixture.json']).command, [
    ...base,
    '--filter=@x/web',
  ]);
  const config = repo();
  assert.deepEqual(planned(config, ['apps/web/vitest.config.ts']).command, [
    ...base,
    '--filter=@x/web',
  ]);
});

test('un fichier des contrats : contrats et dépendants (API, front en devDependencies)', () => {
  const { command } = planned(repo(), ['packages/contracts/src/index.ts']);
  assert.deepEqual(command, withDependents);
});

test('db/ : l’API, qui lit migrations et seeds', () => {
  const { command } = planned(repo(), ['db/migrations/0002_suite.sql']);
  assert.deepEqual(command, [...base, '--filter=@x/api']);
});

test('un fichier racine qui touche tout : tout le monorepo, sans filtre', () => {
  for (const file of globalFiles) {
    const { command, stderr } = planned(repo(), [file]);
    assert.deepEqual(command, base, file);
    assert.match(stderr, /tout le monorepo/);
  }
});

test('un fichier hors des paquets du workspace (dossier apps/ sans paquet) : tout', () => {
  assert.deepEqual(planned(repo(), ['apps/LISEZMOI.txt']).command, base);
});

test('documentation et garde-fous seuls : rien de lancé, et le hook le dit', () => {
  const root = repo();
  const { command, stderr } = planned(root, ['docs/notes.md', '.claude/rules/api.md', 'README.md']);
  assert.equal(command, null);
  assert.match(stderr, /non lancés, aucun paquet touché/);
  const result = run(root);
  assert.equal(result.status, 0);
  assert.equal(spawnSync('test', ['-e', join(root, 'lock-args')]).status, 1);
});

test('un .md hors racine reste dans son paquet', () => {
  assert.deepEqual(planned(repo(), ['apps/api/NOTES.md']).command, [...base, '--filter=@x/api']);
});

test('plusieurs fichiers : l’union, et un fichier global l’emporte', () => {
  const files = ['apps/api/src/main.ts', 'docs/notes.md', 'apps/web/app/app.vue'];
  const { command } = planned(repo(), files);
  assert.deepEqual(command, [...base, '--filter=@x/api', '--filter=@x/web']);
  assert.deepEqual(planned(repo(), ['apps/api/src/main.ts', 'turbo.json']).command, base);
});

test('une suppression compte : supprimer un fichier des contrats retient leurs dépendants', () => {
  const root = repo();
  git(root, 'rm', '-q', 'packages/contracts/src/index.ts');
  const result = run(root, ['--dry-run']);
  assert.deepEqual(JSON.parse(result.stdout), withDependents);
});

test('un renommage compte pour l’ancien et le nouveau chemin', () => {
  const root = repo();
  git(root, 'mv', 'packages/contracts/src/index.ts', 'apps/api/src/index.ts');
  const result = run(root, ['--dry-run']);
  assert.deepEqual(JSON.parse(result.stdout), withDependents);
});

test('seul l’index compte, pas l’arbre de travail', () => {
  const root = repo();
  write(root, 'turbo.json', '{ "modifié": true }\n');
  write(root, 'apps/api/src/main.ts', 'indexé\n');
  git(root, 'add', 'apps/api/src/main.ts');
  const result = run(root, ['--dry-run']);
  assert.deepEqual(JSON.parse(result.stdout), [...base, '--filter=@x/api']);
});

test('lance la commande sous le verrou des tests et rend son code de sortie', () => {
  const root = repo();
  write(root, 'apps/api/src/main.ts', 'modifié\n');
  git(root, 'add', '-A');
  const ok = run(root);
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(readFileSync(join(root, 'lock-args'), 'utf8').trim().split('\n'), [
    ...base.slice(2),
    '--filter=@x/api',
  ]);
  rmSync(join(root, 'lock-args'));
  const failed = run(root, [], { FAKE_STATUS: '3' });
  assert.equal(failed.status, 3);
});

test('paquet supprimé (plus de package.json) : tout', () => {
  const root = repo();
  git(root, 'rm', '-q', '-r', 'apps/web');
  const result = run(root, ['--dry-run']);
  assert.deepEqual(JSON.parse(result.stdout), base);
});

test('les autres arguments sont des options de turbo, ajoutées après les filtres', () => {
  const root = repo();
  write(root, 'apps/api/src/main.ts', 'modifié\n');
  git(root, 'add', '-A');
  const result = run(root, ['--output-logs=errors-only']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFileSync(join(root, 'lock-args'), 'utf8').trim().split('\n'), [
    ...base.slice(2),
    '--filter=@x/api',
    '--output-logs=errors-only',
  ]);
  const dry = JSON.parse(run(root, ['--dry-run', '--output-logs=errors-only']).stdout);
  assert.deepEqual(dry, [...base, '--filter=@x/api', '--output-logs=errors-only']);
  const none = repo();
  write(none, 'docs/notes.md', 'modifié\n');
  git(none, 'add', '-A');
  assert.equal(JSON.parse(run(none, ['--dry-run', '--output-logs=errors-only']).stdout), null);
});
