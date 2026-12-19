// Enveloppe des parcours Playwright (lot 116, D70, décision de Julien du 14 déc. 2026). Placée
// sous test/ (L116-06) : elle décide du code de sortie de `test:e2e`, donc du verdict du job e2e,
// et les garde-fous protègent ce chemin comme un test.
//
// Lance `playwright test <arguments>` (sortie inchangée), puis lit le rapport JSON de la passe
// (`E2E_JSON_REPORT`, reporter ajouté par playwright.config.ts) :
// - réussite : code 0 ;
// - échecs tous dus au délai d'un test dépassé (« Test timeout of … exceeded ») : message explicite
//   sur la sortie d'erreur, ligne au journal, code 75 (EX_TEMPFAIL). L'agent s'arrête alors et demande
//   à Julien (AGENTS.md) ; la relance proposée allonge TEST_MAX_TEST_TIMEOUT de 30 s et compte les
//   relances (TEST_TIMEOUT_RETRY), jusqu'à TEST_MAX_TIMEOUT_RETRIES (défaut : ./e2e-limits.ts) ;
//   au-delà : code 1, plus de relance proposée, ce n'est plus la charge ;
// - tout autre échec, dont une erreur globale du rapport (`errors` : webServer, globalSetup,
//   teardown…) même si les tests n'ont échoué que par délai (L116-07) : code de Playwright, ligne
//   au journal.
// Aucune relance automatique : le délai configuré reste la référence (`--timeout` en argument,
// sinon TEST_MAX_TEST_TIMEOUT).
//
// Journal : une ligne JSON par passe (date, statut, délai essayé, durée, charge machine, tests en
// échec par délai, autres échecs, erreurs globales, tests non lancés), dans `E2E_RUN_LOG` ou `apps/web/e2e-runs.log`.
// `E2E_PLAYWRIGHT_CLI` désigne le lanceur (défaut : le `cli.js` de @playwright/test).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';

import {
  DEFAULT_TEST_TIMEOUT,
  DEFAULT_TIMEOUT_RETRIES,
  POSITIVE_INTEGER,
  TIMEOUT_STEP,
} from './e2e-limits.ts';

const TIMEOUT_EXIT_CODE = 75;

const webRoot = resolve(import.meta.dirname, '../..');
// Même lecture que playwright.config.ts : l'environnement, puis le `.env` racine.
const rootEnv = resolve(webRoot, '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const args = process.argv.slice(2);
const cli =
  process.env['E2E_PLAYWRIGHT_CLI'] ?? join(webRoot, 'node_modules/@playwright/test/cli.js');
const logFile = process.env['E2E_RUN_LOG'] ?? join(webRoot, 'e2e-runs.log');

// `--timeout <ms>` ou `--timeout=<ms>` passé en argument l'emporte sur TEST_MAX_TEST_TIMEOUT, comme
// dans Playwright (option simple de commander : la dernière occurrence gagne). Il devient le délai
// de référence (message, journal, relance) ; la relance le retire des arguments, sinon elle remettrait
// le délai d'origine. `retryBaseArgs` : les arguments sans aucun `--timeout`.
let timeoutArg;
const retryBaseArgs = [];
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (arg === '--timeout') {
    timeoutArg = args[index + 1] ?? '';
    index += 1;
  } else if (arg.startsWith('--timeout=')) {
    timeoutArg = arg.slice('--timeout='.length);
  } else {
    retryBaseArgs.push(arg);
  }
}
if (timeoutArg !== undefined && !POSITIVE_INTEGER.test(timeoutArg)) {
  process.stderr.write(
    `--timeout invalide (« ${timeoutArg} ») : un entier positif en ms, ex. 90000.\n`,
  );
  process.exit(2);
}
const timeoutSetting = timeoutArg ?? process.env['TEST_MAX_TEST_TIMEOUT'] ?? '';
const timeout = POSITIVE_INTEGER.test(timeoutSetting)
  ? Number.parseInt(timeoutSetting, 10)
  : DEFAULT_TEST_TIMEOUT;

// Plafond de relances (TEST_MAX_TIMEOUT_RETRIES, entier positif) et rang de la passe
// (TEST_TIMEOUT_RETRY, 0 pour la première, posé par la commande de relance proposée). Une valeur
// invalide arrête l'enveloppe avant Playwright.
const retriesSetting = process.env['TEST_MAX_TIMEOUT_RETRIES'] ?? '';
if (retriesSetting !== '' && !POSITIVE_INTEGER.test(retriesSetting)) {
  process.stderr.write(
    `TEST_MAX_TIMEOUT_RETRIES invalide (« ${retriesSetting} ») : un entier positif, ex. 5.\n`,
  );
  process.exit(2);
}
const maxRetries =
  retriesSetting === '' ? DEFAULT_TIMEOUT_RETRIES : Number.parseInt(retriesSetting, 10);
const retrySetting = process.env['TEST_TIMEOUT_RETRY'] ?? '';
if (retrySetting !== '' && !/^(0|[1-9]\d*)$/.test(retrySetting)) {
  process.stderr.write(
    `TEST_TIMEOUT_RETRY invalide (« ${retrySetting} ») : un entier positif ou nul, ex. 1.\n`,
  );
  process.exit(2);
}
const retry = retrySetting === '' ? 0 : Number.parseInt(retrySetting, 10);

const reportDir = mkdtempSync(join(tmpdir(), 'e2e-run-'));
const reportFile = join(reportDir, 'report.json');
const started = Date.now();
const run = spawnSync(process.execPath, [cli, 'test', ...args], {
  cwd: webRoot,
  env: { ...process.env, E2E_JSON_REPORT: reportFile },
  stdio: 'inherit',
});
const durationSeconds = Math.round((Date.now() - started) / 1000);
const status = run.status ?? 1;

/** Tests du rapport JSON de Playwright, à plat : projet, emplacement, titre, statut, résultats. */
function collectTests(suite, out = []) {
  for (const child of suite.suites ?? []) collectTests(child, out);
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      out.push({
        name: `[${test.projectName}] ${spec.file}:${spec.line} › ${spec.title}`,
        status: test.status,
        last: test.results?.at(-1)?.status,
      });
    }
  }
  return out;
}

let tests;
// Erreurs hors des tests (webServer, globalSetup, teardown…) : `errors` au niveau supérieur du rapport.
let globalErrors = 0;
if (existsSync(reportFile)) {
  const report = JSON.parse(readFileSync(reportFile, 'utf8'));
  tests = (report.suites ?? []).flatMap((suite) => collectTests(suite));
  globalErrors = (report.errors ?? []).length;
}
rmSync(reportDir, { recursive: true, force: true });

const timedOut = (tests ?? [])
  .filter((test) => test.status === 'unexpected' && test.last === 'timedOut')
  .map((test) => test.name);
const otherFailures = (tests ?? []).filter(
  (test) => test.status === 'unexpected' && test.last !== 'timedOut',
).length;
const notRun = (tests ?? []).filter(
  (test) => test.last === undefined || test.last === 'interrupted',
).length;

let outcome;
let exitCode = status;
if (status === 0) {
  outcome = 'réussite';
} else if (tests === undefined) {
  outcome = 'échec sans rapport';
} else if (timedOut.length > 0 && otherFailures === 0 && globalErrors === 0) {
  const next = timeout + TIMEOUT_STEP;
  const lines = [
    '',
    `=== E2E : délai d'un test dépassé (TEST_MAX_TEST_TIMEOUT=${timeout} ms, relance ${retry} sur ${maxRetries}) ===`,
    `${timedOut.length} test(s) en échec par délai dépassé :`,
    ...timedOut.map((name) => `  ${name}`),
  ];
  if (notRun > 0) lines.push(`${notRun} test(s) non lancés ou interrompus (arrêt après échecs).`);
  if (retry >= maxRetries) {
    outcome = 'délai dépassé, plafond atteint';
    exitCode = 1;
    lines.push(
      `Plafond de ${maxRetries} relance(s) atteint : ce n'est plus la charge, pas de relance proposée. Arrête-toi et fais ton compte rendu (AGENTS.md).`,
    );
  } else {
    outcome = 'délai dépassé';
    exitCode = TIMEOUT_EXIT_CODE;
    const retryArgs = notRun > 0 ? retryBaseArgs : ['--last-failed', ...retryBaseArgs];
    lines.push(
      `Agent : arrête-toi et demande à Julien avant toute relance (AGENTS.md, « délai dépassé »).`,
      `Relance proposée, délai allongé de ${TIMEOUT_STEP / 1000} s, à signaler au compte rendu :`,
      `  TEST_MAX_TEST_TIMEOUT=${next} TEST_TIMEOUT_RETRY=${retry + 1} bash scripts/test-lock.sh pnpm --filter @siteperso/web exec node test/support/e2e-run.mjs ${retryArgs.join(' ')}`.trimEnd(),
    );
  }
  lines.push(`Journal : ${logFile}`, '');
  process.stderr.write(lines.join('\n'));
} else {
  outcome = 'échec';
}

appendFileSync(
  logFile,
  `${JSON.stringify({
    date: new Date(started).toISOString(),
    statut: outcome,
    code: exitCode,
    delaiMs: timeout,
    relance: retry,
    relancesMax: maxRetries,
    dureeS: durationSeconds,
    charge: loadavg().map((value) => Math.round(value * 100) / 100),
    arguments: args,
    testsDelaiDepasse: timedOut,
    autresEchecs: otherFailures,
    erreursGlobales: globalErrors,
    nonLances: notRun,
  })}\n`,
);
process.exitCode = exitCode;
