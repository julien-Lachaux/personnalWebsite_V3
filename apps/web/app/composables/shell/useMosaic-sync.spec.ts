import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { computeLayout, TILE_CHROME } from '../../domain/layout.js';
import type { TileId, Zone } from '../../domain/layout-types.js';
import { CHROME_EXTRA, useMosaic } from './useMosaic.js';

// Contenu rendu sous une autre forme que celle que la mise en page mesure (L107-01 : page IA à la place
// de la tuile IA ; RC106-1 : Statut complet à la place du court) : chaque forme a sa hauteur, la mesure
// reçoit l'état mesuré et peut ne rien rendre, rien n'est alors mis en cache ; `sync`, au changement de
// tuile agrandie, mesure ce qui manque sans couper les transitions. La mesure du DOM est remplacée par une
// fonction.

const DESKTOP: Zone = { width: 1280, height: 788 };
const AI_TILE = 260;
const OTHERS = 200;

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

/** IA mesurable seulement quand `aiRendered` est vrai (tuile IA rendue). */
function setup() {
  const expanded = ref<TileId | null>('ai');
  const state = { aiRendered: false };
  const spy = vi.fn((tile: TileId) =>
    tile === 'ai' ? (state.aiRendered ? AI_TILE : undefined) : OTHERS,
  );
  const mosaic = useMosaic(expanded, spy);
  return { expanded, state, spy, mosaic };
}

function aiOverviewHeight(ai: number | undefined): number {
  const layout = computeLayout({
    zone: DESKTOP,
    expanded: null,
    contentHeight: (tile) =>
      tile === 'ai' && ai === undefined
        ? undefined
        : Math.ceil((tile === 'ai' ? ai! : OTHERS) + CHROME_EXTRA),
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout.tiles.ai.rect.height;
}

describe('useMosaic : contenu non mesurable, puis sync', () => {
  it('rien de mis en cache pour un contenu non mesurable : il est redemandé à chaque mesure', () => {
    const { mosaic, spy } = setup();
    mosaic.setZone(DESKTOP);
    const first = spy.mock.calls.filter(([tile]) => tile === 'ai').length;
    expect(first).toBeGreaterThan(0);

    mosaic.sync();

    expect(spy.mock.calls.filter(([tile]) => tile === 'ai').length).toBeGreaterThan(first);
  });

  it('sync sans nouvelle valeur : rien ne change', () => {
    const { mosaic } = setup();
    mosaic.setZone(DESKTOP);
    nextFrame();
    nextFrame();
    const layout = mosaic.layout.value;

    mosaic.sync();

    expect(mosaic.layout.value).toBe(layout);
    expect(mosaic.instant.value).toBe(false);
  });

  it('sync avec une mesure devenue possible : nouvelle géométrie, transitions gardées', () => {
    const { mosaic, expanded, state } = setup();
    mosaic.setZone(DESKTOP);
    nextFrame();
    nextFrame();

    expanded.value = null;
    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiOverviewHeight(undefined));
    state.aiRendered = true;
    mosaic.sync();

    expect(mosaic.layout.value!.tiles.ai.rect.height).toBe(aiOverviewHeight(AI_TILE));
    expect(mosaic.instant.value).toBe(false);
  });

  it('tuile variable : forme agrandie rangée à part, lue seulement pour la tuile agrandie elle-même', () => {
    const expanded = ref<TileId | null>(null);
    // Statut : 150 px court, 400 px agrandi (forme demandée).
    const spy = vi.fn((tile: TileId, _width: number, form: boolean) =>
      tile === 'status' ? (form ? 400 : 150) : OTHERS,
    );
    const mosaic = useMosaic(expanded, spy, ['status']);
    mosaic.setZone(DESKTOP);

    // Court dans la colonne (417) et sous le Profil agrandi (820) ; agrandi à 820.
    const statusCalls = spy.mock.calls
      .filter(([tile]) => tile === 'status')
      .map(([, width, form]) => `${width}:${form ? 'agrandi' : 'court'}`);
    expect(statusCalls.toSorted()).toEqual(['417:court', '820:agrandi', '820:court']);

    expanded.value = 'status';
    const height = (content: number): number =>
      Math.ceil(content + CHROME_EXTRA) + TILE_CHROME.height;
    expect(mosaic.layout.value!.tiles.status.rect.height).toBe(height(400));
    expanded.value = null;
    expect(mosaic.layout.value!.tiles.status.rect.height).toBe(height(150));
  });

  it('tuile non déclarée variable : une seule hauteur par largeur, quelle que soit la forme', () => {
    const spy = vi.fn((tile: TileId, _width: number, form: boolean) =>
      tile === 'status' ? (form ? 400 : 150) : OTHERS,
    );
    const mosaic = useMosaic(ref<TileId | null>(null), spy);
    mosaic.setZone(DESKTOP);

    const statusWidths = spy.mock.calls
      .filter(([tile]) => tile === 'status')
      .map(([, width]) => width);
    expect(statusWidths.toSorted()).toEqual([417, 820]);
  });

  it('sync avant la première zone : rien', () => {
    const { mosaic, spy } = setup();

    mosaic.sync();

    expect(spy).not.toHaveBeenCalled();
    expect(mosaic.layout.value).toBeNull();
  });
});
