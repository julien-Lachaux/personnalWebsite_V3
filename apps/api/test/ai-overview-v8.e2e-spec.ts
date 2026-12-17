import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  type AiOverview,
  AiOverviewPageSchema,
  AiOverviewSchema,
  CvSchema,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectProblem } from './support/problem.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

/**
 * BF-32, BF-33 : `GET /ai-overview` et `GET /cv` servent la page IA v8 dans le seul champ `page`,
 * comparée à la base (colonne `page`) et non à une copie du texte ; repli par ligne ; `page`
 * invalide → 500.
 */
describe('page IA v8 servie par l’API (BF-32, BF-33)', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await app.close();
    await resetTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  const get = (url: string) => app.inject({ method: 'GET', url });

  async function served(lang: 'fr' | 'en'): Promise<AiOverview> {
    const response = await get(`/api/v1/ai-overview?lang=${lang}`);
    expect(response.statusCode).toBe(200);
    return validate(AiOverviewSchema, response.json());
  }

  async function servedByCv(lang: 'fr' | 'en'): Promise<AiOverview | null> {
    const response = await get(`/api/v1/cv?lang=${lang}`);
    expect(response.statusCode).toBe(200);
    return validate(CvSchema, response.json()).aiOverview;
  }

  async function stored(locale: 'fr' | 'en'): Promise<unknown> {
    const [row] = await sql<{ page: unknown }[]>`
      select page from ai_overview_translations where locale = ${locale}`;
    return row?.page;
  }

  it.each(['fr', 'en'] as const)(
    'sert la page de la ligne %s, route et /cv, conforme au contrat',
    async (lang) => {
      const expected = await stored(lang);
      expect(AiOverviewPageSchema.safeParse(expected).error?.issues).toBeUndefined();

      expect((await served(lang)).page).toStrictEqual(expected);
      expect((await servedByCv(lang))?.page).toStrictEqual(expected);
    },
  );

  it.each(['fr', 'en'] as const)('ne sert que tile et page (%s), route et /cv', async (lang) => {
    for (const url of [`/api/v1/ai-overview?lang=${lang}`, `/api/v1/cv?lang=${lang}`]) {
      const body = (await get(url)).json<{ aiOverview?: object }>();

      expect(Object.keys(body.aiOverview ?? body).sort(), url).toEqual(['page', 'tile']);
    }
  });

  it('sert deux pages différentes en français et en anglais', async () => {
    const fr = (await served('fr')).page;
    const en = (await served('en')).page;

    expect(en.intro).not.toBe(fr.intro);
    expect(en.level.currentLevel).toBe(fr.level.currentLevel);
  });

  it('sans ligne en, sert la page de la ligne fr entière en anglais', async () => {
    await sql`delete from ai_overview_translations where locale = 'en'`;

    const expected = await stored('fr');

    expect((await served('en')).page).toStrictEqual(expected);
    expect((await servedByCv('en'))?.page).toStrictEqual(expected);
  });

  it('ne mélange jamais deux lignes : la page vient de la ligne en modifiée', async () => {
    const french = await stored('fr');
    await sql`
      update ai_overview_translations set page = jsonb_set(page, '{intro}', '"Chapeau en"')
      where locale = 'en'`;

    expect((await served('en')).page).toStrictEqual(await stored('en'));
    expect((await served('en')).page.intro).toBe('Chapeau en');
    expect((await served('fr')).page).toStrictEqual(french);
  });

  it.each([
    ['clé inconnue', `jsonb_set(page, '{level,result}', '"À compléter"')`],
    ['texte vide', `jsonb_set(page, '{intro}', '""')`],
    ['niveau hors de l’échelle', `jsonb_set(page, '{level,currentLevel}', '9')`],
    ['étape sans titre', `page #- '{method,steps,0,title}'`],
  ])('page invalide (%s) : 500 problem+json générique, route et /cv', async (_label, value) => {
    await sql.unsafe(`update ai_overview_translations set page = ${value} where locale = 'fr'`);

    for (const url of ['/api/v1/ai-overview?lang=fr', '/api/v1/cv?lang=fr']) {
      const response = await get(url);
      const problem = expectProblem(response, 500);
      expect(problem.detail).toBe('Une erreur interne est survenue.');
      expect(response.body).not.toContain('À compléter');
    }
    // La ligne en, valide, reste servie.
    expect((await served('en')).page).toStrictEqual(await stored('en'));
  });
});
