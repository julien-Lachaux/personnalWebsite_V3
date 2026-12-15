import { cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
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
 * Compte rendu exact de `db:seed` (docs/01) : ce que la commande renvoie et journalise, et le texte
 * complet de chacun de ses refus. Un journal ne contient que ce qui s'est produit : aucune ligne
 * « 0 entité » pour une table que la convergence n'a pas touchée.
 */
describe('db:seed : valeur rendue, journal et messages de refus', () => {
  let sql: Sql;
  let workDirectory: string;
  let lines: string[];
  let seedNames: string[];

  const run = (directory: string, migrations = migrationsDirectory) =>
    runSeeds({
      databaseUrl: testDatabaseUrl(),
      directory,
      migrationsDirectory: migrations,
      log: (line) => {
        lines.push(line);
      },
    });
  const failureOf = (promise: Promise<unknown>) =>
    promise.then(
      () => undefined,
      (caught: unknown) => caught as Error,
    );

  /** Seeds du dépôt + un fichier `0099_<nom>.sql` (remplacé à chaque appel). */
  async function seedsPlus(name: string, content: string): Promise<string> {
    const directory = join(workDirectory, 'seeds');
    await rm(directory, { recursive: true, force: true });
    await cp(seedsDirectory, directory, { recursive: true });
    await writeFile(join(directory, `0099_${name}.sql`), content);
    return directory;
  }

  /** Deux compétences seedées quelconques, dans l'ordre des slugs. */
  async function twoSkills(): Promise<[string, string]> {
    const [first, second] = await sql<{ slug: string }[]>`
      select slug from skills order by slug limit 2`;
    if (first === undefined || second === undefined) {
      throw new Error('prémisse absente : deux compétences seedées');
    }
    return [first.slug, second.slug];
  }

  beforeEach(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    lines = [];
    seedNames = (await readdir(seedsDirectory))
      .filter((entry) => entry.endsWith('.sql'))
      .sort()
      .map((entry) => entry.slice(0, -'.sql'.length));
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-seeds-report-'));
  });

  afterEach(async () => {
    await sql.end({ timeout: 5 });
    await rm(workDirectory, { recursive: true, force: true });
  });

  it('rend les fichiers exécutés et ne journalise qu’eux sur une base déjà à jour', async () => {
    const executed = await run(seedsDirectory);

    expect(executed).toEqual(seedNames);
    expect(lines).toEqual(seedNames.map((name) => `${name} : exécuté`));
  });

  it('refuse un insert qui n’insère aucune ligne', async () => {
    const statement =
      'insert into skills_translations select * from skills_translations where false';
    const directory = await seedsPlus('insert_vide', `${statement};`);

    const error = await failureOf(run(directory));

    expect(error?.message).toBe(
      `0099_insert_vide : une instruction n'a touché aucune ligne (slug inconnu ?) : ${statement}`,
    );
  });

  it('cite sans la tronquer une instruction fautive d’exactement 200 caractères', async () => {
    const start = "update social_links set sort_order = sort_order where slug = 'inconnu' /* ";
    const statement = `${start}${'x'.repeat(200 - start.length - 3)} */`;
    expect(statement).toHaveLength(200);
    const directory = await seedsPlus('deux_cents', `${statement};`);

    const error = await failureOf(run(directory));

    expect(error?.message).toBe(
      `0099_deux_cents : une instruction n'a touché aucune ligne (slug inconnu ?) : ${statement}`,
    );
  });

  it('nomme toutes les migrations en attente, séparées par des virgules', async () => {
    const migrations = join(workDirectory, 'migrations');
    await cp(migrationsDirectory, migrations, { recursive: true });
    await writeFile(join(migrations, '9998_premiere.sql'), 'select 1;');
    await writeFile(join(migrations, '9999_seconde.sql'), 'select 1;');

    const error = await failureOf(run(seedsDirectory, migrations));

    expect(error?.message).toBe(
      'Migrations en attente (9998_premiere, 9999_seconde) : lancer « pnpm db:migrate » avant les seeds.',
    );
  });

  it('journalise les entités remises en service, séparées par des virgules', async () => {
    const [first, second] = await twoSkills();
    await sql`update skills set deleted_at = now() where slug in (${first}, ${second})`;

    await run(seedsDirectory);

    const restored = lines.filter((line) => line.startsWith('skills : '));
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatch(
      new RegExp(
        `^skills : 2 entité\\(s\\) réapparue\\(s\\) dans les seeds, remise\\(s\\) en service \\((${first}, ${second}|${second}, ${first})\\)$`,
      ),
    );
  });

  it('journalise les entités absentes des seeds, triées et séparées par des virgules', async () => {
    // Insérées dans l'ordre inverse du tri : `returning` les rend dans l'ordre physique.
    await sql`insert into certifications (slug, issuer, year) values ('qa-zeta', 'Organisme', 2020)`;
    await sql`insert into certifications (slug, issuer, year) values ('qa-alpha', 'Organisme', 2020)`;

    await run(seedsDirectory);

    expect(lines.filter((line) => line.startsWith('certifications : '))).toEqual([
      'certifications : 2 entité(s) absente(s) des seeds marquée(s) supprimée(s) (qa-alpha, qa-zeta)',
    ]);
  });

  it('supprime la liaison projet-compétence retirée d’un seed de projet', async () => {
    const projectSeed = (skills: string[]) =>
      `insert into projects (slug, status, started_on) values ('qa-projet', 'done', '2026-01-01')
         on conflict (slug) do update set slug = excluded.slug;
       insert into projects_translations (project_id, locale, title, description)
         select id, 'fr', 'Projet', 'Description' from projects where slug = 'qa-projet'
         on conflict (project_id, locale) do update set title = excluded.title;
       insert into project_skills (project_id, skill_id, sort_order)
         select p.id, s.id, 0 from projects p, skills s
         where p.slug = 'qa-projet' and s.slug in (${skills.map((skill) => `'${skill}'`).join(', ')})
         on conflict (project_id, skill_id) do update set sort_order = excluded.sort_order;`;
    const [kept, removed] = await twoSkills();
    await run(await seedsPlus('projet', projectSeed([kept, removed])));
    lines = [];

    await run(await seedsPlus('projet', projectSeed([kept])));

    const links = await sql<{ slug: string }[]>`
      select s.slug from project_skills l join skills s on s.id = l.skill_id
      join projects p on p.id = l.project_id where p.slug = 'qa-projet'`;
    expect(links.map((row) => row.slug)).toEqual([kept]);
    expect(lines.filter((line) => line.startsWith('project_skills : '))).toEqual([
      'project_skills : 1 ligne(s) absente(s) des seeds supprimée(s)',
    ]);
  });

  it('refus : traduction fr manquante, message complet', async () => {
    const directory = await seedsPlus(
      'sans_fr',
      `insert into experiences (slug, kind, company, date_start)
       values ('qa-sans-fr', 'freelance', 'Société', '2020-01-01')
       on conflict (slug) do update set company = excluded.company;`,
    );

    const error = await failureOf(run(directory));

    expect(error?.message).toBe(
      "Traduction fr manquante (la ligne disparaîtrait de l'API) : experiences/qa-sans-fr.",
    );
  });

  it('refus : traduction en incomplète, message complet', async () => {
    const directory = await seedsPlus(
      'en_lacunaire',
      `${qaExperience(['fr', 'en'])}
       update experiences_translations set location = case locale when 'fr' then 'Lieu' end
       where experience_id = (select id from experiences where slug = 'qa-experience');`,
    );

    const error = await failureOf(run(directory));

    expect(error?.message).toBe(
      'Traduction en incomplète (elle serait servie telle quelle, avec des champs vides) : ' +
        "experiences/qa-experience (location). Compléter la ligne en ou la retirer (l'API sert alors le fr entier).",
    );
  });

  it('refus : référence vers une compétence marquée supprimée, message complet', async () => {
    // Compétence ajoutée à la main (absente des seeds, donc marquée), liée à un projet d'un seed
    // ajouté : un projet hors seeds serait marqué lui aussi (projects est seedée).
    await sql`
      insert into skills (slug, group_id, level, icon)
      select 'qa-orpheline', min(id), 3, 'devicon' from skill_groups`;
    const directory = await seedsPlus(
      'projet',
      `insert into projects (slug, status, started_on) values ('qa-projet', 'done', '2026-01-01')
         on conflict (slug) do update set slug = excluded.slug;
       insert into project_skills (project_id, skill_id)
         select p.id, s.id from projects p, skills s
         where p.slug = 'qa-projet' and s.slug = 'qa-orpheline'
         on conflict (project_id, skill_id) do update set sort_order = excluded.sort_order;`,
    );

    const error = await failureOf(run(directory));

    expect(error?.message).toBe(
      "Référence vers une ligne marquée supprimée (la ligne disparaîtrait de l'API) : " +
        'project_skills/qa-projet → qa-orpheline. ' +
        'Retirer aussi ces compétences ou ces liaisons des seeds, ou remettre le parent.',
    );
  });
});
