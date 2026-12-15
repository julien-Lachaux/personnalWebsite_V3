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
import { validate } from '../support/validate.js';

const PART_KEYS = ['example', 'guardrails', 'level', 'method', 'product', 'team', 'tools'];

/** Colonnes v7 `not null` et non vides (check `<> ''`). */
const NON_EMPTY_COLUMNS = [
  'tile_hook_lead',
  'tile_hook_emphasis',
  'tile_text',
  'tile_button',
  'page_title_lead',
  'page_title_emphasis',
  'page_intro',
  'page_closing_question',
] as const;

/** Colonnes v7 `not null` où le vide est permis (fin d'accroche, fin de titre). */
const TAIL_COLUMNS = ['tile_hook_tail', 'page_title_tail'] as const;

const ALL_COLUMNS = [...NON_EMPTY_COLUMNS, ...TAIL_COLUMNS, 'tile_tags', 'page_parts'] as const;

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

interface V7Row {
  locale: string;
  tile_tags: string[];
  tile_hook_lead: string;
  tile_hook_emphasis: string;
  tile_hook_tail: string;
  tile_text: string;
  tile_button: string;
  page_title_lead: string;
  page_title_emphasis: string;
  page_title_tail: string;
  page_intro: string;
  page_closing_question: string;
  page_parts: Record<string, Json>;
}

/** Forme d'une valeur JSON : clés et longueurs de tableaux, types des feuilles (textes exclus). */
function shape(value: Json): Json {
  if (Array.isArray(value)) return value.map(shape);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  }
  return typeof value;
}

/** Toutes les chaînes d'une valeur JSON, avec leur chemin. */
function strings(value: Json, path = ''): [string, string][] {
  if (Array.isArray(value))
    return value.flatMap((inner, index) => strings(inner, `${path}[${index}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, inner]) => strings(inner, `${path}.${key}`));
  }
  return typeof value === 'string' ? [[path, value]] : [];
}

/** Lit un chemin simple (`a.b[0].c`) dans une valeur JSON. */
function at(value: Json, path: string): Json {
  return path
    .split(/\.|\[|\]/)
    .filter((key) => key !== '')
    .reduce<Json>((current, key) => (current as Record<string, Json>)[key] ?? null, value);
}

/**
 * BF-20 (brief back-007) : section « IA » du handoff v7 sur ai_overview_translations (migration 0020,
 * seed 0007). Les anciennes colonnes et ai_overview_skills restent (BF-23) ; l'API ne sert pas encore
 * les nouvelles colonnes (BF-21). La validation de `page_parts` par le schéma Zod vient avec BF-21.
 */
describe('section IA v7 (BF-20)', () => {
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

  const rows = () => sql<V7Row[]>`
    select locale, tile_tags, tile_hook_lead, tile_hook_emphasis, tile_hook_tail, tile_text, tile_button,
      page_title_lead, page_title_emphasis, page_title_tail, page_intro, page_closing_question, page_parts
    from ai_overview_translations order by locale`;

  async function row(locale: 'fr' | 'en'): Promise<V7Row> {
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

  describe('migration 0020 : colonnes et contraintes', () => {
    it('ajoute les colonnes, toutes not null, aux types attendus, en gardant les anciennes', async () => {
      const columns = await sql<{ column_name: string; type: string; is_nullable: string }[]>`
        select c.column_name, c.is_nullable, format_type(a.atttypid, a.atttypmod) as type
        from information_schema.columns c
        join pg_attribute a
          on a.attrelid = 'ai_overview_translations'::regclass and a.attname = c.column_name
        where c.table_schema = 'public' and c.table_name = 'ai_overview_translations'`;
      const byName = new Map(columns.map((column) => [column.column_name, column]));

      for (const column of ALL_COLUMNS) {
        const expected =
          column === 'tile_tags' ? 'text[]' : column === 'page_parts' ? 'jsonb' : 'text';
        expect(byName.get(column), column).toMatchObject({ type: expected, is_nullable: 'NO' });
      }
      for (const old of [
        'title',
        'in_product_label',
        'in_product_items',
        'daily_label',
        'daily_text',
      ]) {
        expect(byName.has(old), old).toBe(true);
      }
      const [skills] = await sql<{ name: string | null }[]>`
        select to_regclass('public.ai_overview_skills')::text as name`;
      expect(skills?.name).toBe('ai_overview_skills');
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

    it.each([
      ['un tableau', `'[]'`],
      ['une chaîne', `'"texte"'`],
      ['un nombre', `'1'`],
      ['un JSON null', `'null'`],
      ['un objet vide', `'{}'`],
      ...PART_KEYS.map((missing): [string, string] => [
        `un objet sans « ${missing} »`,
        `'${JSON.stringify(Object.fromEntries(PART_KEYS.filter((key) => key !== missing).map((key) => [key, {}])))}'`,
      ]),
    ])('refuse page_parts avec %s', async (_label, value) => {
      await expect(
        sql.unsafe(
          `update ai_overview_translations set page_parts = ${value}::jsonb where locale = 'en'`,
        ),
      ).rejects.toThrow(/ai_overview_translations_page_parts_check/);
    });

    it('accepte un objet portant les sept parties', async () => {
      const parts = Object.fromEntries(PART_KEYS.map((key) => [key, {}]));

      await sql`update ai_overview_translations set page_parts = ${sql.json(parts)} where locale = 'en'`;

      expect(Object.keys((await row('en')).page_parts).sort()).toEqual(PART_KEYS);
    });

    it('s’applique à une base déjà seedée : vide les traductions, garde la section et ses étiquettes', async () => {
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
      await sql`insert into skill_groups (slug) values ('groupe')`;
      await sql`
        insert into skills (slug, group_id, level, icon) select 'mastra', id, 3, 'mastra' from skill_groups`;
      await sql`insert into ai_overview_skills (ai_overview_id, skill_id) select 1, id from skills`;

      // Jusqu'à 0020 seulement : les migrations ajoutées depuis ne relèvent pas de ce test.
      for (const entry of await readdir(migrationsDirectory)) {
        if (entry.endsWith('.sql') && entry.startsWith('0020')) {
          await cp(join(migrationsDirectory, entry), join(directory, entry));
        }
      }
      const result = await runMigrations({ databaseUrl: testDatabaseUrl(), directory, log });

      expect(result.applied).toEqual(['0020_ai_overview_v7']);
      expect(await sql`select 1 from ai_overview_translations`).toHaveLength(0);
      expect(await sql`select id from ai_overview`).toEqual([{ id: 1 }]);
      expect(await sql`select 1 from ai_overview_skills`).toHaveLength(1);
    });
  });

  describe('seed 0007', () => {
    it('seede les deux langues, chaque colonne v7 remplie', async () => {
      const seeded = await rows();

      expect(seeded.map((found) => found.locale)).toEqual(['en', 'fr']);
      for (const found of seeded) {
        for (const column of NON_EMPTY_COLUMNS) {
          expect(found[column], `${found.locale}.${column}`).not.toBe('');
        }
        expect(found.tile_tags).toHaveLength(2);
      }
    });

    it('reprend mot pour mot les planches en français (tuile, titre, chapeau, appel final)', async () => {
      const fr = await row('fr');

      expect({ ...fr, page_parts: undefined }).toEqual({
        locale: 'fr',
        tile_tags: ['méthode · outils', 'orchestration multi-agents'],
        tile_hook_lead: 'J’intègre l’IA dans les produits, ',
        tile_hook_emphasis: 'et je code avec une équipe d’agents.',
        tile_hook_tail: '',
        tile_text:
          'Ma méthode, mes garde-fous et un exemple concret : ce site, construit avec une équipe d’agents.',
        tile_button: 'Explorer ma méthode IA',
        page_title_lead: 'L’IA, ',
        page_title_emphasis: 'dans le produit',
        page_title_tail: ' et au quotidien',
        page_intro:
          'J’intègre l’IA dans des produits, et je développe au quotidien avec une équipe d’agents IA : je cadre, je délègue, je vérifie. L’IA accélère ; je décide, et je reste responsable de ce qui part en production.',
        page_closing_question: 'Un projet où l’IA peut aider, sans perdre la main ?',
        page_parts: undefined,
      });
    });

    it('reprend les textes français des parties (extraits, espaces insécables compris)', async () => {
      const parts = (await row('fr')).page_parts;

      expect(at(parts, 'method.title')).toBe('Cinq étapes, et je garde la main');
      expect(at(parts, 'method.steps[0]')).toEqual({
        title: 'Cadrer',
        text: 'Le besoin, le public, les contraintes. Chaque décision est numérotée et datée.',
      });
      expect(at(parts, 'team.checks.conclusion')).toEqual({
        lead: 'Puis la fusion. La mise en production attend ',
        emphasis: 'mon accord',
        tail: '.',
      });
      expect(at(parts, 'example.figures[3]')).toEqual({
        value: '100 %',
        text: 'de couverture de tests exigée, sur l’API comme sur l’interface',
      });
      expect(at(parts, 'example.figures[0].text')).toBe(
        'jours, du premier commit au 30 nov. 2026 ; version 3.0.0 publiée le 8e jour',
      );
      expect(at(parts, 'example.source')).toEqual({
        note: 'relevé du 30 nov. 2026 sur le dépôt public',
        linkLabel: 'voir le dépôt sur GitHub',
        url: 'https://github.com/julien-Lachaux/personnalWebsite_V3',
      });
      expect(at(parts, 'level.currentLevel')).toBe(4);
      expect(at(parts, 'product.note')).toBe(
        'De janvier à mai 2026. Dans la stack : TypeScript et Mastra, un outil pour construire des agents.',
      );
    });

    it.each(['fr', 'en'] as const)(
      'page_parts (%s) porte exactement les sept parties',
      async (locale) => {
        expect(Object.keys((await row(locale)).page_parts).sort()).toEqual(PART_KEYS);
      },
    );

    it.each(['fr', 'en'] as const)(
      'page_parts (%s) compte les éléments des planches dans chaque liste',
      async (locale) => {
        const parts = (await row(locale)).page_parts;
        const length = (path: string) => (at(parts, path) as Json[]).length;
        const lengths = (path: string, inner: string) =>
          (at(parts, path) as Json[]).map((_, index) => length(`${path}[${index}].${inner}`));

        expect({
          steps: length('method.steps'),
          families: lengths('team.agents.families', 'roles'),
          checks: length('team.checks.items'),
          principles: length('team.principles'),
          guardrails: length('guardrails.items'),
          tools: lengths('tools.groups', 'tools'),
          figures: length('example.figures'),
          highlights: length('example.highlights'),
          levels: length('level.levels'),
          nextSteps: length('level.nextSteps'),
          product: length('product.items'),
        }).toEqual({
          steps: 5,
          families: [2, 5, 2, 4, 2],
          checks: 3,
          principles: 4,
          guardrails: 6,
          tools: [1, 4, 3, 2, 3, 2],
          figures: 4,
          highlights: 2,
          levels: 5,
          nextSteps: 3,
          product: 3,
        });
      },
    );

    it('donne à la traduction anglaise exactement la structure du français', async () => {
      const fr = await row('fr');
      const en = await row('en');

      expect(shape(en.page_parts)).toEqual(shape(fr.page_parts));
      expect(en.tile_tags).toHaveLength(fr.tile_tags.length);
      expect(en.tile_hook_tail).toBe(fr.tile_hook_tail);
    });

    it('garde en anglais les chiffres, le niveau, l’URL et les dates du français', async () => {
      const fr = (await row('fr')).page_parts;
      const en = (await row('en')).page_parts;
      const digits = (value: Json) => (typeof value === 'string' ? value : '').replace(/\D/g, '');

      expect(
        [0, 1, 2, 3].map((index) => digits(at(en, `example.figures[${index}].value`))),
      ).toEqual(['13', '941', '43', '100']);
      for (let index = 0; index < 4; index += 1) {
        expect(digits(at(en, `example.figures[${index}].value`))).toBe(
          digits(at(fr, `example.figures[${index}].value`)),
        );
      }
      expect(at(en, 'example.source.url')).toBe(at(fr, 'example.source.url'));
      expect(at(en, 'level.currentLevel')).toBe(at(fr, 'level.currentLevel'));
      expect(at(en, 'example.figures[0].text')).toContain('Nov 30, 2026');
      expect(at(en, 'example.source.note')).toContain('Nov 30, 2026');
    });

    it.each(['fr', 'en'] as const)(
      'page_parts (%s) : texte brut non vide partout (tail excepté), niveau marqué dans l’échelle',
      async (locale) => {
        const parts = (await row(locale)).page_parts;

        for (const [path, text] of strings(parts)) {
          if (!path.endsWith('.tail')) expect(text, path).not.toBe('');
          expect(text, path).not.toMatch(/<[a-z/]|\*\*|\[À COMPLÉTER/i);
        }
        const levels = (at(parts, 'level.levels') as Json[]).length;
        expect(levels).toBeGreaterThanOrEqual(2);
        expect(at(parts, 'level.currentLevel')).toBeGreaterThanOrEqual(1);
        expect(at(parts, 'level.currentLevel')).toBeLessThanOrEqual(levels);
        expect(at(parts, 'example.source.url')).toMatch(/^https:\/\//);
      },
    );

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

    it('remet le contenu du seed sur une page modifiée à la main', async () => {
      const parts = Object.fromEntries(PART_KEYS.map((key) => [key, {}]));
      await sql`
        update ai_overview_translations
        set page_parts = ${sql.json(parts)}, tile_button = 'Manuel' where locale = 'fr'`;

      await seed();

      const fr = await row('fr');
      expect(fr.tile_button).toBe('Explorer ma méthode IA');
      expect(at(fr.page_parts, 'method.steps[0].title')).toBe('Cadrer');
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

    it('sert les anciens champs de la ligne en quand elle existe', async () => {
      const en = await overview('en');

      expect(en.title).toBe('AI, in the product and day to day');
      expect(en.dailyLabel).toBe('day to day');
    });

    it('sans ligne en, sert la ligne fr entière pour ?lang=en', async () => {
      await sql`delete from ai_overview_translations where locale = 'en'`;

      const { skills: enSkills, ...en } = await overview('en');
      const { skills: frSkills, ...fr } = await overview('fr');

      expect(en).toStrictEqual(fr);
      expect(en.title).toBe('L’IA, dans le produit et au quotidien');
      // Les compétences gardent leur propre ligne de traduction.
      expect(enSkills.map((skill) => skill.slug)).toEqual(frSkills.map((skill) => skill.slug));
    });
  });
});
