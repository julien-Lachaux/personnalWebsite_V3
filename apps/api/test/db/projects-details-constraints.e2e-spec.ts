import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from '../support/database.js';

/** BF-28 (lot 120) : contraintes de la migration 0022 sur projects et projects_translations. */
describe('détail des projets : contraintes SQL (BF-28)', () => {
  let sql: Sql;

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    await sql`
      insert into projects (slug, status, started_on) values ('qa-detail', 'in_progress', '2026-11-01')`;
    await sql`
      insert into projects_translations (project_id, locale, title, description)
      select id, 'fr', 't', 'd' from projects where slug = 'qa-detail'`;
  });

  const setProject = (assignment: string) =>
    sql.unsafe(`update projects set ${assignment} where slug = 'qa-detail'`);
  const setTranslation = (assignment: string) =>
    sql.unsafe(`update projects_translations set ${assignment}
      where project_id = (select id from projects where slug = 'qa-detail')`);

  it('donne des listes vides et des champs facultatifs nuls par défaut', async () => {
    const [row] = await sql`
      select p.ended_on, p.ai_share, p.stack_labels, t.short, t.how, t.note, t.points
      from projects p join projects_translations t on t.project_id = p.id
      where p.slug = 'qa-detail'`;

    expect(row).toEqual({
      ended_on: null,
      ai_share: null,
      stack_labels: [],
      short: null,
      how: null,
      note: null,
      points: [],
    });
  });

  it('exige status', async () => {
    await expect(
      sql`insert into projects (slug, started_on) values ('qa-sans-statut', '2026-11-01')`,
    ).rejects.toThrow(/null value in column "status"/);
  });

  it('exige started_on', async () => {
    await expect(
      sql`insert into projects (slug, status) values ('qa-sans-debut', 'done')`,
    ).rejects.toThrow(/null value in column "started_on"/);
  });

  it.each([
    [`status = 'paused'`, /invalid input value for enum project_status/],
    [`ai_share = 'both'`, /invalid input value for enum project_ai_share/],
    [`started_on = '2026-11-02'`, /projects_started_on_check/],
    [`ended_on = '2026-12-31'`, /projects_ended_on_check/],
    [`ended_on = '2026-10-01'`, /projects_period_check/],
    [`stack_labels = array['Rust', '']`, /projects_stack_labels_check/],
    [`stack_labels = array['Rust', null]`, /projects_stack_labels_check/],
    [`stack_labels = null`, /null value in column "stack_labels"/],
  ])('refuse %s sur projects', async (assignment, error) => {
    await expect(setProject(assignment)).rejects.toThrow(error);
  });

  it.each([
    `status = 'done', ended_on = '2026-11-01', ai_share = 'agents'`,
    `ai_share = 'hand', stack_labels = array['Rust']`,
  ])('accepte %s', async (assignment) => {
    await expect(setProject(assignment)).resolves.toMatchObject({ count: 1 });
  });

  it.each([
    [`short = ''`, /projects_translations_short_check/],
    [`how = ''`, /projects_translations_how_check/],
    [`note = ''`, /projects_translations_note_check/],
    [`points = array['a', '']`, /projects_translations_points_check/],
    [`points = array['a', null]`, /projects_translations_points_check/],
    [`points = null`, /null value in column "points"/],
  ])('refuse %s sur projects_translations', async (assignment, error) => {
    await expect(setTranslation(assignment)).rejects.toThrow(error);
  });
});
