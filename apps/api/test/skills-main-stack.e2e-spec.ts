import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  CvSchema,
  ExperienceSchema,
  ProjectSchema,
  type Skill,
  SkillGroupSchema,
  SkillSchema,
} from '@siteperso/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { withFixture } from './support/fixtures.js';
import {
  expectedExperiences,
  expectedSkills,
  fromDatabase,
  required,
} from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

/** `rang:slug` des compétences de la stack principale, triées par rang. */
function mainStack(skills: readonly Pick<Skill, 'slug' | 'mainStackOrder'>[]): string[] {
  return skills
    .filter((skill) => skill.mainStackOrder !== null)
    .sort((a, b) => (a.mainStackOrder ?? 0) - (b.mainStackOrder ?? 0))
    .map((skill) => `${skill.mainStackOrder}:${skill.slug}`);
}

describe('mainStackOrder des compétences (BF-3)', () => {
  let app: NestFastifyApplication;
  /** Compétences de la base, stack principale et une compétence hors stack. */
  let rows: Skill[];
  let stack: string[];
  let ranked: string;
  let unranked: string;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
    rows = await fromDatabase((sql) => expectedSkills(sql));
    stack = mainStack(rows);
    ranked = required(rows.find((skill) => skill.mainStackOrder === 1)?.slug, 'un rang 1');
    unranked = required(
      rows.find((skill) => skill.mainStackOrder === null)?.slug,
      'une compétence hors stack principale',
    );
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  async function json<S extends z.ZodType>(schema: S, url: string): Promise<z.output<S>> {
    const response = await app.inject({ method: 'GET', url });
    expect(response.statusCode, url).toBe(200);
    return validate(schema, response.json());
  }

  describe.each(['fr', 'en'] as const)('lang=%s', (lang) => {
    it('/skills : les rangs de la base, de 1 à n, null pour toutes les autres', async () => {
      const skills = await json(z.array(SkillSchema), `/api/v1/skills?lang=${lang}`);

      expect(stack.map((entry) => Number(entry.split(':')[0]))).toEqual(
        stack.map((_entry, index) => index + 1),
      );
      expect(mainStack(skills)).toEqual(stack);
      expect(skills.filter((skill) => skill.mainStackOrder === null)).toHaveLength(
        skills.length - stack.length,
      );
    });

    it('/skills : la précision de stack de la ligne servie, lue en base', async () => {
      try {
        // La prémisse est fabriquée : une précision distincte par langue.
        await fromDatabase(
          (sql) => sql`
            update skills_translations set main_stack_note = 'qa-precision-' || locale
            where skill_id = (select id from skills where slug = ${ranked})`,
        );
        const notes = await fromDatabase(
          (sql) => sql<{ slug: string; note: string | null }[]>`
            select s.slug, t.main_stack_note as note
            from skills s
            join lateral (
              select * from skills_translations x
              where x.skill_id = s.id and x.locale in ('fr', ${lang})
              order by (x.locale = ${lang}) desc
              limit 1
            ) t on true`,
        );
        const noteOf = new Map(notes.map((row) => [row.slug, row.note]));

        const skills = await json(z.array(SkillSchema), `/api/v1/skills?lang=${lang}`);

        expect(noteOf.get(ranked)).toBe(`qa-precision-${lang}`);
        expect(skills.map((skill) => [skill.slug, skill.mainStackNote])).toEqual(
          skills.map((skill) => [skill.slug, noteOf.get(skill.slug)]),
        );
      } finally {
        await resetTestDatabase();
      }
    });

    it('/skill-groups et /cv portent les mêmes rangs', async () => {
      const groups = await json(z.array(SkillGroupSchema), `/api/v1/skill-groups?lang=${lang}`);
      const cv = await json(CvSchema, `/api/v1/cv?lang=${lang}`);

      expect(mainStack(groups.flatMap((group) => group.skills))).toEqual(stack);
      expect(cv.skillGroups).toStrictEqual(groups);
    });

    it('/experiences : une compétence liée garde son rang', async () => {
      const experiences = await json(z.array(ExperienceSchema), `/api/v1/experiences?lang=${lang}`);
      const linked = await fromDatabase((sql) => expectedExperiences(sql, lang));
      // Une expérience qui mêle compétences de la stack principale et hors stack.
      const target = required(
        linked.find(
          (experience) =>
            experience.skills.some((skill) => skill.mainStackOrder !== null) &&
            experience.skills.some((skill) => skill.mainStackOrder === null),
        ),
        'une expérience mêlant les deux',
      );
      const served = experiences.find((experience) => experience.slug === target.slug);

      expect(served?.skills.map((skill) => [skill.slug, skill.mainStackOrder])).toEqual(
        target.skills.map((skill) => [skill.slug, skill.mainStackOrder]),
      );
    });
  });

  it('/projects : une compétence liée à un projet porte aussi son rang', async () => {
    await withFixture(
      async (sql) => {
        // sort_order -1 : devant les projets du seed, pour être le premier de la liste.
        await sql`
          insert into projects (slug, year, sort_order, status, started_on)
          values ('qa-projet-stack', 2026, -1, 'done', '2026-01-01')`;
        await sql`
          insert into projects_translations (project_id, locale, title, description)
          select id, 'fr', 'Projet', 'Description' from projects where slug = 'qa-projet-stack'`;
        await sql`
          insert into project_skills (project_id, skill_id, sort_order)
          select p.id, s.id, v.sort_order
          from projects p, skills s,
            (values (${ranked}, 1), (${unranked}, 2)) as v (slug, sort_order)
          where p.slug = 'qa-projet-stack' and s.slug = v.slug`;
      },
      async () => {
        const projects = await json(z.array(ProjectSchema), '/api/v1/projects');
        const project = projects.find((item) => item.slug === 'qa-projet-stack');

        expect(project?.skills.map((skill) => [skill.slug, skill.mainStackOrder])).toEqual([
          [ranked, 1],
          [unranked, null],
        ]);
      },
    );
  });

  it('suit la colonne skills.main_stack_order', async () => {
    const last = required(stack.at(-1), 'une stack principale');
    const rank = stack.length;
    const removed = last.slice(last.indexOf(':') + 1);
    const sql = openTestSql();
    try {
      await sql`update skills set main_stack_order = null where slug = ${removed}`;
      await sql`update skills set main_stack_order = ${rank} where slug = ${unranked}`;
    } finally {
      await sql.end();
    }

    const skills = await json(z.array(SkillSchema), '/api/v1/skills');

    expect(mainStack(skills)).toEqual([...stack.slice(0, -1), `${rank}:${unranked}`]);
    expect(skills.find((skill) => skill.slug === removed)?.mainStackOrder).toBeNull();
  });
});
