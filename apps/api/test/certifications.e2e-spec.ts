import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  CertificationSchema,
  PROBLEM_JSON_CONTENT_TYPE,
  ProblemDetailsSchema,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedCertifications, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const CertificationsSchema = CertificationSchema.array();

describe('GET /api/v1/certifications', () => {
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

  it('renvoie les certifications de la base triées par sort_order, validées par le contrat', async () => {
    const response = await get('/api/v1/certifications');

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    const certifications = CertificationsSchema.parse(response.json());
    const expected = await expectedCertifications(sql);
    expect(expected.length).toBeGreaterThan(0);
    expect(certifications).toMatchObject(expected);
  });

  it('?lang=en renvoie les noms anglais', async () => {
    const response = await get('/api/v1/certifications?lang=en');

    expect(response.statusCode).toBe(200);
    const certifications = CertificationsSchema.parse(response.json());
    const expected = await expectedCertifications(sql, 'en');
    expect(expected.length).toBeGreaterThan(0);
    expect(certifications).toMatchObject(expected);
  });

  it('?lang=en se replie sur le français quand la traduction anglaise est supprimée', async () => {
    await sql`delete from certifications_translations where locale = 'en'`;
    try {
      const fr = CertificationsSchema.parse((await get('/api/v1/certifications')).json());
      const response = await get('/api/v1/certifications?lang=en');

      expect(response.statusCode).toBe(200);
      expect(CertificationsSchema.parse(response.json())).toEqual(fr);
    } finally {
      await resetTestDatabase();
    }
  });

  it('exclut une certification non publiée', async () => {
    const before = (await expectedCertifications(sql)).map((certification) => certification.slug);
    const hidden = required(before[1], 'deux certifications publiées');
    await sql`update certifications set published = false where slug = ${hidden}`;
    try {
      const certifications = CertificationsSchema.parse(
        (await get('/api/v1/certifications')).json(),
      );

      expect(certifications.map((certification) => certification.slug)).toEqual(
        before.filter((slug) => slug !== hidden),
      );
    } finally {
      await sql`update certifications set published = true where slug = ${hidden}`;
    }
  });

  it('répond 400 problem+json pour une langue inconnue', async () => {
    const response = await get('/api/v1/certifications?lang=de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
    expect(ProblemDetailsSchema.parse(response.json()).status).toBe(400);
  });
});
