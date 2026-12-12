// Lint des seuls fichiers indexés, au pre-commit (L114-02) : `pnpm lint:staged`.
//
// Même méthode que `.husky/check-staged-format.mjs` (L14-09) : fichiers ajoutés, copiés, modifiés ou
// renommés (`git diff --cached --raw -z --no-renames --diff-filter=ACMR`), contenu de l'index
// (`git show :<fichier>`), pas celui de l'arbre de travail. Mêmes règles que le script `lint` du
// paquet du fichier (`eslint .` lancé depuis son dossier) :
// - paquet = dossier du `package.json` le plus proche sous la racine du dépôt ; un fichier hors
//   paquet (racine) ou d'un paquet sans script `lint` ESLint n'est pas vérifié, comme `pnpm lint` ;
// - ESLint par son API (`lintText` avec `filePath`), `cwd` = dossier du paquet : configuration la plus
//   proche du fichier (ESLint 10), fichiers ignorés ou sans configuration écartés ;
// - `--max-warnings <n>` du script du paquet respecté (`apps/web` : 0), compté par paquet.
// Les suppressions ne sont pas vérifiées, ni les liens symboliques et les sous-modules. Le lint
// complet reste dans `pnpm lint`, `pnpm check` et la CI : une erreur qu'un changement provoque dans un
// fichier non indexé (règle typée) n'est vue que là.
//
// Sortie : 0 si aucune erreur ni avertissement au-delà du plafond, ou si rien de lintable n'est
// indexé (ESLint n'est alors pas chargé) ; 1 avec le rapport ESLint (fichier, ligne, règle) sinon.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const git = (args, options = {}) => execFileSync('git', args, { maxBuffer: 1 << 28, ...options });

const root = git(['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

// `--raw -z` : « :<mode src> <mode dst> <sha src> <sha dst> <statut> » NUL <chemin> NUL (ACMR : un
// seul chemin, la destination pour un renommage ou une copie). Mode 100644 ou 100755 : fichier.
const raw = git(['diff', '--cached', '--raw', '-z', '--no-renames', '--diff-filter=ACMR'], {
  cwd: root,
  encoding: 'utf8',
});
const fields = raw.split('\0');
const staged = [];
for (let index = 0; index + 1 < fields.length; index += 2) {
  const mode = fields[index].split(' ')[1];
  if (mode === '100644' || mode === '100755') {
    staged.push(fields[index + 1]);
  }
}

/** Dossier du `package.json` le plus proche du fichier, sous la racine ; `null` hors paquet. */
function packageOf(file) {
  for (let dir = dirname(resolve(root, file)); dir !== root; dir = dirname(dir)) {
    if (existsSync(join(dir, 'package.json'))) {
      return dir;
    }
  }
  return null;
}

/** Plafond d'avertissements du script `lint` d'un paquet : `null` sans ESLint, `-1` sans plafond. */
function lintSettings(dir) {
  const script = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts?.lint;
  if (typeof script !== 'string' || !/(^|\s)eslint(\s|$)/.test(script)) {
    return null;
  }
  const limit = /--max-warnings[=\s]+(\d+)/.exec(script);
  return limit === null ? -1 : Number(limit[1]);
}

// Fichiers à vérifier, regroupés par paquet.
const groups = new Map();
for (const file of staged) {
  const dir = packageOf(file);
  if (dir === null) {
    continue;
  }
  if (!groups.has(dir)) {
    groups.set(dir, { maxWarnings: lintSettings(dir), files: [] });
  }
  groups.get(dir).files.push(file);
}
for (const [dir, group] of groups) {
  if (group.maxWarnings === null) {
    groups.delete(dir);
  }
}

if (groups.size > 0) {
  const { ESLint } = await import('eslint');
  const results = [];
  const overLimit = [];
  for (const [dir, { maxWarnings, files }] of groups) {
    const eslint = new ESLint({ cwd: dir });
    const packageResults = [];
    for (const file of files) {
      const filePath = resolve(root, file);
      if (await eslint.isPathIgnored(filePath)) {
        continue;
      }
      const source = git(['show', `:${file}`], { cwd: root, encoding: 'utf8' });
      packageResults.push(...(await eslint.lintText(source, { filePath, warnIgnored: false })));
    }
    const warnings = packageResults.reduce((sum, result) => sum + result.warningCount, 0);
    if (maxWarnings >= 0 && warnings > maxWarnings) {
      overLimit.push(
        `${dir.slice(root.length + 1)} : ${warnings} avertissement(s), plafond ${maxWarnings}`,
      );
    }
    results.push(...packageResults);
  }

  const errors = results.reduce((sum, result) => sum + result.errorCount, 0);
  const warnings = results.reduce((sum, result) => sum + result.warningCount, 0);
  if (errors + warnings > 0) {
    const formatter = await new ESLint({ cwd: root }).loadFormatter('stylish');
    process.stderr.write(await formatter.format(results));
  }
  if (errors > 0 || overLimit.length > 0) {
    process.stderr.write(
      `ESLint refuse des fichiers indexés${overLimit.map((line) => `\n  ${line}`).join('')}\n` +
        'Corriger, puis indexer de nouveau (git add).\n',
    );
    process.exitCode = 1;
  }
}
