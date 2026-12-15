import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, type Recommendation, RecommendationSchema } from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

const RecommendationsSchema = z.array(RecommendationSchema);

describe('version originale des recommandations (BF-26)', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  beforeAll(async () => {
    app = await startTestApp();
    sql = openTestSql();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await app.close();
    await resetTestDatabase();
  });

  async function list(lang: 'fr' | 'en'): Promise<Recommendation[]> {
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/recommendations?lang=${lang}`,
    });
    expect(response.statusCode).toBe(200);
    const items = validate(RecommendationsSchema, response.json());
    const cv = await app.inject({ method: 'GET', url: `/api/v1/cv?lang=${lang}` });
    expect(validate(CvSchema, cv.json()).recommendations).toStrictEqual(items);
    return items;
  }

  it('en français, chaque citation est dans sa langue d’origine : original null', async () => {
    const fr = await list('fr');

    expect(fr.map((item) => [item.locale, item.original])).toEqual([
      ['fr', null],
      ['fr', null],
      ['fr', null],
    ]);
  });

  it('en anglais, sert la traduction avec la citation française entière', async () => {
    const fr = await list('fr');
    const en = await list('en');

    expect(en.map((item) => item.locale)).toEqual(['en', 'en', 'en']);
    expect(en.map((item) => item.original)).toStrictEqual(
      fr.map((item) => ({ locale: 'fr', paragraphs: item.paragraphs })),
    );
    expect(en[0]?.paragraphs).not.toEqual(fr[0]?.paragraphs);
  });

  it('sans ligne en, sert la ligne fr et aucune version originale', async () => {
    await sql`delete from recommendations_translations where locale = 'en'`;

    expect(await list('en')).toStrictEqual(await list('fr'));
    expect((await list('en')).map((item) => item.original)).toEqual([null, null, null]);
  });

  it('une citation écrite en anglais porte son original en français, pas en anglais', async () => {
    await sql`update recommendations set original_locale = 'en' where slug = 'eric-bisceglia'`;

    const fr = (await list('fr')).find((item) => item.slug === 'eric-bisceglia');
    const en = (await list('en')).find((item) => item.slug === 'eric-bisceglia');

    expect(en?.original).toBeNull();
    expect(fr?.original).toStrictEqual({ locale: 'en', paragraphs: en?.paragraphs });
  });

  it('langue d’origine sans ligne : la recommandation reste servie, original null', async () => {
    await sql`update recommendations set original_locale = 'en'`;
    await sql`delete from recommendations_translations where locale = 'en'`;

    const fr = await list('fr');

    expect(fr).toHaveLength(3);
    expect(fr.map((item) => item.original)).toEqual([null, null, null]);
  });
});
