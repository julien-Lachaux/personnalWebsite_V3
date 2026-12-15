import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { ExperienceSchema, PROBLEM_JSON_CONTENT_TYPE } from '@siteperso/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { openTestSql, resetTestDatabase } from './support/database.js';
import { expectedExperiences, fromDatabase, required } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';

const ExperiencesSchema = z.array(ExperienceSchema);

async function get(app: NestFastifyApplication, lang?: string) {
  const url = lang === undefined ? '/api/v1/experiences' : `/api/v1/experiences?lang=${lang}`;
  return app.inject({ method: 'GET', url });
}

const expected = (lang: 'fr' | 'en' = 'fr') =>
  fromDatabase((sql) => expectedExperiences(sql, lang));

describe('GET /api/v1/experiences', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    await resetTestDatabase();
  });

  it('répond 200 avec les expériences de la base validées par le contrat strict', async () => {
    const response = await get(app);

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    const rows = await expected();
    expect(rows.length).toBeGreaterThan(0);
    expect(ExperiencesSchema.parse(response.json())).toMatchObject(rows);
  });

  it('trie par date de début décroissante, la plus récente en premier', async () => {
    const experiences = ExperiencesSchema.parse((await get(app)).json());
    const dates = experiences.map((experience) => experience.dateStart);

    expect(experiences[0]?.slug).toBe((await expected())[0]?.slug);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(dates.every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))).toBe(true);
  });

  it('une pause (kind break) n’a pas de société et porte son libellé de stack', async () => {
    const sql = openTestSql();
    try {
      // La prémisse est fabriquée : une pause, avec son libellé.
      await sql`
        insert into experiences (slug, kind, date_start, date_end)
        values ('qa-pause', 'break', '2000-01-01', '2000-02-01')`;
      await sql`
        insert into experiences_translations (experience_id, locale, job_title, summary, stack_label)
        select id, 'fr', 'Pause de test', 'Résumé', 'Libellé de pause' from experiences
        where slug = 'qa-pause'`;

      const experiences = ExperiencesSchema.parse((await get(app)).json());
      const withoutEmployer = {
        company: null,
        companyUrl: null,
        logo: null,
        contractType: null,
        workMode: null,
      };

      expect(experiences.find((experience) => experience.slug === 'qa-pause')).toMatchObject({
        ...withoutEmployer,
        stackLabel: 'Libellé de pause',
        achievements: [],
        skills: [],
      });
      // Toute pause du contenu est sans employeur ni contrat.
      for (const pause of experiences.filter((experience) => experience.kind === 'break')) {
        expect(pause, pause.slug).toMatchObject(withoutEmployer);
      }
    } finally {
      await sql.end();
      await resetTestDatabase();
    }
  });

  it('renvoie le logo en { path, alt }, les enums et les réalisations en tableau', async () => {
    const experiences = ExperiencesSchema.parse((await get(app)).json());
    const target = required(
      (await expected()).find(
        (experience) =>
          experience.logo !== null &&
          experience.contractType !== null &&
          experience.achievements.length > 0,
      ),
      'une expérience avec logo, contrat et réalisations',
    );
    const served = experiences.find((experience) => experience.slug === target.slug);

    expect(served?.logo).toEqual(target.logo);
    expect(served?.logo?.alt).toMatch(/\S/);
    expect(served?.contractType).toBe(target.contractType);
    expect(served?.workMode).toBe(target.workMode);
    expect(served?.achievements).toEqual(target.achievements);
  });

  it('imbrique les compétences dans l’ordre de experience_skills.sort_order', async () => {
    const experiences = ExperiencesSchema.parse((await get(app)).json());
    const target = required(
      (await expected()).find((experience) => experience.skills.length > 1),
      'une expérience avec plusieurs compétences',
    );
    const served = experiences.find((experience) => experience.slug === target.slug);

    expect(served?.skills.map((skill) => skill.slug)).toEqual(
      target.skills.map((skill) => skill.slug),
    );
  });

  it('?lang=en renvoie les réalisations en anglais', async () => {
    const fr = ExperiencesSchema.parse((await get(app, 'fr')).json());
    const en = ExperiencesSchema.parse((await get(app, 'en')).json());
    const target = required(
      fr.find((experience) => experience.achievements.length > 0),
      'une expérience avec réalisations',
    );
    const enTarget = en.find((experience) => experience.slug === target.slug);

    expect(enTarget?.achievements.length).toBe(target.achievements.length);
    expect(enTarget?.achievements).not.toEqual(target.achievements);
    expect(enTarget?.summary).not.toBe(target.summary);
    expect(en).toMatchObject(await expected('en'));
  });

  it('?lang=de répond 400 problem+json', async () => {
    const response = await get(app, 'de');

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain(PROBLEM_JSON_CONTENT_TYPE);
  });

  describe('avec des modifications de la base', () => {
    let untranslated: string;
    let hidden: string;
    let featured: string;
    let hiddenSkill: string;
    let featuredSkills: string[];

    beforeAll(async () => {
      const rows = await expected();
      const main = required(
        rows.find((experience) => experience.skills.length > 1),
        'une expérience avec plusieurs compétences',
      );
      featured = main.slug;
      featuredSkills = main.skills.map((skill) => skill.slug);
      hiddenSkill = required(featuredSkills[1], 'une deuxième compétence');
      untranslated = required(
        rows.find(
          (experience) => experience.slug !== featured && experience.achievements.length > 0,
        )?.slug,
        'une deuxième expérience avec réalisations',
      );
      hidden = required(
        rows.find((experience) => ![featured, untranslated].includes(experience.slug))?.slug,
        'une troisième expérience',
      );
      const sql = openTestSql();
      try {
        // Une expérience perd sa traduction anglaise : repli complet sur le français.
        await sql`
          delete from experiences_translations
          where locale = 'en'
            and experience_id = (select id from experiences where slug = ${untranslated})`;
        // Une expérience non publiée disparaît, une compétence non publiée aussi de sa stack.
        await sql`update experiences set published = false where slug = ${hidden}`;
        await sql`update skills set published = false where slug = ${hiddenSkill}`;
        // Une expérience en cours, sans logo, plus récente que toutes les autres.
        await sql`
          insert into experiences (slug, kind, company, contract_type, work_mode, date_start, date_end, sort_order)
          select 'test-en-cours', 'freelance', 'Société test', 'freelance', 'remote',
            max(date_start) + 1, null, 0
          from experiences`;
        await sql`
          insert into experiences_translations (experience_id, locale, job_title, summary, achievements)
          select id, 'fr', 'Poste test', 'Résumé test', '{"A","B"}' from experiences where slug = 'test-en-cours'`;
      } finally {
        await sql.end();
      }
    });

    it('exclut l’expérience non publiée et la compétence non publiée', async () => {
      const experiences = ExperiencesSchema.parse((await get(app)).json());
      const slugs = experiences.map((experience) => experience.slug);

      expect(slugs).not.toContain(hidden);
      const skillSlugs = experiences.flatMap((experience) =>
        experience.skills.map((skill) => skill.slug),
      );
      expect(skillSlugs).not.toContain(hiddenSkill);
      expect(
        experiences.find((experience) => experience.slug === featured)?.skills.map((s) => s.slug),
      ).toEqual(featuredSkills.filter((slug) => slug !== hiddenSkill));
    });

    it('place en tête l’expérience en cours (dateEnd null, logo null)', async () => {
      const experiences = ExperiencesSchema.parse((await get(app)).json());

      expect(experiences[0]).toMatchObject({
        slug: 'test-en-cours',
        dateEnd: null,
        logo: null,
        achievements: ['A', 'B'],
        skills: [],
        location: null,
        stackLabel: null,
      });
    });

    it('?lang=en se replie sur le français pour une expérience sans traduction en', async () => {
      const fr = ExperiencesSchema.parse((await get(app, 'fr')).json());
      const en = ExperiencesSchema.parse((await get(app, 'en')).json());
      const find = (list: typeof fr) => list.find((experience) => experience.slug === untranslated);

      // Les compétences gardent leur propre traduction en : on compare le reste de l'expérience.
      const enExperience = find(en);
      const frExperience = find(fr);
      expect(enExperience).toBeDefined();
      expect(frExperience).toBeDefined();
      const { skills: enSkills, ...enRest } = enExperience!;
      const { skills: frSkills, ...frRest } = frExperience!;
      expect(enRest).toEqual(frRest);
      expect(enRest.achievements.length).toBeGreaterThan(0);
      expect(enSkills.map((skill) => skill.slug)).toEqual(frSkills.map((skill) => skill.slug));
    });
  });
});
