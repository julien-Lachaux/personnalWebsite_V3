import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { TILE_CHROME } from '../../domain/layout.js';
import type { TileId, Zone } from '../../domain/layout-types.js';
import { CHROME_EXTRA, useMosaic } from './useMosaic.js';

// L113-01 : à 3 colonnes, la hauteur de la tuile IA compte la hauteur mesurée du bouton « Explorer »
// (deux lignes avec l'espacement augmenté) ; mesurée d'avance comme les contenus, à la largeur de contenu
// de la colonne de droite, mise en cache, refaite par `remeasure` ; rien en cache quand aucun bouton
// n'est rendu. La mesure du DOM est remplacée par des fonctions.

const DESKTOP: Zone = { width: 1280, height: 788 };
const CONTENT = 200;
/** Hauteur de la tuile IA pour un bouton de `button` px : contenu, décor, bouton, 26 px. */
const aiHeight = (button: number): number =>
  Math.ceil(Math.ceil(CONTENT + CHROME_EXTRA) + TILE_CHROME.height + button + 26);

let frames: FrameRequestCallback[] = [];

function nextFrame(): void {
  const pending = frames;
  frames = [];
  for (const callback of pending) callback(0);
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames[id - 1] = () => undefined;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(button: { height: number | undefined }) {
  const expanded = ref<TileId | null>(null);
  const measureButton = vi.fn((_width: number) => button.height);
  const mosaic = useMosaic(expanded, () => CONTENT, [], measureButton);
  return { expanded, measureButton, mosaic };
}

describe('useMosaic : bouton du pied de la tuile IA (L113-01)', () => {
  it('compte la hauteur mesurée du bouton dans la tuile IA à 3 colonnes', () => {
    const { mosaic } = setup({ height: 73.6 });
    mosaic.setZone(DESKTOP);
    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiHeight(73.6));
  });

  it('mesure le bouton à la largeur de contenu de la colonne de droite, une seule fois', () => {
    const { mosaic, measureButton } = setup({ height: 80 });
    mosaic.setZone(DESKTOP);
    expect(measureButton.mock.calls).toEqual([[380 - TILE_CHROME.width]]);
    mosaic.setZone({ width: 1920, height: 1000 });
    expect(measureButton).toHaveBeenCalledTimes(1);
  });

  it('sans bouton rendu : une ligne (46 px), rien en cache, redemandé ensuite', () => {
    const button: { height: number | undefined } = { height: undefined };
    const { mosaic, measureButton } = setup(button);
    mosaic.setZone(DESKTOP);
    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiHeight(46));
    const calls = measureButton.mock.calls.length;

    button.height = 80;
    mosaic.sync();

    expect(measureButton.mock.calls.length).toBeGreaterThan(calls);
    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiHeight(80));
  });

  it('nouveau réglage du texte : le bouton est mesuré de nouveau, la tuile suit sans transition', () => {
    const button = { height: 46 };
    const { mosaic } = setup(button);
    mosaic.setZone(DESKTOP);
    nextFrame();
    nextFrame();
    expect(mosaic.instant.value).toBe(false);

    button.height = 83.2;
    mosaic.remeasure();

    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiHeight(83.2));
    expect(mosaic.instant.value).toBe(true);
  });

  it('même bouton après une nouvelle mesure : rien ne change', () => {
    const button = { height: 46 };
    const { mosaic } = setup(button);
    mosaic.setZone(DESKTOP);
    nextFrame();
    nextFrame();
    const before = mosaic.layout.value;

    mosaic.remeasure();

    expect(mosaic.instant.value).toBe(false);
    expect(mosaic.layout.value).toBe(before);
  });

  it('sans fonction de mesure du bouton : une ligne', () => {
    const mosaic = useMosaic(ref<TileId | null>(null), () => CONTENT);
    mosaic.setZone(DESKTOP);
    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiHeight(46));
  });
});
