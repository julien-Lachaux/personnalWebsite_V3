import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, EducationSchema, ExperienceSchema } from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedEducation, expectedExperiences, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const ExperiencesSchema = z.array(ExperienceSchema);
const EducationListSchema = EducationSchema.array();

/**
 * Repli de langue par ligne (DEC-1, docs/01) : si la traduction `en` d'une entité existe, elle est
 * servie entière (aucun champ complété par le français) ; sinon la ligne `fr` est servie entière.
 */
describe('repli de langue par ligne', () => {
  let app: NestFastifyApplication;
  let sql: Sql;
  /** Expérience dont la ligne `en` devient lacunaire. */
  let partial: string;
  /** Expérience dont la ligne `en` est supprimée. */
  let missing: string;
  /** Formation dont la description `en` devient nulle. */
  let target: string;

  const getJson = async (url: string): Promise<unknown> =>
    (await app.inject({ method: 'GET', url })).json();
  const experiences = async (lang: string) =>
    ExperiencesSchema.parse(await getJson(`/api/v1/experiences?lang=${lang}`));
  const education = async (lang: string) =>
    EducationListSchema.parse(await getJson(`/api/v1/education?lang=${lang}`));

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    app = await startTestApp();
    const complete = (await expectedExperiences(sql)).filter(
      (experience) => experience.logo !== null && experience.achievements.length > 0,
    );
    partial = required(complete[0]?.slug, 'une expérience avec logo et réalisations');
    missing = required(complete[1]?.slug, 'une deuxième expérience avec logo et réalisations');
    target = required((await expectedEducation(sql))[0]?.slug, 'une formation');
    // Une ligne `en` volontairement lacunaire (champs nuls, tableau vide) alors que le français est
    // complet ; une autre expérience sans ligne `en` ; une formation sans description `en`.
    await sql`
      update experiences_translations
      set location = null, stack_label = null, achievements = '{}', logo_alt = null
      where locale = 'en'
        and experience_id = (select id from experiences where slug = ${partial})`;
    await sql`
      delete from experiences_translations
      where locale = 'en'
        and experience_id = (select id from experiences where slug = ${missing})`;
    await sql`
      update education_translations
      set description = case when locale = 'fr' then 'Description témoin' end
      where education_id = (select id from education where slug = ${target})`;
    // Formation témoin : ses deux lignes portent une description.
    await sql`
      insert into education (slug, institution, year_start, sort_order)
      values ('qa-temoin', 'QA', 2000, 1000)`;
    await sql`
      insert into education_translations (education_id, locale, title, description)
      select e.id, v.locale, v.title, v.description
      from education e, (values ('fr', 'Témoin', 'Description FR'), ('en', 'Witness', 'Description EN'))
        as v (locale, title, description)
      where e.slug = 'qa-temoin'`;
  });

  afterAll(async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    await resetTestDatabase();
  });

  it('sert la ligne en entière : aucun champ nul de la ligne en n’est complété par le français', async () => {
    const fr = (await experiences('fr')).find((item) => item.slug === partial);
    const en = (await experiences('en')).find((item) => item.slug === partial);

    expect(fr?.achievements.length).toBeGreaterThan(0);
    expect(fr?.logo).not.toBeNull();
    expect(en).toMatchObject({ location: null, stackLabel: null, achievements: [], logo: null });
    expect(en?.summary).not.toBe(fr?.summary);
  });

  it('sert la ligne fr entière quand la traduction en de l’entité n’existe pas', async () => {
    const fr = (await experiences('fr')).find((item) => item.slug === missing);
    const en = (await experiences('en')).find((item) => item.slug === missing);

    expect(en).toBeDefined();
    const { skills: enSkills, ...enRest } = en!;
    const { skills: frSkills, ...frRest } = fr!;
    expect(enRest).toEqual(frRest);
    expect(enRest.achievements.length).toBeGreaterThan(0);
    expect(enSkills.map((skill) => skill.slug)).toEqual(frSkills.map((skill) => skill.slug));
  });

  it('applique la même règle aux autres ressources (formations)', async () => {
    const fr = (await education('fr')).find((item) => item.slug === target);
    const en = await education('en');
    const enTarget = en.find((item) => item.slug === target);

    expect(fr?.description).not.toBeNull();
    expect(enTarget).toMatchObject({ slug: target, description: null });
    expect(enTarget?.title).not.toBe(fr?.title);
    expect(en.find((item) => item.slug === 'qa-temoin')?.description).toBe('Description EN');
  });

  it('GET /cv suit la même règle que les ressources', async () => {
    const cv = CvSchema.parse(await getJson('/api/v1/cv?lang=en'));

    expect(cv.experiences.find((item) => item.slug === partial)).toMatchObject({
      location: null,
      achievements: [],
      logo: null,
    });
  });
});
