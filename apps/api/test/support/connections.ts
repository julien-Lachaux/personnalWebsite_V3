import postgres, { type Sql } from 'postgres';

import { testDatabaseUrl } from './database.js';

/** `application_name` de l'observateur : il ne se compte pas lui-même. */
const OBSERVER_NAME = 'siteperso-observateur';

/**
 * Connexion qui observe les sessions ouvertes sur la base de test de ce processus. Les commandes
 * `db:*` ouvrent leurs connexions avec postgres.js, qui se présente sous le nom `postgres.js`.
 * À fermer avec `end()`.
 */
export function openConnectionObserver(): Sql {
  return postgres(testDatabaseUrl(), {
    max: 1,
    onnotice: () => undefined,
    connection: { application_name: OBSERVER_NAME },
  });
}

/** Nombre de sessions postgres.js ouvertes sur la base courante, hors observateur. */
export async function openClientConnections(observer: Sql): Promise<number> {
  const [row] = await observer<{ count: number }[]>`
    select count(*)::int as count from pg_stat_activity
    where datname = current_database() and application_name = 'postgres.js'`;
  return row?.count ?? 0;
}

/**
 * Attend que le nombre de sessions revienne à `expected` (le serveur retire une session un peu après
 * la fermeture du client) et rend le dernier compte : `expected` si les connexions sont rendues, plus
 * sinon, au bout de `timeoutMs`.
 */
export async function settledClientConnections(
  observer: Sql,
  expected: number,
  timeoutMs = 3_000,
): Promise<number> {
  const deadline = Date.now() + timeoutMs;
  let count = await openClientConnections(observer);
  while (count !== expected && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    count = await openClientConnections(observer);
  }
  return count;
}
