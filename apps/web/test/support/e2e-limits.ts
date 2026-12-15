// Valeurs par défaut des réglages des parcours Playwright (lot 116, D70, décisions de Julien du
// 14 déc. 2026), en un seul endroit : playwright.config.ts et e2e-run.mjs (ce dossier) les
// importent.
// Chacune se règle par une variable d'environnement (environnement, puis `.env` racine ; la CI pose
// ses propres valeurs dans ses workflows) ; la valeur ci-dessous ne sert que sans variable.

/** Délai d'un test (ms), sans TEST_MAX_TEST_TIMEOUT. */
export const DEFAULT_TEST_TIMEOUT = 60_000;

/** Arrêt après ce nombre d'échecs, sans TEST_MAX_FAILURES. */
export const DEFAULT_MAX_FAILURES = 3;

/** Relances proposées après un dépassement de délai, sans TEST_MAX_TIMEOUT_RETRIES. */
export const DEFAULT_TIMEOUT_RETRIES = 5;

/** Allongement du délai d'un test à chaque relance (ms). */
export const TIMEOUT_STEP = 30_000;

/** Entier positif écrit en décimal, sans signe ni zéro en tête : forme de toutes ces variables. */
export const POSITIVE_INTEGER = /^[1-9]\d*$/;
