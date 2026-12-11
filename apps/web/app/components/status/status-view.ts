// Données de la section Statut (SPEC v7 § 5, docs/04 « Statut (BF-18) ») : ce que la section affiche,
// déjà dans la langue de la page. Type déclaré dans `data/cv-view.ts`, que `mapCv` alimente (L105-01),
// jamais depuis le contrat ; repris ici pour les composants de la section. Les libellés
// (« disponible · », « ce que je recherche », `format`, `lieu`, « en ce moment ») sont ceux du front
// (`status.json`).
export type { StatusView } from '../../data/cv-view.js';

/** Vue courte (tuile de la mosaïque) ou complète (bloc agrandi, onglet Statut). */
export type StatusVariant = 'short' | 'full';
