import { describe, expect, it } from 'vitest';

import { computeLayout, contentSized, TILE_ORDER } from './layout.js';
import type { ContentHeight, MosaicLayout, TileId, Zone } from './layout-types.js';

// Statut agrandi à la hauteur de son contenu (L110-01, SPEC v7 § 4.4) : seule la tuile Statut agrandie
// prend la hauteur de son contenu rendu (CSS), plafonnée à la hauteur disponible ; ailleurs, la hauteur
// reste celle du rectangle calculé.

const DESKTOP: Zone = { width: 1280, height: 844 };
const PORTABLE: Zone = { width: 1024, height: 712 };

function mosaic(
  expanded: TileId | null,
  zone: Zone = DESKTOP,
  contentHeight: ContentHeight = () => 200,
): MosaicLayout {
  const layout = computeLayout({ zone, expanded, contentHeight });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout;
}

describe('contentSized : tuile à la hauteur de son contenu', () => {
  it('Statut agrandi : seul le Statut suit son contenu', () => {
    const layout = mosaic('status');

    expect(TILE_ORDER.filter((id) => contentSized(layout, id))).toEqual(['status']);
  });

  it('Statut agrandi sans colonne latérale (tuile centrée) : il suit son contenu', () => {
    expect(contentSized(mosaic('status', PORTABLE), 'status')).toBe(true);
  });

  it('Statut agrandi au contenu plus haut que la zone ou non mesuré : il suit son contenu (plafonné en CSS)', () => {
    expect(
      contentSized(
        mosaic('status', DESKTOP, () => 5000),
        'status',
      ),
    ).toBe(true);
    expect(
      contentSized(
        mosaic('status', DESKTOP, () => undefined),
        'status',
      ),
    ).toBe(true);
  });

  it('vue d’ensemble : aucune tuile ne suit son contenu', () => {
    const layout = mosaic(null);

    expect(TILE_ORDER.filter((id) => contentSized(layout, id))).toEqual([]);
  });

  it('une autre tuile agrandie : ni elle ni le Statut ne suivent leur contenu', () => {
    for (const expanded of ['profile', 'experience', 'ai', 'recommendations'] as const) {
      const layout = mosaic(expanded);

      expect(
        TILE_ORDER.filter((id) => contentSized(layout, id)),
        expanded,
      ).toEqual([]);
    }
  });
});
