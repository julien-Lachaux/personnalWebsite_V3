import { cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  migrationsDirectory,
  openTestSql,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';
import { FRENCH_TYPOGRAPHY_FAULT } from '../support/typography.js';

const NEW_COLUMNS = [
  'title_badge',
  'taglines',
  'intro',
  'mission',
  'current_activity',
  'seeking_format',
  'seeking_location',
  'seeking_availability',
  'cv_path',
] as const;

const TEXT_COLUMNS = NEW_COLUMNS.filter((column) => column !== 'taglines');

/**
 * BF-1 (brief back-001) : colonnes du profil pour le design v6, sur profile_translations. État final :
 * neuf colonnes `not null`, non vides, `taglines` d'au moins une accroche sans élément vide ni nul ;
 * headline, bio et availability supprimées.
 */
describe('profil restructuré (BF-1)', () => {
  let sql: Sql;
  let workDirectory: string;

  const run = (directory: string) =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory,
      migrationsDirectory,
      log: () => undefined,
    });

  async function seedsPlus(statement: string): Promise<string> {
    const directory = join(workDirectory, 'seeds');
    await rm(directory, { recursive: true, force: true });
    await cp(seedsDirectory, directory, { recursive: true });
    await writeFile(join(directory, '0099_en_lacunaire.sql'), statement);
    return directory;
  }

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  beforeEach(async () => {
    await resetTestDatabase();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-front-profile-'));
    return async () => {
      await rm(workDirectory, { recursive: true, force: true });
    };
  });

  it('porte les neuf colonnes, de type text (taglines : text[]), toutes not null, sans les anciennes', async () => {
    const rows = await sql<{ column_name: string; type: string; is_nullable: string }[]>`
      select c.column_name, c.is_nullable, format_type(a.atttypid, a.atttypmod) as type
      from information_schema.columns c
      join pg_attribute a on a.attrelid = 'profile_translations'::regclass and a.attname = c.column_name
      where c.table_schema = 'public' and c.table_name = 'profile_translations'`;
    const types = new Map(rows.map((row) => [row.column_name, row.type]));

    const nullable = new Map(rows.map((row) => [row.column_name, row.is_nullable]));

    for (const column of NEW_COLUMNS) {
      expect(types.get(column)).toBe(column === 'taglines' ? 'text[]' : 'text');
      expect(nullable.get(column), column).toBe('NO');
    }
    for (const column of ['headline', 'bio', 'availability']) {
      expect(types.has(column), column).toBe(false);
    }
  });

  it('seede les neuf colonnes, non vides, dans les deux langues', async () => {
    const rows = await sql<Record<string, string | string[] | null>[]>`
      select locale, title, title_badge, taglines, intro, mission, current_activity,
        seeking_format, seeking_location, seeking_availability, cv_path
      from profile_translations order by locale`;

    expect(rows.map((row) => row['locale'])).toEqual(['en', 'fr']);
    for (const row of rows) {
      for (const column of NEW_COLUMNS) {
        const value = row[column];
        expect({
          locale: row['locale'],
          column,
          empty: value == null || value.length === 0,
        }).toEqual({ locale: row['locale'], column, empty: false });
      }
      expect(row['taglines']).toHaveLength(rows[0]?.['taglines']?.length ?? 0);
    }
  });

  it('seede un titre traduit et, pour chaque langue, le chemin d’un CV versionné', async () => {
    const rows = await sql<{ locale: string; title: string; cv_path: string }[]>`
      select locale, title, cv_path from profile_translations order by locale`;
    const files = (await readdir(join(seedsDirectory, '../../apps/web/public/cv'))).sort();

    expect(rows.map((row) => row.locale)).toEqual(['en', 'fr']);
    expect(rows.map((row) => row.cv_path)).toEqual(files.map((file) => `/cv/${file}`));
    for (const row of rows) {
      expect(row.cv_path.toLowerCase()).toContain(`-${row.locale}.`);
      expect(row.title).not.toBe('');
    }
    expect(rows[0]?.title).not.toBe(rows[1]?.title);
  });

  it('seede un texte français traduit, à la typographie française (accroches, recherche)', async () => {
    const [en, fr] = await sql<
      { taglines: string[]; seeking_format: string; seeking_availability: string }[]
    >`
      select taglines, seeking_format, seeking_availability
      from profile_translations order by locale`;

    expect(fr?.taglines).not.toEqual(en?.taglines);
    for (const tagline of fr?.taglines ?? []) {
      expect(tagline).not.toBe('');
      expect(tagline).not.toMatch(FRENCH_TYPOGRAPHY_FAULT);
    }
    for (const key of ['seeking_format', 'seeking_availability'] as const) {
      expect(fr?.[key], key).not.toBe(en?.[key]);
      expect(fr?.[key], key).not.toMatch(FRENCH_TYPOGRAPHY_FAULT);
    }
  });

  it.each(NEW_COLUMNS)('refuse une valeur nulle pour %s', async (column) => {
    await expect(
      sql.unsafe(`update profile_translations set ${column} = null where locale = 'en'`),
    ).rejects.toThrow(new RegExp(`null value in column "${column}"`));
  });

  it.each(TEXT_COLUMNS)('refuse une valeur vide pour %s (check)', async (column) => {
    await expect(
      sql.unsafe(`update profile_translations set ${column} = '' where locale = 'en'`),
    ).rejects.toThrow(new RegExp(`profile_translations_${column}_check`));
  });

  it.each([
    ['un tableau vide', `'{}'::text[]`],
    ['une accroche vide', `array['Accroche', '']`],
    ['une accroche nulle', `array['Accroche', null]`],
  ])('refuse taglines avec %s', async (_label, value) => {
    await expect(
      sql.unsafe(`update profile_translations set taglines = ${value} where locale = 'en'`),
    ).rejects.toThrow(/profile_translations_taglines_check/);
  });

  it('accepte une seule accroche', async () => {
    await sql`update profile_translations set taglines = array['Une'] where locale = 'en'`;

    const [row] = await sql<{ taglines: string[] }[]>`
      select taglines from profile_translations where locale = 'en'`;
    expect(row?.taglines).toEqual(['Une']);
  });

  it('un seed dont le fichier vide une colonne est refusé par la base', async () => {
    const directory = await seedsPlus(
      `update profile_translations set seeking_location = '' where locale = 'en';`,
    );

    await expect(run(directory)).rejects.toThrow(/profile_translations_seeking_location_check/);
  });
});
