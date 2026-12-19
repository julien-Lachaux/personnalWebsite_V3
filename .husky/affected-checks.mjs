// Typecheck et tests unitaires des seuls paquets touchés par les fichiers indexés, au pre-commit
// (lot 117, carte 162) : `node .husky/affected-checks.mjs`.
//
// Fichiers indexés : `git diff --cached --name-only -z --no-renames`, sans filtre de statut (une
// suppression compte, un renommage donne l'ancien et le nouveau chemin). Chaque fichier désigne :
// - le paquet du `package.json` le plus proche sous la racine, s'il est un paquet du workspace
//   (`pnpm-workspace.yaml`) : ce paquet, entier (code, configuration, fixtures) ;
// - `db/` : l'API (`apps/api/src/cli/paths.ts` lit `db/migrations` et `db/seeds`, ses tests
//   aussi) ;
// - un chemin racine qu'aucun typecheck ni test unitaire ne lit (NEUTRAL, vérifié par grep au lot
//   117 : documentation, garde-fous, CI, conteneurs) : rien ;
// - tout autre fichier (`turbo.json`, `tsconfig.base.json`, `pnpm-lock.yaml`, `package.json`
//   racine, `globalDependencies`, fichier inconnu) : tout le monorepo. Dans le doute, tout.
// Puis les dépendants de chaque paquet retenu (dépendances `workspace:` de tous les `package.json`
// du workspace, de proche en proche) : un fichier des contrats retient contrats, API et front.
//
// Lance `bash scripts/test-lock.sh pnpm turbo run typecheck test` avec un `--filter=<paquet>` par
// paquet retenu (aucun filtre pour tout le monorepo) et rend son code de sortie : un échec bloque
// le commit. Aucun paquet retenu : le dit et sort en 0. La suite complète tourne au pre-push et en
// CI. `--dry-run` : affiche la commande (JSON) sans la lancer (tests). Les autres arguments sont
// des options de turbo, ajoutées en fin de commande (pre-commit : `--output-logs=errors-only`).
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Chemins racine (dossiers en préfixe, fichiers exacts) qu'aucun typecheck ni test ne lit. */
const NEUTRAL = [
  '.claude/',
  '.github/',
  '.husky/',
  'docker/',
  'docs/',
  'scripts/',
  '.dockerignore',
  '.editorconfig',
  '.env.example',
  '.gitignore',
  '.nvmrc',
  '.prettierignore',
  '.prettierrc.json',
  '.spillway',
  'docker-compose.yml',
  'opencode.json',
];

/** Dossiers hors paquet lus par un paquet : chemin racine -> dossier du paquet. */
const READ_BY = { 'db/': 'apps/api' };

const ALL = Symbol('all');

/** Dossiers des paquets du workspace (motifs `dossier/*` et `dossier` de `pnpm-workspace.yaml`). */
function workspacePackages(root) {
  const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
  const block = /^packages:\s*\n((?:[ \t]+-[^\n]*\n?)+)/m.exec(yaml);
  const dirs = [];
  for (const line of block === null ? [] : block[1].split('\n')) {
    const pattern = line.replace(/^\s*-\s*/, '').replace(/^['"]|['"]$/g, '');
    if (pattern === '') {
      continue;
    }
    const candidates = pattern.endsWith('/*')
      ? readdirSync(join(root, pattern.slice(0, -2)), { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => `${pattern.slice(0, -2)}/${entry.name}`)
      : [pattern];
    dirs.push(...candidates.filter((dir) => existsSync(join(root, dir, 'package.json'))));
  }
  const packages = new Map();
  for (const dir of dirs) {
    const manifest = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
    const internal = Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })
      .filter(([, version]) => String(version).startsWith('workspace:'))
      .map(([name]) => name);
    packages.set(dir, { name: manifest.name, internal });
  }
  return packages;
}

/** Ce que désigne un fichier : un dossier de paquet, `null` (rien) ou ALL. */
function targetOf(root, file, packages) {
  for (const [prefix, dir] of Object.entries(READ_BY)) {
    if (file.startsWith(prefix)) {
      return dir;
    }
  }
  for (let dir = dirname(resolve(root, file)); dir !== root; dir = dirname(dir)) {
    const rel = relative(root, dir);
    if (packages.has(rel)) {
      return rel;
    }
  }
  if (NEUTRAL.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path))) {
    return null;
  }
  if (!file.includes('/') && file.endsWith('.md')) {
    return null;
  }
  return ALL;
}

/** Noms des paquets à vérifier (triés), ou ALL. */
function affectedPackages(root, files) {
  const packages = workspacePackages(root);
  const selected = new Set();
  for (const file of files) {
    const target = targetOf(root, file, packages);
    if (target === ALL) {
      return ALL;
    }
    if (target !== null) {
      selected.add(packages.get(target).name);
    }
  }
  // Dépendants, de proche en proche.
  let grew = true;
  while (grew) {
    grew = false;
    for (const { name, internal } of packages.values()) {
      if (!selected.has(name) && internal.some((dependency) => selected.has(dependency))) {
        selected.add(name);
        grew = true;
      }
    }
  }
  return [...selected].sort();
}

/** Commande à lancer (options de turbo en fin), ou `null` si aucun paquet n'est touché. */
function commandFor(selection, options) {
  if (selection !== ALL && selection.length === 0) {
    return null;
  }
  const filters = selection === ALL ? [] : selection.map((name) => `--filter=${name}`);
  const turbo = ['pnpm', 'turbo', 'run', 'typecheck', 'test', ...filters, ...options];
  return ['bash', 'scripts/test-lock.sh', ...turbo];
}

function main() {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const raw = execFileSync('git', ['diff', '--cached', '--name-only', '-z', '--no-renames'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  const files = raw.split('\0').filter((file) => file !== '');
  const selection = affectedPackages(root, files);
  const options = process.argv.slice(2).filter((argument) => argument !== '--dry-run');
  const command = commandFor(selection, options);
  if (command === null) {
    process.stderr.write(
      'affected-checks : typecheck et tests unitaires non lancés, aucun paquet touché par les ' +
        'fichiers indexés (la suite complète tourne au pre-push et en CI).\n',
    );
  } else {
    process.stderr.write(
      `affected-checks : typecheck et tests unitaires de ${
        selection === ALL ? 'tout le monorepo' : selection.join(', ')
      } (fichiers indexés et dépendants).\n`,
    );
  }
  if (process.argv.includes('--dry-run')) {
    process.stdout.write(`${JSON.stringify(command)}\n`);
    return 0;
  }
  if (command === null) {
    return 0;
  }
  const result = spawnSync(command[0], command.slice(1), { cwd: root, stdio: 'inherit' });
  return result.status ?? 1;
}

process.exitCode = main();
