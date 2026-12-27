import { describe, expect, it } from 'vitest';

import {
  planPreloader,
  type PreloaderBlocks,
  type PreloaderInput,
  type PreloaderWindow,
  type Rect,
} from './preloader.js';

// Lot 156 : en mobile (navigation en bas), la section ouverte vise la partie visible de
// `.app-shell__main`, passée dans `blocks` : de la barre de titre au haut des actions, de bord
// à bord, quelle que soit sa propre boîte dans la page.

const HIDDEN: Rect = { x: 0, y: 0, width: 0, height: 0 };

function targets(
  viewport: { width: number; height: number },
  nav: Rect[],
  opened: Rect,
  blocks?: PreloaderBlocks,
) {
  const windows: PreloaderWindow[] = [
    { rect: opened, ai: false },
    { rect: HIDDEN, ai: true },
  ];
  const input: PreloaderInput = { viewport, square: 60, nav, windows };
  // La clé `blocks` n'est posée que si elle est donnée (`exactOptionalPropertyTypes`).
  return planPreloader(blocks === undefined ? input : { ...input, blocks }).squares.map(
    (square) => [square.tone, square.target],
  );
}

describe('planPreloader : arrivée de la section ouverte en mobile', () => {
  const nav = [
    { x: 0, y: 709, width: 412, height: 66 },
    { x: 0, y: 775, width: 412, height: 64 },
  ];

  it('section plus haute que l’écran (Pixel 7) : de la barre de titre au haut des actions, de bord à bord', () => {
    const opened = { x: 20, y: 72, width: 372, height: 1400 };
    const blocks: PreloaderBlocks = {
      header: { x: 0, y: 0, width: 412, height: 60 },
      section: { x: 0, y: 60, width: 412, height: 649 },
      actions: { x: 0, y: 709, width: 412, height: 66 },
      tabs: { x: 0, y: 775, width: 412, height: 64 },
    };

    expect(targets({ width: 412, height: 839 }, nav, opened, blocks)).toContainEqual([
      'window',
      { x: 0, y: 60, width: 412, height: 649 },
    ]);
  });

  it('colonne de la tablette : de la barre de titre au haut des actions, toute la largeur', () => {
    const bar = [{ x: 0, y: 1000, width: 834, height: 112 }];
    const opened = { x: 97, y: 90, width: 640, height: 500 };
    const blocks: PreloaderBlocks = {
      header: { x: 0, y: 0, width: 834, height: 64 },
      section: { x: 0, y: 64, width: 834, height: 936 },
      actions: { x: 0, y: 1000, width: 834, height: 56 },
      tabs: { x: 0, y: 1056, width: 834, height: 56 },
    };

    expect(targets({ width: 834, height: 1112 }, bar, opened, blocks)).toContainEqual([
      'window',
      { x: 0, y: 64, width: 834, height: 936 },
    ]);
  });

  it('les autres cibles ne changent pas : navigation, sections masquées', () => {
    const opened = { x: 20, y: 72, width: 372, height: 600 };

    const found = targets({ width: 412, height: 839 }, nav, opened);

    expect(found).toContainEqual(['nav', { x: 0, y: 709, width: 412, height: 130 }]);
    expect(found).toContainEqual(['ai', null]);
  });

  it('sans navigation : la partie visible de la section', () => {
    const opened = { x: 20, y: 72, width: 372, height: 1400 };

    expect(targets({ width: 412, height: 839 }, [], opened)).toContainEqual([
      'window',
      { x: 20, y: 72, width: 372, height: 767 },
    ]);
  });
});
