import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, ExperienceSchema } from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  migrationsDirectory,
  openTestSql,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';
import { expectedExperiences, required } from '../support/seeded-content.js';
import { startTestApp } from '../support/test-app.js';
import { validate } from '../support/validate.js';

const ExperiencesSchema = z.array(ExperienceSchema);

/** BF-12 (brief back-004) : une expérience peut ne pas avoir de lieu (location nul, fr et en). */
describe('lieu nul d’une expérience (BF-12)', () => {
  let app: NestFastifyApplication;
  let sql: Sql;
  /** Expérience dont le test retire le lieu. */
  let target: string;

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    app = await startTestApp();
    const experiences = await expectedExperiences(sql);
    target = required(
      experiences.find((experience) => experience.location !== null),
      'une expérience avec un lieu',
    ).slug;
    await sql`
      update experiences_translations set location = null
      where experience_id = (select id from experiences where slug = ${target})`;
  });

  afterAll(async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it.each(['fr', 'en'] as const)(
    'GET /experiences sert location null pour les seules expériences sans lieu (lang=%s)',
    async (lang) => {
      const response = await app.inject({ method: 'GET', url: `/api/v1/experiences?lang=${lang}` });
      expect(response.statusCode).toBe(200);
      const experiences = validate(ExperiencesSchema, response.json());
      const expected = await expectedExperiences(sql, lang);

      const served = experiences.find((experience) => experience.slug === target);
      expect(served?.location).toBeNull();
      expect(served?.company).toBe(
        expected.find((experience) => experience.slug === target)?.company,
      );
      expect(experiences.map((experience) => [experience.slug, experience.location])).toEqual(
        expected.map((experience) => [experience.slug, experience.location]),
      );
    },
  );

  it.each(['fr', 'en'] as const)(
    'GET /cv sert location null pour l’expérience sans lieu (lang=%s)',
    async (lang) => {
      const response = await app.inject({ method: 'GET', url: `/api/v1/cv?lang=${lang}` });
      expect(response.statusCode).toBe(200);
      const cv = validate(CvSchema, response.json());

      const served = cv.experiences.find((experience) => experience.slug === target);
      expect(served?.location).toBeNull();
    },
  );

  it('seede des lieux nuls dans les deux langues à la fois et rejoue le seed deux fois sans écart', async () => {
    await resetTestDatabase();
    const read = () => sql<{ slug: string; locale: string; location: string | null }[]>`
      select e.slug, t.locale, t.location from experiences_translations t
      join experiences e on e.id = t.experience_id
      order by e.slug, t.locale`;
    const seeded = await read();
    const withoutLocation = (locale: string) =>
      seeded.filter((row) => row.locale === locale && row.location === null).map((row) => row.slug);
    expect(seeded.length).toBeGreaterThan(0);
    expect(withoutLocation('en')).toEqual(withoutLocation('fr'));

    const fingerprint = () => sql<{ hash: string }[]>`
      select md5(string_agg(t::text, '|' order by t.experience_id, t.locale)) as hash
      from experiences_translations t`;
    const before = await fingerprint();

    for (let pass = 0; pass < 2; pass += 1) {
      await runSeeds({
        databaseUrl: testDatabaseUrl(),
        directory: seedsDirectory,
        migrationsDirectory,
        log: () => undefined,
      });
    }

    expect(await read()).toEqual(seeded);
    expect(await fingerprint()).toEqual(before);
  });
});
