// Règles d'affichage de la page IA (SPEC v7 § 6.2), sans Vue : ordre des sept parties (sommaire et
// page), numéro affiché d'une partie, marque d'un niveau de l'échelle. Les numéros viennent de la
// position (brief back-007, « Ce qui reste au front ») ; la marque « la suite » n'existe que si un
// niveau suit le niveau marqué.
import { type AiPageV8View, type AiPageView } from './ai-view.js';

/** Les sept parties, dans l'ordre du sommaire et de la page (Nopillo en dernier). */
export const AI_PART_KEYS = [
  'method',
  'team',
  'guardrails',
  'tools',
  'example',
  'level',
  'product',
] as const satisfies readonly (keyof AiPageView)[];

export type AiPartKey = (typeof AI_PART_KEYS)[number];

/**
 * Les six parties de la page IA v8 (SPEC v8 § V8-8), dans l'ordre d'affichage, sans sommaire :
 * où j'en suis, méthode, deux boucles, équipe, exemples, et Nopillo (« dans le produit ») en dernier.
 */
export const AI_OVERVIEW_PART_KEYS = [
  'level',
  'method',
  'loops',
  'team',
  'examples',
  'product',
] as const satisfies readonly (keyof AiPageV8View)[];

export type AiOverviewPartKey = (typeof AI_OVERVIEW_PART_KEYS)[number];

/** Numéro affiché d'une partie, sur deux chiffres : 0 → « 01 », 6 → « 07 ». */
export function partNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

/** Marque d'un niveau de l'échelle : le niveau marqué, celui qui le suit, ou aucune. */
export type LevelMark = 'current' | 'next' | null;

/** Marque du niveau de rang `rank` (à partir de 1) quand le niveau marqué est `current`. */
export function levelMark(rank: number, current: number): LevelMark {
  if (rank === current) return 'current';
  return rank === current + 1 ? 'next' : null;
}
