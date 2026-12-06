#!/usr/bin/env node
// Groupes de mutation de l'API (L75-03) : les entrées de la matrice CI `mutation` dont le filtre est
// @siteperso/api lancent chacune Stryker avec `--mutate <motifs>` (champ `mutate`). Ensemble, elles
// doivent couvrir exactement les fichiers du `mutate` d'apps/api/stryker.config.mjs : aucun fichier
// oublié (il sortirait du score), aucun fichier dans deux groupes (compté deux fois), aucun fichier
// hors de la configuration, aucun groupe vide. Lecture des deux fichiers, aucune dépendance ; code 1
// avec les écarts sinon.
//   check-mutation-groups.mjs [stryker.config.mjs] [ci.yml]
// Motifs résolus comme Stryker (core/dist/src/fs/project-reader.js) : dans l'ordre, relatifs au
// dossier de la configuration ; un motif simple ajoute ses fichiers, un motif « ! » retire des
// fichiers déjà retenus ceux qu'il désigne.
import { globSync, readFileSync } from 'node:fs';
import { dirname, matchesGlob } from 'node:path';

const [config = 'apps/api/stryker.config.mjs', workflow = '.github/workflows/ci.yml'] =
  process.argv.slice(2);
const root = dirname(config);

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const unquote = (value) => value.trim().replace(/^(['"])(.*)\1$/, '$2');

/** Motifs `mutate: [...]` de la configuration de Stryker. */
const configPatterns = (text) => {
  const list = /^\s*mutate:\s*\[([^\]]*)\]/m.exec(text);
  if (!list) fail(`${config} : tableau « mutate » introuvable.`);
  return [...list[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map((m) => m[1] ?? m[2]);
};

/** Entrées de la matrice du job `mutation` dont le filtre est @siteperso/api. */
const apiGroups = (text) => {
  const job = /^ {2}mutation:\n([\s\S]*?)(?=^ {2}\S|(?![\s\S]))/m.exec(text);
  if (!job) fail(`${workflow} : job « mutation » introuvable.`);
  const include = /^ {8}include:\n((?: {10}.*\n)+)/m.exec(job[1]);
  if (!include) fail(`${workflow} : liste « matrix.include » du job mutation introuvable.`);
  const entries = include[1].split(/^ {10}- /m).filter((chunk) => chunk.trim() !== '');
  return entries
    .map((chunk) => {
      const fields = {};
      for (const line of chunk.split('\n')) {
        const field = /^\s*([a-z]+):\s*(.*)$/.exec(line);
        if (field) fields[field[1]] = unquote(field[2]);
      }
      return fields;
    })
    .filter((fields) => fields.filter === '@siteperso/api');
};

/** Fichiers désignés par une suite de motifs, résolus dans l'ordre comme Stryker. */
const resolve = (patterns) => {
  const files = new Set();
  for (const pattern of patterns) {
    if (pattern.startsWith('!')) {
      for (const file of [...files]) if (matchesGlob(file, pattern.slice(1))) files.delete(file);
    } else {
      for (const file of globSync(pattern, { cwd: root })) files.add(file.split('\\').join('/'));
    }
  }
  return files;
};

const expected = resolve(configPatterns(readFileSync(config, 'utf8')));
const groups = apiGroups(readFileSync(workflow, 'utf8'));
if (expected.size === 0) fail(`${config} : « mutate » ne désigne aucun fichier.`);
if (groups.length === 0) fail(`${workflow} : aucune entrée de la matrice mutation pour l'API.`);

const errors = [];
const owner = new Map();
for (const group of groups) {
  if (!group.mutate) {
    errors.push(`groupe « ${group.name} » : champ « mutate » absent ou vide`);
    continue;
  }
  const files = resolve(group.mutate.split(',').map((pattern) => pattern.trim()));
  if (files.size === 0) errors.push(`groupe « ${group.name} » : aucun fichier`);
  for (const file of files) {
    if (!expected.has(file)) errors.push(`groupe « ${group.name} » : ${file} hors du mutate`);
    else if (owner.has(file))
      errors.push(`${file} dans deux groupes (« ${owner.get(file)} », « ${group.name} »)`);
    else owner.set(file, group.name);
  }
}
for (const file of [...expected].sort()) {
  if (!owner.has(file)) errors.push(`${file} dans aucun groupe`);
}
if (errors.length > 0) {
  fail(`Groupes de mutation de l'API incohérents :\n  ${errors.join('\n  ')}`);
}
process.stdout.write(
  `Groupes de mutation de l'API cohérents (${groups.length} groupes, ${expected.size} fichiers).\n`,
);
