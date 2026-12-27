// Logique pure de la section Projets (SPEC v8 § V8-3, D74, D93) : regroupement par avancement pour les
// deux groupes « en cours » et « terminés ». Sans Vue ni Nuxt.

/** Avancement d'un projet (contrat `Project.status`). */
export type ProjectStatus = 'in_progress' | 'done';

/** Les deux groupes de la section, dans l'ordre d'affichage (SPEC v8 § V8-3). */
export interface ProjectGroups<P extends { readonly status: ProjectStatus }> {
  /** Projets en cours, dans l'ordre des données. */
  readonly inProgress: readonly P[];
  /** Projets terminés, dans l'ordre des données. */
  readonly done: readonly P[];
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
