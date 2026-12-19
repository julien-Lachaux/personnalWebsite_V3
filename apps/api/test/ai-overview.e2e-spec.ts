import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { type AiOverview, AiOverviewSchema, CvSchema } from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AI_OVERVIEW_REPOSITORY } from '../src/application/ai-overview/ports/ai-overview-repository.port.js';
import { openTestSql, resetTestDatabase } from './support/database.js';
import { appWithOverrides } from './support/override-app.js';
import { expectProblem } from './support/problem.js';
import { expectedAiOverview, fromDatabase } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

describe('GET /api/v1/ai-overview (BF-5, BF-33)', () => {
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

  async function overview(lang?: 'fr' | 'en'): Promise<AiOverview> {
    const url = lang === undefined ? '/api/v1/ai-overview' : `/api/v1/ai-overview?lang=${lang}`;
    const response = await get(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    return validate(AiOverviewSchema, response.json());
  }

  async function cvOverview(lang: 'fr' | 'en'): Promise<AiOverview | null> {
    const response = await get(`/api/v1/cv?lang=${lang}`);
    expect(response.statusCode).toBe(200);
    return validate(CvSchema, response.json()).aiOverview;
  }

  async function alter(statement: (sql: Sql) => Promise<unknown>): Promise<void> {
    const sql = openTestSql();
    try {
      await statement(sql);
    } finally {
      await sql.end();
    }
  }

  const seeded = (lang: 'fr' | 'en' = 'fr') => fromDatabase((sql) => expectedAiOverview(sql, lang));

  describe('base seedée', () => {
    it('sert la tuile et la page en français par défaut', async () => {
      const fr = await overview();

      expect(fr).toStrictEqual(await seeded());
      expect(await overview('fr')).toStrictEqual(fr);
    });

    it('?lang=en sert la ligne en entière, tuile et page', async () => {
      const fr = await overview('fr');
      const en = await overview('en');

      expect(en).toStrictEqual(await seeded('en'));
      expect(en.tile.button).not.toBe(fr.tile.button);
      expect(en.page.intro).not.toBe(fr.page.intro);
      expect(en.page.level.currentLevel).toBe(fr.page.level.currentLevel);
      expect(en.page.method.steps).toHaveLength(fr.page.method.steps.length);
    });

    it.each(['fr', 'en'] as const)('cv.aiOverview est égal à la route (lang=%s)', async (lang) => {
      expect(await cvOverview(lang)).toStrictEqual(await overview(lang));
    });

    it('?lang=de : 400 problem+json', async () => {
      const problem = expectProblem(await get('/api/v1/ai-overview?lang=de'), 400);

      expect(problem.instance).toBe('/api/v1/ai-overview?lang=de');
    });

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
      '%s : 405 problem+json avec Allow',
      async (method) => {
        const response = await app.inject({ method, url: '/api/v1/ai-overview' });

        expectProblem(response, 405);
        expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
      },
    );
  });

  describe('contenu modifié par le test', () => {
    beforeEach(async () => {
      await resetTestDatabase();
    });

    it('sans ligne en, ?lang=en sert la ligne fr entière, route et /cv', async () => {
      await alter((sql) => sql`delete from ai_overview_translations where locale = 'en'`);

      const en = await overview('en');

      expect(en).toStrictEqual(await seeded('fr'));
      expect(en).toStrictEqual(await overview('fr'));
      expect(await cvOverview('en')).toStrictEqual(en);
    });

    it.each([
      ['marquée deleted_at', 'update ai_overview set deleted_at = now()'],
      ['absente', 'delete from ai_overview'],
      ['sans traduction fr', "delete from ai_overview_translations where locale = 'fr'"],
    ])('section %s : 404 problem+json, et aiOverview null dans /cv', async (_label, statement) => {
      await alter((sql) => sql.unsafe(statement));

      for (const lang of ['fr', 'en'] as const) {
        const problem = expectProblem(await get(`/api/v1/ai-overview?lang=${lang}`), 404);
        expect(problem.detail).toBe('Section IA « ai-overview » introuvable.');
        expect(await cvOverview(lang)).toBeNull();
      }
    });
  });

  it('un dépôt en échec donne un 500 problem+json générique, route et /cv', async () => {
    const failing = await appWithOverrides([
      [
        AI_OVERVIEW_REPOSITORY,
        { findAiOverview: () => Promise.reject(new Error('secret-interne')) },
      ],
    ]);
    try {
      for (const url of ['/api/v1/ai-overview', '/api/v1/cv']) {
        const response = await failing.inject({ method: 'GET', url });

        expectProblem(response, 500);
        expect(response.body).not.toContain('secret-interne');
      }
    } finally {
      await failing.close();
    }
  });
});
