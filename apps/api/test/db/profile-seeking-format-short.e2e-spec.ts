import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { runMigrations } from '../../src/infrastructure/db/migrations-runner.js';
import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  migrationsDirectory,
  openTestSql,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';

/**
 * BF-18 (brief back-007) : ligne courte de la tuile Statut, `profile_translations.seeking_format_short`
 * (migration 0019), et textes du profil alignés sur les planches v7 (seed 0001).
 */
describe('profil : ligne courte du Statut (BF-18)', () => {
  let sql: Sql;
  let workDirectory: string;

  const log = () => undefined;

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-profile-short-'));
    return async () => {
      await rm(workDirectory, { recursive: true, force: true });
    };
  });

  /** Copie des migrations du dépôt antérieures à `version` (exclue). */
  async function migrationsBefore(version: string): Promise<string> {
    const directory = join(workDirectory, 'migrations');
    for (const entry of await readdir(migrationsDirectory)) {
      if (entry.endsWith('.sql') && entry < version) {
        await cp(join(migrationsDirectory, entry), join(directory, entry));
      }
    }
    return directory;
  }

  describe('migration 0019', () => {
    it('ajoute une colonne text not null', async () => {
      const [column] = await sql<{ type: string; is_nullable: string }[]>`
        select format_type(a.atttypid, a.atttypmod) as type, c.is_nullable
        from information_schema.columns c
        join pg_attribute a
          on a.attrelid = 'profile_translations'::regclass and a.attname = c.column_name
        where c.table_schema = 'public' and c.table_name = 'profile_translations'
          and c.column_name = 'seeking_format_short'`;

      expect(column).toEqual({ type: 'text', is_nullable: 'NO' });
    });

    it('refuse une valeur nulle', async () => {
      await expect(
        sql`update profile_translations set seeking_format_short = null where locale = 'en'`,
      ).rejects.toThrow(/null value in column "seeking_format_short"/);
    });

    it('refuse une valeur vide (check)', async () => {
      await expect(
        sql`update profile_translations set seeking_format_short = '' where locale = 'en'`,
      ).rejects.toThrow(/profile_translations_seeking_format_short_check/);
    });

    it('accepte un texte non vide', async () => {
      await sql`update profile_translations set seeking_format_short = 'Court' where locale = 'en'`;

      const [row] = await sql<{ seeking_format_short: string }[]>`
        select seeking_format_short from profile_translations where locale = 'en'`;
      expect(row?.seeking_format_short).toBe('Court');
    });

    it('remplit les lignes existantes depuis seeking_format avant de passer not null', async () => {
      await sql`drop schema public cascade`;
      await sql`create schema public`;
      await runMigrations({
        databaseUrl: testDatabaseUrl(),
        directory: await migrationsBefore('0019'),
        log,
      });
      await sql`
        insert into profile (id, first_name, last_name, picture_path, location)
        values (1, 'Prénom', 'Nom', '/images/p.jpg', 'Ville')`;
      await sql`
        insert into profile_translations
          (profile_id, locale, title, picture_alt, title_badge, taglines, intro, mission,
           current_activity, seeking_format, seeking_location, seeking_availability, cv_path)
        values
          (1, 'fr', 't', 'p', 'b', array['a'], 'i', 'm', 'c', 'Format long fr', 'l', 'd', '/cv/f.pdf'),
          (1, 'en', 't', 'p', 'b', array['a'], 'i', 'm', 'c', 'Long format en', 'l', 'd', '/cv/e.pdf')`;

      const result = await runMigrations({
        databaseUrl: testDatabaseUrl(),
        directory: migrationsDirectory,
        log,
      });

      expect(result.applied).toContain('0019_profile_seeking_format_short');
      const rows = await sql<{ locale: string; seeking_format_short: string }[]>`
        select locale, seeking_format_short from profile_translations order by locale`;
      expect(rows).toEqual([
        { locale: 'en', seeking_format_short: 'Long format en' },
        { locale: 'fr', seeking_format_short: 'Format long fr' },
      ]);
    });
  });

  describe('seed 0001', () => {
    it('reprend mot pour mot les planches en français', async () => {
      const [row] = await sql<
        { seeking_format_short: string; seeking_availability: string; current_activity: string }[]
      >`
        select seeking_format_short, seeking_availability, current_activity
        from profile_translations where locale = 'fr'`;

      expect(row).toEqual({
        seeking_format_short: 'Temps partiel ou freelance court',
        seeking_availability: 'immédiatement',
        current_activity:
          'Bénévole 2 jours par semaine : je développe un outil d’aide au parcours de soins en milieu psychiatrique.',
      });
    });

    it('fournit la traduction anglaise à relire', async () => {
      const [row] = await sql<
        { seeking_format_short: string; seeking_availability: string; current_activity: string }[]
      >`
        select seeking_format_short, seeking_availability, current_activity
        from profile_translations where locale = 'en'`;

      expect(row).toEqual({
        seeking_format_short: 'Part-time or short freelance',
        seeking_availability: 'immediately',
        current_activity:
          'Volunteering two days a week: I am developing a tool that supports care pathways in psychiatric settings.',
      });
    });

    it('garde seeking_format entier, distinct de la ligne courte', async () => {
      const rows = await sql<{ locale: string; long: string; short: string }[]>`
        select locale, seeking_format as long, seeking_format_short as short
        from profile_translations order by locale`;

      expect(rows).toEqual([
        {
          locale: 'en',
          long: 'Part-time (3 days a week) or short freelance assignments',
          short: 'Part-time or short freelance',
        },
        {
          locale: 'fr',
          long: 'Temps partiel (3 jours par semaine) ou missions freelance courtes',
          short: 'Temps partiel ou freelance court',
        },
      ]);
    });

    it('rejoué deux fois, laisse les traductions du profil identiques', async () => {
      const snapshot = () => sql`
        select locale, to_jsonb(t) - 'profile_id' as row
        from profile_translations t order by locale`;
      const before = await snapshot();

      await runSeeds({
        databaseUrl: testDatabaseUrl(),
        directory: seedsDirectory,
        migrationsDirectory,
        log,
      });
      const once = await snapshot();
      await runSeeds({
        databaseUrl: testDatabaseUrl(),
        directory: seedsDirectory,
        migrationsDirectory,
        log,
      });
      const twice = await snapshot();

      expect(once).toEqual(before);
      expect(twice).toEqual(before);
    });

    it('remet le texte du seed sur une ligne courte modifiée à la main', async () => {
      await sql`update profile_translations set seeking_format_short = 'Manuel' where locale = 'fr'`;

      await runSeeds({
        databaseUrl: testDatabaseUrl(),
        directory: seedsDirectory,
        migrationsDirectory,
        log,
      });

      const [row] = await sql<{ seeking_format_short: string }[]>`
        select seeking_format_short from profile_translations where locale = 'fr'`;
      expect(row?.seeking_format_short).toBe('Temps partiel ou freelance court');
    });
  });
});
