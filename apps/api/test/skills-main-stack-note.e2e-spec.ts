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

const NOTES = { fr: 'en cours d’approfondissement', en: 'deepening my skills' } as const;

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

  it.each(['fr', 'en'] as const)('ne précise que Rust, sur chaque route (%s)', async (lang) => {
    const skills = validate(SkillsSchema, await get(`/api/v1/skills?lang=${lang}`));
    const groups = validate(GroupsSchema, await get(`/api/v1/skill-groups?lang=${lang}`));
    const cv = validate(CvSchema, await get(`/api/v1/cv?lang=${lang}`));

    expect(noted(skills)).toEqual([['rust', NOTES[lang]]]);
    expect(noted(groups.flatMap((group) => group.skills))).toEqual([['rust', NOTES[lang]]]);
    expect(noted(cv.skillGroups.flatMap((group) => group.skills))).toEqual([['rust', NOTES[lang]]]);
  });

  it('sans ligne en, sert la précision française', async () => {
    await sql`
      delete from skills_translations
      where locale = 'en' and skill_id = (select id from skills where slug = 'rust')`;

    const skills = validate(SkillsSchema, await get('/api/v1/skills?lang=en'));

    expect(noted(skills)).toEqual([['rust', NOTES.fr]]);
  });

  it('une ligne en sans précision sert null, jamais la précision française', async () => {
    await sql`update skills_translations set main_stack_note = null where locale = 'en'`;

    expect(noted(validate(SkillsSchema, await get('/api/v1/skills?lang=en')))).toEqual([]);
    expect(noted(validate(SkillsSchema, await get('/api/v1/skills?lang=fr')))).toEqual([
      ['rust', NOTES.fr],
    ]);
  });
});
