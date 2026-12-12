import { describe, expect, it } from 'vitest';

import { computeLayout, TILE_CHROME } from './layout.js';
import type { ContentHeight, MosaicLayout, TileId, Zone } from './layout-types.js';

// Forme du contenu demandée à `contentHeight` (L107-01, RC106-1) : `expanded` n'est vrai que pour la
// hauteur de la tuile agrandie elle-même ; la vue d'ensemble lit la forme courte.

const DESKTOP: Zone = { width: 1280, height: 788 };

/** Contenu de 100 px en forme courte, `long` px en forme agrandie. */
function forms(long: number): ContentHeight {
  return (_tile: TileId, _width: number, expanded: boolean) => (expanded ? long : 100);
}

function mosaic(expanded: TileId | null, contentHeight: ContentHeight): MosaicLayout {
  const layout = computeLayout({ zone: DESKTOP, expanded, contentHeight });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout;
}

describe('computeLayout : forme du contenu', () => {
  it('vue d’ensemble : Profil, Statut et IA à la hauteur de leur forme courte', () => {
    const layout = mosaic(null, forms(5000));
    const short = mosaic(null, () => 100);

    for (const id of ['profile', 'status', 'ai'] as const) {
      expect(layout.tiles[id].rect, id).toEqual(short.tiles[id].rect);
    }
  });

  it('tuile agrandie : la hauteur de sa forme agrandie', () => {
    const layout = mosaic('status', forms(300));

    expect(layout.tiles.status.rect.height).toBe(300 + TILE_CHROME.height);
  });
});
