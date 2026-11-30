import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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

/**
 * Seeds rejoués sur une base déjà seedée, avec des fichiers modifiés (RCB-1, RCB-2, lot 64) : le rang de
 * la stack principale et les références vers une ligne marquée supprimée.
 */
describe('seeds rejoués sur une base seedée : rangs et références', () => {
  let sql: Sql;
  let workDirectory: string;
  const run = (directory: string, log: (line: string) => void = () => undefined) =>
    runSeeds({ databaseUrl: testDatabaseUrl(), directory, migrationsDirectory, log });

  /** Copie les seeds dans un dossier temporaire en appliquant `edit` au contenu d'un fichier. */
  async function seedsWith(file: string, edit: (content: string) => string): Promise<string> {
    const directory = join(workDirectory, 'seeds');
    await rm(directory, { recursive: true, force: true });
    await cp(seedsDirectory, directory, { recursive: true });
    const path = join(directory, file);
    await writeFile(path, edit(await readFile(path, 'utf8')));
    return directory;
  }

  const withoutKafka = (content: string) =>
    content
      .split('\n')
      .filter((line) => !line.includes("('kafka'") && !line.includes("'kafka', "))
      .join('\n');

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
    const directory = await seedsWith('0003_skills.sql', (content) =>
      content
        .replace("('nodejs', 'nodejs', 3, 2)", "('nodejs', 'nodejs', 3, 5)")
        .replace("('postgresql', 'postgresql', 1, 5)", "('postgresql', 'postgresql', 1, 2)"),
    );

    await run(directory);

    const rows = await sql<{ slug: string; main_stack_order: number }[]>`
      select slug, main_stack_order from skills
      where slug in ('nodejs', 'postgresql') order by slug`;
    expect(rows.map((row) => [row.slug, row.main_stack_order])).toEqual([
      ['nodejs', 5],
      ['postgresql', 2],
    ]);
  });

  it('donne le rang d’une compétence retirée des seeds à une autre, la retirée perdant le sien', async () => {
    const directory = await seedsWith('0003_skills.sql', (content) =>
      withoutKafka(content).replace(
        "('mysql', 'mysql', 2, null::smallint)",
        "('mysql', 'mysql', 2, 6)",
      ),
    );
    const experiences = join(directory, '0004_experiences.sql');
    await writeFile(experiences, withoutKafka(await readFile(experiences, 'utf8')));

    await run(directory);

    const rows = await sql<{ slug: string; main_stack_order: number | null; deleted: boolean }[]>`
      select slug, main_stack_order, deleted_at is not null as deleted from skills
      where slug in ('kafka', 'mysql') order by slug`;
    expect(rows.map((row) => [row.slug, row.main_stack_order, row.deleted])).toEqual([
      ['kafka', null, true],
      ['mysql', 6, false],
    ]);
  });
});
