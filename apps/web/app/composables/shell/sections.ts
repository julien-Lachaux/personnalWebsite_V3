// Les sections du site (SPEC v8 § V8-1 et § V8-2, D72, D73, D74) telles que la coquille les présente :
// ordre des onglets, nom de fichier affiché dans l'en-tête mobile. Statut n'est plus une section (son
// contenu passe au Profil) ; Projets est la troisième section (carte 155). Les noms de fichier sont
// traduits (SPEC v8 § V8-2 : `projets.md` / `projects.md`, `profil.cv` / `profile.cv`).
import { type Locale } from '../../domain/format.js';
import { TILE_ORDER } from '../../domain/layout.js';
import type { TileId } from '../../domain/layout-types.js';

/** Identifiant d'une section : le même que celui d'une tuile de la mosaïque (`domain/layout`). */
export type SectionId = TileId;

/** Ordre des onglets (Profil, XP, Projets, IA, Recos), identique à celui des tuiles. */
export const SECTION_IDS: readonly SectionId[] = TILE_ORDER;

/** Fichier affiché pour chaque section, dans chaque langue (SPEC v7 § 2.1, SPEC v8 § V8-2). */
export const SECTION_FILES: Record<SectionId, Record<Locale, string>> = {
  profile: { fr: 'profil.cv', en: 'profile.cv' },
  experience: { fr: 'experience.log', en: 'experience.log' },
  projects: { fr: 'projets.md', en: 'projects.md' },
  ai: { fr: 'ia.md', en: 'ai.md' },
  recommendations: { fr: 'recommandations.md', en: 'recommendations.md' },
};

/** Nom du site dans les barres du haut (`>_ julien-lachaux`). */
export const SITE_HANDLE = 'julien-lachaux';

/**
 * Nom de fichier de la section dans la langue courante. `locale` est la chaîne de vue-i18n ; le site
 * n'a que les langues `fr` et `en` (`i18n.config.ts`).
 */
export function sectionFile(id: SectionId, locale: string): string {
  return SECTION_FILES[id][locale as Locale];
}

/**
 * Ce que la coquille passe au slot de chaque section (`AppShell`, `TileGrid`) : la section choisit sa
 * version courte (tuile de la mosaïque) ou complète (tuile agrandie, onglet).
 */
export interface SectionSlotProps {
  /** Tuile agrandie (bureau) ou onglet (mobile, tablette) : version complète. */
  readonly expanded: boolean;
  /** Tuile dans la colonne latérale (une autre est agrandie). */
  readonly side: boolean;
  /**
   * Coquille pas encore montée (page générée, D49) : la largeur est inconnue ; une section dont la tuile
   * et l'onglet diffèrent rend les deux formes et laisse sa CSS choisir.
   */
  readonly premount: boolean;
  /** Ouvre la section : agrandit sa tuile (bureau) ou active son onglet (mobile, tablette). */
  readonly open: () => void;
}
