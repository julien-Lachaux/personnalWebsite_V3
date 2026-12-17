import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AiOverviewSchema } from '@siteperso/contracts';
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
import { startTestApp } from '../support/test-app.js';
import { FRENCH_TYPOGRAPHY_FAULT } from '../support/typography.js';
import { validate } from '../support/validate.js';

/** Colonnes de la tuile `not null` et non vides (check `<> ''`). */
const NON_EMPTY_COLUMNS = [
  'tile_hook_lead',
  'tile_hook_emphasis',
  'tile_text',
  'tile_button',
] as const;

/** Colonnes de la tuile `not null` où le vide est permis (fin d'accroche). */
const TAIL_COLUMNS = ['tile_hook_tail'] as const;

const ALL_COLUMNS = [...NON_EMPTY_COLUMNS, ...TAIL_COLUMNS, 'tile_tags'] as const;

interface TileRow {
  locale: string;
  tile_tags: string[];
  tile_hook_lead: string;
  tile_hook_emphasis: string;
  tile_hook_tail: string;
  tile_text: string;
  tile_button: string;
}

/**
 * BF-20 (brief back-007) : tuile de la section « IA » sur ai_overview_translations (migration 0020,
 * seed 0007). La page v7 a été supprimée par BF-35 (migration 0024) : seule la tuile est testée ici.
 */
describe('section IA, tuile (BF-20, BF-35)', () => {
  let sql: Sql;
  let workDirectory: string;

  const log = () => undefined;
  const seed = () =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory: seedsDirectory,
      migrationsDirectory,
      log,
    });

  const rows = () => sql<TileRow[]>`
    select locale, tile_tags, tile_hook_lead, tile_hook_emphasis, tile_hook_tail, tile_text, tile_button
    from ai_overview_translations order by locale`;

  async function row(locale: 'fr' | 'en'): Promise<TileRow> {
    const found = (await rows()).find((candidate) => candidate.locale === locale);
    if (found === undefined) throw new Error(`Traduction ${locale} absente`);
    return found;
  }

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-ai-v7-'));
    return async () => {
      await rm(workDirectory, { recursive: true, force: true });
    };
  });

  describe('colonnes et contraintes de la tuile', () => {
    it('garde les colonnes de la tuile, toutes not null, aux types attendus', async () => {
      const columns = await sql<{ column_name: string; type: string; is_nullable: string }[]>`
        select c.column_name, c.is_nullable, format_type(a.atttypid, a.atttypmod) as type
        from information_schema.columns c
        join pg_attribute a
          on a.attrelid = 'ai_overview_translations'::regclass and a.attname = c.column_name
        where c.table_schema = 'public' and c.table_name = 'ai_overview_translations'`;
      const byName = new Map(columns.map((column) => [column.column_name, column]));

      for (const column of ALL_COLUMNS) {
        const expected = column === 'tile_tags' ? 'text[]' : 'text';
        expect(byName.get(column), column).toMatchObject({ type: expected, is_nullable: 'NO' });
      }
    });

    it.each(ALL_COLUMNS)('refuse une valeur nulle pour %s', async (column) => {
      await expect(
        sql.unsafe(`update ai_overview_translations set ${column} = null where locale = 'en'`),
      ).rejects.toThrow(new RegExp(`null value in column "${column}"`));
    });

    it.each(NON_EMPTY_COLUMNS)('refuse une valeur vide pour %s (check)', async (column) => {
      await expect(
        sql.unsafe(`update ai_overview_translations set ${column} = '' where locale = 'en'`),
      ).rejects.toThrow(new RegExp(`ai_overview_translations_${column}_check`));
    });

    it.each(TAIL_COLUMNS)('accepte une valeur vide pour %s', async (column) => {
      await sql.unsafe(`update ai_overview_translations set ${column} = '' where locale = 'en'`);

      const [found] = await sql.unsafe<{ value: string }[]>(
        `select ${column} as value from ai_overview_translations where locale = 'en'`,
      );
      expect(found?.value).toBe('');
    });

    it.each([
      ['un tableau vide', `'{}'::text[]`],
      ['une ligne vide', `array['Ligne', '']`],
      ['une ligne nulle', `array['Ligne', null]`],
    ])('refuse tile_tags avec %s', async (_label, value) => {
      await expect(
        sql.unsafe(`update ai_overview_translations set tile_tags = ${value} where locale = 'en'`),
      ).rejects.toThrow(/ai_overview_translations_tile_tags_check/);
    });

    it('accepte une seule ligne d’étiquette', async () => {
      await sql`update ai_overview_translations set tile_tags = array['Une'] where locale = 'en'`;

      expect((await row('en')).tile_tags).toEqual(['Une']);
    });

    it('0020 s’applique à une base déjà seedée : vide les traductions, garde la section', async () => {
      const directory = join(workDirectory, 'migrations');
      for (const entry of await readdir(migrationsDirectory)) {
        if (entry.endsWith('.sql') && entry < '0020') {
          await cp(join(migrationsDirectory, entry), join(directory, entry));
        }
      }
      await sql`drop schema public cascade`;
      await sql`create schema public`;
      await runMigrations({ databaseUrl: testDatabaseUrl(), directory, log });
      await sql`insert into ai_overview (id) values (1)`;
      await sql`
        insert into ai_overview_translations
          (ai_overview_id, locale, title, in_product_label, in_product_items, daily_label, daily_text)
        values
          (1, 'fr', 'T', 'P', array['A'], 'Q', 'X'),
          (1, 'en', 'T', 'P', array['A'], 'Q', 'X')`;

      const result = await runMigrations({
        databaseUrl: testDatabaseUrl(),
        directory: migrationsDirectory,
        log,
      });

      const fromV7 = (await readdir(migrationsDirectory))
        .filter((entry) => entry.endsWith('.sql') && entry >= '0020')
        .sort()
        .map((entry) => entry.replace(/\.sql$/, ''));
      expect(fromV7).toContain('0020_ai_overview_v7');
      expect(result.applied).toEqual(fromV7);
      expect(await sql`select 1 from ai_overview_translations`).toHaveLength(0);
      expect(await sql`select id from ai_overview`).toEqual([{ id: 1 }]);
    });
  });

  describe('seed 0007', () => {
    it('seede les deux langues, chaque colonne de la tuile remplie', async () => {
      const seeded = await rows();

      expect(seeded.map((found) => found.locale)).toEqual(['en', 'fr']);
      for (const found of seeded) {
        for (const column of NON_EMPTY_COLUMNS) {
          expect(found[column], `${found.locale}.${column}`).not.toBe('');
        }
        expect(found.tile_tags.length).toBeGreaterThan(0);
      }
    });

    it('seede une tuile en français, distincte de l’anglais', async () => {
      const fr = await row('fr');
      const en = await row('en');

      for (const column of NON_EMPTY_COLUMNS) {
        expect(fr[column], column).not.toBe(en[column]);
        expect(fr[column], column).not.toMatch(FRENCH_TYPOGRAPHY_FAULT);
      }
      for (const column of TAIL_COLUMNS) {
        expect(fr[column], column).not.toMatch(FRENCH_TYPOGRAPHY_FAULT);
      }
      expect(fr.tile_tags).not.toEqual(en.tile_tags);
      for (const tag of fr.tile_tags) {
        expect(tag).not.toMatch(FRENCH_TYPOGRAPHY_FAULT);
      }
    });

    it('donne à la tuile anglaise la structure de la française', async () => {
      const fr = await row('fr');
      const en = await row('en');

      expect(en.tile_tags).toHaveLength(fr.tile_tags.length);
      expect(en.tile_hook_tail).toBe(fr.tile_hook_tail);
    });

    it('ne contient aucune donnée de contact (e-mail, mailto, téléphone)', async () => {
      const found = await sql`
        select locale from ai_overview_translations t
        where to_jsonb(t)::text ~* '@|mailto:|tel:|(\\+33|\\m0[1-9])([ .]?[0-9]{2}){4}'`;

      expect(found).toHaveLength(0);
    });

    it('rejoué deux fois, laisse les traductions de la section identiques', async () => {
      const snapshot = () => sql`
        select locale, to_jsonb(t) as row from ai_overview_translations t order by locale`;
      const before = await snapshot();

      await seed();
      const once = await snapshot();
      await seed();

      expect(once).toEqual(before);
      expect(await snapshot()).toEqual(before);
    });

    it('remet le contenu du seed sur une tuile modifiée à la main', async () => {
      const seeded = await row('fr');
      await sql`update ai_overview_translations set tile_button = 'Manuel' where locale = 'fr'`;

      await seed();

      expect((await row('fr')).tile_button).toBe(seeded.tile_button);
    });
  });

  describe('repli de langue inchangé', () => {
    let app: NestFastifyApplication;

    beforeAll(async () => {
      await resetTestDatabase();
      app = await startTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    async function overview(lang: 'fr' | 'en') {
      const response = await app.inject({ method: 'GET', url: `/api/v1/ai-overview?lang=${lang}` });
      expect(response.statusCode).toBe(200);
      return validate(AiOverviewSchema, response.json());
    }

    async function stored(locale: 'fr' | 'en') {
      const [found] = await sql<{ tile_text: string; page: unknown }[]>`
        select tile_text, page from ai_overview_translations where locale = ${locale}`;
      if (found === undefined) throw new Error(`Traduction ${locale} absente`);
      return found;
    }

    it('sert la tuile et la page de la ligne en quand elle existe', async () => {
      const en = await overview('en');
      const expected = await stored('en');

      expect(en.tile.text).toBe(expected.tile_text);
      expect(en.page).toStrictEqual(expected.page);
      expect(en.tile.text).not.toBe((await stored('fr')).tile_text);
    });

    it('sans ligne en, sert la ligne fr entière pour ?lang=en', async () => {
      await sql`delete from ai_overview_translations where locale = 'en'`;

      const en = await overview('en');

      expect(en).toStrictEqual(await overview('fr'));
      expect(en.tile.text).toBe((await stored('fr')).tile_text);
      expect(en.page).toStrictEqual((await stored('fr')).page);
    });
  });
});
