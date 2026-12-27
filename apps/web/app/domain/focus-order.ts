// Ordre du focus des tuiles du bureau (RA-2, WCAG 2.4.3, D68, D93) : fonctions pures, sans DOM.
// L'ordre du document reste l'ordre de lecture des sections (`TILE_ORDER`, D73) ; la section ouverte
// déplace les autres (colonne latérale d’aperçus), et Tab suit l'ordre visuel : colonne par colonne de
// gauche à droite, de haut en bas dans chaque colonne. Les tuiles poussées hors zone (invisibles,
// inertes) n'en font pas partie.
import type { MosaicLayout, TileId } from './layout-types.js';
import { TILE_ORDER } from './layout.js';

/** Sens de la tabulation : Tab (`1`) ou Maj+Tab (`-1`). */
export type TabDirection = 1 | -1;

/** Tuiles atteignables au clavier, dans l'ordre visuel de la section ouverte (D93). */
export function visualTileOrder(layout: MosaicLayout): TileId[] {
  return TILE_ORDER.filter((id) => layout.tiles[id].visible).sort((a, b) => {
    const first = layout.tiles[a].rect;
    const second = layout.tiles[b].rect;
    return first.x - second.x || first.y - second.y;
  });
}

/**
 * Tuile où le focus entre en quittant `from` dans le sens `direction` : la suivante (ou la précédente)
 * de `order` qui a au moins un arrêt (`hasStops`) ; `null` quand il n'y en a plus (le focus sort de la
 * mosaïque). `from` à `null` : entrée depuis l'extérieur, par la première (ou la dernière) tuile.
 */
export function nextTile(
  order: readonly TileId[],
  from: TileId | null,
  direction: TabDirection,
  hasStops: (id: TileId) => boolean,
): TileId | null {
  const sequence = direction === 1 ? order : [...order].reverse();
  // `from` absent de la suite (`null`, entrée depuis l'extérieur) : `indexOf` rend -1, départ au début.
  const start = (sequence as readonly (TileId | null)[]).indexOf(from) + 1;
  return sequence.slice(start).find(hasStops) ?? null;
}
