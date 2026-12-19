// Tests de `.husky/check-staged-lint.mjs` (L114-02) : `pnpm husky:test`.
// Chaque test monte un dépôt git jetable (un paquet `pkg` avec un script `lint` ESLint et sa
// configuration), y indexe des fichiers et lance le script comme le fait le hook pre-commit
// (cwd = dépôt) ; ESLint est celui du monorepo (résolu depuis le script).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const script = resolve(import.meta.dirname, '../check-staged-lint.mjs');
const eslintBin = resolve(import.meta.dirname, '../../node_modules/eslint/bin/eslint.js');

const CLEAN = 'export const a = 1;\n';
// `no-unused-vars` en erreur, `no-console` en avertissement (configuration de `pkg`).
const ERROR = 'const unused = 1;\nexport const a = 1;\n';
const WARNING = 'console.info(1);\n';
const CONFIG = `export default [
  { ignores: ['ignored/**'] },
  { rules: { 'no-unused-vars': 'error', 'no-console': 'warn' } },
];
`;

let repo;

// Sans les variables GIT_* héritées (un hook git les pose) : chaque commande vise le dépôt jetable.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
);
const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' });
const write = (file, content) => {
  const path = join(repo, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};
const stage = (file, content) => {
  write(file, content);
  git('add', '--', file);
};
const packageJson = (lint) =>
  `${JSON.stringify({ name: 'pkg', type: 'module', scripts: lint === undefined ? {} : { lint } })}\n`;
const run = (cwd = repo) => spawnSync(process.execPath, [script], { cwd, env, encoding: 'utf8' });

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'staged-lint-'));
  git('init', '-q');
  git('config', 'user.name', 'test');
  git('config', 'user.email', 'test@example.org');
  write('package.json', packageJson(undefined));
  write('pkg/package.json', packageJson('eslint .'));
  write('pkg/eslint.config.js', CONFIG);
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

test('rien d’indexé : succès sans message', () => {
  const result = run();
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
});

test('fichier indexé sans erreur : succès', () => {
  stage('pkg/a.js', CLEAN);
  const result = run();
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
});

test('fichier indexé en erreur : échec, fichier et règle cités', () => {
  stage('pkg/a.js', CLEAN);
  stage('pkg/b.js', ERROR);
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pkg\/b\.js/);
  assert.match(result.stderr, /no-unused-vars/);
  assert.doesNotMatch(result.stderr, /pkg\/a\.js/);
  assert.match(result.stderr, /git add/);
});

test('erreur dans un fichier non indexé : ne bloque pas', () => {
  stage('pkg/a.js', CLEAN);
  write('pkg/untracked.js', ERROR);
  assert.equal(run().status, 0);
});

test('contenu de l’index jugé, pas celui de l’arbre de travail', () => {
  stage('pkg/a.js', ERROR);
  write('pkg/a.js', CLEAN);
  assert.equal(run().status, 1, 'index en erreur, arbre propre : échec');

  stage('pkg/b.js', CLEAN);
  git('rm', '-q', '--cached', '-f', 'pkg/a.js');
  write('pkg/b.js', ERROR);
  assert.equal(run().status, 0, 'index propre, arbre en erreur : succès');
});

test('fichier indexé en partie : la version indexée seule est jugée', () => {
  stage('pkg/a.js', CLEAN);
  git('commit', '-q', '--no-verify', '-m', 'init');
  // Première ligne indexée (erreur), seconde ligne ajoutée à l'arbre seulement (qui la corrigerait).
  stage('pkg/a.js', `const unused = 1;\n${CLEAN}`);
  write('pkg/a.js', `const unused = 1;\n${CLEAN}export { unused };\n`);
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no-unused-vars/);
});

test('avertissement sans plafond : succès, avertissement affiché', () => {
  stage('pkg/a.js', WARNING);
  const result = run();
  assert.equal(result.status, 0);
  assert.match(result.stderr, /no-console/);
});

test('avertissement avec --max-warnings 0 : échec, paquet et plafond cités', () => {
  write('pkg/package.json', packageJson('eslint . --max-warnings 0 --cache'));
  stage('pkg/a.js', WARNING);
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no-console/);
  assert.match(result.stderr, /pkg : 1 avertissement\(s\), plafond 0/);
});

test('plafond compté par paquet : sous le plafond, succès', () => {
  write('pkg/package.json', packageJson('eslint . --max-warnings=1'));
  stage('pkg/a.js', WARNING);
  assert.equal(run().status, 0);
  stage('pkg/b.js', WARNING);
  assert.equal(run().status, 1);
});

test('fichiers ignorés par ESLint et types sans configuration : non vérifiés', () => {
  stage('pkg/ignored/a.js', ERROR);
  stage('pkg/notes.md', '# Titre\n');
  stage('pkg/data.json', '{"a":1}\n');
  const result = run();
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
});

test('fichier hors paquet ou d’un paquet sans lint ESLint : non vérifié, comme `pnpm lint`', () => {
  write('eslint.config.js', CONFIG);
  stage('root.js', ERROR);
  write('other/package.json', packageJson('tsc --noEmit'));
  write('other/eslint.config.js', CONFIG);
  stage('other/a.js', ERROR);
  write('bare/package.json', packageJson(undefined));
  write('bare/eslint.config.js', CONFIG);
  stage('bare/a.js', ERROR);
  const result = run();
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
});

test('configuration la plus proche du fichier (sous-paquet ou dossier)', () => {
  write('pkg/sub/eslint.config.js', 'export default [{ rules: { "no-unused-vars": "off" } }];\n');
  stage('pkg/sub/a.js', ERROR);
  assert.equal(run().status, 0);
  stage('pkg/b.js', ERROR);
  assert.equal(run().status, 1);
});

test('suppression indexée et lien symbolique : non vérifiés', () => {
  stage('pkg/a.js', ERROR);
  git('commit', '-q', '--no-verify', '-m', 'init');
  git('rm', '-q', 'pkg/a.js');
  symlinkSync('cible-absente.js', join(repo, 'pkg/lien.js'));
  git('add', 'pkg/lien.js');
  assert.equal(run().status, 0);
});

test('fichier modifié après un commit et renommé : vérifiés', () => {
  stage('pkg/a.js', CLEAN);
  stage('pkg/c.js', CLEAN);
  git('commit', '-q', '--no-verify', '-m', 'init');
  stage('pkg/a.js', ERROR);
  git('mv', 'pkg/c.js', 'pkg/d.js');
  stage('pkg/d.js', ERROR);
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pkg\/a\.js/);
  assert.match(result.stderr, /pkg\/d\.js/);
});

test('noms de fichiers avec espaces et accents', () => {
  stage('pkg/dossier à part/mon fichier.js', ERROR);
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /dossier à part\/mon fichier\.js/);
});

test('lancé depuis un sous-dossier : mêmes fichiers vérifiés', () => {
  stage('pkg/src/a.js', ERROR);
  const result = run(join(repo, 'pkg/src'));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pkg\/src\/a\.js/);
});

test('même verdict que `eslint` lancé depuis le paquet sur chaque fichier indexé', () => {
  const files = {
    'a.js': CLEAN,
    'b.js': ERROR,
    'c.mjs': ERROR,
    'd.cjs': CLEAN,
    'ignored/e.js': ERROR,
  };
  for (const [file, content] of Object.entries(files)) {
    stage(`pkg/${file}`, content);
  }
  const stderr = run().stderr;
  for (const file of Object.keys(files)) {
    const cli = spawnSync(process.execPath, [eslintBin, '--no-warn-ignored', file], {
      cwd: join(repo, 'pkg'),
      env,
      encoding: 'utf8',
    });
    const reported = stderr.includes(join(repo, 'pkg', file));
    assert.equal(reported, cli.status !== 0, `${file} : CLI ${cli.status}`);
  }
});
