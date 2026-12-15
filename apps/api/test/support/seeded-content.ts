/**
 * Valeurs attendues dérivées de la base : les e2e ne figent pas le contenu des seeds (lot 122).
 *
 * Chaque fonction relit les tables en SQL, avec les règles de docs/01 écrites indépendamment des
 * dépôts : publié et non marqué supprimé, tri par `sort_order` (expériences : date de début
 * décroissante d'abord), repli de langue par ligne. Jamais de valeur lue sur une route de l'API.
 */
import {
  type AiOverview,
  type Certification,
  type Education,
  type Experience,
  type Language,
  type Locale,
  type Profile,
  type Recommendation,
  type Skill,
  type SkillGroup,
  type SocialLink,
} from '@siteperso/contracts';
import { type Sql } from 'postgres';

import { openTestSql } from './database.js';

/** Ligne de traduction servie : celle de la langue demandée si elle existe, sinon la française. */
const served = (sql: Sql, table: string, key: string, id: string, lang: Locale) => sql`
  join lateral (
    select * from ${sql(table)} x
    where x.${sql(key)} = ${sql(id)} and x.locale in ('fr', ${lang})
    order by (x.locale = ${lang}) desc
    limit 1
  ) t on true`;

async function items<T>(query: Promise<readonly object[]>): Promise<T[]> {
  return (await query).map((row) => (row as { item: T }).item);
}

export function expectedSocialLinks(sql: Sql, lang: Locale = 'fr'): Promise<SocialLink[]> {
  return items(sql`
    select json_build_object('slug', e.slug, 'kind', e.kind, 'url', e.url, 'label', t.label) as item
    from social_links e
    ${served(sql, 'social_links_translations', 'social_link_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`);
}

const skillJson = (sql: Sql) => sql`
  'slug', s.slug, 'name', t.name, 'level', s.level, 'icon', s.icon, 'iconPath', s.icon_path,
  'groupSlug', g.slug, 'mainStackOrder', s.main_stack_order`;

/** Jointure des compétences publiées d'un groupe publié, avec leur nom traduit. */
const publishedSkills = (sql: Sql, lang: Locale) => sql`
  join skill_groups g on g.id = s.group_id and g.published and g.deleted_at is null
  ${served(sql, 'skills_translations', 'skill_id', 's.id', lang)}`;

export function expectedSkills(sql: Sql, lang: Locale = 'fr'): Promise<Skill[]> {
  return items(sql`
    select json_build_object(${skillJson(sql)}) as item
    from skills s
    ${publishedSkills(sql, lang)}
    where s.published and s.deleted_at is null
    order by g.sort_order, s.sort_order, s.id`);
}

export async function expectedSkillGroups(sql: Sql, lang: Locale = 'fr'): Promise<SkillGroup[]> {
  const groups = await items<Omit<SkillGroup, 'skills'>>(sql`
    select json_build_object('slug', e.slug, 'name', t.name, 'description', t.description) as item
    from skill_groups e
    ${served(sql, 'skill_groups_translations', 'skill_group_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`);
  const skills = await expectedSkills(sql, lang);

  return groups.map((group) => ({
    ...group,
    skills: skills.filter((skill) => skill.groupSlug === group.slug),
  }));
}

export async function expectedExperiences(sql: Sql, lang: Locale = 'fr'): Promise<Experience[]> {
  const rows = await items<Omit<Experience, 'skills'>>(sql`
    select json_build_object(
      'slug', e.slug, 'kind', e.kind, 'company', e.company, 'companyUrl', e.company_url,
      'logo', case when e.logo_path is null then null
        else json_build_object('path', e.logo_path, 'alt', t.logo_alt) end,
      'contractType', e.contract_type, 'workMode', e.work_mode,
      'dateStart', e.date_start, 'dateEnd', e.date_end,
      'jobTitle', t.job_title, 'location', t.location, 'summary', t.summary,
      'achievements', t.achievements, 'stackLabel', t.stack_label
    ) as item
    from experiences e
    ${served(sql, 'experiences_translations', 'experience_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.date_start desc, e.sort_order, e.id`);
  const links = await items<{ experienceSlug: string; skill: Experience['skills'][number] }>(sql`
    select json_build_object(
      'experienceSlug', e.slug,
      'skill', json_build_object(${skillJson(sql)}, 'shownInStack', l.shown_in_stack)
    ) as item
    from experience_skills l
    join experiences e on e.id = l.experience_id
    join skills s on s.id = l.skill_id and s.published and s.deleted_at is null
    ${publishedSkills(sql, lang)}
    order by l.experience_id, l.sort_order, s.id`);

  return rows.map((row) => ({
    ...row,
    skills: links.filter((link) => link.experienceSlug === row.slug).map((link) => link.skill),
  }));
}

export function expectedCertifications(sql: Sql, lang: Locale = 'fr'): Promise<Certification[]> {
  return items(sql`
    select json_build_object(
      'slug', e.slug, 'issuer', e.issuer, 'year', e.year, 'url', e.url, 'name', t.name
    ) as item
    from certifications e
    ${served(sql, 'certifications_translations', 'certification_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`);
}

export function expectedEducation(sql: Sql, lang: Locale = 'fr'): Promise<Education[]> {
  return items(sql`
    select json_build_object(
      'slug', e.slug, 'institution', e.institution, 'yearStart', e.year_start,
      'yearEnd', e.year_end, 'url', e.url, 'title', t.title, 'description', t.description
    ) as item
    from education e
    ${served(sql, 'education_translations', 'education_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`);
}

export function expectedLanguages(sql: Sql, lang: Locale = 'fr'): Promise<Language[]> {
  return items(sql`
    select json_build_object(
      'slug', e.slug, 'code', e.code, 'cefrLevel', e.cefr_level,
      'name', t.name, 'levelLabel', t.level_label
    ) as item
    from languages e
    ${served(sql, 'languages_translations', 'language_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`);
}

export function expectedRecommendations(sql: Sql, lang: Locale = 'fr'): Promise<Recommendation[]> {
  return items(sql`
    select json_build_object(
      'slug', e.slug, 'authorName', e.author_name, 'authorRole', t.author_role,
      'relationship', t.relationship, 'recommendedOn', e.recommended_on,
      'paragraphs', t.paragraphs, 'locale', t.locale
    ) as item
    from recommendations e
    ${served(sql, 'recommendations_translations', 'recommendation_id', 'e.id', lang)}
    where e.published and e.deleted_at is null
    order by e.sort_order, e.id`);
}

export async function expectedProfile(sql: Sql, lang: Locale = 'fr'): Promise<Profile> {
  const [profile] = await items<Profile>(sql`
    select json_build_object(
      'firstName', e.first_name, 'lastName', e.last_name, 'location', e.location,
      'picture', json_build_object('path', e.picture_path, 'alt', t.picture_alt),
      'title', t.title, 'titleBadge', t.title_badge, 'taglines', t.taglines, 'intro', t.intro,
      'mission', t.mission, 'currentActivity', t.current_activity,
      'seekingFormat', t.seeking_format, 'seekingFormatShort', t.seeking_format_short,
      'seekingLocation', t.seeking_location, 'seekingAvailability', t.seeking_availability,
      'cvPath', t.cv_path
    ) as item
    from profile e
    ${served(sql, 'profile_translations', 'profile_id', 'e.id', lang)}
    where e.id = 1 and e.deleted_at is null`);
  if (profile === undefined) {
    throw new Error('aucun profil en base');
  }
  return profile;
}

export async function expectedAiOverview(sql: Sql, lang: Locale = 'fr'): Promise<AiOverview> {
  const [row] = await items<
    Omit<AiOverview, 'skills' | 'page'> & {
      pageTitle: AiOverview['page']['title'];
      pageIntro: string;
      pageParts: object;
      pageClosingQuestion: string;
    }
  >(sql`
    select json_build_object(
      'title', t.title, 'inProductLabel', t.in_product_label,
      'inProductItems', t.in_product_items, 'dailyLabel', t.daily_label,
      'dailyText', t.daily_text,
      'tile', json_build_object(
        'tags', t.tile_tags,
        'hook', json_build_object(
          'lead', t.tile_hook_lead, 'emphasis', t.tile_hook_emphasis, 'tail', t.tile_hook_tail),
        'text', t.tile_text, 'button', t.tile_button),
      'pageTitle', json_build_object(
        'lead', t.page_title_lead, 'emphasis', t.page_title_emphasis, 'tail', t.page_title_tail),
      'pageIntro', t.page_intro, 'pageParts', t.page_parts,
      'pageClosingQuestion', t.page_closing_question
    ) as item
    from ai_overview e
    ${served(sql, 'ai_overview_translations', 'ai_overview_id', 'e.id', lang)}
    where e.id = 1 and e.deleted_at is null`);
  if (row === undefined) {
    throw new Error('aucune section IA en base');
  }
  const skills = await items<Skill>(sql`
    select json_build_object(${skillJson(sql)}) as item
    from ai_overview_skills l
    join skills s on s.id = l.skill_id and s.published and s.deleted_at is null
    ${publishedSkills(sql, lang)}
    where l.ai_overview_id = 1
    order by l.sort_order, s.id`);
  const { pageTitle, pageIntro, pageParts, pageClosingQuestion, ...overview } = row;

  return {
    ...overview,
    skills,
    page: {
      title: pageTitle,
      intro: pageIntro,
      ...(pageParts as Omit<AiOverview['page'], 'title' | 'intro' | 'closingQuestion'>),
      closingQuestion: pageClosingQuestion,
    },
  };
}

/** Slugs des lignes servies d'une table sans valeur dérivée détaillée, dans l'ordre servi. */
async function publishedSlugs(sql: Sql, table: string): Promise<string[]> {
  const rows = await sql<{ slug: string }[]>`
    select slug from ${sql(table)} where published and deleted_at is null order by sort_order, id`;
  return rows.map((row) => row.slug);
}

/** Slugs attendus d'une route de liste, désignée par son nom dans `ENDPOINTS`. */
export async function expectedSlugs(sql: Sql, resource: string): Promise<string[]> {
  if (resource === 'projects' || resource === 'tools' || resource === 'resources') {
    return publishedSlugs(sql, resource);
  }
  const lists: Record<string, (db: Sql) => Promise<{ slug: string }[]>> = {
    socialLinks: expectedSocialLinks,
    skillGroups: expectedSkillGroups,
    skills: expectedSkills,
    experiences: expectedExperiences,
    certifications: expectedCertifications,
    education: expectedEducation,
    languages: expectedLanguages,
    recommendations: expectedRecommendations,
  };
  const list = lists[resource];
  if (list === undefined) {
    throw new Error(`liste inconnue : ${resource}`);
  }
  return (await list(sql)).map((item) => item.slug);
}

/**
 * Une réponse de liste sert exactement les lignes publiées de la base, dans l'ordre attendu : le
 * résultat, à comparer par le test, réunit les slugs servis et attendus.
 */
export async function servedAndExpectedSlugs(
  resource: string,
  body: unknown,
): Promise<{ served: string[]; expected: string[] }> {
  const sql = openTestSql();
  try {
    return {
      served: (body as { slug: string }[]).map((item) => item.slug),
      expected: await expectedSlugs(sql, resource),
    };
  } finally {
    await sql.end();
  }
}

/** Lit une valeur attendue avec une connexion ouverte puis fermée. */
export async function fromDatabase<T>(read: (sql: Sql) => Promise<T>): Promise<T> {
  const sql = openTestSql();
  try {
    return await read(sql);
  } finally {
    await sql.end();
  }
}

/** Premier élément d'une liste, ou échec explicite : la prémisse d'un test doit exister en base. */
export function required<T>(value: T | undefined, premise: string): T {
  if (value === undefined) {
    throw new Error(`prémisse absente de la base : ${premise}`);
  }
  return value;
}
