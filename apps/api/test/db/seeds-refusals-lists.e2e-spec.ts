import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
import { qaExperience } from '../support/seeds.js';

/**
 * Refus de fin de seed (docs/01) quand plusieurs lignes sont fautives : le message les nomme toutes,
 * dans l'ordre de leur libellé, séparées par une virgule et une espace.
 */
describe('db:seed : refus qui nomment plusieurs lignes', () => {
  let sql: Sql;
  let workDirectory: string;

  const failureOf = (directory: string) =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory,
      migrationsDirectory,
      log: () => undefined,
    }).then(
      () => undefined,
      (caught: unknown) => caught as Error,
    );

  /** Seeds du dépôt + un fichier `0099_<nom>.sql`. */
  async function seedsPlus(name: string, content: string): Promise<string> {
    const directory = join(workDirectory, 'seeds');
    await cp(seedsDirectory, directory, { recursive: true });
    await writeFile(join(directory, `0099_${name}.sql`), content);
    return directory;
  }

  beforeEach(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-seeds-lists-'));
  });

  afterEach(async () => {
    await sql.end({ timeout: 5 });
    await rm(workDirectory, { recursive: true, force: true });
  });

  it('traductions fr manquantes', async () => {
    const directory = await seedsPlus(
      'sans_fr',
      `insert into experiences (slug, kind, company, date_start)
       values ('qa-b-sans-fr', 'freelance', 'Société', '2020-01-01'),
              ('qa-a-sans-fr', 'freelance', 'Société', '2020-01-01')
       on conflict (slug) do update set company = excluded.company;`,
    );

    const error = await failureOf(directory);

    expect(error?.message).toBe(
      "Traduction fr manquante (la ligne disparaîtrait de l'API) : " +
        'experiences/qa-a-sans-fr, experiences/qa-b-sans-fr.',
    );
  });

  it('traductions en incomplètes', async () => {
    const directory = await seedsPlus(
      'en_lacunaires',
      `${qaExperience(['fr', 'en'], 'qa-b-lacunaire')}
       ${qaExperience(['fr', 'en'], 'qa-a-lacunaire')}
       update experiences_translations set location = case locale when 'fr' then 'Lieu' end
       where experience_id in (
         select id from experiences where slug in ('qa-b-lacunaire', 'qa-a-lacunaire'));`,
    );

    const error = await failureOf(directory);

    expect(error?.message).toBe(
      'Traduction en incomplète (elle serait servie telle quelle, avec des champs vides) : ' +
        'experiences/qa-a-lacunaire (location), experiences/qa-b-lacunaire (location). ' +
        "Compléter la ligne en ou la retirer (l'API sert alors le fr entier).",
    );
  });

  it('références vers des compétences marquées supprimées', async () => {
    // Compétences ajoutées à la main (absentes des seeds, donc marquées), liées à un projet d'un seed
    // ajouté : un projet hors seeds serait marqué lui aussi (projects est seedée).
    await sql`
      insert into skills (slug, group_id, level, icon)
      select slug, (select min(id) from skill_groups), 3, 'devicon'
      from (values ('qa-orpheline-b'), ('qa-orpheline-a')) as v(slug)`;
    const directory = await seedsPlus(
      'projet',
      `insert into projects (slug, status, started_on) values ('qa-projet', 'done', '2026-01-01')
         on conflict (slug) do update set slug = excluded.slug;
       insert into project_skills (project_id, skill_id)
         select p.id, s.id from projects p, skills s
         where p.slug = 'qa-projet' and s.slug like 'qa-orpheline-%'
         on conflict (project_id, skill_id) do update set sort_order = excluded.sort_order;`,
    );

    const error = await failureOf(directory);

    expect(error?.message).toBe(
      "Référence vers une ligne marquée supprimée (la ligne disparaîtrait de l'API) : " +
        'project_skills/qa-projet → qa-orpheline-a, project_skills/qa-projet → qa-orpheline-b. ' +
        'Retirer aussi ces compétences ou ces liaisons des seeds, ou remettre le parent.',
    );
  });
});
