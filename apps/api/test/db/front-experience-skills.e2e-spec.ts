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

/** BF-2 (brief back-001) : experience_skills.shown_in_stack. */
describe('liens expérience ↔ compétence cachés (BF-2)', () => {
  let sql: Sql;

  const run = (directory: string) =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory,
      migrationsDirectory,
      log: () => undefined,
    });

  const links = () => sql<{ link: string; shown_in_stack: boolean }[]>`
    select e.slug || '/' || s.slug as link, es.shown_in_stack from experience_skills es
    join experiences e on e.id = es.experience_id join skills s on s.id = es.skill_id
    order by 1`;

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  it('déclare shown_in_stack booléen, non nul, à true par défaut', async () => {
    const [column] = await sql<
      { is_nullable: string; column_default: string; data_type: string }[]
    >`
      select is_nullable, column_default, data_type from information_schema.columns
      where table_name = 'experience_skills' and column_name = 'shown_in_stack'`;

    expect(column).toEqual({ is_nullable: 'NO', column_default: 'true', data_type: 'boolean' });
  });

  it('refuse un shown_in_stack nul et met true quand la colonne est omise', async () => {
    const [pair] = await sql<{ experience_id: number; skill_id: number }[]>`
      select e.id as experience_id, s.id as skill_id from experiences e cross join skills s
      where not exists (
        select 1 from experience_skills l where l.experience_id = e.id and l.skill_id = s.id)
      order by e.id, s.id limit 1`;
    const { experience_id: experience, skill_id: skill } = pair!;

    await expect(sql`
      insert into experience_skills (experience_id, skill_id, shown_in_stack)
      values (${experience}, ${skill}, null)`).rejects.toThrow(/shown_in_stack/);

    await sql`
      insert into experience_skills (experience_id, skill_id) values (${experience}, ${skill})`;
    const [row] = await sql<{ shown_in_stack: boolean }[]>`
      select shown_in_stack from experience_skills
      where experience_id = ${experience} and skill_id = ${skill}`;
    expect(row?.shown_in_stack).toBe(true);
  });

  it('seede des liens cachés et des liens affichés, au moins un affiché par expérience', async () => {
    const seeded = await links();
    const experiences = (rows: readonly { link: string }[]) => [
      ...new Set(rows.map((row) => row.link.split('/')[0])),
    ];
    const shown = seeded.filter((row) => row.shown_in_stack);

    expect(shown.length).toBeGreaterThan(0);
    expect(seeded.length).toBeGreaterThan(shown.length);
    expect(experiences(shown)).toEqual(experiences(seeded));

    await run(seedsDirectory);
    expect(await links()).toEqual(seeded);
  });

  it('place les liens cachés après les puces de leur expérience', async () => {
    const rows = await sql<{ experience: string; hidden_min: number; shown_max: number }[]>`
      select e.slug as experience,
        min(es.sort_order) filter (where not es.shown_in_stack)::int as hidden_min,
        max(es.sort_order) filter (where es.shown_in_stack)::int as shown_max
      from experience_skills es join experiences e on e.id = es.experience_id
      group by e.slug having bool_or(not es.shown_in_stack)`;

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect({ experience: row.experience, after: row.hidden_min > row.shown_max }).toEqual({
        experience: row.experience,
        after: true,
      });
    }
  });

  it('fait converger shown_in_stack quand un seed change la valeur d’un lien', async () => {
    const seeded = await links();
    const hidden = seeded.find((row) => !row.shown_in_stack);
    expect(hidden).toBeDefined();
    const [experience, skill] = hidden!.link.split('/');
    // La base porte la valeur inverse du seed : le rejouer doit la ramener.
    await sql`
      update experience_skills set shown_in_stack = true
      where experience_id = (select id from experiences where slug = ${experience!})
        and skill_id = (select id from skills where slug = ${skill!})`;
    expect(await links()).not.toEqual(seeded);

    await run(seedsDirectory);

    expect(await links()).toEqual(seeded);
  });
});
