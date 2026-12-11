// Les cinq sections du site (SPEC v7 § 2.1, D53) telles que la coquille les présente : ordre des
// onglets, nom de fichier affiché dans l'en-tête mobile. Les noms de fichier ne se traduisent pas.
import { TILE_ORDER } from '../../domain/layout.js';
import type { TileId } from '../../domain/layout-types.js';

/** Identifiant d'une section : le même que celui d'une tuile de la mosaïque (`domain/layout`). */
export type SectionId = TileId;

/** Ordre des onglets (Profil, Statut, XP, IA, Recos), identique à celui des tuiles. */
export const SECTION_IDS: readonly SectionId[] = TILE_ORDER;

/** Fichier affiché pour chaque section (SPEC v7 § 2.1). */
export const SECTION_FILES: Record<SectionId, string> = {
  profile: 'profil.cv',
  status: 'statut.md',
  experience: 'experience.log',
  ai: 'ia.md',
  recommendations: 'recommandations.md',
};

/** Nom du site dans les barres du haut (`>_ julien-lachaux`). */
export const SITE_HANDLE = 'julien-lachaux';

/**
 * Ce que la coquille passe au slot de chaque section (`AppShell`, `TileGrid`) : la section choisit sa
 * version courte (tuile de la mosaïque) ou complète (tuile agrandie, onglet).
 */
export interface SectionSlotProps {
  /** Tuile agrandie (bureau) ou onglet (mobile, tablette) : version complète. */
  readonly expanded: boolean;
  /** Tuile dans la colonne latérale (une autre est agrandie). */
  readonly side: boolean;
  /** Ouvre la section : agrandit sa tuile (bureau) ou active son onglet (mobile, tablette). */
  readonly open: () => void;
}
