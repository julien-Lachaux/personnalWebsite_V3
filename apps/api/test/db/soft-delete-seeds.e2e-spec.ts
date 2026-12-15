import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type Sql } from 'postgres';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  migrationsDirectory,
  openTestSql,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';
import { seedsCopy } from '../support/seeds.js';

/**
 * Convergence par soft delete (DEC-4, docs/01) : une entité écrite par les seeds qui disparaît des
 * fichiers est marquée `deleted_at = now()` (à la place de l'ancien avertissement « conservée »),
 * remise à `null` si elle réapparaît ; ses traductions et liaisons restent en base.
 */
describe('seeds et soft delete', () => {
  let sql: Sql;
  let workDirectory: string;

  const run = (directory: string, log: (line: string) => void = () => undefined) =>
    runSeeds({ databaseUrl: testDatabaseUrl(), directory, migrationsDirectory, log });

  /** La formation `qa-formation`, traduite en fr et en, écrite par les seeds. */
  const QA_EDUCATION = `
insert into education (slug, institution, year_start, sort_order, published)
values ('qa-formation', 'École QA', 2015, 1000, true)
on conflict (slug) do update set institution = excluded.institution;
insert into education_translations (education_id, locale, title, description)
select e.id, l.locale, 'Titre ' || l.locale, 'Description ' || l.locale
from education e cross join (values ('fr'), ('en')) as l(locale) where e.slug = 'qa-formation'
on conflict (education_id, locale) do update set title = excluded.title;`;

  /** Les seeds avec la formation du test ; les seeds du dépôt sont ceux « sans » elle. */
  const withFormation = () => seedsCopy(join(workDirectory, 'seeds'), { add: QA_EDUCATION });

  const formation = async () =>
    (
      await sql<{ deleted_at: Date | null; translations: number }[]>`
        select e.deleted_at,
          (select count(*)::int from education_translations t where t.education_id = e.id) as translations
        from education e where e.slug = 'qa-formation'`
    )[0];

  beforeEach(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-soft-delete-'));
    await run(await withFormation());
  });

  afterEach(async () => {
    await sql.end({ timeout: 5 });
    await rm(workDirectory, { recursive: true, force: true });
  });

  it('marque deleted_at sur une entité retirée des fichiers, sans la supprimer ni toucher à ses traductions', async () => {
    const lines: string[] = [];

    await run(seedsDirectory, (line) => lines.push(line));

    const row = await formation();
    expect(row?.deleted_at).toBeInstanceOf(Date);
    expect(row?.translations).toBe(2);
    const log = lines.join('\n');
    expect(log).toContain('education : 1 entité(s) absente(s) des seeds marquée(s) supprimée(s)');
    expect(log).toContain('qa-formation');
    expect(log).not.toContain('ATTENTION');
  });

  it('ne touche pas aux entités encore présentes dans les fichiers', async () => {
    const others = () => sql<{ slug: string; deleted_at: Date | null }[]>`
      select slug, deleted_at from education where slug <> 'qa-formation' order by slug`;
    const before = await others();

    await run(seedsDirectory);

    expect(before.length).toBeGreaterThan(0);
    expect((await others()).map((row) => row.deleted_at)).toEqual(before.map(() => null));
  });

  it('un second passage ne change ni la date ni le journal : l’entité est déjà marquée', async () => {
    await run(seedsDirectory);
    const first = (await formation())?.deleted_at;
    const lines: string[] = [];

    await run(seedsDirectory, (line) => lines.push(line));

    expect(first).toBeInstanceOf(Date);
    expect((await formation())?.deleted_at).toEqual(first);
    expect(lines.join('\n')).not.toContain('marquée(s) supprimée(s)');
  });

  it('démarque l’entité quand elle réapparaît dans les fichiers, et la remet en service', async () => {
    await run(seedsDirectory);
    expect((await formation())?.deleted_at).not.toBeNull();
    const lines: string[] = [];

    await run(await withFormation(), (line) => lines.push(line));

    expect((await formation())?.deleted_at).toBeNull();
    expect(lines.join('\n')).toContain(
      'education : 1 entité(s) réapparue(s) dans les seeds, remise(s) en service',
    );
  });

  it('démarque aussi une entité seedée marquée à la main', async () => {
    const [certification] = await sql<{ slug: string }[]>`
      update certifications set deleted_at = now()
      where id = (select min(id) from certifications where deleted_at is null)
      returning slug`;

    await run(seedsDirectory);

    const rows = await sql`
      select 1 from certifications
      where slug = ${certification?.slug ?? ''} and deleted_at is null`;
    expect(rows).toHaveLength(1);
  });

  it('marque une entité ajoutée à la main et absente des seeds (table écrite par les seeds)', async () => {
    await sql`insert into certifications (slug, issuer, year) values ('qa-retiree', 'Organisme', 2020)`;
    await sql`
      insert into certifications_translations (certification_id, locale, name)
      select id, 'fr', 'Retirée' from certifications where slug = 'qa-retiree'`;

    const lines: string[] = [];
    await run(seedsDirectory, (line) => lines.push(line));

    const rows = await sql<{ deleted_at: Date | null; published: boolean }[]>`
      select deleted_at, published from certifications where slug = 'qa-retiree'`;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.deleted_at).toBeInstanceOf(Date);
    expect(rows[0]?.published).toBe(true);
    expect(lines.join('\n')).toContain('qa-retiree');
  });

  it('ne touche pas aux tables que les seeds ne mentionnent pas (projets sans seed)', async () => {
    await sql`delete from projects`;
    await sql`
      insert into projects (slug, status, started_on)
      values ('qa-projet-main', 'done', '2026-01-01')`;
    await sql`
      insert into projects_translations (project_id, locale, title, description)
      select id, 'fr', 'Projet', 'Description' from projects where slug = 'qa-projet-main'`;

    await run(await seedsCopy(join(workDirectory, 'seeds'), { withoutTable: 'projects' }));

    const rows = await sql`select 1 from projects where deleted_at is null`;
    expect(rows).toHaveLength(1);
  });

  it('ne contrôle plus les traductions d’une entité marquée (fr manquante, en lacunaire)', async () => {
    await sql`
      insert into experiences (slug, kind, company, date_start, deleted_at)
      values ('qa-sans-fr', 'freelance', 'Société', '2020-01-01', now())`;
    await sql`
      insert into experiences_translations (experience_id, locale, job_title, summary)
      select id, 'en', 'Job', 'Summary' from experiences where slug = 'qa-sans-fr'`;

    await expect(run(seedsDirectory)).resolves.toBeDefined();
  });
});
