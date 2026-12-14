// Schéma Drizzle dérivé du SQL de `db/migrations` (source de vérité). Aucun drizzle-kit.
import { customType, pgEnum } from 'drizzle-orm/pg-core';

export const experienceKind = pgEnum('experience_kind', [
  'employment',
  'freelance',
  'break',
  'mentoring',
]);

export const contractType = pgEnum('contract_type', ['cdi', 'freelance', 'none']);

export const workMode = pgEnum('work_mode', ['onsite', 'hybrid', 'remote']);

export const projectStatus = pgEnum('project_status', ['in_progress', 'done']);

export const projectAiShare = pgEnum('project_ai_share', ['agents', 'hand']);

/** Domaine SQL `locale_code` (texte restreint à `fr` ou `en`). */
export const localeCode = customType<{ data: 'fr' | 'en' }>({
  dataType: () => 'locale_code',
});
