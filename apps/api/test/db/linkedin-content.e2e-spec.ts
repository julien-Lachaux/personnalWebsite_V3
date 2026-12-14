import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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

/** BF-25 : contenu des seeds aligné sur la planche v8 (lot 119). */
describe('contenu aligné sur la planche v8 (BF-25)', () => {
  let sql: Sql;
  let workDirectory: string;

  const run = (directory: string) =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory,
      migrationsDirectory,
      log: () => undefined,
    });

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  beforeEach(async () => {
    await resetTestDatabase();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-linkedin-'));
    return async () => {
      await rm(workDirectory, { recursive: true, force: true });
    };
  });

  it('seede le titre, les accroches et les trois paragraphes d’introduction par langue', async () => {
    const rows = await sql<{ locale: string; title: string; taglines: string[]; intro: string }[]>`
      select locale, title, taglines, intro from profile_translations order by locale`;

    expect(rows.map(({ locale, title, taglines }) => ({ locale, title, taglines }))).toEqual([
      {
        locale: 'en',
        title: 'AI Engineer',
        taglines: ['Agentic systems specialist', 'Public-interest tech'],
      },
      {
        locale: 'fr',
        title: 'Ingénieur en IA',
        taglines: ['Spécialité systèmes agentiques', 'Numérique d’intérêt général'],
      },
    ]);
    expect(rows.map((row) => row.intro.split('\n\n'))).toEqual([
      expect.arrayContaining([expect.stringMatching(/^In 2026 at Nopillo/)]),
      expect.arrayContaining([expect.stringMatching(/^En 2026 chez Nopillo/)]),
    ]);
    expect(rows.map((row) => row.intro.split('\n\n').length)).toEqual([3, 3]);
  });

  it('seede la rangée de stack du profil, dans l’ordre de la planche', async () => {
    const rows = await sql<{ slug: string }[]>`
      select slug from skills where main_stack_order is not null order by main_stack_order`;

    expect(rows.map((row) => row.slug)).toEqual([
      'typescript',
      'nestjs',
      'vuejs',
      'nodejs',
      'postgresql',
      'kafka',
      'kubernetes',
      'mastra',
      'docker',
      'rust',
    ]);
  });

  it('ne précise que Rust, dans les deux langues', async () => {
    const rows = await sql<{ slug: string; locale: string; main_stack_note: string }[]>`
      select s.slug, t.locale, t.main_stack_note from skills_translations t
      join skills s on s.id = t.skill_id
      where t.main_stack_note is not null order by s.slug, t.locale`;

    expect(rows).toEqual([
      { slug: 'rust', locale: 'en', main_stack_note: 'deepening my skills' },
      { slug: 'rust', locale: 'fr', main_stack_note: 'en cours d’approfondissement' },
    ]);
  });

  it.each([
    [
      'contentsquare',
      [
        'typescript',
        'nestjs',
        'vuejs',
        'postgresql',
        'kafka',
        'redis',
        'clickhouse',
        'kubernetes',
        'docker',
      ],
    ],
    [
      'wynd-integration',
      [
        'php',
        'symfony',
        'typescript',
        'react',
        'streamsets',
        'rabbitmq',
        'mysql',
        'magento',
        'kubernetes',
        'docker',
      ],
    ],
    [
      'wynd-etl',
      ['streamsets', 'kafka', 'rabbitmq', 'mysql', 'typescript', 'react', 'kubernetes', 'docker'],
    ],
  ])('affiche la stack de la planche pour %s', async (experience, expected) => {
    const rows = await sql<{ slug: string }[]>`
      select s.slug from experience_skills es
      join experiences e on e.id = es.experience_id join skills s on s.id = es.skill_id
      where e.slug = ${experience} and es.shown_in_stack order by es.sort_order`;

    expect(rows.map((row) => row.slug)).toEqual(expected);
  });

  it('traduit chaque recommandation en anglais, paragraphe par paragraphe, origine fr', async () => {
    const rows = await sql<{ original_locale: string; fr: number; en: number }[]>`
      select r.original_locale,
        cardinality(fr.paragraphs)::int as fr, cardinality(en.paragraphs)::int as en
      from recommendations r
      join recommendations_translations fr on fr.recommendation_id = r.id and fr.locale = 'fr'
      join recommendations_translations en on en.recommendation_id = r.id and en.locale = 'en'
      order by r.sort_order`;

    expect(rows).toEqual([
      { original_locale: 'fr', fr: 6, en: 6 },
      { original_locale: 'fr', fr: 4, en: 4 },
      { original_locale: 'fr', fr: 1, en: 1 },
    ]);
  });

  it('remet à l’état des seeds la précision de stack et la langue d’origine', async () => {
    await sql`update recommendations set original_locale = 'en'`;
    await sql`update skills_translations set main_stack_note = 'ajout' where main_stack_note is null`;

    await run(seedsDirectory);

    const [locales] = await sql<{ count: number }[]>`
      select count(*)::int as count from recommendations where original_locale <> 'fr'`;
    const [notes] = await sql<{ count: number }[]>`
      select count(*)::int as count from skills_translations where main_stack_note is not null`;
    expect(locales?.count).toBe(0);
    expect(notes?.count).toBe(2);
  });

  it('retire la précision de stack quand le seed ne la porte plus', async () => {
    const directory = join(workDirectory, 'seeds');
    await cp(seedsDirectory, directory, { recursive: true });
    const path = join(directory, '0003_skills.sql');
    const content = await readFile(path, 'utf8');
    const without = content
      .replace("'en cours d’approfondissement'", 'null')
      .replace("'deepening my skills'", 'null');
    expect(without).not.toBe(content);
    await writeFile(path, without);

    await run(directory);

    const rows = await sql`select 1 from skills_translations where main_stack_note is not null`;
    expect(rows).toHaveLength(0);
  });
});
