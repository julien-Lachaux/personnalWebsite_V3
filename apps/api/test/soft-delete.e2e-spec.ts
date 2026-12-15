import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectProblem } from './support/problem.js';
import {
  expectedExperiences,
  expectedSkills,
  expectedSlugs,
  required,
} from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

/** Collecte récursivement tous les `slug` d'une réponse JSON (listes, objets, éléments imbriqués). */
function slugsOf(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(slugsOf);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, child]) =>
      key === 'slug' && typeof child === 'string' ? [child] : slugsOf(child),
    );
  }
  return [];
}

interface Case {
  path: string;
  table: string;
}

/** Une entité par table, hors profil : prise en base, ou insérée ci-dessous. */
const CASES: readonly Case[] = [
  { path: '/api/v1/social-links', table: 'social_links' },
  { path: '/api/v1/skill-groups', table: 'skill_groups' },
  { path: '/api/v1/skills', table: 'skills' },
  { path: '/api/v1/experiences', table: 'experiences' },
  { path: '/api/v1/projects', table: 'projects' },
  { path: '/api/v1/tools', table: 'tools' },
  { path: '/api/v1/resources', table: 'resources' },
  { path: '/api/v1/certifications', table: 'certifications' },
  { path: '/api/v1/education', table: 'education' },
  { path: '/api/v1/languages', table: 'languages' },
];

/**
 * Soft delete (DEC-4, docs/01) : `deleted_at` est distinct de `published`. Une ligne marquée n'est
 * servie par aucune route ni par `/cv` ; ses traductions et ses liaisons, conservées en base,
 * suivent leur entité.
 */
describe('soft delete : une entité marquée n’est servie nulle part', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  const json = async (url: string): Promise<unknown> =>
    (await app.inject({ method: 'GET', url })).json();

  /** Slug visé par table. */
  let targets: Record<string, string>;
  /** Compétence du groupe marqué, et compétence d'un autre groupe qui reste servie. */
  let groupedSkill: string;
  let keptSkill: string;

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    app = await startTestApp();

    const premise = 'deux groupes publiés, dont les autres que le dernier portent deux compétences';
    const skills = await expectedSkills(sql);
    const group = required(skills.at(-1), premise).groupSlug;
    const [marked, kept] = skills.filter((skill) => skill.groupSlug !== group);
    groupedSkill = required(
      skills.find((skill) => skill.groupSlug === group),
      premise,
    ).slug;
    keptSkill = required(kept, premise).slug;
    const first = async (resource: string) =>
      required((await expectedSlugs(sql, resource))[0], `une ligne publiée : ${resource}`);
    targets = {
      social_links: await first('socialLinks'),
      skill_groups: group,
      skills: required(marked, premise).slug,
      experiences: await first('experiences'),
      projects: 'qa-projet',
      tools: 'qa-outil',
      resources: 'qa-ressource',
      certifications: await first('certifications'),
      education: await first('education'),
      languages: await first('languages'),
    };

    await sql`
      insert into projects (slug, status, started_on) values ('qa-projet', 'done', '2026-01-01')`;
    await sql`
      insert into projects_translations (project_id, locale, title, description)
      select id, 'fr', 'Projet', 'Description' from projects where slug = 'qa-projet'`;
    await sql`
      insert into project_skills (project_id, skill_id)
      select p.id, s.id from projects p, skills s
      where p.slug = 'qa-projet' and s.slug = ${keptSkill}`;
    await sql`insert into tools (slug) values ('qa-outil')`;
    await sql`
      insert into tools_translations (tool_id, locale, name, family, description)
      select id, 'fr', 'Outil', 'Famille', 'Description' from tools where slug = 'qa-outil'`;
    await sql`
      insert into resources (slug, url, group_id)
      values ('qa-ressource', 'https://example.org/r',
        (select id from skill_groups where slug = ${group}))`;
    await sql`
      insert into resources_translations (resource_id, locale, name, description)
      select id, 'fr', 'Ressource', 'Description' from resources where slug = 'qa-ressource'`;
  });

  afterAll(async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it.each(CASES)(
    '$table : servie avant, absente de sa route et de /cv après (fr et en)',
    async ({ path, table }) => {
      const slug = required(targets[table], `une cible dans ${table}`);
      expect(slugsOf(await json(path))).toContain(slug);
      expect(slugsOf(await json('/api/v1/cv'))).toContain(slug);

      const marked = await sql`update ${sql(table)} set deleted_at = now() where slug = ${slug}`;

      expect(marked.count).toBe(1);
      for (const lang of ['fr', 'en']) {
        expect(slugsOf(await json(`${path}?lang=${lang}`))).not.toContain(slug);
        expect(slugsOf(await json(`/api/v1/cv?lang=${lang}`))).not.toContain(slug);
      }
    },
  );

  it('garde en base la ligne marquée, ses traductions et ses liaisons (suppression logique)', async () => {
    const rows = await sql<{ translations: number; links: number }[]>`
      select
        (select count(*)::int from projects_translations t where t.project_id = p.id) as translations,
        (select count(*)::int from project_skills l where l.project_id = p.id) as links
      from projects p where p.slug = 'qa-projet' and p.deleted_at is not null`;

    expect(rows).toEqual([{ translations: 1, links: 1 }]);
  });

  it('une compétence marquée disparaît des groupes imbriqués, pas les autres', async () => {
    const groups = slugsOf(await json('/api/v1/skill-groups'));

    expect(groups).not.toContain(targets['skills']);
    expect(groups).toContain(keptSkill);
  });

  it('un groupe marqué disparaît avec ses compétences', async () => {
    const skills = slugsOf(await json('/api/v1/skills'));

    expect(skills).not.toContain(groupedSkill);
    expect(skills).toContain(keptSkill);
  });

  it('un groupe marqué n’est plus le groupe d’une ressource (groupSlug null)', async () => {
    // « qa-ressource » est elle-même marquée par le premier cas : on la remet en service.
    await sql`update resources set deleted_at = null where slug = 'qa-ressource'`;

    const resources = (await json('/api/v1/resources')) as { slug: string; groupSlug: unknown }[];

    expect(resources.find((resource) => resource.slug === 'qa-ressource')?.groupSlug).toBeNull();
  });
});

describe('soft delete d’une compétence liée', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it('disparaît des expériences qui la listent, sans toucher aux autres compétences', async () => {
    const stack = async () =>
      slugsOf((await app.inject({ method: 'GET', url: '/api/v1/experiences' })).json());
    const listed = (await expectedExperiences(sql)).flatMap((experience) =>
      experience.skills.map((skill) => skill.slug),
    );
    const premise = 'deux compétences listées par des expériences';
    const marked = required(listed[0], premise);
    const kept = required(
      listed.find((slug) => slug !== marked),
      premise,
    );
    expect(await stack()).toContain(marked);

    await sql`update skills set deleted_at = now() where slug = ${marked}`;

    const after = await stack();
    expect(after).not.toContain(marked);
    expect(after).toContain(kept);
  });
});

describe('soft delete du profil', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it('un profil marqué n’est plus servi : 404 sur /profile et sur /cv (pas de CV partiel)', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/profile' })).statusCode).toBe(200);

    await sql`update profile set deleted_at = now() where id = 1`;

    expectProblem(await app.inject({ method: 'GET', url: '/api/v1/profile' }), 404);
    expectProblem(await app.inject({ method: 'GET', url: '/api/v1/cv' }), 404);
  });
});
