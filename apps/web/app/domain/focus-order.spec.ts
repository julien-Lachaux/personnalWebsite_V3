import { describe, expect, it } from 'vitest';

import { nextTile, visualTileOrder } from './focus-order.js';
import type { MosaicLayout, Rect, TileId, TileLayout } from './layout-types.js';
import { computeLayout } from './layout.js';

// RA-2 (WCAG 2.4.3, décision de Julien du 11 déc. 2026) : ordre visuel des tuiles pour la tabulation,
// une tuile agrandie ; ordre des sections en vue d'ensemble.

/** Mosaïque réelle de `computeLayout`, contenus mesurés à 200 px. */
function mosaic(width: number, expanded: TileId | null): MosaicLayout {
  const layout = computeLayout({
    zone: { width, height: 800 },
    expanded,
    contentHeight: () => 200,
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout;
}

/** Mise en page synthétique : position et visibilité de chaque tuile. */
function synthetic(
  expanded: TileId | null,
  tiles: Record<TileId, [x: number, y: number, visible?: boolean]>,
): MosaicLayout {
  const entries = Object.entries(tiles).map(
    ([id, [x, y, visible = true]]): [TileId, TileLayout] => {
      const rect: Rect = { x, y, width: 10, height: 10 };
      return [id as TileId, { id: id as TileId, rect, visible, placement: 'mosaic', push: null }];
    },
  );
  return {
    mode: 'mosaic',
    columns: 3,
    area: { x: 0, y: 0, width: 1000, height: 800 },
    expanded,
    tiles: Object.fromEntries(entries) as Record<TileId, TileLayout>,
  };
}

describe('visualTileOrder', () => {
  it('vue d’ensemble : ordre des sections, quelles que soient les positions', () => {
    const layout = synthetic(null, {
      profile: [500, 0],
      status: [400, 0],
      experience: [300, 0],
      ai: [200, 0],
      recommendations: [100, 0],
    });
    expect(visualTileOrder(layout)).toEqual([
      'profile',
      'status',
      'experience',
      'ai',
      'recommendations',
    ]);
  });

  it('rend une liste neuve, que l’appelant peut modifier', () => {
    const order = visualTileOrder(mosaic(1280, null));
    order.pop();
    expect(visualTileOrder(mosaic(1280, null))).toHaveLength(5);
  });

  it('tuile agrandie : de gauche à droite, puis de haut en bas', () => {
    const layout = synthetic('ai', {
      profile: [100, 30],
      status: [100, 20],
      experience: [100, 10],
      ai: [0, 50],
      recommendations: [100, 40],
    });
    expect(visualTileOrder(layout)).toEqual([
      'ai',
      'experience',
      'status',
      'profile',
      'recommendations',
    ]);
  });

  it('la colonne l’emporte sur la hauteur', () => {
    const layout = synthetic('recommendations', {
      profile: [200, 0],
      status: [100, 900],
      experience: [300, 0],
      ai: [100, 5],
      recommendations: [0, 500],
    });
    expect(visualTileOrder(layout)).toEqual([
      'recommendations',
      'ai',
      'status',
      'profile',
      'experience',
    ]);
  });

  it('écarte les tuiles poussées hors zone', () => {
    const layout = synthetic('status', {
      profile: [0, 100],
      status: [0, 0],
      experience: [-900, 0, false],
      ai: [900, 0, false],
      recommendations: [900, 300, false],
    });
    expect(visualTileOrder(layout)).toEqual(['status', 'profile']);
  });

  it('bureau, colonne latérale (D42) : tuile agrandie, puis la tuile ouverte en haut, puis les repliées', () => {
    expect(visualTileOrder(mosaic(1440, 'ai'))).toEqual([
      'ai',
      'experience',
      'profile',
      'status',
      'recommendations',
    ]);
    expect(visualTileOrder(mosaic(1440, 'experience'))).toEqual([
      'experience',
      'profile',
      'status',
      'ai',
      'recommendations',
    ]);
  });

  it('bureau, Statut agrandi : Statut, puis la colonne latérale de haut en bas (L110-02)', () => {
    expect(visualTileOrder(mosaic(1440, 'status'))).toEqual([
      'status',
      'experience',
      'profile',
      'ai',
      'recommendations',
    ]);
  });

  it('bureau, Profil agrandi : Profil, puis la colonne latérale de haut en bas (L110-02)', () => {
    expect(visualTileOrder(mosaic(1440, 'profile'))).toEqual([
      'profile',
      'experience',
      'status',
      'ai',
      'recommendations',
    ]);
  });
});

describe('nextTile', () => {
  const order: TileId[] = ['ai', 'experience', 'profile', 'status', 'recommendations'];
  const all = (): boolean => true;

  it('Tab : tuile suivante dans l’ordre donné', () => {
    expect(nextTile(order, 'ai', 1, all)).toBe('experience');
    expect(nextTile(order, 'status', 1, all)).toBe('recommendations');
  });

  it('Maj+Tab : tuile précédente', () => {
    expect(nextTile(order, 'experience', -1, all)).toBe('ai');
    expect(nextTile(order, 'recommendations', -1, all)).toBe('status');
  });

  it('au bout de l’ordre : aucune (le focus sort de la mosaïque)', () => {
    expect(nextTile(order, 'recommendations', 1, all)).toBeNull();
    expect(nextTile(order, 'ai', -1, all)).toBeNull();
  });

  it('entrée depuis l’extérieur : première tuile par Tab, dernière par Maj+Tab', () => {
    expect(nextTile(order, null, 1, all)).toBe('ai');
    expect(nextTile(order, null, -1, all)).toBe('recommendations');
  });

  it('passe les tuiles sans arrêt', () => {
    const some = (id: TileId): boolean => id !== 'profile' && id !== 'ai';
    expect(nextTile(order, 'experience', 1, some)).toBe('status');
    expect(nextTile(order, 'status', -1, some)).toBe('experience');
    expect(nextTile(order, null, 1, some)).toBe('experience');
    expect(nextTile(order, 'experience', -1, some)).toBeNull();
  });

  it('ne modifie pas l’ordre reçu', () => {
    const copy = [...order];
    nextTile(copy, 'status', -1, all);
    expect(copy).toEqual(order);
  });
});
