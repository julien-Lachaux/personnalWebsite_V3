#!/usr/bin/env node
// Garde-fou des noms de projet Playwright (lot 148, PW-3, brief front-001) : un nom de projet cité dans
// un parcours ou dans la CI doit exister dans `viewports` d'apps/web/playwright.config.ts, sinon le test
// qui le compare ne vérifie plus rien (projet retiré) ou la CI lance un projet inconnu.
//
// Lus sans dépendance (même méthode que scripts/ci/check-front-matrix.mjs) :
// - `viewports` et `pinnedSpecs` de playwright.config.ts ;
// - les parcours `apps/web/test/**/*.e2e.ts` et les workflows `.github/workflows/*.yml|yaml`.
// Est un nom de projet cité : une chaîne entre ' " ou ` qui a la forme d'un projet (`<écran>-<largeur>`,
// ex. 'desktop-1280'), ou la valeur d'une option `--project` écrite en clair sur une ligne qui lance les
// parcours (`playwright`, `test:e2e`, `e2e-run` : les `--project` de Vitest ne comptent pas). Les planches
// (`S-mobile-390`, `mobile-390-fr-clair.png`) n'ont pas cette forme et ne comptent pas.
// Vérifie aussi que chaque fichier de `pinnedSpecs` existe et n'y cite que des projets connus.
//
//   node apps/web/test/support/check-project-names.mjs [racine du dépôt]
// Code 0 si tout est cohérent ; code 1 avec la liste des écarts sinon.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import process from 'node:process';

const root = resolve(process.argv[2] ?? join(import.meta.dirname, '../../../..'));
const configPath = join(root, 'apps/web/playwright.config.ts');
const testDir = join(root, 'apps/web/test');
const workflowDir = join(root, '.github/workflows');

/** Forme d'un nom de projet : un mot, un tiret, une largeur de 3 ou 4 chiffres. */
const PROJECT_SHAPE = /^[a-z]+-\d{3,4}$/;
const QUOTED = /(['"`])([a-z]+-\d{3,4})\1/g;
const PROJECT_OPTION = /--project(?:=|\s+)(['"]?)([A-Za-z0-9_-]+)\1/g;
const PLAYWRIGHT_LINE = /playwright|test:e2e|e2e-run/;

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

if (!existsSync(configPath)) fail(`${configPath} introuvable.`);
const config = readFileSync(configPath, 'utf8');

const viewportsBlock = /export const viewports = \[([\s\S]*?)\]\s*as const/.exec(config);
if (!viewportsBlock) fail('playwright.config.ts : tableau « viewports » introuvable.');
const projects = [...viewportsBlock[1].matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]);
if (projects.length === 0) fail('playwright.config.ts : « viewports » est vide.');

const pinnedBlock = /export const pinnedSpecs\b[^=]*=\s*\{([\s\S]*?)\n\};/.exec(config);
if (!pinnedBlock) fail('playwright.config.ts : objet « pinnedSpecs » introuvable.');
const pinned = [...pinnedBlock[1].matchAll(/'([^']+)':\s*\[([^\]]*)\]/g)].map((m) => ({
  file: m[1],
  names: [...m[2].matchAll(/'([^']+)'/g)].map((n) => n[1]),
}));

/** Fichiers d'un dossier, récursivement, qui satisfont `keep`. */
const walk = (dir, keep) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return walk(path, keep);
        return keep(entry.name) ? [path] : [];
      })
    : [];

const specs = walk(testDir, (name) => name.endsWith('.e2e.ts'));
const workflows = walk(workflowDir, (name) => /\.ya?ml$/.test(name));

const issues = [];
const known = projects.join(', ');

for (const path of [...specs, ...workflows]) {
  const lines = readFileSync(path, 'utf8').split('\n');
  lines.forEach((line, index) => {
    const cited = [
      ...[...line.matchAll(QUOTED)].map((m) => m[2]),
      ...(PLAYWRIGHT_LINE.test(line) ? [...line.matchAll(PROJECT_OPTION)].map((m) => m[2]) : []),
    ];
    for (const name of new Set(cited)) {
      if (projects.includes(name)) continue;
      const shape = PROJECT_SHAPE.test(name) ? '' : ' (option --project)';
      issues.push(
        `${relative(root, path)}:${index + 1} : « ${name} »${shape} n'est pas un projet de playwright.config.ts (projets : ${known}).`,
      );
    }
  });
}

const specNames = new Set(specs.map((path) => basename(path)));
for (const { file, names } of pinned) {
  if (!specNames.has(file)) {
    issues.push(`pinnedSpecs : « ${file} » ne désigne aucun parcours de apps/web/test.`);
  }
  if (names.length === 0) {
    issues.push(
      `pinnedSpecs : « ${file} » n'est épinglé à aucun projet (il ne tournerait nulle part).`,
    );
  }
  for (const name of names.filter((n) => !projects.includes(n))) {
    issues.push(
      `pinnedSpecs : « ${file} » cite « ${name} », qui n'est pas un projet (projets : ${known}).`,
    );
  }
}

if (issues.length > 0) {
  fail(`Noms de projet Playwright incohérents (${issues.length}) :\n  ${issues.join('\n  ')}`);
}
process.stdout.write(
  `Noms de projet Playwright cohérents (${projects.length} projets, ${specs.length} parcours, ${workflows.length} workflows).\n`,
);
