import { describe, expect, it } from 'vitest';

import { shapeFrames, shapeState, type Frame, type ShapeSpec } from './preloader.js';

// Images clés d'un élément (carte 184). Chaque test les calcule lui-même : la CI mute avec
// `--ignoreStatic`, qui ne compte pas ce qui est calculé hors d'un `it`.

const SPEC: ShapeSpec = {
  index: 0,
  count: 3,
  green: false,
  square: 80,
  size: 80,
  originX: 960,
  ground: 560,
  rowX: 850,
  target: { x: 252, y: 69, width: 420, height: 979 },
  targetRadius: 6,
};

const BOX = { x: 100, y: 200, width: 400, height: 1000 };

/** Fin de l'animation, volontairement hors de la grille des 10 ms. */
const END = 3905;

/** Les images d'un élément affiché de `from` à `to`. */
const framesOf = (from: number, to: number, border: number | null = null): Frame[] =>
  shapeFrames(SPEC, { box: BOX, from, to, border }, END);

const offsetsOf = (frames: Frame[]): number[] => frames.map((frame) => frame['offset'] as number);

const at = (frames: Frame[], t: number): Frame[] =>
  frames.filter((frame) => frame['offset'] === t / END);

describe('shapeFrames : instants relevés', () => {
  it('tous les 10 ms, les deux relèves et la fin, dans l’ordre', () => {
    const grid = Array.from({ length: 391 }, (_, k) => k * 10);
    const times = [...grid, 1234, 2345, END].sort((a, b) => a - b);
    // Une relève ajoute une image au même instant : on compare les instants sans doublon.
    expect([...new Set(offsetsOf(framesOf(1234, 2345)))]).toEqual(times.map((t) => t / END));
  });

  it('une relève demandée après la fin ne donne aucune image au-delà', () => {
    expect(Math.max(...offsetsOf(framesOf(4000, 5000)))).toBe(1);
  });
});

describe('shapeFrames : déformation d’un élément', () => {
  it('translation depuis le centre de la boîte, échelle, rayon et bordure compensés', () => {
    const state = shapeState(1000, SPEC);
    const sx = state.width / 400;
    const sy = state.height / 1000;
    expect(at(framesOf(0, END, 1.5), 1000)).toEqual([
      {
        offset: 1000 / END,
        transform: `translate(${state.x - 300}px, ${state.y - 700}px) rotate(${state.rotation}deg) scale(${sx}, ${sy})`,
        borderRadius: `${state.radius * (1 / sx)}px / ${state.radius * (1 / sy)}px`,
        borderWidth: `${1.5 * (1 / sy)}px ${1.5 * (1 / sx)}px`,
        opacity: state.opacity,
      },
    ]);
  });

  it('forme disparue : ni rayon ni bordure infinis', () => {
    const gone: ShapeSpec = { ...SPEC, target: null };
    const last = shapeFrames(gone, { box: BOX, from: 0, to: END, border: 1.5 }, END).at(-1)!;
    expect(last['borderRadius']).toBe('0px / 0px');
    expect(last['borderWidth']).toBe('0px 0px');
  });
});

describe('shapeFrames : relèves entre éléments', () => {
  // La forme est visible dès le décollage du 2e saut (1300 ms).
  it('à l’arrivée d’un élément : cachée puis visible au même instant', () => {
    const frames = framesOf(1500, 2000);
    expect(at(frames, 1500).map((frame) => frame['opacity'])).toEqual([0, 1]);
    expect(at(frames, 1490).map((frame) => frame['opacity'])).toEqual([0]);
  });

  it('à son départ : visible puis cachée au même instant', () => {
    const frames = framesOf(1500, 2000);
    expect(at(frames, 2000).map((frame) => frame['opacity'])).toEqual([1, 0]);
    expect(at(frames, 2010).map((frame) => frame['opacity'])).toEqual([0]);
  });

  it('dès le début et jusqu’à la fin : aucune relève', () => {
    const frames = framesOf(0, END);
    expect(at(frames, 0)).toHaveLength(1);
    expect(at(frames, END)).toHaveLength(1);
    expect(at(frames, END)[0]!['opacity']).toBe(1);
  });
});
