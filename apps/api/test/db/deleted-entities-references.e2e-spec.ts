import { type Sql } from 'postgres';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { purgeDeletedEntities } from '../../src/infrastructure/db/deleted-entities.js';
import { openTestSql, resetTestDatabase, testDatabaseUrl } from '../support/database.js';
import { QA_GROUP, qaEducation, qaSkill } from '../support/seeds.js';

/**
 * RCB-2, volet purge : un groupe de compétences marqué mais encore référencé par des compétences
 * qui ne partent pas dans la même purge est refusé AVANT toute écriture, avec un message qui nomme
 * le groupe et les compétences qui le retiennent (et non l'erreur brute de la clé étrangère).
 */
describe('db:deleted:purge, groupe encore référencé', () => {
  let sql: Sql;
  let lines: string[];

  const purge = (confirm: boolean) =>
    purgeDeletedEntities({
      databaseUrl: testDatabaseUrl(),
      log: (line) => {
        lines.push(line);
      },
      olderThanDays: 30,
      confirm,
    });
  const count = async (table: string, slug: string) =>
    (
      await sql<{ count: number }[]>`
        select count(*)::int as count from ${sql(table)} where slug = ${slug}`
    )[0]?.count;
  const markDeleted = (table: string, slug: string, days: number) =>
    sql`update ${sql(table)} set deleted_at = now() - make_interval(days => ${days})
        where slug = ${slug}`;
  const groupSkills = async (group: string) =>
    (
      await sql<{ slug: string }[]>`
        select s.slug from skills s join skill_groups g on g.id = s.group_id
        where g.slug = ${group} order by s.slug`
    ).map((row) => row.slug);

  beforeEach(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    lines = [];
    // Un groupe et ses compétences propres au test, insérées à rebours de l'ordre des slugs.
    await sql.unsafe(
      [qaEducation('qa-formation'), QA_GROUP, qaSkill('qa-competence'), qaSkill('qa-autre')].join(
        '\n',
      ),
    );
  });

  afterEach(async () => {
    await sql.end({ timeout: 5 });
  });

  it('refuse la purge avant toute écriture et nomme le groupe et les compétences qui le retiennent', async () => {
    await markDeleted('education', 'qa-formation', 40);
    await markDeleted('skill_groups', 'qa-groupe', 40);
    const holders = await groupSkills('qa-groupe');

    const error = await purge(true).then(
      () => undefined,
      (caught: unknown) => caught as Error,
    );

    expect(error?.message).toMatch(/^Purge annulée \(rien n'a été supprimé\) : /);
    expect(error?.message).toContain(
      'le groupe de compétences « qa-groupe » (skill_groups) est encore référencé par',
    );
    expect(error?.message).toContain(holders.join(', '));
    expect(error?.message).not.toMatch(/violates|foreign key|restrict/i);
    expect(await count('education', 'qa-formation')).toBe(1);
    expect(await count('skill_groups', 'qa-groupe')).toBe(1);
  });

  it('refuse aussi quand les compétences sont marquées mais trop récentes pour partir', async () => {
    await markDeleted('skill_groups', 'qa-groupe', 40);
    await sql`
      update skills set deleted_at = now() - interval '5 days'
      where group_id = (select id from skill_groups where slug = 'qa-groupe')`;

    await expect(purge(true)).rejects.toThrow(
      '« qa-groupe » (skill_groups) est encore référencé par',
    );
    expect(await count('skill_groups', 'qa-groupe')).toBe(1);
  });

  it('la simulation signale le même refus, sans rien supprimer', async () => {
    await markDeleted('skill_groups', 'qa-groupe', 40);

    await expect(purge(false)).rejects.toThrow(
      '« qa-groupe » (skill_groups) est encore référencé par',
    );
    expect(await count('skill_groups', 'qa-groupe')).toBe(1);
  });

  it('ne refuse pas un groupe dont toutes les compétences partent dans la même purge', async () => {
    await sql`
      update skills set deleted_at = now() - interval '40 days'
      where group_id = (select id from skill_groups where slug = 'qa-groupe')`;
    await markDeleted('skill_groups', 'qa-groupe', 40);

    await expect(purge(true)).resolves.toBeGreaterThanOrEqual(2);
    expect(await count('skill_groups', 'qa-groupe')).toBe(0);
  });
});
