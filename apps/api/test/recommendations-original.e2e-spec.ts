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

  /** Slugs publiés de la base, dans l'ordre d'affichage : au moins un. */
  async function publishedSlugs(): Promise<[string, ...string[]]> {
    const [first, ...others] = await sql<{ slug: string }[]>`
      select slug from recommendations
      where published and deleted_at is null
      order by sort_order, id`;
    if (first === undefined) {
      throw new Error('prémisse absente de la base : une recommandation publiée');
    }
    return [first.slug, ...others.map((row) => row.slug)];
  }

  /** Prémisse : toutes écrites en français, chacune avec une ligne en posée par le test. */
  async function translateAll(): Promise<void> {
    await sql`update recommendations set original_locale = 'fr'`;
    await sql`delete from recommendations_translations where locale = 'en'`;
    await sql`
      insert into recommendations_translations
        (recommendation_id, locale, author_role, relationship, paragraphs)
      select id, 'en', 'Role', 'Relationship', array['Quote of ' || slug]
      from recommendations`;
  }

  it('en français, chaque citation est dans sa langue d’origine : original null', async () => {
    await sql`update recommendations set original_locale = 'fr'`;
    const slugs = await publishedSlugs();

    const fr = await list('fr');

    expect(fr.map((item) => [item.slug, item.locale, item.original])).toEqual(
      slugs.map((slug) => [slug, 'fr', null]),
    );
  });

  it('en anglais, sert la traduction avec la citation française entière', async () => {
    await translateAll();
    const slugs = await publishedSlugs();

    const fr = await list('fr');
    const en = await list('en');

    expect(en.map((item) => [item.slug, item.locale])).toEqual(slugs.map((slug) => [slug, 'en']));
    expect(en.map((item) => item.original)).toStrictEqual(
      fr.map((item) => ({ locale: 'fr', paragraphs: item.paragraphs })),
    );
    expect(en.map((item) => item.paragraphs)).toEqual(slugs.map((slug) => [`Quote of ${slug}`]));
  });

  it('sans ligne en, sert la ligne fr et aucune version originale', async () => {
    await sql`update recommendations set original_locale = 'fr'`;
    await sql`delete from recommendations_translations where locale = 'en'`;
    const slugs = await publishedSlugs();

    expect(await list('en')).toStrictEqual(await list('fr'));
    expect((await list('en')).map((item) => item.original)).toEqual(slugs.map(() => null));
  });

  it('une citation écrite en anglais porte son original en français, pas en anglais', async () => {
    await translateAll();
    const [target] = await publishedSlugs();
    await sql`update recommendations set original_locale = 'en' where slug = ${target}`;

    const fr = (await list('fr')).find((item) => item.slug === target);
    const en = (await list('en')).find((item) => item.slug === target);

    expect(en?.original).toBeNull();
    expect(fr?.original).toStrictEqual({ locale: 'en', paragraphs: [`Quote of ${target}`] });
  });

  it('langue d’origine sans ligne : la recommandation reste servie, original null', async () => {
    await sql`update recommendations set original_locale = 'en'`;
    await sql`delete from recommendations_translations where locale = 'en'`;
    const slugs = await publishedSlugs();

    const fr = await list('fr');

    expect(fr.map((item) => item.slug)).toEqual(slugs);
    expect(fr.map((item) => item.original)).toEqual(slugs.map(() => null));
  });
});
