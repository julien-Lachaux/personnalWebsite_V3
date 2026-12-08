import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  listDeletedEntities,
  purgeDeletedEntities,
} from '../../src/infrastructure/db/deleted-entities.js';
import { runMigrations } from '../../src/infrastructure/db/migrations-runner.js';
import { provisionApiRole } from '../../src/infrastructure/db/provision-api-role.js';
import { resetDatabase } from '../../src/infrastructure/db/reset-database.js';
import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  openClientConnections,
  openConnectionObserver,
  settledClientConnections,
} from '../support/connections.js';
import {
  migrationsDirectory,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';

/**
 * Les commandes `db:*` (src/cli) sont des processus Node courts : une connexion PostgreSQL laissée
 * ouverte les empêcherait de rendre la main. Chaque fonction qu'elles appellent ferme donc sa
 * connexion avant de rendre son résultat, en succès comme en échec.
 */
describe('commandes db:* : connexion rendue en fin de commande', () => {
  let observer: Sql;
  let baseline: number;
  const log = () => undefined;
  const databaseUrl = () => testDatabaseUrl();
  /** Rôle propre à la base de ce processus : les rôles sont communs à toute l'instance. */
  const role = `qa_conn_${new URL(testDatabaseUrl()).pathname.slice(1)}`;

  beforeAll(async () => {
    await resetTestDatabase();
    observer = openConnectionObserver();
    baseline = await openClientConnections(observer);
  });

  afterAll(async () => {
    await observer.unsafe(`drop owned by ${role}`).catch(() => undefined);
    await observer.unsafe(`drop role if exists ${role}`);
    await observer.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it('db:deleted:list', async () => {
    await listDeletedEntities({ databaseUrl: databaseUrl(), log });

    expect(await settledClientConnections(observer, baseline)).toBe(baseline);
  });

  it('db:deleted:purge', async () => {
    await purgeDeletedEntities({
      databaseUrl: databaseUrl(),
      log,
      olderThanDays: 0,
      confirm: true,
    });

    expect(await settledClientConnections(observer, baseline)).toBe(baseline);
  });

  it('db:migrate', async () => {
    await runMigrations({ databaseUrl: databaseUrl(), directory: migrationsDirectory, log });

    expect(await settledClientConnections(observer, baseline)).toBe(baseline);
  });

  it('db:seed', async () => {
    await runSeeds({
      databaseUrl: databaseUrl(),
      directory: seedsDirectory,
      migrationsDirectory,
      log,
    });

    expect(await settledClientConnections(observer, baseline)).toBe(baseline);
  });

  it('provision du rôle de lecture de l’API', async () => {
    await provisionApiRole({ databaseUrl: databaseUrl(), roleName: role, password: 'essai', log });

    expect(await settledClientConnections(observer, baseline)).toBe(baseline);
  });

  it('db:reset', async () => {
    await resetDatabase({
      databaseUrl: databaseUrl(),
      migrationsDirectory,
      seedsDirectory,
      log,
    });

    expect(await settledClientConnections(observer, baseline)).toBe(baseline);
  });
});
