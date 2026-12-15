import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { LanguageSchema, PROBLEM_JSON_CONTENT_TYPE } from '@siteperso/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedLanguages, fromDatabase, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const LanguagesSchema = z.array(LanguageSchema);

async function get(app: NestFastifyApplication, lang?: string) {
  const url = lang === undefined ? '/api/v1/languages' : `/api/v1/languages?lang=${lang}`;
  return app.inject({ method: 'GET', url });
}

describe('GET /api/v1/languages', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  const expected = (lang: 'fr' | 'en' = 'fr') =>
    fromDatabase((sql) => expectedLanguages(sql, lang));

  it('répond 200 avec les langues de la base, validées par le contrat strict', async () => {
    const response = await get(app);

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    const languages = await expected();
    expect(languages.length).toBeGreaterThan(0);
    expect(LanguagesSchema.parse(response.json())).toMatchObject(languages);
  });

  it('sert le cefrLevel et l’ordre de la base, nul compris', async () => {
    const languages = LanguagesSchema.parse((await get(app)).json());
    const rows = await expected();

    expect(languages.map(({ code, cefrLevel }) => [code, cefrLevel])).toEqual(
      rows.map(({ code, cefrLevel }) => [code, cefrLevel]),
    );
    // Les deux formes de cefrLevel doivent rester représentées dans le contenu.
    expect(rows.some((row) => row.cefrLevel === null)).toBe(true);
    expect(rows.some((row) => row.cefrLevel !== null)).toBe(true);
  });

  it('?lang=en renvoie les libellés en anglais', async () => {
    const fr = LanguagesSchema.parse((await get(app, 'fr')).json());
    const en = LanguagesSchema.parse((await get(app, 'en')).json());

    expect(en.map((language) => language.slug)).toEqual(fr.map((language) => language.slug));
    expect(en[0]?.name).not.toBe(fr[0]?.name);
    expect(en).toMatchObject(await expected('en'));
  });

  it('?lang=de répond 400 problem+json', async () => {
    const response = await get(app, 'de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
  });

  describe('avec des modifications de la base', () => {
    let hidden: string;
    let kept: string[];

    beforeAll(async () => {
      const [first, ...others] = (await expected()).map((language) => language.slug);
      hidden = required(first, 'une langue publiée');
      kept = others;
      const untranslated = required(others[0], 'deux langues publiées');
      const sql = openTestSql();
      try {
        await sql`
          delete from languages_translations
          where locale = 'en'
            and language_id = (select id from languages where slug = ${untranslated})`;
        await sql`update languages set published = false where slug = ${hidden}`;
      } finally {
        await sql.end();
      }
    });

    it('exclut la langue non publiée', async () => {
      const languages = LanguagesSchema.parse((await get(app)).json());

      expect(languages.map((language) => language.slug)).not.toContain(hidden);
      expect(languages.map((language) => language.slug)).toEqual(kept);
    });

    it('?lang=en se replie sur le français quand la ligne en manque', async () => {
      const fr = LanguagesSchema.parse((await get(app, 'fr')).json());
      const en = LanguagesSchema.parse((await get(app, 'en')).json());

      expect(en).toEqual(fr);
      expect(en[0]?.name).toBe((await expected('fr'))[0]?.name);
    });
  });
});
