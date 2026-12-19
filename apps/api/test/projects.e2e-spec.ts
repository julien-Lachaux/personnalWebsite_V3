import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  type Locale,
  PROBLEM_JSON_CONTENT_TYPE,
  ProblemDetailsSchema,
  type Project,
  ProjectSchema,
  type Skill,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedSkills, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const ProjectsSchema = ProjectSchema.array();

/**
 * Projets attendus, relus en base avec les règles de docs/01 (publié, non supprimé, `sort_order`,
 * repli de langue par ligne), sans passer par le dépôt.
 */
async function expectedProjects(sql: Sql, lang: Locale): Promise<Project[]> {
  const rows = await sql<{ item: Omit<Project, 'skills'> }[]>`
    select json_build_object(
      'slug', e.slug, 'url', e.url, 'repoUrl', e.repo_url,
      'imageDesktop', case when e.image_desktop_path is not null
        then json_build_object('path', e.image_desktop_path, 'alt', t.image_alt) end,
      'imageMobile', case when e.image_mobile_path is not null
        then json_build_object('path', e.image_mobile_path, 'alt', t.image_alt) end,
      'year', e.year, 'title', t.title, 'description', t.description,
      'status', e.status, 'startedOn', e.started_on, 'endedOn', e.ended_on,
      'aiShare', e.ai_share, 'stackLabels', e.stack_labels,
      'short', t.short, 'how', t.how, 'note', t.note, 'points', t.points
    ) as item
    from projects e
    join lateral (
      select * from projects_translations x
      where x.project_id = e.id and x.locale in ('fr', ${lang})
      order by (x.locale = ${lang}) desc
      limit 1
    ) t on true
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`;
  const links = await sql<{ project: string; skill: string }[]>`
    select p.slug as project, s.slug as skill
    from project_skills l
    join projects p on p.id = l.project_id
    join skills s on s.id = l.skill_id
    order by l.sort_order, s.id`;
  const skills = await expectedSkills(sql, lang);

  return rows.map(({ item }) => ({
    ...item,
    skills: links
      .filter((link) => link.project === item.slug)
      .flatMap((link) => skills.filter((skill) => skill.slug === link.skill)),
  }));
}

describe('GET /api/v1/projects', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end();
    await app.close();
    await resetTestDatabase();
  });

  const get = (url: string) => app.inject({ method: 'GET', url });

  const seeded = async (url: string) => {
    const response = await get(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    return ProjectsSchema.parse(response.json());
  };

  it('sert les six projets de la base seedée, par sort_order, avec leur détail en français', async () => {
    const projects = await seeded('/api/v1/projects');
    const expected = await expectedProjects(sql, 'fr');

    expect(expected).toHaveLength(6);
    expect(projects).toEqual(expected);
    // Les seeds couvrent les variantes du détail, sans quoi l'égalité ne les éprouverait pas.
    expect(projects.some((p) => p.status === 'in_progress' && p.endedOn === null)).toBe(true);
    expect(projects.some((p) => p.status === 'done' && p.endedOn !== null)).toBe(true);
    expect(projects.some((p) => p.points.length > 0)).toBe(true);
    expect(projects.some((p) => p.aiShare === null && p.short === null)).toBe(true);
  });

  it('sert le détail en anglais avec ?lang=en, dates et libellés de stack inchangés', async () => {
    const fr = await seeded('/api/v1/projects?lang=fr');
    const en = await seeded('/api/v1/projects?lang=en');

    expect(en).toEqual(await expectedProjects(sql, 'en'));
    expect(en.map((project) => project.slug)).toEqual(fr.map((project) => project.slug));
    const inEnglish = (slug: string) =>
      required(
        en.find((project) => project.slug === slug),
        `le projet ${slug} en anglais`,
      );
    const noted = required(
      fr.find((project) => project.note !== null),
      'un projet avec une note',
    );
    expect(inEnglish(noted.slug).short).not.toBe(noted.short);
    expect(inEnglish(noted.slug).how).not.toBe(noted.how);
    expect(inEnglish(noted.slug).note).not.toBe(noted.note);
    const detailed = required(
      fr.find((project) => project.points.length > 0),
      'un projet avec des points',
    );
    expect(inEnglish(detailed.slug).points).toHaveLength(detailed.points.length);
    expect(inEnglish(detailed.slug).points).not.toEqual(detailed.points);
    const untranslated = ({ startedOn, endedOn, stackLabels }: (typeof fr)[number]) => ({
      startedOn,
      endedOn,
      stackLabels,
    });
    expect(en.map(untranslated)).toEqual(fr.map(untranslated));
  });

  it('répond 404 problem+json sous la liste (pas de route par projet)', async () => {
    const response = await get('/api/v1/projects/inconnu');

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
    expect(ProblemDetailsSchema.parse(response.json()).status).toBe(404);
  });

  it('répond 405 problem+json à une écriture, avec Allow', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/v1/projects' });

    expect(response.statusCode).toBe(405);
    expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
    expect(ProblemDetailsSchema.parse(response.json()).status).toBe(405);
  });

  it('renvoie [] sur une table vide', async () => {
    await sql`delete from projects`;
    const response = await get('/api/v1/projects');

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.json()).toEqual([]);
  });

  it('répond 400 problem+json pour une langue inconnue', async () => {
    const response = await get('/api/v1/projects?lang=de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
    expect(ProblemDetailsSchema.parse(response.json()).status).toBe(400);
  });

  describe('avec des fixtures', () => {
    // Compétences liées à « premier », dans l'ordre servi.
    let first: Skill;
    let second: Skill;

    beforeAll(async () => {
      // « premier » (sort_order 1) : fr seul, 2 compétences dont l'ordre de lien inverse l'id.
      // « second » (sort_order 2) : fr + en, sans image ni année. « cache » : non publié.
      // La table ne contient que ces projets.
      await sql`delete from projects`;
      const published = await expectedSkills(sql);
      const byId = await sql<{ slug: string }[]>`
        select slug from skills where slug in ${sql(published.map((skill) => skill.slug))}
        order by id limit 2`;
      const skill = (slug: string | undefined) =>
        required(
          published.find((candidate) => candidate.slug === slug),
          'deux compétences publiées',
        );
      first = skill(byId[1]?.slug);
      second = skill(byId[0]?.slug);
      await sql`
        insert into projects (slug, url, repo_url, image_desktop_path, image_mobile_path, year, sort_order, published, status, started_on)
        values
          ('second', null, null, null, null, null, 2, true, 'in_progress', '2026-11-01'),
          ('premier', 'https://example.org/premier', null, '/images/projects/premier-desktop.webp', '/images/projects/premier-mobile.webp', 2025, 1, true, 'done', '2025-01-01'),
          ('cache', null, null, null, null, 2023, 0, false, 'done', '2023-01-01')`;
      await sql`
        insert into projects_translations (project_id, locale, title, description, image_alt)
        select id, 'fr', 'Titre FR ' || slug, 'Description FR ' || slug,
          case when slug = 'premier' then 'Capture FR' else null end
        from projects`;
      await sql`
        insert into projects_translations (project_id, locale, title, description, image_alt)
        select id, 'en', 'Title EN second', 'Description EN second', null
        from projects where slug = 'second'`;
      // Détail : « premier » en français seul ; « second » a une ligne `en` sans `how` ni `note`.
      await sql`
        update projects_translations
        set short = 'Accroche FR', how = 'Comment FR', note = 'Note FR', points = array['Point FR']
        where locale = 'fr'`;
      await sql`
        update projects_translations set short = 'Short EN', points = array['Point EN', 'Point EN 2']
        where locale = 'en'`;
      await sql`
        insert into project_skills (project_id, skill_id, sort_order)
        select p.id, s.id, case when s.slug = ${first.slug} then 1 else 2 end
        from projects p, skills s
        where p.slug = 'premier' and s.slug in (${first.slug}, ${second.slug})`;
    });

    it('renvoie les projets publiés triés, validés par ProjectSchema', async () => {
      const response = await get('/api/v1/projects');

      expect(response.statusCode).toBe(200);
      const projects = ProjectsSchema.parse(response.json());
      expect(projects.map((project) => project.slug)).toEqual(['premier', 'second']);
      expect(projects[0]).toMatchObject({
        url: 'https://example.org/premier',
        repoUrl: null,
        year: 2025,
        title: 'Titre FR premier',
        imageDesktop: { path: '/images/projects/premier-desktop.webp', alt: 'Capture FR' },
        imageMobile: { path: '/images/projects/premier-mobile.webp', alt: 'Capture FR' },
      });
      expect(projects[1]).toMatchObject({
        url: null,
        year: null,
        imageDesktop: null,
        imageMobile: null,
      });
    });

    it('trie les compétences par project_skills.sort_order', async () => {
      const projects = ProjectsSchema.parse((await get('/api/v1/projects')).json());

      expect(projects[0]?.skills.map((skill) => skill.slug)).toEqual([first.slug, second.slug]);
      expect(projects[0]?.skills[1]).toMatchObject(second);
      expect(projects[1]?.skills).toEqual([]);
    });

    it('?lang=en : repli sur le français quand la traduction anglaise manque', async () => {
      const response = await get('/api/v1/projects?lang=en');

      expect(response.statusCode).toBe(200);
      const projects = ProjectsSchema.parse(response.json());
      expect(projects[0]?.title).toBe('Titre FR premier');
      expect(projects[0]?.imageDesktop?.alt).toBe('Capture FR');
      expect(projects[1]?.title).toBe('Title EN second');
      expect(projects[1]?.description).toBe('Description EN second');
    });

    it('?lang=fr renvoie le français même si une version anglaise existe', async () => {
      const projects = ProjectsSchema.parse((await get('/api/v1/projects?lang=fr')).json());

      expect(projects[1]?.title).toBe('Titre FR second');
    });

    it('repli du détail par ligne : la ligne `en` est servie entière, nulls compris', async () => {
      const projects = ProjectsSchema.parse((await get('/api/v1/projects?lang=en')).json());

      expect(projects[0]).toMatchObject({
        short: 'Accroche FR',
        how: 'Comment FR',
        note: 'Note FR',
        points: ['Point FR'],
      });
      expect(projects[1]).toMatchObject({
        short: 'Short EN',
        how: null,
        note: null,
        points: ['Point EN', 'Point EN 2'],
      });
    });

    it('exclut un projet non publié et les compétences non publiées', async () => {
      await sql`update skills set published = false where slug = ${first.slug}`;
      try {
        const projects = ProjectsSchema.parse((await get('/api/v1/projects')).json());
        expect(projects.map((project) => project.slug)).not.toContain('cache');
        expect(projects[0]?.skills.map((skill) => skill.slug)).toEqual([second.slug]);
      } finally {
        await sql`update skills set published = true where slug = ${first.slug}`;
      }
    });
  });
});
