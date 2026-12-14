import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  migrationsDirectory,
  openTestSql,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';

/** BF-28 (lot 120) : seed 0008, les six projets de la planche v8. */
describe('seed des projets (BF-28)', () => {
  let sql: Sql;

  const seed = () =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory: seedsDirectory,
      migrationsDirectory,
      log: () => undefined,
    });

  const projects = () => sql<Record<string, unknown>[]>`
    select slug, url, repo_url, image_desktop_path, image_mobile_path, year, status::text as status,
      to_char(started_on, 'YYYY-MM-DD') as started_on, to_char(ended_on, 'YYYY-MM-DD') as ended_on,
      ai_share::text as ai_share, stack_labels, sort_order, published, deleted_at
    from projects order by sort_order`;

  const translations = () => sql<Record<string, unknown>[]>`
    select p.slug, t.locale::text as locale, t.title, t.description, t.image_alt, t.short, t.how,
      t.note, t.points
    from projects_translations t join projects p on p.id = t.project_id
    order by p.sort_order, t.locale`;

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it('pose les six projets dans l’ordre de la planche, avec leur période et leur part d’IA', async () => {
    const rows = await projects();

    expect(
      rows.map((row) => [
        row['slug'],
        row['status'],
        row['started_on'],
        row['ended_on'],
        row['year'],
        row['ai_share'],
        row['sort_order'],
      ]),
    ).toEqual([
      ['rustrello', 'in_progress', '2026-12-01', null, 2026, 'hand', 1],
      ['spillway', 'in_progress', '2026-12-01', null, 2026, 'agents', 2],
      ['jarvis', 'in_progress', '2026-11-01', null, 2026, 'agents', 3],
      ['site-v3', 'done', '2026-11-01', '2026-12-01', 2026, 'agents', 4],
      ['site-v2', 'done', '2017-05-01', '2017-06-01', 2017, null, 5],
      ['site-v1', 'done', '2017-01-01', '2017-01-01', 2017, null, 6],
    ]);
    expect(rows.map((row) => row['url'])).toEqual([null, null, null, null, null, null]);
    expect(rows.map((row) => row['repo_url'])).toEqual([
      null,
      'https://github.com/julien-Lachaux/Spillway',
      null,
      'https://github.com/julien-Lachaux/personnalWebsite_V3',
      null,
      null,
    ]);
    expect(rows[0]?.['stack_labels']).toEqual(['Rust']);
    expect(rows[5]?.['stack_labels']).toEqual(['HTML', 'CSS', 'JavaScript']);
  });

  it('pose une traduction fr et en par projet, les champs absents à null ou en liste vide', async () => {
    const rows = await translations();

    expect(
      rows.map((row) => [
        row['slug'],
        row['locale'],
        row['short'] !== null,
        row['how'] !== null,
        row['note'] !== null,
        (row['points'] as string[]).length,
      ]),
    ).toEqual([
      ['rustrello', 'en', true, true, true, 0],
      ['rustrello', 'fr', true, true, true, 0],
      ['spillway', 'en', true, true, false, 5],
      ['spillway', 'fr', true, true, false, 5],
      ['jarvis', 'en', true, true, false, 6],
      ['jarvis', 'fr', true, true, false, 6],
      ['site-v3', 'en', false, true, false, 0],
      ['site-v3', 'fr', false, true, false, 0],
      ['site-v2', 'en', false, false, false, 0],
      ['site-v2', 'fr', false, false, false, 0],
      ['site-v1', 'en', false, false, false, 0],
      ['site-v1', 'fr', false, false, false, 0],
    ]);
    expect(rows[1]).toMatchObject({
      title: 'Rustrello',
      short: 'Tableau Kanban de gestion de projet, écrit à la main en Rust.',
      note: 'Le code sera rendu public ultérieurement.',
    });
    expect(rows[6]).toMatchObject({ title: 'Personal website V3' });
  });

  it('converge : deux rejeux laissent le même contenu et annulent une dérive', async () => {
    const before = { projects: await projects(), translations: await translations() };

    await seed();
    await sql`update projects set ai_share = 'agents', sort_order = 99 where slug = 'site-v1'`;
    await sql`
      update projects_translations set note = 'dérive', points = array['dérive']
      where project_id = (select id from projects where slug = 'site-v1')`;
    await seed();

    expect({ projects: await projects(), translations: await translations() }).toEqual(before);
  });
});
