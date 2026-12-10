// Données de la section Statut (SPEC v7 § 5, docs/04 « Statut (BF-18) ») : ce que la section affiche,
// déjà dans la langue de la page. Type déclaré par la section ; l'étape de branchement l'alimente
// depuis `cv-view.ts` (`mapCv`), jamais depuis le contrat. Les libellés (« disponible · », « ce que je
// recherche », `format`, `lieu`, « en ce moment ») sont ceux du front (`status.json`).
export interface StatusView {
  /** Disponibilité de la pastille, après « disponible · » (`profile.seekingAvailability`). */
  readonly availability: string;
  /** Format court, en gras dans la ligne de la tuile (`profile.seekingFormatShort`). */
  readonly formatShort: string;
  /** Format complet du bloc agrandi et de l'onglet, servi entier (`profile.seekingFormat`). */
  readonly format: string;
  /** Lieu : fin de la ligne de la tuile et ligne `lieu` du bloc agrandi (`profile.seekingLocation`). */
  readonly location: string;
  /** Activité en cours, groupe « en ce moment » (`profile.currentActivity`). */
  readonly currently: string;
}

/** Vue courte (tuile de la mosaïque) ou complète (bloc agrandi, onglet Statut). */
export type StatusVariant = 'short' | 'full';
