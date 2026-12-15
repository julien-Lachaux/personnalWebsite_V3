import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, type Profile, ProfileSchema } from '@siteperso/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedProfile, fromDatabase } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

/**
 * BF-18 (brief back-007) : `GET /profile` et `GET /cv` servent `seekingFormatShort`, la ligne courte
 * de la tuile Statut, depuis la même ligne de traduction que les autres champs (repli par ligne).
 */
describe('GET /api/v1/profile : ligne courte de la tuile Statut (BF-18)', () => {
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

  async function profile(lang: 'fr' | 'en'): Promise<Profile> {
    const response = await get(`/api/v1/profile?lang=${lang}`);
    expect(response.statusCode).toBe(200);
    return validate(ProfileSchema, response.json());
  }

  async function cvProfile(lang: 'fr' | 'en'): Promise<Profile> {
    const response = await get(`/api/v1/cv?lang=${lang}`);
    expect(response.statusCode).toBe(200);
    return validate(CvSchema, response.json()).profile;
  }

  const seeded = (lang: 'fr' | 'en') => fromDatabase((sql) => expectedProfile(sql, lang));

  it('sert la ligne courte de la base en français, distincte du format complet', async () => {
    const fr = await profile('fr');
    const expected = await seeded('fr');

    expect(fr.seekingFormatShort).toBe(expected.seekingFormatShort);
    expect(fr.seekingFormat).toBe(expected.seekingFormat);
    expect(fr.seekingFormatShort).not.toBe(fr.seekingFormat);
    expect((await cvProfile('fr')).seekingFormatShort).toBe(expected.seekingFormatShort);
  });

  it('sert la traduction anglaise de la ligne en', async () => {
    const { seekingFormatShort } = await seeded('en');

    expect(seekingFormatShort).not.toBe((await seeded('fr')).seekingFormatShort);
    expect((await profile('en')).seekingFormatShort).toBe(seekingFormatShort);
    expect((await cvProfile('en')).seekingFormatShort).toBe(seekingFormatShort);
  });

  it('sert la valeur de la base, pas une constante', async () => {
    const sql = openTestSql();
    try {
      await sql`update profile_translations set seeking_format_short = 'Court en' where locale = 'en'`;
    } finally {
      await sql.end();
    }

    expect((await profile('en')).seekingFormatShort).toBe('Court en');
    expect((await profile('fr')).seekingFormatShort).toBe((await seeded('fr')).seekingFormatShort);
  });

  it('sans ligne en, sert la ligne courte française avec le reste de la ligne fr', async () => {
    const sql = openTestSql();
    try {
      await sql`delete from profile_translations where locale = 'en'`;
    } finally {
      await sql.end();
    }

    const en = await profile('en');

    expect(en.seekingFormatShort).toBe((await seeded('fr')).seekingFormatShort);
    expect(en).toStrictEqual(await profile('fr'));
  });
});
