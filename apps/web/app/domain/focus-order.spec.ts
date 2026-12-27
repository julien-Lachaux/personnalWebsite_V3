import { describe, expect, it } from 'vitest';

import { nextTile, visualTileOrder } from './focus-order.js';
import type { MosaicLayout, Placement, Rect, TileId, TileLayout } from './layout-types.js';
import { computeLayout } from './layout.js';

// RA-2 (WCAG 2.4.3, décision de Julien du 11 déc. 2026) : ordre visuel des tuiles pour la tabulation,
// une section ouverte (D93 : toujours une section ouverte, plus de vue d'ensemble).

/** Mosaïque réelle de `computeLayout`, contenus mesurés à 200 px. */
function mosaic(width: number, expanded: TileId): MosaicLayout {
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
  expanded: TileId,
  tiles: Record<TileId, [x: number, y: number, visible?: boolean]>,
): MosaicLayout {
  const entries = Object.entries(tiles).map(
    ([id, [x, y, visible = true]]): [TileId, TileLayout] => {
      const rect: Rect = { x, y, width: 10, height: 10 };
      const placement: Placement = id === expanded ? 'expanded' : visible ? 'side' : 'pushed';
      return [
        id as TileId,
        { id: id as TileId, rect, visible, placement, push: visible ? null : 'left' },
      ];
    },
  );
  return {
    mode: 'mosaic',
    area: { x: 0, y: 0, width: 1000, height: 800 },
    expanded,
    tiles: Object.fromEntries(entries) as Record<TileId, TileLayout>,
  };
}

describe('visualTileOrder', () => {
  it('rend une liste neuve, que l’appelant peut modifier', () => {
    const order = visualTileOrder(mosaic(1280, 'profile'));
    order.pop();
    expect(visualTileOrder(mosaic(1280, 'profile'))).toHaveLength(5);
  });

  it('section ouverte : de gauche à droite, puis de haut en bas', () => {
    const layout = synthetic('ai', {
      profile: [100, 30],
      experience: [100, 10],
      projects: [100, 20],
      ai: [0, 50],
      recommendations: [100, 40],
    });
    expect(visualTileOrder(layout)).toEqual([
      'ai',
      'experience',
      'projects',
      'profile',
      'recommendations',
    ]);
  });

  it('la colonne l’emporte sur la hauteur', () => {
    const layout = synthetic('recommendations', {
      profile: [100, 900],
      experience: [300, 0],
      projects: [300, 10],
      ai: [100, 5],
      recommendations: [0, 500],
    });
    expect(visualTileOrder(layout)).toEqual([
      'recommendations',
      'ai',
      'profile',
      'experience',
      'projects',
    ]);
  });

  it('écarte les tuiles poussées hors zone', () => {
    const layout = synthetic('profile', {
      profile: [0, 0],
      experience: [-900, 0, false],
      projects: [-900, 0, false],
      ai: [0, 100],
      recommendations: [900, 300, false],
    });
    expect(visualTileOrder(layout)).toEqual(['profile', 'ai']);
  });

  it('bureau, colonne latérale (D68) : section ouverte, puis les aperçus de haut en bas', () => {
    expect(visualTileOrder(mosaic(1440, 'ai'))).toEqual([
      'ai',
      'profile',
      'experience',
      'projects',
      'recommendations',
    ]);
    expect(visualTileOrder(mosaic(1440, 'experience'))).toEqual([
      'experience',
      'profile',
      'projects',
      'ai',
      'recommendations',
    ]);
  });

  it('bureau, Profil ouvert : Profil, puis la colonne latérale de haut en bas', () => {
    expect(visualTileOrder(mosaic(1440, 'profile'))).toEqual([
      'profile',
      'experience',
      'projects',
      'ai',
      'recommendations',
    ]);
  });
});

describe('nextTile', () => {
  const order: TileId[] = ['ai', 'experience', 'profile', 'recommendations'];
  const all = (): boolean => true;
  it('Tab : tuile suivante dans l’ordre donné', () => {
    expect(nextTile(order, 'ai', 1, all)).toBe('experience');
  });
  it('Maj+Tab : tuile précédente', () => {
    expect(nextTile(order, 'experience', -1, all)).toBe('ai');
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
    expect(nextTile(order, 'ai', 1, (id) => id !== 'experience')).toBe('profile');
  });
  it('ne modifie pas l’ordre reçu', () => {
    const copy = [...order];
    nextTile(order, 'ai', 1, all);
    expect(order).toEqual(copy);
  });
});
