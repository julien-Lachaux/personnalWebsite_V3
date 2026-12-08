import { appendFile, cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import postgres from 'postgres';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runMigrations } from '../../src/infrastructure/db/migrations-runner.js';
import { migrationsDirectory, resetTestDatabase, testDatabaseUrl } from '../support/database.js';

/** Clé du verrou consultatif de `runMigrations` (src/infrastructure/db/migrations-runner.ts). */
const MIGRATIONS_LOCK_KEY = 7_251_001;

/**
 * Compte rendu exact de `db:migrate` (docs/01) : une ligne par fichier, le message complet d'un
 * checksum divergent, aucune notice PostgreSQL recrachée sur la sortie standard, et deux exécutions
 * concurrentes sérialisées par le verrou consultatif.
 */
describe('db:migrate : journal, message de checksum, sortie et verrou', () => {
  let workDirectory: string;
  let lines: string[];
  let migrationNames: string[];

  const run = (directory = migrationsDirectory) =>
    runMigrations({
      databaseUrl: testDatabaseUrl(),
      directory,
      log: (line) => {
        lines.push(line);
      },
    });

  /** Copie des migrations du dépôt, dans un dossier temporaire. */
  async function migrationsCopy(): Promise<string> {
    const directory = join(workDirectory, 'migrations');
    await cp(migrationsDirectory, directory, { recursive: true });
    return directory;
  }

  beforeEach(async () => {
    await resetTestDatabase();
    lines = [];
    migrationNames = (await readdir(migrationsDirectory))
      .filter((entry) => entry.endsWith('.sql'))
      .sort()
      .map((entry) => entry.slice(0, -'.sql'.length));
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-migrations-report-'));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(workDirectory, { recursive: true, force: true });
    await resetTestDatabase();
  });

  it('journalise chaque migration déjà appliquée', async () => {
    await run();

    expect(lines).toEqual(migrationNames.map((name) => `${name} : déjà appliquée`));
  });

  it('journalise la migration appliquée après celles qui l’étaient déjà', async () => {
    const directory = await migrationsCopy();
    await writeFile(join(directory, '9999_qa_table.sql'), 'create table qa_table (id int);');

    await run(directory);

    expect(lines).toEqual([
      ...migrationNames.map((name) => `${name} : déjà appliquée`),
      '9999_qa_table : appliquée',
    ]);
  });

  it('refuse une migration modifiée après son application, message complet', async () => {
    const directory = await migrationsCopy();
    const last = migrationNames.at(-1) ?? '';
    await appendFile(join(directory, `${last}.sql`), '\n-- modifiée\n');

    await expect(run(directory)).rejects.toThrow(
      new Error(
        `Erreur de checksum : ${last}.sql a été modifié après son application. ` +
          'Une migration appliquée ne se modifie jamais : ajouter une nouvelle migration.',
      ),
    );
  });

  it('n’écrit aucune notice PostgreSQL sur la sortie standard', async () => {
    // `create table if not exists schema_migrations` sur une base migrée émet une notice.
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await run();

    expect(output).not.toHaveBeenCalled();
  });

  it('attend le verrou consultatif tenu par une autre exécution', async () => {
    const holder = postgres(testDatabaseUrl(), { max: 1, onnotice: () => undefined });
    try {
      await holder`select pg_advisory_lock(${MIGRATIONS_LOCK_KEY})`;
      let settled = false;
      const running = run().finally(() => {
        settled = true;
      });

      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(settled).toBe(false);
      expect(lines).toEqual([]);

      await holder`select pg_advisory_unlock(${MIGRATIONS_LOCK_KEY})`;
      await running;
      expect(lines).toEqual(migrationNames.map((name) => `${name} : déjà appliquée`));
    } finally {
      await holder.end({ timeout: 5 });
    }
  });
});
