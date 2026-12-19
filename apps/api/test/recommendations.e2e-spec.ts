import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, type Recommendation, RecommendationSchema } from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { RECOMMENDATIONS_REPOSITORY } from '../src/application/recommendations/ports/recommendations-repository.port.js';
import { openTestSql, resetTestDatabase } from './support/database.js';
import { appWithOverrides } from './support/override-app.js';
import { expectProblem } from './support/problem.js';
import { expectedRecommendations, fromDatabase, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

const RecommendationsSchema = z.array(RecommendationSchema);

const seeded = (lang: 'fr' | 'en' = 'fr') =>
  fromDatabase((sql) => expectedRecommendations(sql, lang));

/**
 * Avec la version originale attendue (docs/01), lue en base : la ligne de la langue d'origine, ou
 * null si la ligne servie est déjà dans cette langue ou si elle manque.
 */
async function seededWithOriginal(lang: 'fr' | 'en' = 'fr'): Promise<Recommendation[]> {
  const rows = await seeded(lang);
  const origins = await fromDatabase(
    (sql) => sql<{ slug: string; locale: 'fr' | 'en'; paragraphs: string[] }[]>`
      select e.slug, t.locale, t.paragraphs
      from recommendations e
      join recommendations_translations t
        on t.recommendation_id = e.id and t.locale = e.original_locale`,
  );
  return rows.map((row) => {
    const origin = origins.find((found) => found.slug === row.slug);
    const original =
      origin === undefined || origin.locale === row.locale
        ? null
        : { locale: origin.locale, paragraphs: origin.paragraphs };
    return { ...row, original };
  });
}

/** Slugs de la base, dans l'ordre d'affichage : au moins trois pour les cas qui les modifient. */
async function seededSlugs(): Promise<[string, string, string, ...string[]]> {
  const [first, second, third, ...others] = (await seeded()).map((r) => r.slug);
  const premise = 'trois recommandations';
  return [required(first, premise), required(second, premise), required(third, premise), ...others];
}

describe('GET /api/v1/recommendations (BF-4)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  const get = (url: string) => app.inject({ method: 'GET', url });

  async function list(lang?: 'fr' | 'en'): Promise<Recommendation[]> {
    const url =
      lang === undefined ? '/api/v1/recommendations' : `/api/v1/recommendations?lang=${lang}`;
    const response = await get(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    return validate(RecommendationsSchema, response.json());
  }

  async function alter(statement: (sql: Sql) => Promise<unknown>): Promise<void> {
    const sql = openTestSql();
    try {
      await statement(sql);
    } finally {
      await sql.end();
    }
  }

  describe('base seedée', () => {
    it('sert les recommandations de la base en français, par sort_order, avec leurs dates', async () => {
      const recommendations = await list();
      const rows = await seededWithOriginal();

      expect(rows.length).toBeGreaterThan(0);
      expect(recommendations).toStrictEqual(rows);
      expect(recommendations.every((r) => r.locale === 'fr')).toBe(true);
      expect(await list('fr')).toStrictEqual(recommendations);
    });

    it('?lang=en sert la ligne en de la base, sinon la ligne fr entière, locale fr', async () => {
      expect(await list('en')).toStrictEqual(await seededWithOriginal('en'));
      // La prémisse est fabriquée : aucune citation traduite.
      await alter((sql) => sql`delete from recommendations_translations where locale = 'en'`);
      try {
        expect(await list('en')).toStrictEqual(await list('fr'));
      } finally {
        await resetTestDatabase();
      }
    });

    it.each(['fr', 'en'] as const)(
      'cv.recommendations est égal à la route (lang=%s)',
      async (lang) => {
        const cv = validate(CvSchema, (await get(`/api/v1/cv?lang=${lang}`)).json());

        expect(cv.recommendations).toStrictEqual(await list(lang));
      },
    );

    it('?lang=de : 400 problem+json', async () => {
      const problem = expectProblem(await get('/api/v1/recommendations?lang=de'), 400);

      expect(problem.instance).toBe('/api/v1/recommendations?lang=de');
    });

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
      '%s : 405 problem+json avec Allow',
      async (method) => {
        const response = await app.inject({ method, url: '/api/v1/recommendations' });

        expectProblem(response, 405);
        expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
      },
    );

    it('ne contient ni e-mail ni téléphone (hors dates YYYY-MM-DD)', async () => {
      const response = await get('/api/v1/recommendations');
      const texts = JSON.stringify(
        (await list()).map(({ recommendedOn: _date, ...texts }) => texts),
      );

      expect(response.body).not.toMatch(/@/);
      expect(texts).not.toMatch(/\+?\d[\d .-]{8,}\d/);
    });
  });

  describe('contenu modifié par le test', () => {
    beforeEach(async () => {
      await resetTestDatabase();
    });

    it('une ligne en existante est servie entière en ?lang=en, avec locale en', async () => {
      const [, translated] = await seededSlugs();
      await alter(async (sql) => {
        await sql`delete from recommendations_translations where locale = 'en'`;
        await sql`
          insert into recommendations_translations
            (recommendation_id, locale, author_role, relationship, paragraphs)
          select id, 'en', 'Interim CTO', 'Direct manager', array['First.', 'Second.']
          from recommendations where slug = ${translated}`;
        await sql`update recommendations set original_locale = 'fr' where slug = ${translated}`;
      });

      const fr = await list('fr');
      const en = await list('en');

      expect(en[1]).toStrictEqual({
        ...fr[1],
        authorRole: 'Interim CTO',
        relationship: 'Direct manager',
        paragraphs: ['First.', 'Second.'],
        locale: 'en',
        original: { locale: 'fr', paragraphs: fr[1]?.paragraphs },
      });
      expect(fr[1]?.locale).toBe('fr');
      expect([en[0], en[2]]).toStrictEqual([fr[0], fr[2]]);
      const cv = validate(CvSchema, (await get('/api/v1/cv?lang=en')).json());
      expect(cv.recommendations).toStrictEqual(en);
    });

    it('suit sort_order, puis id à égalité', async () => {
      // Trois lignes prises dans l'ordre de leurs identifiants : la première passe après les deux
      // autres, à égalité entre elles.
      const [first, second, third] = await seededSlugs();
      const byId = await fromDatabase(async (sql) => {
        const rows = await sql<{ slug: string }[]>`
          select slug from recommendations where slug in ${sql([first, second, third])} order by id`;
        return rows.map((row) => row.slug);
      });
      const [low, middle, high] = byId;
      await alter(async (sql) => {
        await sql`update recommendations set sort_order = 100`;
        await sql`
          update recommendations set sort_order = case slug when ${low!} then 5 else 0 end
          where slug in ${sql(byId)}`;
      });

      expect((await list()).map((r) => r.slug).slice(0, 3)).toEqual([middle, high, low]);
    });

    it('exclut une recommandation non publiée, de la route comme de /cv', async () => {
      const slugs = await seededSlugs();
      const hidden = slugs[1];
      await alter(
        (sql) => sql`update recommendations set published = false where slug = ${hidden}`,
      );
      const remaining = slugs.filter((slug) => slug !== hidden);

      expect((await list()).map((r) => r.slug)).toEqual(remaining);
      const cv = validate(CvSchema, (await get('/api/v1/cv')).json());
      expect(cv.recommendations.map((r) => r.slug)).toEqual(remaining);
    });

    it('n’envoie jamais une recommandation marquée deleted_at, ni sa traduction en', async () => {
      const [deleted, ...remaining] = await seededSlugs();
      await alter(async (sql) => {
        await sql`delete from recommendations_translations where locale = 'en'`;
        await sql`
          insert into recommendations_translations
            (recommendation_id, locale, author_role, relationship, paragraphs)
          select id, 'en', 'Role', 'Relation', array['Text.']
          from recommendations where slug = ${deleted}`;
        await sql`update recommendations set deleted_at = now() where slug = ${deleted}`;
      });

      for (const lang of ['fr', 'en'] as const) {
        expect((await list(lang)).map((r) => r.slug)).toEqual(remaining);
        const cv = validate(CvSchema, (await get(`/api/v1/cv?lang=${lang}`)).json());
        expect(cv.recommendations.map((r) => r.slug)).toEqual(remaining);
      }
    });

    it('sans recommandation : liste vide, et /cv reste servi', async () => {
      await alter((sql) => sql`delete from recommendations`);

      expect(await list()).toEqual([]);
      const cv = validate(CvSchema, (await get('/api/v1/cv')).json());
      expect(cv.recommendations).toEqual([]);
    });
  });

  it('un dépôt en échec donne un 500 problem+json générique, route et /cv', async () => {
    const failing = await appWithOverrides([
      [
        RECOMMENDATIONS_REPOSITORY,
        { findAllPublished: () => Promise.reject(new Error('secret-interne')) },
      ],
    ]);
    try {
      for (const url of ['/api/v1/recommendations', '/api/v1/cv']) {
        const response = await failing.inject({ method: 'GET', url });

        expectProblem(response, 500);
        expect(response.body).not.toContain('secret-interne');
      }
    } finally {
      await failing.close();
    }
  });
});
