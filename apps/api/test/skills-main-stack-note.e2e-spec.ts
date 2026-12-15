import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, type Skill, SkillGroupSchema, SkillSchema } from '@siteperso/contracts';
import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

const SkillsSchema = z.array(SkillSchema);
const GroupsSchema = z.array(SkillGroupSchema);

describe('précision de la stack principale (BF-26)', () => {
  let app: NestFastifyApplication;
  let sql: Sql;

  beforeAll(async () => {
    app = await startTestApp();
    sql = openTestSql();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
    await app.close();
    await resetTestDatabase();
  });

  async function get(url: string): Promise<unknown> {
    const response = await app.inject({ method: 'GET', url });
    expect(response.statusCode).toBe(200);
    return response.json();
  }

  const noted = (skills: Skill[]) =>
    skills
      .filter((skill) => skill.mainStackNote !== null)
      .map((skill) => [skill.slug, skill.mainStackNote]);

  /**
   * Prémisse posée par le test : une seule compétence publiée de la base porte une précision, dans
   * les deux langues. Rend son slug.
   */
  async function noteOneSkill(): Promise<string> {
    const [target] = await sql<{ id: number; slug: string }[]>`
      select s.id, s.slug from skills s
      join skill_groups g on g.id = s.group_id and g.published and g.deleted_at is null
      where s.published and s.deleted_at is null
      order by s.main_stack_order nulls last, s.id
      limit 1`;
    if (target === undefined) {
      throw new Error('prémisse absente de la base : une compétence publiée');
    }
    await sql`update skills_translations set main_stack_note = null`;
    await sql`
      insert into skills_translations (skill_id, locale, name)
      select skill_id, 'en', name from skills_translations
      where skill_id = ${target.id} and locale = 'fr'
      on conflict (skill_id, locale) do nothing`;
    await sql`
      update skills_translations set main_stack_note = 'qa-precision-' || locale
      where skill_id = ${target.id}`;
    return target.slug;
  }

  it.each(['fr', 'en'] as const)(
    'sert la précision de la base sur chaque route (%s)',
    async (lang) => {
      const slug = await noteOneSkill();
      const expected = [[slug, `qa-precision-${lang}`]];

      const skills = validate(SkillsSchema, await get(`/api/v1/skills?lang=${lang}`));
      const groups = validate(GroupsSchema, await get(`/api/v1/skill-groups?lang=${lang}`));
      const cv = validate(CvSchema, await get(`/api/v1/cv?lang=${lang}`));

      expect(noted(skills)).toEqual(expected);
      expect(noted(groups.flatMap((group) => group.skills))).toEqual(expected);
      expect(noted(cv.skillGroups.flatMap((group) => group.skills))).toEqual(expected);
    },
  );

  it('sans ligne en, sert la précision française', async () => {
    const slug = await noteOneSkill();
    await sql`
      delete from skills_translations
      where locale = 'en' and skill_id = (select id from skills where slug = ${slug})`;

    const skills = validate(SkillsSchema, await get('/api/v1/skills?lang=en'));

    expect(noted(skills)).toEqual([[slug, 'qa-precision-fr']]);
  });

  it('une ligne en sans précision sert null, jamais la précision française', async () => {
    const slug = await noteOneSkill();
    await sql`update skills_translations set main_stack_note = null where locale = 'en'`;

    expect(noted(validate(SkillsSchema, await get('/api/v1/skills?lang=en')))).toEqual([]);
    expect(noted(validate(SkillsSchema, await get('/api/v1/skills?lang=fr')))).toEqual([
      [slug, 'qa-precision-fr'],
    ]);
  });
});
