/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  choreographyOrigin,
  doughEnd,
  envolStart,
  hermiteState,
  landState,
  neckState,
  neonFrames,
  shapeDough,
  shapeFrames,
  shapeState,
  stretchState,
  type Rect,
  type ShapeSpec,
} from './preloader.js';

// Trajectoire unique de chaque forme du préloader (carte 184) : état en fonction du temps, filet,
// images clés. Oracle : les images clés des planches, calculées par `gen2.py` (qui fait foi),
// variante `b`.

/** Racine du monorepo : le bac à sable de Stryker, sous elle, ne copie pas `design/`. */
function workspaceRoot(from: string): string {
  return existsSync(join(from, 'pnpm-workspace.yaml')) ? from : workspaceRoot(dirname(from));
}

const DESIGN = join(
  workspaceRoot(import.meta.dirname),
  'apps/web/design/handoff-v8/preloader/elastique',
);
/** Durée (ms) du cycle des planches. */
const CYCLE = 6200;

interface Board {
  readonly file: string;
  readonly square: number;
  readonly gap: number;
  readonly centerX: number;
  readonly ground: number;
  readonly radius: number;
  /** [place dans le rang, fenêtre visée], la navigation d'abord. */
  readonly shapes: readonly (readonly [number, Rect | null])[];
}

const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});

const BOARDS: readonly Board[] = [
  {
    file: 'Elas-hd.dc.html',
    square: 80,
    gap: 110,
    centerX: 960,
    ground: 560,
    radius: 6,
    shapes: [
      [2, rect(0, 0, 1920, 57)],
      [0, rect(252, 69, 420, 979)],
      [1, rect(684, 69, 592, 702)],
      [3, rect(684, 783, 592, 285)],
      [4, rect(1288, 69, 380, 317)],
      [5, rect(1288, 398, 380, 670)],
    ],
  },
  {
    file: 'Elas-mobile.dc.html',
    square: 60,
    gap: 72,
    centerX: 195,
    ground: 432,
    radius: 0,
    shapes: [
      [2, rect(0, 713, 390, 131)],
      [3, rect(0, 0, 390, 713)],
      [0, null],
      [1, null],
      [4, null],
    ],
  },
];

function specOf(board: Board, i: number): ShapeSpec {
  const [index, target] = board.shapes[i]!;
  const count = board.shapes.length;
  return {
    index,
    count,
    green: i === 0,
    square: board.square,
    size: board.square,
    originX: board.centerX,
    ground: board.ground,
    rowX: board.centerX + (index - (count - 1) / 2) * board.gap,
    target,
    targetRadius: board.radius,
  };
}

/** Images clés `@keyframes <name>` de la planche : instant (ms) et déclarations. */
function keyframesOf(file: string, name: string): { t: number; css: string }[] {
  const source = readFileSync(join(DESIGN, file), 'utf8');
  const start = source.indexOf(`@keyframes ${name}{`);
  const block = source.slice(start, source.indexOf('}}', start) + 1);
  return [...block.matchAll(/([\d.]+)%(?:,100%)?\{([^}]*)\}/g)].map((match) => ({
    t: (Number(match[1]) / 100) * CYCLE,
    css: match[2]!,
  }));
}

function value(css: string, property: string): number {
  return Number(new RegExp(`(?:^|;)${property}:([-\\d.]+)`).exec(css)![1]);
}

const close = (actual: number, expected: number, label: string): void => {
  expect(Math.abs(actual - expected), `${label} : ${actual} au lieu de ${expected}`).toBeLessThan(
    1,
  );
};

describe.each(BOARDS)('shapeState comparé à gen2.py ($file)', (board) => {
  it.each(board.shapes.map((_, i) => i))('forme %i : centre, taille, rayon, opacité', (i) => {
    const spec = specOf(board, i);
    const frames = keyframesOf(board.file, `el-b${i}`);
    expect(frames.length).toBeGreaterThan(90);
    for (const { t, css } of frames) {
      // Aux bornes de phase, la planche prend la fin de la phase qui s'achève.
      const state = shapeState(Math.max(t - 0.05, 0), spec);
      const at = `forme ${i} à ${t.toFixed(0)} ms`;
      const shrink = /scale\(([\d.]+)\)/.exec(css);
      // Une forme sans fenêtre porte son rétrécissement à part, arrondi au dixième dans la planche.
      const scale = shrink === null ? 1 : 1 - Math.max(0, t - envolStart(spec)) / 550;
      if (shrink !== null) expect(Math.abs(scale - Number(shrink[1])), at).toBeLessThan(0.06);
      const width = value(css, 'width');
      const height = value(css, 'height');
      close(state.x, value(css, 'left') + width / 2, `${at}, x`);
      close(state.y, value(css, 'top') + height / 2, `${at}, y`);
      close(state.width, width * scale, `${at}, largeur`);
      close(state.height, height * scale, `${at}, hauteur`);
      close(state.radius, value(css, 'border-radius'), `${at}, rayon`);
      const turn = /rotate\(([-\d.]+)deg\)/.exec(css);
      close(state.rotation, turn === null ? 0 : Number(turn[1]), `${at}, rotation`);
      // La planche arrondit l'opacité au dixième.
      const gap = Math.abs(shapeState(t + 0.05, spec).opacity - value(css, 'opacity'));
      expect(gap, `${at}, opacité`).toBeLessThan(0.051);
    }
  });

  it.each(board.shapes.map((_, i) => i))('forme %i : filet de pâte', (i) => {
    const spec = specOf(board, i);
    let drawn = 0;
    for (const { t, css } of keyframesOf(board.file, `el-nf${i}`)) {
      const opacity = value(css, 'opacity');
      if (opacity < 0.1) continue;
      // À l'instant exact du décollage, la planche reprend la largeur de la fin de l'appel.
      if ([320, 1300, 2320 + 30 * spec.index].some((takeoff) => Math.abs(t - takeoff) < 1)) {
        continue;
      }
      drawn++;
      // La planche ne trace rien à l'instant exact du décollage : juste après.
      const dough = shapeDough(t + 0.05, spec);
      const numbers = (d: string): number[] => (d.match(/-?[\d.]+/g) ?? []).map(Number);
      const expected = numbers(/d:path\("([^"]*)"\)/.exec(css)![1]!);
      const actual = numbers(dough.fill);
      expect(actual).toHaveLength(expected.length);
      actual.forEach((n, k) => close(n, expected[k]!, `filet ${i} à ${t.toFixed(0)} ms, ${k}`));
      expect(dough.opacity).toBeCloseTo(opacity, 1);
    }
    expect(drawn).toBeGreaterThan(10);
  });
});

describe('shapeState : ce que la recette mesure', () => {
  const hd = BOARDS[0]!;

  it('saut 1 : le vert reste au centre, les autres sont invisibles', () => {
    for (const t of [0, 300, 600, 1000, 1299]) {
      expect(shapeState(t, specOf(hd, 0)).x).toBe(960);
      expect(shapeState(t, specOf(hd, 0)).opacity).toBe(1);
      expect(shapeState(t, specOf(hd, 1)).opacity).toBe(0);
    }
  });

  it('saut 2 : toutes les formes sont visibles dès le décollage', () => {
    for (const i of hd.shapes.keys()) expect(shapeState(1300, specOf(hd, i)).opacity).toBe(1);
  });

  it('arrivée : exactement le rectangle de la fenêtre, puis immobile', () => {
    for (const [i, [, target]] of hd.shapes.entries()) {
      for (const t of [envolStart(specOf(hd, i)) + 720, 3900]) {
        const { x, y, width, height, radius } = shapeState(t, specOf(hd, i));
        expect([x - width / 2, y - height / 2, width, height, radius]).toEqual([
          target!.x,
          target!.y,
          target!.width,
          target!.height,
          6,
        ]);
      }
    }
  });

  it('envol : la vitesse verticale du saut 3 est conservée (bas de la forme)', () => {
    const spec = specOf(hd, 0);
    const start = envolStart(spec);
    const bottom = (t: number): number => shapeState(t, spec).y + shapeState(t, spec).height / 2;
    const before = bottom(start - 0.001) - bottom(start - 1.001);
    expect(before).toBeCloseTo((-4 * 1.5 * 80 * 0.4) / 480, 2);
  });

  it('une forme seule dans son rang saute au plus haut, une cible confondue ne fait pas d’arc', () => {
    const alone: ShapeSpec = { ...specOf(hd, 0), index: 0, count: 1, rowX: 960 };
    const apex = shapeState(1300 + 310, alone);
    expect(apex.y + apex.height / 2).toBeCloseTo(560 - 3 * 80, 5);
    const from = shapeState(envolStart(alone) - 0.000001, alone);
    const there = { ...alone, target: rect(from.x - 40, from.y - 40, 80, 80) };
    expect(shapeState(envolStart(alone) + 360, there).x).toBeCloseTo(from.x, 5);
  });

  it('envol et filets : bornes de la chorégraphie', () => {
    const specs = [...hd.shapes.keys()].map((i) => specOf(hd, i));
    expect(envolStart(specs[1]!)).toBe(2464);
    expect(envolStart(specs[0]!)).toBe(2524);
    expect(doughEnd(specs)).toBe(2614);
    expect(shapeDough(0, specs[0]!).opacity).toBe(0);
    expect(shapeDough(1300, specs[1]!).opacity).toBe(1);
  });
});

describe('shapeState : bornes et cas hors planches', () => {
  const hd = BOARDS[0]!;

  it('à l’instant exact d’un décollage ou d’un atterrissage, la phase qui commence l’emporte', () => {
    const spec = specOf(hd, 0);
    // Décollages (320, 1300, 2380 ms) et atterrissages (880, 1920 ms) de la forme de place 2.
    for (const t of [320, 880, 1300, 1920, 2380]) {
      expect(shapeState(t, spec).height, `${t} ms`).toBeCloseTo(
        shapeState(t + 0.000001, spec).height,
        3,
      );
    }
  });

  it('rang réduit : la taille passe du carré central à celle du rang pendant le saut 2', () => {
    // À mi-vol, à mi-chemin entre 80 et 40 px.
    const state = shapeState(1300 + 310, { ...specOf(hd, 1), size: 40 });
    expect(state.width).toBeCloseTo(60 * stretchState(0.5, 1, 1).scaleX, 9);
  });

  it('cible à la même hauteur : envol adouci, pas une chute', () => {
    const spec = specOf(hd, 0);
    const from = shapeState(envolStart(spec), spec);
    const target = rect(from.x + 360, from.y - 40, 80, 80);
    expect(target.y + target.height / 2).toBe(from.y);
    // Au quart de l'envol : 15,625 % des 400 px (courbe adoucie), et non 25 % (linéaire).
    expect(shapeState(envolStart(spec) + 180, { ...spec, target }).x).toBeCloseTo(from.x + 62.5, 9);
  });

  it('au contact, le centre descend de la moitié de la hauteur écrasée (16 %)', () => {
    expect(Number.parseFloat(landState(0, 300).translateY)).toBeCloseTo(16, 9);
  });
});

describe('neckState : filet de pâte', () => {
  const square = 80;
  const head = { x: 1000, bottom: 400, width: 60 };
  const foot = { x: 900, ground: 560 };

  it('pas de filet avant le décollage ni après 30 % du vol', () => {
    for (const q of [-0.01, 0.31]) {
      expect(neckState(q, head, foot, square)).toEqual({ fill: '', stroke: '', opacity: 0 });
    }
  });

  it('au décollage : du sol au bas de la forme, fond fermé et contour réduit aux côtés', () => {
    const neck = neckState(0, head, foot, square);
    expect(neck.opacity).toBe(1);
    expect(neck.fill).toBe(
      'M987.4 400C952.4 400 929 424 929 480C929 536 899 560 854 560L946 560' +
        'C961 560 971 536 971 480C971 424 987.6 400 1012.6 400Z',
    );
    expect(neck.stroke).toBe(neck.fill.replace('L946', 'M946').slice(0, -1));
  });

  it('à 20 % du vol : le centre mesure 2 px', () => {
    const neck = neckState(0.2, head, foot, square);
    expect(neck.opacity).toBe(1);
    // Largeur en haut : 42 % de la forme, réduite de 30 %.
    expect(neck.fill.startsWith('M991.2 400C')).toBe(true);
    expect(neck.fill).toContain(' 949 480C949 ');
    expect(neck.fill).toContain(' 951 480C951 ');
  });

  it('de 20 à 30 % : il casse et se rétracte vers le sol', () => {
    const neck = neckState(0.25, head, foot, square);
    expect(neck.opacity).toBeCloseTo(0.5, 10);
    expect(neck.fill.startsWith('M999.3 480C')).toBe(true);
    const last = neckState(0.3, head, foot, square);
    expect(last.opacity).toBeCloseTo(0, 10);
    expect(last.fill).toMatch(/^M.*Z$/);
  });
});

describe('choreographyOrigin : départ de la chorégraphie', () => {
  it('au montage, ou assez tôt pour que le fondu finisse avant la fermeture de secours', () => {
    expect(choreographyOrigin(400)).toBe(400);
    expect(choreographyOrigin(2500)).toBe(1000);
  });
});

describe('neonFrames : allumage des pastilles', () => {
  it('les points clés de la carte, opacité et luminosité, courbe de gen2.py', () => {
    expect(neonFrames()).toEqual(
      [
        [0, 0, 0.4],
        [0.18, 0.85, 1.3],
        [0.3, 0.25, 0.6],
        [0.55, 1, 1.5],
        [0.68, 0.55, 0.8],
        [1, 1, 1],
      ].map(([offset, opacity, brightness]) => ({
        offset,
        opacity,
        filter: `brightness(${brightness})`,
        easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)',
      })),
    );
  });
});

describe('shapeFrames : images clés d’un élément', () => {
  const spec = specOf(BOARDS[0]!, 1);
  const box = rect(100, 200, 420, 979);
  const start = envolStart(spec);
  const frames = shapeFrames(spec, { box, from: start, to: 3900, border: 1.5 }, 3900);
  const at = (offset: number) => frames.filter((frame) => frame['offset'] === offset);

  it('de 0 à 1, dans l’ordre, avec une relève sans fondu', () => {
    const offsets = frames.map((frame) => frame['offset'] as number);
    expect(offsets[0]).toBe(0);
    expect(offsets.at(-1)).toBe(1);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(at(start / 3900).map((frame) => frame['opacity'])).toEqual([0, 1]);
    expect(frames[0]!['opacity']).toBe(0);
    expect(frames.at(-1)!['opacity']).toBe(1);
  });

  it('arrivée : sans déformation, rayon et bordure d’origine', () => {
    expect(frames.at(-1)).toEqual({
      offset: 1,
      transform: `translate(${462 - 310}px, ${558.5 - 689.5}px) rotate(0deg) scale(1, 1)`,
      borderRadius: '6px / 6px',
      borderWidth: '1.5px 1.5px',
      opacity: 1,
    });
  });

  it('rayon et bordure divisés par l’échelle, position depuis le centre de la boîte', () => {
    expect(frames[0]).toEqual({
      offset: 0,
      transform: `translate(${960 - 310}px, ${520 - 689.5}px) rotate(0deg) scale(${80 / 420}, ${80 / 979})`,
      borderRadius: `${40 * (1 / (80 / 420))}px / ${40 * (1 / (80 / 979))}px`,
      borderWidth: `${1.5 * (1 / (80 / 979))}px ${1.5 * (1 / (80 / 420))}px`,
      opacity: 0,
    });
  });

  it('relève de sortie, sans bordure compensée', () => {
    const jumps = shapeFrames(spec, { box, from: 0, to: start, border: null }, 3900);
    const handover = jumps.filter((frame) => frame['offset'] === start / 3900);
    expect(handover.map((frame) => frame['opacity'])).toEqual([1, 0]);
    expect(jumps[0]).not.toHaveProperty('borderWidth');
    expect(jumps.filter((frame) => frame['offset'] === 0)).toHaveLength(1);
    expect(jumps.at(-1)!['opacity']).toBe(0);
  });

  it('forme disparue : ni rayon ni bordure infinis', () => {
    const gone = specOf(BOARDS[1]!, 2);
    const last = shapeFrames(gone, { box, from: 0, to: 3900, border: 1.5 }, 3900).at(-1)!;
    expect(last['borderRadius']).toBe('0px / 0px');
    expect(last['borderWidth']).toBe('0px 0px');
  });
});

describe('cible exactement au point de départ : aucun arc, aucune valeur indéfinie', () => {
  it('la forme reste en place', () => {
    const spec = specOf(BOARDS[0]!, 1);
    const still = shapeState(envolStart(spec), spec);
    const target = rect(still.x - 40, still.y - 40, 80, 80);
    const state = shapeState(envolStart(spec) + 200, { ...spec, target });

    expect(state.x).toBeCloseTo(still.x);
    expect(Number.isFinite(state.y)).toBe(true);
  });
});

describe('avant tout décollage et avant la relève', () => {
  it('aucun filet pour une forme qui n’a pas décollé', () => {
    expect(shapeDough(0, specOf(BOARDS[0]!, 1))).toEqual({ fill: '', stroke: '', opacity: 0 });
  });

  it('un élément reste caché avant son tour, même si la forme est visible', () => {
    const spec = specOf(BOARDS[0]!, 0);
    const box = rect(100, 200, 80, 80);
    const frames = shapeFrames(spec, { box, from: 1000, to: 3900, border: null }, 3900);

    expect(shapeState(500, spec).opacity).toBe(1);
    expect(frames.find((frame) => frame['offset'] === 500 / 3900)!['opacity']).toBe(0);
  });
});

describe('hermiteState : valeurs à mi-course', () => {
  it('départ, arrivée et les deux vitesses pèsent chacun leur poids', () => {
    expect(hermiteState(50, 100, 10, 50, 1, 2)).toEqual({ x: 20, y: 17.5 });
  });
});

describe('shapeFrames : rien après la fin de l’animation', () => {
  it('un tour demandé au-delà de la durée ne donne pas d’image hors bornes', () => {
    const box = rect(100, 200, 80, 80);
    const layer = { box, from: 0, to: 5000, border: null };
    const offsets = shapeFrames(specOf(BOARDS[0]!, 0), layer, 3900).map((frame) => frame['offset']);

    expect(Math.max(...(offsets as number[]))).toBe(1);
  });
});
