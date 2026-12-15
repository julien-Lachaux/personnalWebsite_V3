import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  PROBLEM_JSON_CONTENT_TYPE,
  ProblemDetailsSchema,
  ProjectSchema,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { startTestApp } from './support/test-app.js';

const ProjectsSchema = ProjectSchema.array();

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

  const SEEDED_SLUGS = ['rustrello', 'spillway', 'jarvis', 'site-v3', 'site-v2', 'site-v1'];

  const seeded = async (url: string) => {
    const response = await get(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    return ProjectsSchema.parse(response.json());
  };

  it('sert les six projets de la base seedée, par sort_order, avec leur détail en français', async () => {
    const projects = await seeded('/api/v1/projects');

    expect(projects.map((project) => project.slug)).toEqual(SEEDED_SLUGS);
    expect(projects[0]).toMatchObject({
      title: 'Rustrello',
      status: 'in_progress',
      startedOn: '2026-12-01',
      endedOn: null,
      aiShare: 'hand',
      stackLabels: ['Rust'],
      short: 'Tableau Kanban de gestion de projet, écrit à la main en Rust.',
      note: 'Le code sera rendu public ultérieurement.',
      points: [],
      repoUrl: null,
      url: null,
      skills: [],
    });
    expect(projects[1]).toMatchObject({
      aiShare: 'agents',
      how: 'Développé avec des agents IA.',
      note: null,
      repoUrl: 'https://github.com/julien-Lachaux/Spillway',
    });
    expect(projects[1]?.points.length).toBeGreaterThan(0);
    expect(projects[5]).toMatchObject({
      status: 'done',
      startedOn: '2017-01-01',
      endedOn: '2017-01-01',
      aiShare: null,
      short: null,
    });
  });

  it('sert le détail en anglais avec ?lang=en, dates et libellés de stack inchangés', async () => {
    const fr = await seeded('/api/v1/projects?lang=fr');
    const en = await seeded('/api/v1/projects?lang=en');

    expect(en.map((project) => project.slug)).toEqual(SEEDED_SLUGS);
    expect(en[0]).toMatchObject({
      short: 'Kanban board for project management, hand-written in Rust.',
      how: 'A project to learn Rust: AI agents helped me scope the project, the code is written by me.',
      note: 'The code will be made public later.',
    });
    expect(en[1]?.points).toHaveLength(fr[1]?.points.length ?? 0);
    expect(en[1]?.points).not.toEqual(fr[1]?.points);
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

  it('répond 400 problem+json pour une langue inconnue', async () => {
    const response = await get('/api/v1/projects?lang=de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
    expect(ProblemDetailsSchema.parse(response.json()).status).toBe(400);
  });

  describe('avec des fixtures', () => {
    beforeAll(async () => {
      // « premier » (sort_order 1) : fr seul, 2 compétences dont l'ordre de lien inverse l'id.
      // « second » (sort_order 2) : fr + en, sans image ni année. « cache » : non publié.
      // Sans les projets du seed : les fixtures sont seules dans la liste.
      await sql`delete from projects`;
      expect((await get('/api/v1/projects')).json()).toEqual([]);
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
        select p.id, s.id, case s.slug when 'nodejs' then 1 else 2 end
        from projects p, skills s
        where p.slug = 'premier' and s.slug in ('typescript', 'nodejs')`;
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

      expect(projects[0]?.skills.map((skill) => skill.slug)).toEqual(['nodejs', 'typescript']);
      expect(projects[0]?.skills[1]).toMatchObject({
        name: 'TypeScript',
        groupSlug: 'languages-frameworks',
      });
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
      await sql`update skills set published = false where slug = 'nodejs'`;
      try {
        const projects = ProjectsSchema.parse((await get('/api/v1/projects')).json());
        expect(projects.map((project) => project.slug)).not.toContain('cache');
        expect(projects[0]?.skills.map((skill) => skill.slug)).toEqual(['typescript']);
      } finally {
        await sql`update skills set published = true where slug = 'nodejs'`;
      }
    });
  });
});
