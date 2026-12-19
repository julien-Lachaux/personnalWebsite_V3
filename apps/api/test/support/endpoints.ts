import {
  AiOverviewSchema,
  CertificationSchema,
  CvSchema,
  EducationSchema,
  ExperienceSchema,
  LanguageSchema,
  ProfileSchema,
  ProjectSchema,
  RecommendationSchema,
  ResourceSchema,
  SkillGroupSchema,
  SkillSchema,
  SocialLinkSchema,
  ToolSchema,
} from '@siteperso/contracts';
import { z } from 'zod';

export interface Endpoint {
  /** Nom de la ressource (libellé de test ; clé dans `/cv` quand elle existe). */
  name: string;
  /** Chemin complet, sans query. */
  path: string;
  /** Schéma Zod de la réponse 200. */
  schema: z.ZodType;
  /** Forme de la réponse. */
  shape: 'object' | 'list';
  /** `true` : liste non vide sur la base seedée (son contenu attendu est dérivé de la base). */
  seededNonEmpty: boolean;
}

/** Les 14 routes de contenu en lecture seule, sous `/api/v1`. */
export const ENDPOINTS: readonly Endpoint[] = [
  {
    name: 'profile',
    path: '/api/v1/profile',
    schema: ProfileSchema,
    shape: 'object',
    seededNonEmpty: false,
  },
  {
    name: 'socialLinks',
    path: '/api/v1/social-links',
    schema: z.array(SocialLinkSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'skillGroups',
    path: '/api/v1/skill-groups',
    schema: z.array(SkillGroupSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'skills',
    path: '/api/v1/skills',
    schema: z.array(SkillSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'experiences',
    path: '/api/v1/experiences',
    schema: z.array(ExperienceSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'projects',
    path: '/api/v1/projects',
    schema: z.array(ProjectSchema),
    shape: 'list',
    seededNonEmpty: false,
  },
  {
    name: 'tools',
    path: '/api/v1/tools',
    schema: z.array(ToolSchema),
    shape: 'list',
    seededNonEmpty: false,
  },
  {
    name: 'resources',
    path: '/api/v1/resources',
    schema: z.array(ResourceSchema),
    shape: 'list',
    seededNonEmpty: false,
  },
  {
    name: 'certifications',
    path: '/api/v1/certifications',
    schema: z.array(CertificationSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'education',
    path: '/api/v1/education',
    schema: z.array(EducationSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'languages',
    path: '/api/v1/languages',
    schema: z.array(LanguageSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'recommendations',
    path: '/api/v1/recommendations',
    schema: z.array(RecommendationSchema),
    shape: 'list',
    seededNonEmpty: true,
  },
  {
    name: 'aiOverview',
    path: '/api/v1/ai-overview',
    schema: AiOverviewSchema,
    shape: 'object',
    seededNonEmpty: false,
  },
  { name: 'cv', path: '/api/v1/cv', schema: CvSchema, shape: 'object', seededNonEmpty: false },
];

/** Toutes les tables de traductions (`<table>_translations`). */
export const TRANSLATION_TABLES = [
  'profile_translations',
  'social_links_translations',
  'skill_groups_translations',
  'skills_translations',
  'experiences_translations',
  'projects_translations',
  'tools_translations',
  'resources_translations',
  'certifications_translations',
  'education_translations',
  'languages_translations',
  'recommendations_translations',
  'ai_overview_translations',
] as const;

export function withLang(path: string, lang?: string): string {
  return lang === undefined ? path : `${path}?lang=${lang}`;
}
