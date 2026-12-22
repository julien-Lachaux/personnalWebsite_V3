// Logique pure de la section Projets (SPEC v8 § V8-3, D74, carte 155) : regroupement par avancement
// pour les deux groupes « en cours » et « terminés », et énumération de noms pour la ligne de la tuile
// en mosaïque. Sans Vue ni Nuxt : la page d'accueil et les composants de la section s'en servent.
import { type Locale } from './format.js';

/** Avancement d'un projet (contrat `Project.status`). */
export type ProjectStatus = 'in_progress' | 'done';

/** Les deux groupes de la section, dans l'ordre d'affichage (SPEC v8 § V8-3). */
export interface ProjectGroups<P extends { readonly status: ProjectStatus }> {
  /** Projets en cours, dans l'ordre des données. */
  readonly inProgress: readonly P[];
  /** Projets terminés, dans l'ordre des données. */
  readonly done: readonly P[];
}

/** Séparateur avant le dernier nom d'une énumération, par langue. */
const LAST_SEPARATOR: Record<Locale, string> = { fr: ' et ', en: ' and ' };

/**
 * Énumération de noms : « A, B et C » en français, « A, B and C » en anglais ; le nom seul, ou la
 * chaîne vide. Sert à la ligne « Et N projets terminés : … » de la tuile en mosaïque (D86 : calculée
 * depuis les données, pas de phrase rédigée en dur).
 */
export function joinNames(names: readonly string[], locale: Locale): string {
  if (names.length === 0) return '';
  const last = names[names.length - 1]!;
  if (names.length === 1) return last;
  return `${names.slice(0, -1).join(', ')}${LAST_SEPARATOR[locale]}${last}`;
}

/**
 * Les projets en cours et terminés, dans l'ordre des données ; la section les présente en deux groupes
 * titrés avec leur effectif (SPEC v8 § V8-3).
 */
export function groupProjects<P extends { readonly status: ProjectStatus }>(
  projects: readonly P[],
): ProjectGroups<P> {
  return {
    inProgress: projects.filter((project) => project.status === 'in_progress'),
    done: projects.filter((project) => project.status === 'done'),
  };
}
