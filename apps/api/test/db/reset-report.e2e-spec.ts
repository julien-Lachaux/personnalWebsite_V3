import { readdir } from 'node:fs/promises';

import { afterAll, describe, expect, it } from 'vitest';

import { resetDatabase } from '../../src/infrastructure/db/reset-database.js';
import {
  migrationsDirectory,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';

/** Noms des fichiers SQL d'un répertoire, triés, sans extension. */
async function sqlNames(directory: string): Promise<string[]> {
  return (await readdir(directory))
    .filter((entry) => entry.endsWith('.sql'))
    .sort()
    .map((entry) => entry.slice(0, -'.sql'.length));
}

/** Journal complet de `db:reset` : schéma recréé, chaque migration appliquée, chaque seed exécuté. */
describe('db:reset : journal', () => {
  afterAll(async () => {
    await resetTestDatabase();
  });

  it('annonce le schéma recréé, puis chaque migration et chaque seed, et rien d’autre', async () => {
    const lines: string[] = [];

    await resetDatabase({
      databaseUrl: testDatabaseUrl(),
      migrationsDirectory,
      seedsDirectory,
      log: (line) => {
        lines.push(line);
      },
    });

    expect(lines).toEqual([
      'schéma public recréé',
      ...(await sqlNames(migrationsDirectory)).map((name) => `${name} : appliquée`),
      ...(await sqlNames(seedsDirectory)).map((name) => `${name} : exécuté`),
    ]);
  });
});
