import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { PROBLEM_JSON_CONTENT_TYPE, SkillGroupSchema } from '@siteperso/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedSkillGroups, fromDatabase, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const SkillGroupsSchema = z.array(SkillGroupSchema);

async function get(app: NestFastifyApplication, lang?: string) {
  const url = lang === undefined ? '/api/v1/skill-groups' : `/api/v1/skill-groups?lang=${lang}`;
  return app.inject({ method: 'GET', url });
}

const expected = (lang: 'fr' | 'en' = 'fr') =>
  fromDatabase((sql) => expectedSkillGroups(sql, lang));

describe('GET /api/v1/skill-groups', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  it('répond 200 avec les groupes de la base validés par le contrat strict', async () => {
    const response = await get(app);

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    const groups = SkillGroupsSchema.parse(response.json());
    const rows = await expected();
    expect(rows.length).toBeGreaterThan(0);
    expect(groups).toMatchObject(rows);
    expect(groups.every((group) => group.skills.length > 0)).toBe(true);
  });

  it('imbrique les compétences dans le bon groupe, triées', async () => {
    const groups = SkillGroupsSchema.parse((await get(app)).json());
    const rows = await expected();

    expect(groups.map((group) => group.skills.map((skill) => skill.slug))).toEqual(
      rows.map((group) => group.skills.map((skill) => skill.slug)),
    );
    for (const group of groups) {
      expect(group.skills.every((skill) => skill.groupSlug === group.slug)).toBe(true);
    }
  });

  it('?lang=en renvoie les noms de groupes en anglais', async () => {
    const groups = SkillGroupsSchema.parse((await get(app, 'en')).json());
    const rows = await expected('en');

    expect(groups.map((group) => group.name)).toEqual(rows.map((group) => group.name));
    // Au moins un nom diffère du français : la traduction est bien servie.
    expect(groups.map((group) => group.name)).not.toEqual(
      (await expected()).map((group) => group.name),
    );
  });

  it('?lang=de répond 400 problem+json', async () => {
    const response = await get(app, 'de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
  });

  describe('avec des modifications de la base', () => {
    let count: number;
    let hidden: string;
    let hiddenSkills: string[];

    beforeAll(async () => {
      const rows = await expected();
      count = rows.length;
      const first = required(rows[0]?.slug, 'un groupe');
      const removed = required(rows[rows.length - 2], 'au moins deux groupes');
      expect(removed.slug).not.toBe(first);
      hidden = removed.slug;
      hiddenSkills = removed.skills.map((skill) => skill.slug);
      const sql = openTestSql();
      try {
        // Un groupe de test sans traduction en, avec une compétence sans traduction en.
        await sql`insert into skill_groups (slug, sort_order, published) values ('test-groupe', 10000, true)`;
        await sql`
          insert into skill_groups_translations (skill_group_id, locale, name, description)
          select id, 'fr', 'Groupe de test', 'Description FR' from skill_groups where slug = 'test-groupe'`;
        await sql`
          insert into skills (slug, group_id, level, icon, sort_order, published)
          select 'test-competence', id, 4, 'test', 1, true from skill_groups where slug = 'test-groupe'`;
        await sql`
          insert into skills_translations (skill_id, locale, name)
          select id, 'fr', 'Compétence FR' from skills where slug = 'test-competence'`;
        // Le premier groupe n'a pas de description en base.
        await sql`
          update skill_groups_translations set description = null
          where skill_group_id = (select id from skill_groups where slug = ${first})`;
        // Un groupe non publié disparaît avec ses compétences.
        await sql`update skill_groups set published = false where slug = ${hidden}`;
      } finally {
        await sql.end();
      }
    });

    it('un groupe non publié disparaît avec ses compétences', async () => {
      const groups = SkillGroupsSchema.parse((await get(app)).json());

      // Un groupe retiré, un groupe de test ajouté.
      expect(groups).toHaveLength(count);
      expect(groups.map((group) => group.slug)).not.toContain(hidden);
      const skillSlugs = groups.flatMap((group) => group.skills.map((skill) => skill.slug));
      expect(hiddenSkills.length).toBeGreaterThan(0);
      expect(skillSlugs.filter((slug) => hiddenSkills.includes(slug))).toEqual([]);
    });

    it('?lang=en se replie sur le français pour un groupe et ses compétences sans en', async () => {
      const groups = SkillGroupsSchema.parse((await get(app, 'en')).json());
      const group = groups.find((candidate) => candidate.slug === 'test-groupe');

      expect(group?.name).toBe('Groupe de test');
      expect(group?.description).toBe('Description FR');
      expect(group?.skills.map((skill) => skill.name)).toEqual(['Compétence FR']);
    });

    it('description nulle en base reste null dans la réponse', async () => {
      const groups = SkillGroupsSchema.parse((await get(app)).json());

      expect(groups[0]?.description).toBeNull();
    });

    it('le groupe republié réapparaît avec ses compétences', async () => {
      const sql = openTestSql();
      try {
        await sql`update skill_groups set published = true where slug = ${hidden}`;
      } finally {
        await sql.end();
      }

      const groups = SkillGroupsSchema.parse((await get(app)).json());
      const restored = groups.find((group) => group.slug === hidden);

      expect(groups).toHaveLength(count + 1);
      expect(restored?.skills.map((skill) => skill.slug)).toEqual(hiddenSkills);
    });
  });
});
