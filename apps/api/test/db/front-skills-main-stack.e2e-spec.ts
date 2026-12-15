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

/** BF-3 (brief back-001) : skills.main_stack_order, la stack principale du site. */
describe('stack principale des compétences (BF-3)', () => {
  let sql: Sql;

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  const groupId = async () =>
    (await sql<{ id: number }[]>`select id from skill_groups order by id limit 1`)[0]?.id;

  const run = () =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory: seedsDirectory,
      migrationsDirectory,
      log: () => undefined,
    });

  /** Compétences de la stack principale, dans l'ordre de leur rang. */
  const ranked = () => sql<{ slug: string; main_stack_order: number; published: boolean }[]>`
    select slug, main_stack_order, published and deleted_at is null as published from skills
    where main_stack_order is not null order by main_stack_order`;

  async function lastRanked() {
    const last = (await ranked()).at(-1);
    if (last === undefined) throw new Error('aucune compétence dans la stack principale');
    return last;
  }

  it('seede une stack principale de compétences publiées, aux rangs 1 à n sans trou', async () => {
    const rows = await ranked();

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((row) => row.main_stack_order)).toEqual(rows.map((_, index) => index + 1));
    expect(rows.every((row) => row.published)).toBe(true);
  });

  it('laisse null le rang de toutes les autres compétences, et l’y ramène au seed suivant', async () => {
    const seeded = await ranked();
    const [added] = await sql<{ slug: string }[]>`
      update skills set main_stack_order = ${(await lastRanked()).main_stack_order + 1}
      where id = (select min(id) from skills where main_stack_order is null)
      returning slug`;
    expect(added).toBeDefined();

    await run();

    expect(await ranked()).toEqual(seeded);
  });

  it('refuse deux compétences au même rang (index unique partiel)', async () => {
    const id = await groupId();

    await expect(sql`
      insert into skills (slug, group_id, level, icon, main_stack_order)
      values ('t-doublon', ${id ?? 0}, 3, 'x', 1)`).rejects.toThrow(/skills_main_stack_order_idx/);
  });

  it('accepte plusieurs compétences sans rang (null n’est pas unique)', async () => {
    const id = await groupId();

    await sql`
      insert into skills (slug, group_id, level, icon, main_stack_order)
      values ('t-sans-rang-1', ${id ?? 0}, 3, 'x', null), ('t-sans-rang-2', ${id ?? 0}, 3, 'x', null)`;

    const [row] = await sql<{ count: number }[]>`
      select count(*)::int as count from skills where slug like 't-sans-rang-%'`;
    expect(row?.count).toBe(2);
  });

  it('refuse un rang nul ou négatif (check), accepte un rang libre', async () => {
    const id = await groupId();

    for (const rank of [0, -1]) {
      await expect(sql`
        insert into skills (slug, group_id, level, icon, main_stack_order)
        values ('t-rang', ${id ?? 0}, 3, 'x', ${rank})`).rejects.toThrow(
        /skills_main_stack_order_check/,
      );
    }
    const free = (await lastRanked()).main_stack_order + 1;
    await sql`
      insert into skills (slug, group_id, level, icon, main_stack_order)
      values ('t-rang-libre', ${id ?? 0}, 3, 'x', ${free})`;
    const [row] = await sql<{ main_stack_order: number }[]>`
      select main_stack_order from skills where slug = 't-rang-libre'`;
    expect(row?.main_stack_order).toBe(free);
  });

  it('libère un rang quand sa compétence repasse à null', async () => {
    const id = await groupId();
    const last = await lastRanked();
    await sql`update skills set main_stack_order = null where slug = ${last.slug}`;

    await sql`
      insert into skills (slug, group_id, level, icon, main_stack_order)
      values ('t-reprise', ${id ?? 0}, 3, 'x', ${last.main_stack_order})`;

    const [row] = await sql<{ main_stack_order: number }[]>`
      select main_stack_order from skills where slug = 't-reprise'`;
    expect(row?.main_stack_order).toBe(last.main_stack_order);
  });

  it('nomme chaque compétence en fr et en en, et rétablit un nom modifié à la main', async () => {
    const names = () => sql<{ slug: string; locale: string; name: string }[]>`
      select s.slug, t.locale, t.name from skills s join skills_translations t on t.skill_id = s.id
      order by s.slug, t.locale`;
    const seeded = await names();
    const skills = await sql<{ slug: string }[]>`select slug from skills order by slug`;

    expect(seeded.map((row) => `${row.slug}:${row.locale}`)).toEqual(
      skills.flatMap(({ slug }) => [`${slug}:en`, `${slug}:fr`]),
    );
    for (const row of seeded) {
      expect(row.name.trim(), row.slug).toBe(row.name);
      expect(row.name, row.slug).not.toBe('');
    }

    await sql`update skills_translations set name = name || ' (manuel)'`;
    await run();

    expect(await names()).toEqual(seeded);
  });
});
