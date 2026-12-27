import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { computeLayout } from '../../domain/layout.js';
import type { MosaicLayout, TileId, Zone } from '../../domain/layout-types.js';
import { useMosaic } from './useMosaic.js';

// État de la mosaïque (lot F6, D93) : toujours une section ouverte (`expanded` n'est jamais nul, le
// Profil au départ) ; les hauteurs des cinq états sont mesurées d'avance, ouvrir une section ne
// remesure rien et s'anime ; le rendu ne mesure jamais. La mesure du DOM est remplacée par une
// fonction. D93 : plus de `variants`, de `sync` ni de mesure du bouton de l'IA.

const DESKTOP: Zone = { width: 1280, height: 788 };

/** Écart entre le décor réel d'une tuile et `TILE_CHROME.height` (voir `useMosaic`). */
const CHROME_EXTRA = 0.5;
/** Largeur maximale de mesure d'un contenu (`--content-max`). */
const CONTENT_MAX_WIDTH = 820;

type Measure = (tile: TileId, width: number) => number;

/** Profil dont le texte se recompose (surface constante), autres contenus de hauteur fixe. */
function content(profileArea: number, others = 300): Measure {
  return (tile, width) => (tile === 'profile' ? profileArea / width : others);
}

/** La mise en page attendue, calculée par le domaine avec les mêmes mesures arrondies. */
function expected(zone: Zone, expanded: TileId, measure: Measure): MosaicLayout {
  const layout = computeLayout({
    zone,
    expanded,
    contentHeight: (tile, innerWidth) =>
      Math.ceil(measure(tile, Math.min(innerWidth, CONTENT_MAX_WIDTH)) + CHROME_EXTRA),
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout;
}

/** Images d'animation déclenchées à la main. */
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

function setup(measure: Measure, initial: TileId = 'profile') {
  const expanded = ref<TileId>(initial);
  const spy = vi.fn(measure);
  return { expanded, spy, mosaic: useMosaic(expanded, spy) };
}

describe('useMosaic : zone', () => {
  it('rien avant la première zone : pas de mise en page, transitions coupées', () => {
    const { mosaic, spy } = setup(content(200_000));

    expect(mosaic.layout.value).toBeNull();
    expect(mosaic.instant.value).toBe(true);
    mosaic.remeasure();
    expect(spy).not.toHaveBeenCalled();
  });

  it('pose la mise en page de computeLayout avec les hauteurs mesurées (arrondies, + 0,5 px de décor)', () => {
    const measure = content(200_000);
    const { mosaic } = setup(measure);

    mosaic.setZone(DESKTOP);

    // D93 : au départ, le Profil est la section ouverte.
    expect(mosaic.layout.value).toEqual(expected(DESKTOP, 'profile', measure));
    // Profil ouvert, mesuré à 865 px de contenu plafonné à 820 : 200000 / 820 = 243,9 → 245 + 48.
    expect(mosaic.layout.value?.tiles.profile.rect.height).toBe(293);
  });

  it('sous 1024 px : aucune mosaïque', () => {
    const { mosaic } = setup(content(200_000));

    mosaic.setZone(DESKTOP);
    mosaic.setZone({ width: 900, height: 700 });

    expect(mosaic.layout.value).toBeNull();
  });

  it('même zone : rien n’est remesuré ni recalculé', () => {
    const { mosaic, spy } = setup(content(200_000));
    mosaic.setZone(DESKTOP);
    const layout = mosaic.layout.value;
    const calls = spy.mock.calls.length;
    nextFrame();
    nextFrame();

    mosaic.setZone({ ...DESKTOP });

    expect(spy).toHaveBeenCalledTimes(calls);
    expect(mosaic.layout.value).toBe(layout);
    expect(mosaic.instant.value).toBe(false);
  });
});

describe('useMosaic : aucun recalcul visible', () => {
  for (const tile of ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const) {
    it(`ouvrir ${tile} : tout est déjà mesuré, la géométrie finale est celle du domaine`, () => {
      const measure = content(200_000);
      const { mosaic, spy, expanded } = setup(measure);
      mosaic.setZone(DESKTOP);
      const calls = spy.mock.calls.length;

      expanded.value = tile;

      expect(mosaic.layout.value).toEqual(expected(DESKTOP, tile, measure));
      expect(spy).toHaveBeenCalledTimes(calls);
    });
  }

  it('mesure chaque contenu une fois par largeur, à la largeur plafonnée à 820 px', () => {
    const { mosaic, spy } = setup(content(200_000));

    mosaic.setZone({ width: 1920, height: 1000 });

    // Seules les sections ouvertes sont mesurées : Profil et Recos à la largeur de la tuile ouverte
    // (868 px, 865 de contenu, plafonnée à 820) ; XP, IA et Projets ouvertes prennent toute la
    // hauteur, sans mesure (SPEC v7 § 4.4, SPEC v8 § V8-3).
    const widths = spy.mock.calls.map(([tile, width]) => `${tile}@${width}`);
    expect(widths.toSorted()).toEqual(['profile@820', 'recommendations@820']);
  });
});

describe('useMosaic : Profil sans réduction (D41)', () => {
  it('Profil plus long que la zone : tuile plafonnée à la hauteur utile, le contenu garde sa taille et défile', () => {
    const { mosaic } = setup(content(600_000));

    mosaic.setZone(DESKTOP);

    // Hauteur utile, 788 − 2 × 12.
    expect(mosaic.layout.value?.tiles.profile.rect.height).toBe(764);
  });

  it('XP ouverte : Profil, Projets, IA et Recos en aperçus dans la colonne latérale (D68)', () => {
    const { mosaic, expanded } = setup(content(600_000));
    mosaic.setZone(DESKTOP);

    expanded.value = 'experience';

    const { tiles } = mosaic.layout.value!;
    expect(tiles.profile.placement).toBe('side');
    expect(tiles.projects.placement).toBe('side');
    expect(tiles.recommendations.placement).toBe('side');
    expect(tiles.ai.placement).toBe('side');
  });
});

describe('useMosaic : transitions', () => {
  it('coupées pendant deux images après une nouvelle zone, puis rendues', () => {
    const { mosaic } = setup(content(200_000));

    mosaic.setZone(DESKTOP);
    expect(mosaic.instant.value).toBe(true);
    nextFrame();
    expect(mosaic.instant.value).toBe(true);
    nextFrame();
    expect(mosaic.instant.value).toBe(false);
  });

  it('une nouvelle zone pendant l’attente relance les deux images', () => {
    const { mosaic } = setup(content(200_000));
    mosaic.setZone(DESKTOP);
    nextFrame();

    mosaic.setZone({ width: 1440, height: 844 });
    nextFrame();
    expect(mosaic.instant.value).toBe(true);
    nextFrame();
    expect(mosaic.instant.value).toBe(false);
  });

  it('ouvrir une section ne coupe pas les transitions', () => {
    const { mosaic, expanded } = setup(content(200_000));
    mosaic.setZone(DESKTOP);
    nextFrame();
    nextFrame();

    expanded.value = 'ai';
    void mosaic.layout.value;

    expect(mosaic.instant.value).toBe(false);
  });
});

describe('useMosaic : nouvelles mesures', () => {
  it('contenu inchangé : remesuré, mais rien ne change ni ne coupe les transitions', () => {
    const { mosaic, spy } = setup(content(200_000));
    mosaic.setZone(DESKTOP);
    const layout = mosaic.layout.value;
    nextFrame();
    nextFrame();
    const calls = spy.mock.calls.length;

    mosaic.remeasure();

    expect(spy.mock.calls.length).toBeGreaterThan(calls);
    expect(mosaic.layout.value).toBe(layout);
    expect(mosaic.instant.value).toBe(false);
  });

  it('contenu changé (polices, réglages) : nouvelle mise en page, sans animation', () => {
    let area = 200_000;
    const { mosaic } = setup((tile, width) => (tile === 'profile' ? area / width : 300));
    mosaic.setZone(DESKTOP);
    nextFrame();
    nextFrame();

    area = 220_000;
    mosaic.remeasure();

    expect(mosaic.layout.value).toEqual(expected(DESKTOP, 'profile', content(220_000)));
    expect(mosaic.instant.value).toBe(true);
  });
});
