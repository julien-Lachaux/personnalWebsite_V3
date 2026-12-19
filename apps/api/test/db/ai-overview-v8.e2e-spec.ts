import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { AiOverviewPageSchema } from '@siteperso/contracts';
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

const PAGE_KEYS = [
  'closingQuestion',
  'examples',
  'intro',
  'level',
  'loops',
  'method',
  'product',
  'team',
  'title',
];

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

interface Row {
  locale: string;
  tile_text: string;
  page: Record<string, Json>;
}

/** Toutes les chaînes d'une valeur JSON. */
function strings(value: Json): string[] {
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(strings);
  return typeof value === 'string' ? [value] : [];
}

/** Forme d'une valeur JSON : mêmes clés, longueurs et nombres, textes remplacés par leur type. */
function shape(value: Json): Json {
  if (Array.isArray(value)) return value.map(shape);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shape(entry)]));
  }
  if (typeof value !== 'string') return value;
  return value === '' ? 'vide' : 'texte';
}

const otherLocale = { fr: 'en', en: 'fr' } as const;

/**
 * BF-31 (lot 121) puis BF-35 (lot 125) : page IA v8 sur ai_overview_translations, ajoutée par la
 * migration 0023, seule page et colonne `page` depuis la migration 0024 ; seed 0007.
 */
describe('page IA v8 (BF-31, BF-35)', () => {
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

  const rows = () => sql<Row[]>`
    select locale, tile_text, page from ai_overview_translations order by locale`;

  async function row(locale: 'fr' | 'en'): Promise<Row> {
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
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-ai-v8-'));
    return async () => {
      await rm(workDirectory, { recursive: true, force: true });
    };
  });

  describe('colonne page et contraintes', () => {
    it('porte page en jsonb not null', async () => {
      const columns = await sql`
        select data_type, is_nullable from information_schema.columns
        where table_schema = 'public' and table_name = 'ai_overview_translations'
          and column_name = 'page'`;

      expect(columns).toEqual([{ data_type: 'jsonb', is_nullable: 'NO' }]);
    });

    it('refuse une valeur nulle', async () => {
      await expect(
        sql`update ai_overview_translations set page = null where locale = 'en'`,
      ).rejects.toThrow(/null value in column "page"/);
    });

    it.each([
      ['un tableau', `'[]'`],
      ['une chaîne', `'"texte"'`],
      ['un nombre', `'1'`],
      ['un JSON null', `'null'`],
      ['un objet vide', `'{}'`],
      ...PAGE_KEYS.map((missing): [string, string] => [
        `un objet sans « ${missing} »`,
        `'${JSON.stringify(Object.fromEntries(PAGE_KEYS.filter((key) => key !== missing).map((key) => [key, {}])))}'`,
      ]),
    ])('refuse page avec %s', async (_label, value) => {
      await expect(
        sql.unsafe(
          `update ai_overview_translations set page = ${value}::jsonb where locale = 'en'`,
        ),
      ).rejects.toThrow(/ai_overview_translations_page_check/);
    });

    it('accepte un objet portant les neuf clés', async () => {
      const page = Object.fromEntries(PAGE_KEYS.map((key) => [key, {}]));

      await sql`update ai_overview_translations set page = ${sql.json(page)} where locale = 'en'`;

      expect(Object.keys((await row('en')).page).sort()).toEqual(PAGE_KEYS);
    });

    it('0023 s’applique à une base déjà seedée : vide les traductions, garde la section', async () => {
      const directory = join(workDirectory, 'migrations');
      for (const entry of await readdir(migrationsDirectory)) {
        if (entry.endsWith('.sql') && entry < '0023') {
          await cp(join(migrationsDirectory, entry), join(directory, entry));
        }
      }
      await sql`drop schema public cascade`;
      await sql`create schema public`;
      await runMigrations({ databaseUrl: testDatabaseUrl(), directory, log });
      await sql`insert into ai_overview (id) values (1)`;
      // Insertion positionnelle, dans l'ordre des colonnes du schéma historique (0015 puis 0020).
      await sql`
        insert into ai_overview_translations
        values (1, 'fr', 'T', 'P', array['A'], 'Q', 'X', array['T'], 'L', 'E', '', 'T', 'B', 'L', 'E',
          '', 'I', 'Q',
          '{"method":{},"team":{},"guardrails":{},"tools":{},"example":{},"level":{},"product":{}}')`;

      const result = await runMigrations({
        databaseUrl: testDatabaseUrl(),
        directory: migrationsDirectory,
        log,
      });

      expect(result.applied.filter((name) => name.startsWith('0023_'))).toHaveLength(1);
      expect(await sql`select 1 from ai_overview_translations`).toHaveLength(0);
      expect(await sql`select id from ai_overview`).toEqual([{ id: 1 }]);
    });
  });

  describe('migration 0024 : une seule page', () => {
    it('ne laisse que la clé, la tuile et la page, sans table de liaison aux compétences', async () => {
      const columns = await sql<{ column_name: string }[]>`
        select column_name from information_schema.columns
        where table_schema = 'public' and table_name = 'ai_overview_translations'
        order by ordinal_position`;
      const tables = await sql<{ table_name: string }[]>`
        select table_name from information_schema.tables
        where table_schema = 'public' and table_name like 'ai\_overview%'
        order by table_name`;

      expect(columns.map((column) => column.column_name)).toEqual([
        'ai_overview_id',
        'locale',
        'tile_tags',
        'tile_hook_lead',
        'tile_hook_emphasis',
        'tile_hook_tail',
        'tile_text',
        'tile_button',
        'page',
      ]);
      expect(tables.map((table) => table.table_name)).toEqual([
        'ai_overview',
        'ai_overview_translations',
      ]);
    });

    it('ne laisse aucune contrainte ni aucun index au nom des colonnes supprimées ou renommées', async () => {
      const constraints = await sql<{ conname: string }[]>`
        select conname from pg_constraint
        where conrelid = 'ai_overview_translations'::regclass and contype = 'c'
        order by conname`;
      const indexes = await sql<{ indexname: string }[]>`
        select indexname from pg_indexes
        where schemaname = 'public' and tablename like 'ai\_overview%'
        order by indexname`;

      expect(constraints.map((constraint) => constraint.conname)).toEqual([
        'ai_overview_translations_page_check',
        'ai_overview_translations_tile_button_check',
        'ai_overview_translations_tile_hook_emphasis_check',
        'ai_overview_translations_tile_hook_lead_check',
        'ai_overview_translations_tile_tags_check',
        'ai_overview_translations_tile_text_check',
      ]);
      expect(indexes.map((index) => index.indexname)).toEqual([
        'ai_overview_pkey',
        'ai_overview_translations_pkey',
      ]);
    });

    it('s’applique à une base déjà seedée en gardant la tuile et la page de la ligne', async () => {
      const directory = join(workDirectory, 'migrations');
      for (const entry of await readdir(migrationsDirectory)) {
        if (entry.endsWith('.sql') && entry < '0024') {
          await cp(join(migrationsDirectory, entry), join(directory, entry));
        }
      }
      await sql`drop schema public cascade`;
      await sql`create schema public`;
      await runMigrations({ databaseUrl: testDatabaseUrl(), directory, log });
      const page = Object.fromEntries(PAGE_KEYS.map((key) => [key, key]));
      await sql`insert into ai_overview (id) values (1)`;
      // Insertion positionnelle, dans l'ordre des colonnes du schéma historique (0015, 0020, 0023).
      await sql`
        insert into ai_overview_translations
        values (1, 'fr', 'T', 'P', array['A'], 'Q', 'X', array['T'], 'L', 'E', '', 'Texte', 'B', 'L', 'E',
          '', 'I', 'Q',
          '{"method":{},"team":{},"guardrails":{},"tools":{},"example":{},"level":{},"product":{}}',
          ${sql.json(page)})`;

      const result = await runMigrations({
        databaseUrl: testDatabaseUrl(),
        directory: migrationsDirectory,
        log,
      });

      expect(result.applied).toContain('0024_ai_overview_single_page');
      expect(await rows()).toEqual([{ locale: 'fr', tile_text: 'Texte', page }]);
    });
  });

  describe('seed 0007', () => {
    it.each(['fr', 'en'] as const)(
      'page (%s) respecte le contrat, niveau marqué et listes alignées entre les langues',
      async (locale) => {
        const page = AiOverviewPageSchema.parse((await row(locale)).page);
        const other = AiOverviewPageSchema.parse((await row(otherLocale[locale])).page);

        expect(page.level.levels).toHaveLength(other.level.levels.length);
        expect(page.level.currentLevel).toBe(other.level.currentLevel);
        expect(page.level.currentLevel).toBeGreaterThanOrEqual(1);
        expect(page.level.currentLevel).toBeLessThanOrEqual(page.level.levels.length);
        expect(page.method.steps).toHaveLength(other.method.steps.length);
        expect(page.loops.improvement.items).toHaveLength(other.loops.improvement.items.length);
        expect(page.examples.items).toHaveLength(other.examples.items.length);
        expect(page.product.items).toHaveLength(other.product.items.length);
      },
    );

    it.each(['fr', 'en'] as const)('porte une accroche de tuile propre (%s)', async (locale) => {
      const text = (await row(locale)).tile_text;

      expect(text.trim()).not.toBe('');
      expect(text).not.toBe((await row(otherLocale[locale])).tile_text);
    });

    it('met en français une espace insécable devant la ponctuation double et dans les guillemets', async () => {
      const texts = strings((await row('fr')).page);

      for (const text of texts) expect(text).not.toMatch(/ [:;?!%»]|« /);
      for (const text of texts) expect(text).not.toMatch(/[^\xa0][;?!%»]|«(?!\xa0)/);
      expect(texts.join(' ')).toContain('\xa0');
    });

    it.each(['fr', 'en'] as const)(
      'porte une page complète et propre à sa langue (%s)',
      async (locale) => {
        const page = (await row(locale)).page;
        const other = (await row(otherLocale[locale])).page;

        expect(shape(page)).toStrictEqual(shape(other));
        // Un texte volontairement vide l'est dans les deux langues (forme) ; jamais d'espaces seuls.
        for (const text of strings(page)) expect(text).not.toMatch(/^\s+$/);
        expect(strings(page)).not.toStrictEqual(strings(other));
      },
    );

    it('n’ajoute aucune espace insécable en anglais', async () => {
      expect(strings((await row('en')).page).join(' ')).not.toContain('\xa0');
    });

    it('rejoué deux fois, laisse la page identique', async () => {
      const before = await rows();

      await seed();
      const once = await rows();
      await seed();

      expect(once).toEqual(before);
      expect(await rows()).toEqual(before);
    });

    it('remet le contenu du seed sur une page modifiée à la main', async () => {
      const before = await rows();
      const page = Object.fromEntries(PAGE_KEYS.map((key) => [key, {}]));
      await sql`update ai_overview_translations set page = ${sql.json(page)}`;

      await seed();

      expect(await rows()).toEqual(before);
    });
  });
});
