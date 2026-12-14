#!/usr/bin/env node
// Score de mutation de l'API (L75-03) : la matrice CI lance Stryker en groupes (« API n/3 »), sans
// seuil de rupture (MUTATION_GROUP, apps/api/stryker.config.mjs). Ce script fusionne leurs rapports
// JSON (format mutation-testing-report-schema : https://github.com/stryker-mutator/mutation-testing-elements/tree/master/packages/report-schema)
// et compare le score TOTAL au `thresholds.break` de la configuration, comme Stryker le ferait sur un
// run unique : score = détectés / (détectés + non détectés), détectés = Killed + Timeout, non
// détectés = Survived + NoCoverage ; CompileError, RuntimeError, Ignored et Pending sortent du compte.
// Comparaison au score non arrondi, échec strictement sous `break` ; `break` null : pas de seuil.
// MUTATION_IGNORE_STATIC=true (L118-04, PR dont la base n'est pas `main`, lancée avec
// --ignoreStatic) : score « hors statiques ». Tout mutant `static`, pur ou mixte et quel que soit son
// statut, sort du compte : Stryker rejoue un mixte sans recharger le module, sa partie statique n'est
// jamais vérifiée. Le rapport écrit et le décompte par statut restent complets. Toute autre valeur,
// ou l'absence : les statiques comptent.
//   merge-mutation-reports.mjs <stryker.config.mjs> <sortie.json> <rapport.json>...
// Sortie : rapport fusionné (fichiers des groupes réunis ; identifiants de mutants préfixés du rang
// du rapport, « 2-17 », car chaque run numérote les siens depuis 0 ; `testFiles` omis, ses
// identifiants n'étant propres qu'à chaque run : le détail par test reste dans les rapports HTML de
// chaque groupe). Codes : 0 score atteint, 1 sous le seuil, 2 entrée illisible ou incohérente
// (rapport sans `files`, fichier présent dans deux rapports, aucun mutant valide).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [config, output, ...reports] = process.argv.slice(2);

const invalid = (message) => {
  process.stderr.write(`merge-mutation-reports : ${message}\n`);
  process.exit(2);
};

if (!config || !output || reports.length === 0) {
  invalid(
    'usage : merge-mutation-reports.mjs <stryker.config.mjs> <sortie.json> <rapport.json>...',
  );
}

const DETECTED = new Set(['Killed', 'Timeout']);
const UNDETECTED = new Set(['Survived', 'NoCoverage']);

const ignoreStatic = process.env['MUTATION_IGNORE_STATIC'] === 'true';
const merged = { files: {} };
const counts = {};
// Décompte des seuls mutants qui entrent dans le score.
const scored = {};
let discarded = 0;
reports.forEach((path, index) => {
  let report;
  try {
    report = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    invalid(`${path} illisible (${error.message})`);
  }
  if (report === null || typeof report !== 'object' || typeof report.files !== 'object') {
    invalid(`${path} : champ « files » absent`);
  }
  merged.schemaVersion ??= report.schemaVersion;
  merged.thresholds ??= report.thresholds;
  if (report.projectRoot !== undefined) merged.projectRoot ??= report.projectRoot;
  for (const [file, result] of Object.entries(report.files)) {
    if (file in merged.files) invalid(`${file} présent dans deux rapports (${path})`);
    const mutants = Array.isArray(result?.mutants) ? result.mutants : [];
    for (const mutant of mutants) {
      counts[mutant.status] = (counts[mutant.status] ?? 0) + 1;
      if (ignoreStatic && mutant.static === true) discarded += 1;
      else scored[mutant.status] = (scored[mutant.status] ?? 0) + 1;
    }
    merged.files[file] = {
      ...result,
      mutants: mutants.map((mutant) => ({ ...mutant, id: `${index + 1}-${mutant.id}` })),
    };
  }
});

const count = (statuses) =>
  Object.entries(scored).reduce((sum, [status, n]) => sum + (statuses.has(status) ? n : 0), 0);
const detected = count(DETECTED);
const valid = detected + count(UNDETECTED);
if (valid === 0) invalid('aucun mutant valide (tué, timeout, survivant ou sans couverture)');
const score = (100 * detected) / valid;

delete process.env['MUTATION_GROUP'];
let threshold;
try {
  threshold = (await import(pathToFileURL(resolve(config)).href)).default?.thresholds?.break;
} catch (error) {
  invalid(`${config} illisible (${error.message})`);
}
if (threshold !== null && typeof threshold !== 'number') {
  invalid(`${config} : thresholds.break absent (nombre ou null attendu)`);
}

writeFileSync(output, `${JSON.stringify(merged)}\n`);
const summary = Object.keys(counts)
  .sort()
  .map((status) => `${status} ${counts[status]}`)
  .join(', ');
process.stdout.write(
  `${reports.length} rapport(s), ${Object.keys(merged.files).length} fichiers : ${summary}\n` +
    (ignoreStatic ? `Score hors statiques : ${discarded} mutants statiques écartés.\n` : '') +
    `Score total${ignoreStatic ? ' hors statiques' : ''} : ${score.toFixed(2)} % (${detected} détectés sur ${valid})\n`,
);
if (threshold === null) {
  process.stdout.write('Pas de seuil de rupture (thresholds.break null).\n');
} else if (score < threshold) {
  process.stderr.write(
    `Score total ${score.toFixed(2)} % sous le seuil de rupture ${threshold}.\n`,
  );
  process.exit(1);
} else {
  process.stdout.write(`Seuil de rupture ${threshold} atteint.\n`);
}
