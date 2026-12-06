import { type Sql } from 'postgres';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { purgeDeletedEntities } from '../../src/infrastructure/db/deleted-entities.js';
import { openTestSql, resetTestDatabase, testDatabaseUrl } from '../support/database.js';

/**
 * Compte rendu exact de `db:deleted:purge` (DEC-4, docs/01) : une ligne par table concernée, et
 * seulement par table concernée, les entités de la ligne triées et séparées par des virgules, puis
 * le message de refus complet quand un groupe de compétences est encore référencé.
 */
describe('db:deleted:purge : journal et message de refus', () => {
  let sql: Sql;
  let lines: string[];

  const purge = (confirm: boolean, olderThanDays = 5) =>
    purgeDeletedEntities({
      databaseUrl: testDatabaseUrl(),
      log: (line) => {
        lines.push(line);
      },
      olderThanDays,
      confirm,
    });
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
  });

  afterEach(async () => {
    await sql.end({ timeout: 5 });
  });

  it('simulation : une seule ligne pour la seule table concernée, puis le bilan', async () => {
    await markDeleted('skills', 'docker', 10);

    await expect(purge(false)).resolves.toBe(0);

    expect(lines).toEqual([
      'skills : 1 entité(s) à supprimer (docker)',
      'Simulation : 1 entité(s) seraient supprimées physiquement. Relancer avec --confirm pour les supprimer.',
    ]);
  });

  it('suppression : les entités d’une table, triées et séparées par des virgules', async () => {
    // Insérées dans l'ordre inverse du tri : `returning` les rend dans l'ordre physique.
    await sql`
      insert into certifications (slug, issuer, year, deleted_at)
      values ('qa-zeta', 'Organisme', 2020, now() - interval '10 days')`;
    await sql`
      insert into certifications (slug, issuer, year, deleted_at)
      values ('qa-alpha', 'Organisme', 2020, now() - interval '10 days')`;

    await expect(purge(true)).resolves.toBe(2);

    expect(lines).toEqual(['certifications : 2 entité(s) supprimée(s) (qa-alpha, qa-zeta)']);
  });

  it('refus : message complet, un groupe par segment, cause d’origine conservée', async () => {
    await markDeleted('skill_groups', 'analytics', 40);
    await markDeleted('skill_groups', 'devops', 40);
    const analytics = await groupSkills('analytics');
    const devops = await groupSkills('devops');

    const error = await purge(true, 30).then(
      () => undefined,
      (caught: unknown) => caught as Error,
    );

    const reason =
      `le groupe de compétences « analytics » (skill_groups) est encore référencé par ` +
      `${analytics.join(', ')} (compétences non purgées) ; ` +
      `le groupe de compétences « devops » (skill_groups) est encore référencé par ` +
      `${devops.join(', ')} (compétences non purgées) : ` +
      'supprimer ou purger d’abord ces compétences, ou remettre le groupe en service.';
    expect(error?.message).toBe(`Purge annulée (rien n'a été supprimé) : ${reason}`);
    expect(error?.cause).toBeInstanceOf(Error);
    expect((error?.cause as Error).message).toBe(reason);
    expect(lines).toEqual([]);
  });
});
