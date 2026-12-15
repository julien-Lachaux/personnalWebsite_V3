import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  EducationSchema,
  PROBLEM_JSON_CONTENT_TYPE,
  ProblemDetailsSchema,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedEducation, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const EducationListSchema = EducationSchema.array();

describe('GET /api/v1/education', () => {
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

  it('renvoie les formations de la base triées par sort_order, validées par le contrat', async () => {
    const response = await get('/api/v1/education');

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    const education = EducationListSchema.parse(response.json());
    expect(education.length).toBeGreaterThanOrEqual(1);
    expect(education).toMatchObject(await expectedEducation(sql));
  });

  it('accepte yearEnd null (formation en cours) et une description absente', async () => {
    // La prémisse est fabriquée : une formation en cours, sans description.
    await sql`
      insert into education (slug, institution, year_start, year_end, sort_order)
      values ('qa-en-cours', 'QA', 2015, null, 1000)`;
    await sql`
      insert into education_translations (education_id, locale, title)
      select id, 'fr', 'Formation de test' from education where slug = 'qa-en-cours'`;
    try {
      const education = EducationListSchema.parse((await get('/api/v1/education')).json());

      const current = education.find((item) => item.slug === 'qa-en-cours');
      expect(current?.yearEnd).toBeNull();
      expect(current?.yearStart).toBe(2015);
      // Pas de description en base : null dans le contrat.
      expect(current?.description).toBeNull();
    } finally {
      await resetTestDatabase();
    }
  });

  it('?lang=en renvoie les textes anglais', async () => {
    const response = await get('/api/v1/education?lang=en');

    expect(response.statusCode).toBe(200);
    const education = EducationListSchema.parse(response.json());
    const expected = await expectedEducation(sql, 'en');
    expect(expected.length).toBeGreaterThan(0);
    expect(education).toMatchObject(expected);
  });

  it('?lang=en se replie sur le français quand la traduction anglaise est supprimée', async () => {
    await sql`delete from education_translations where locale = 'en'`;
    try {
      const fr = EducationListSchema.parse((await get('/api/v1/education')).json());
      const response = await get('/api/v1/education?lang=en');

      expect(response.statusCode).toBe(200);
      expect(EducationListSchema.parse(response.json())).toEqual(fr);
    } finally {
      await resetTestDatabase();
    }
  });

  it('exclut une formation non publiée', async () => {
    const hidden = required((await expectedEducation(sql))[0]?.slug, 'une formation publiée');
    await sql`update education set published = false where slug = ${hidden}`;
    try {
      const education = EducationListSchema.parse((await get('/api/v1/education')).json());

      expect(education.map((item) => item.slug)).not.toContain(hidden);
    } finally {
      await sql`update education set published = true where slug = ${hidden}`;
    }
  });

  it('répond 400 problem+json pour une langue inconnue', async () => {
    const response = await get('/api/v1/education?lang=de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
    expect(ProblemDetailsSchema.parse(response.json()).status).toBe(400);
  });
});
