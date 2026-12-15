import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, type Experience, ExperienceSchema } from '@siteperso/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedExperiences, fromDatabase, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

const ExperiencesSchema = z.array(ExperienceSchema);

const expected = (lang: 'fr' | 'en' = 'fr') =>
  fromDatabase((sql) => expectedExperiences(sql, lang));

/** Liens cachés (BF-2) : mots-clés du filtre, absents de la pile, par expérience. */
function hiddenLinks(experiences: Experience[]): Record<string, string[]> {
  const hidden: Record<string, string[]> = {};
  for (const experience of experiences) {
    const slugs = experience.skills.filter((s) => !s.shownInStack).map((s) => s.slug);
    if (slugs.length > 0) {
      hidden[experience.slug] = slugs;
    }
  }
  return hidden;
}

/** `[slug, shownInStack]` de chaque compétence d'une expérience, dans l'ordre servi. */
function links(experiences: Experience[], slug: string): [string, boolean][] {
  const experience = experiences.find((candidate) => candidate.slug === slug);
  return (experience?.skills ?? []).map((skill) => [skill.slug, skill.shownInStack]);
}

/** Une expérience de la base qui porte à la fois des puces et des mots-clés cachés. */
function mixed(experiences: Experience[]): string {
  return required(
    experiences.find(
      (experience) =>
        experience.skills.some((skill) => skill.shownInStack) &&
        experience.skills.some((skill) => !skill.shownInStack),
    )?.slug,
    'une expérience avec puces et mots-clés cachés',
  );
}

describe('compétences d’une expérience : shownInStack (BF-2)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  async function experiences(lang: 'fr' | 'en'): Promise<Experience[]> {
    const response = await app.inject({ method: 'GET', url: `/api/v1/experiences?lang=${lang}` });
    expect(response.statusCode).toBe(200);
    return validate(ExperiencesSchema, response.json());
  }

  it.each(['fr', 'en'] as const)(
    'puces et mots-clés cachés, dans l’ordre de sort_order (lang=%s)',
    async (lang) => {
      const rows = await expected(lang);
      const slug = mixed(rows);

      expect(links(await experiences(lang), slug)).toEqual(links(rows, slug));
    },
  );

  it.each(['fr', 'en'] as const)(
    'les liens cachés sont exactement ceux de la base, toutes expériences confondues (lang=%s)',
    async (lang) => {
      const rows = hiddenLinks(await expected(lang));

      expect(Object.keys(rows).length).toBeGreaterThan(0);
      expect(hiddenLinks(await experiences(lang))).toEqual(rows);
    },
  );

  it.each(['fr', 'en'] as const)('cv.experiences porte les mêmes liens (lang=%s)', async (lang) => {
    const cv = validate(
      CvSchema,
      (await app.inject({ method: 'GET', url: `/api/v1/cv?lang=${lang}` })).json(),
    );
    const rows = await expected(lang);
    const slug = mixed(rows);

    expect(cv.experiences).toStrictEqual(await experiences(lang));
    expect(links(cv.experiences, slug)).toEqual(links(rows, slug));
  });

  it('suit la colonne experience_skills.shown_in_stack, sans changer l’ordre', async () => {
    const rows = await expected();
    const slug = mixed(rows);
    const before = links(rows, slug);
    const shown = required(
      before.find(([, isShown]) => isShown),
      'une puce',
    )[0];
    const concealed = required(
      before.find(([, isShown]) => !isShown),
      'un mot-clé caché',
    )[0];
    const sql = openTestSql();
    try {
      await sql`
        update experience_skills set shown_in_stack = not shown_in_stack
        where experience_id = (select id from experiences where slug = ${slug})
          and skill_id in (select id from skills where slug in ${sql([shown, concealed])})`;
    } finally {
      await sql.end();
    }

    const after = links(await experiences('fr'), slug);

    expect(after).toEqual(
      before.map(([skill, isShown]) => [
        skill,
        skill === shown || skill === concealed ? !isShown : isShown,
      ]),
    );
  });
});
