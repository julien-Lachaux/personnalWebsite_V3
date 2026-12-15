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
import { QA_GROUP, qaExperience, qaLink, qaSkill, seedsCopy } from '../support/seeds.js';

/**
 * Seeds rejoués sur une base déjà seedée, avec des fichiers modifiés (RCB-1, RCB-2, lot 64) : le rang de
 * la stack principale et les références vers une ligne marquée supprimée.
 */
describe('seeds rejoués sur une base seedée : rangs et références', () => {
  let sql: Sql;
  let workDirectory: string;
  const run = (directory: string, log: (line: string) => void = () => undefined) =>
    runSeeds({ databaseUrl: testDatabaseUrl(), directory, migrationsDirectory, log });

  /** Seeds du dépôt complétés des données `add` propres au test. */
  const seedsPlus = (add: string) => seedsCopy(join(workDirectory, 'seeds'), { add });

  beforeEach(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-seeds-integrity-'));
  });

  afterEach(async () => {
    await sql.end({ timeout: 5 });
    await rm(workDirectory, { recursive: true, force: true });
  });

  it('échange deux rangs de la stack principale entre groupes de compétences', async () => {
    const ranked = () => sql<{ slug: string; group_id: number; main_stack_order: number }[]>`
      select slug, group_id, main_stack_order from skills
      where main_stack_order is not null order by main_stack_order`;
    const seeded = await ranked();
    const first = seeded[0];
    const other = seeded.find((skill) => skill.group_id !== first?.group_id);
    if (first === undefined || other === undefined) {
      throw new Error('prémisse absente : deux rangs dans deux groupes différents');
    }
    const rank = (slug: string, value: number | null) =>
      sql`update skills set main_stack_order = ${value} where slug = ${slug}`;
    // La base porte les rangs inversés : le seed doit les échanger de nouveau.
    await rank(first.slug, null);
    await rank(other.slug, first.main_stack_order);
    await rank(first.slug, other.main_stack_order);

    await run(seedsDirectory);

    expect(await ranked()).toEqual(seeded);
  });

  it('donne le rang d’une compétence retirée des seeds à une autre, la retirée perdant le sien', async () => {
    await run(await seedsPlus(QA_GROUP + qaSkill('qa-a', 1000) + qaSkill('qa-b')));

    await run(await seedsPlus(QA_GROUP + qaSkill('qa-b', 1000)));

    const rows = await sql<{ slug: string; main_stack_order: number | null; deleted: boolean }[]>`
      select slug, main_stack_order, deleted_at is not null as deleted from skills
      where slug in ('qa-a', 'qa-b') order by slug`;
    expect(rows.map((row) => [row.slug, row.main_stack_order, row.deleted])).toEqual([
      ['qa-a', null, true],
      ['qa-b', 1000, false],
    ]);
  });

  it('refuse un groupe de compétences retiré dont les compétences restent dans les seeds, sans rien changer', async () => {
    const skills = qaSkill('qa-a') + qaSkill('qa-b');
    await run(await seedsPlus(QA_GROUP + skills));
    const before = await sql`select slug, deleted_at from skill_groups order by slug`;

    await expect(run(await seedsPlus(skills))).rejects.toThrow(
      /Référence vers une ligne marquée supprimée.*skills\/qa-a \(groupe qa-groupe\).*skills\/qa-b \(groupe qa-groupe\)/,
    );
    expect(await sql`select slug, deleted_at from skill_groups order by slug`).toEqual(before);
  });

  it('refuse une compétence retirée qu’une liaison d’expérience référence encore', async () => {
    const experience = qaExperience() + qaLink('qa-a');
    await run(await seedsPlus(QA_GROUP + qaSkill('qa-a') + experience));

    await expect(run(await seedsPlus(QA_GROUP + experience))).rejects.toThrow(
      /Référence vers une ligne marquée supprimée.*experience_skills\/qa-experience → qa-a/,
    );
  });

  it('accepte de retirer une compétence et ses liaisons ensemble', async () => {
    await run(await seedsPlus(QA_GROUP + qaSkill('qa-a') + qaExperience() + qaLink('qa-a')));

    await run(await seedsPlus(QA_GROUP + qaExperience()));

    const rows = await sql<{ deleted: boolean }[]>`
      select deleted_at is not null as deleted from skills where slug = 'qa-a'`;
    expect(rows).toEqual([{ deleted: true }]);
  });
});
