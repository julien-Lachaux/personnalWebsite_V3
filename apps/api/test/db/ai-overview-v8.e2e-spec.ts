import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  aiOverviewPageV8EnExample,
  aiOverviewPageV8FrExample,
  AiOverviewPageV8Schema,
} from '@siteperso/contracts';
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
  page_v8: Record<string, Json>;
}

/** Toutes les chaînes d'une valeur JSON. */
function strings(value: Json): string[] {
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(strings);
  return typeof value === 'string' ? [value] : [];
}

/** BF-31 (lot 121) : page IA v8 sur ai_overview_translations (migration 0023, seed 0007). */
describe('page IA v8 (BF-31)', () => {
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
    select locale, tile_text, page_v8 from ai_overview_translations order by locale`;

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

  describe('migration 0023 : colonne et contraintes', () => {
    it('ajoute page_v8 en jsonb not null', async () => {
      const columns = await sql`
        select data_type, is_nullable from information_schema.columns
        where table_schema = 'public' and table_name = 'ai_overview_translations'
          and column_name = 'page_v8'`;

      expect(columns).toEqual([{ data_type: 'jsonb', is_nullable: 'NO' }]);
    });

    it('refuse une valeur nulle', async () => {
      await expect(
        sql`update ai_overview_translations set page_v8 = null where locale = 'en'`,
      ).rejects.toThrow(/null value in column "page_v8"/);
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
    ])('refuse page_v8 avec %s', async (_label, value) => {
      await expect(
        sql.unsafe(
          `update ai_overview_translations set page_v8 = ${value}::jsonb where locale = 'en'`,
        ),
      ).rejects.toThrow(/ai_overview_translations_page_v8_check/);
    });

    it('accepte un objet portant les neuf clés', async () => {
      const page = Object.fromEntries(PAGE_KEYS.map((key) => [key, {}]));

      await sql`update ai_overview_translations set page_v8 = ${sql.json(page)} where locale = 'en'`;

      expect(Object.keys((await row('en')).page_v8).sort()).toEqual(PAGE_KEYS);
    });

    it('s’applique à une base déjà seedée : vide les traductions, garde la section', async () => {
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
      await sql`
        insert into ai_overview_translations
          (ai_overview_id, locale, title, in_product_label, in_product_items, daily_label, daily_text,
           tile_tags, tile_hook_lead, tile_hook_emphasis, tile_hook_tail, tile_text, tile_button,
           page_title_lead, page_title_emphasis, page_title_tail, page_intro, page_closing_question,
           page_parts)
        values (1, 'fr', 'T', 'P', array['A'], 'Q', 'X', array['T'], 'L', 'E', '', 'T', 'B', 'L', 'E',
          '', 'I', 'Q',
          '{"method":{},"team":{},"guardrails":{},"tools":{},"example":{},"level":{},"product":{}}')`;

      const result = await runMigrations({
        databaseUrl: testDatabaseUrl(),
        directory: migrationsDirectory,
        log,
      });

      expect(result.applied).toContain('0023_ai_overview_page_v8');
      expect(await sql`select 1 from ai_overview_translations`).toHaveLength(0);
      expect(await sql`select id from ai_overview`).toEqual([{ id: 1 }]);
    });
  });

  describe('seed 0007', () => {
    it.each(['fr', 'en'] as const)(
      'page_v8 (%s) respecte le contrat, niveau 4 sur 5 marqué',
      async (locale) => {
        const page = AiOverviewPageV8Schema.parse((await row(locale)).page_v8);

        expect(page.level.levels).toHaveLength(5);
        expect(page.level.currentLevel).toBe(4);
        expect(page.method.steps).toHaveLength(4);
        expect(page.loops.improvement.items).toHaveLength(4);
        expect(page.examples.items).toHaveLength(3);
        expect(page.product.items).toHaveLength(3);
      },
    );

    it.each([
      ['fr', 'Ma méthode, mes deux boucles et ce que je construis avec une équipe d’agents.'],
      ['en', 'My method, my two loops and what I build with a team of agents.'],
    ] as const)('porte la nouvelle accroche de la tuile (%s)', async (locale, text) => {
      expect((await row(locale)).tile_text).toBe(text);
    });

    it('met en français une espace insécable devant la ponctuation double et dans les guillemets', async () => {
      const texts = strings((await row('fr')).page_v8);

      for (const text of texts) expect(text).not.toMatch(/ [:;?!%»]|« /);
      expect(texts).toContain('Un projet où l’IA peut aider, sans perdre la main ?');
      expect(texts.join(' ')).toContain('« quel modèle pour quel type de tâche »');
    });

    it.each([
      ['fr', aiOverviewPageV8FrExample],
      ['en', aiOverviewPageV8EnExample],
    ] as const)(
      'reprend mot pour mot la fixture du contrat (%s), aux insécables près',
      async (locale, fixture) => {
        const spaced = (value: unknown): unknown =>
          JSON.parse(JSON.stringify(value).replaceAll(' ', ' '));

        expect(spaced((await row(locale)).page_v8)).toStrictEqual(spaced(fixture));
      },
    );

    it('n’ajoute aucune espace insécable en anglais', async () => {
      expect(strings((await row('en')).page_v8).join(' ')).not.toContain(' ');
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
      await sql`update ai_overview_translations set page_v8 = ${sql.json(page)}`;

      await seed();

      expect(await rows()).toEqual(before);
    });
  });
});
