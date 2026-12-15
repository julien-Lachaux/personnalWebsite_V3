import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  type AiOverview,
  AiOverviewPagePartsSchema,
  AiOverviewSchema,
  CvSchema,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectProblem } from './support/problem.js';
import { expectedAiOverview, fromDatabase } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

/**
 * BF-21 (brief back-007) : `GET /ai-overview` et `GET /cv` servent la tuile et la page du handoff v7,
 * validées par le contrat ; repli par ligne entier (parties comprises) ; `page_parts` invalide → 500.
 */
describe('GET /api/v1/ai-overview : tuile et page du handoff v7 (BF-21)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  const get = (url: string) => app.inject({ method: 'GET', url });

  async function overview(lang: 'fr' | 'en'): Promise<AiOverview> {
    const response = await get(`/api/v1/ai-overview?lang=${lang}`);
    expect(response.statusCode).toBe(200);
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

  async function seededParts(locale: 'fr' | 'en'): Promise<unknown> {
    const sql = openTestSql();
    try {
      const [row] = await sql<{ page_parts: unknown }[]>`
        select page_parts from ai_overview_translations where locale = ${locale}`;
      return row?.page_parts;
    } finally {
      await sql.end();
    }
  }

  const seeded = (lang: 'fr' | 'en') => fromDatabase((sql) => expectedAiOverview(sql, lang));

  it('sert en français la tuile et la page de la base', async () => {
    const fr = await overview('fr');
    const expected = await seeded('fr');

    expect(fr.tile).toStrictEqual(expected.tile);
    expect(fr.page).toStrictEqual(expected.page);
    expect((await cvOverview('fr'))?.tile).toStrictEqual(fr.tile);
    expect((await cvOverview('fr'))?.page).toStrictEqual(fr.page);
  });

  it('sert en anglais la ligne en, même structure, chiffres et URL identiques', async () => {
    const fr = await overview('fr');
    const en = await overview('en');

    const expected = await seeded('en');
    expect(en.tile).toStrictEqual(expected.tile);
    expect(en.page).toStrictEqual(expected.page);
    expect(en.tile.button).not.toBe(fr.tile.button);
    expect(en.page.closingQuestion).not.toBe(fr.page.closingQuestion);
    expect(en.page.method.steps).toHaveLength(fr.page.method.steps.length);
    expect(en.page.level.currentLevel).toBe(fr.page.level.currentLevel);
    // Mêmes chiffres ; seule la typographie change (« 100 % » en français, « 100% » en anglais).
    const digits = (overview: AiOverview) =>
      overview.page.example.figures.map((figure) => figure.value.replace(/\D/g, ''));
    expect(digits(expected).join('')).toMatch(/^\d+$/);
    expect(digits(en)).toEqual(digits(expected));
    expect(digits(fr)).toEqual(digits(en));
    expect(en.page.example.source.url).toBe(fr.page.example.source.url);
    expect(await cvOverview('en')).toStrictEqual(en);
  });

  it.each(['fr', 'en'] as const)(
    'les parties seedées (%s) sont valides contre AiOverviewPagePartsSchema',
    async (locale) => {
      const parts = await seededParts(locale);

      expect(AiOverviewPagePartsSchema.safeParse(parts).error?.issues).toBeUndefined();
      const {
        title: _t,
        intro: _i,
        closingQuestion: _q,
        ...served
      } = (await overview(locale)).page;
      expect(served).toStrictEqual(parts);
    },
  );

  it('sans ligne en, sert la ligne fr entière en anglais : tuile, page et parties', async () => {
    await alter((sql) => sql`delete from ai_overview_translations where locale = 'en'`);

    const en = await overview('en');

    const fr = await seeded('fr');
    expect(en.tile).toStrictEqual(fr.tile);
    expect(en.page).toStrictEqual(fr.page);
    expect((await cvOverview('en'))?.page).toStrictEqual(fr.page);
  });

  it('ne mélange jamais deux lignes : chaque champ vient de la ligne en modifiée', async () => {
    await alter(
      (sql) => sql`
        update ai_overview_translations
        set tile_button = 'Bouton en', page_intro = 'Chapeau en',
          page_parts = jsonb_set(page_parts, '{method,note}', '"Note en"')
        where locale = 'en'`,
    );

    const en = await overview('en');
    const fr = await overview('fr');

    expect(en.tile.button).toBe('Bouton en');
    expect(en.page.intro).toBe('Chapeau en');
    expect(en.page.method.note).toBe('Note en');
    // La ligne fr n'est pas modifiée : elle reste celle de la base.
    expect(fr.page.method.note).toBe((await seeded('fr')).page.method.note);
  });

  it.each([
    ['clé inconnue', `jsonb_set(page_parts, '{result}', '"À compléter"')`],
    ['texte vide', `jsonb_set(page_parts, '{method,note}', '""')`],
    ['niveau hors de l’échelle', `jsonb_set(page_parts, '{level,currentLevel}', '9')`],
    ['étape sans titre', `page_parts #- '{method,steps,0,title}'`],
  ])(
    'page_parts invalide (%s) : 500 problem+json générique, route et /cv',
    async (_label, value) => {
      await alter((sql) =>
        sql.unsafe(`update ai_overview_translations set page_parts = ${value} where locale = 'fr'`),
      );

      for (const url of ['/api/v1/ai-overview?lang=fr', '/api/v1/cv?lang=fr']) {
        const response = await get(url);
        const problem = expectProblem(response, 500);
        expect(problem.detail).toBe('Une erreur interne est survenue.');
        expect(response.body).not.toContain('À compléter');
      }
      // La ligne en, valide, reste servie.
      expect((await overview('en')).page.method.steps.length).toBeGreaterThan(0);
    },
  );
});
