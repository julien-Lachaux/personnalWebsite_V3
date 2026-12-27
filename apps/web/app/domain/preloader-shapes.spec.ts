/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  JUMP3_HEIGHT,
  PRELOADER_ELASTIC_TIMELINE,
  choreographyOrigin,
  envolStart,
  hermiteState,
  jumpArc,
  neonFrames,
  shapeState,
  stretchState,
  type Rect,
  type ShapeSpec,
} from './preloader.js';
import { blob } from './preloader-morph.js';

// Trajectoire de l'envol de chaque forme du préloader (carte 188) : état en fonction du temps,
// depuis le décollage du 3e saut — avant, c'est `blob` qui calcule les deux premiers sauts (testé
// par `preloader-morph.spec.ts`). Oracle : les images clés des planches, calculées par `gen2.py`
// (qui fait foi), variante `b`, avec les durées « Avant » : toute la chorégraphie étant ralentie de
// exactement 15 %, l'instant `t` d'une planche se compare à `t × 1,15`.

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

/** Décollage du 3e saut dans la table « Avant » (2 320 ms + 30 ms × rang) : avant, `blob` calcule. */
const TAKEOFF3_AVANT = (index: number): number => 2320 + 30 * index;
/** Même instant dans la table « Après » (× 1,15). */
const takeoff3Apres = (index: number): number => TAKEOFF3_AVANT(index) * 1.15;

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
  it.each(board.shapes.map((_, i) => i))(
    'forme %i : centre, taille, rayon, opacité, à partir du décollage du 3e saut',
    (i) => {
      const spec = specOf(board, i);
      const frames = keyframesOf(board.file, `el-b${i}`);
      expect(frames.length).toBeGreaterThan(90);
      let compared = 0;
      for (const { t, css } of frames) {
        // Durées ralenties de 15 % : l'instant `t` de la planche se compare à `t × 1,15`.
        const now = t * 1.15;
        // `shapeState` ne sert plus qu'à partir du décollage du 3e saut ; à la borne exacte, la
        // planche retient la fin de l'appel au sol, que `blob` calcule maintenant : on commence
        // juste après.
        if (now < takeoff3Apres(spec.index) + 0.05) continue;
        compared++;
        // Aux bornes de phase, la planche prend la fin de la phase qui s'achève.
        const state = shapeState(Math.max(now - 0.05, 0), spec);
        const at = `forme ${i} à ${t.toFixed(0)} ms`;
        const shrink = /scale\(([\d.]+)\)/.exec(css);
        // Une forme sans fenêtre porte son rétrécissement à part, arrondi au dixième dans la planche.
        const scale =
          shrink === null
            ? 1
            : 1 - Math.max(0, now - envolStart(spec)) / PRELOADER_ELASTIC_TIMELINE.vanishMobile;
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
        const gap = Math.abs(shapeState(now + 0.05, spec).opacity - value(css, 'opacity'));
        expect(gap, `${at}, opacité`).toBeLessThan(0.051);
      }
      expect(compared).toBeGreaterThan(10);
    },
  );
});

describe('shapeState : ce que la recette mesure', () => {
  const hd = BOARDS[0]!;

  it('arrivée : exactement le rectangle de la fenêtre, puis immobile', () => {
    const { flyToWindow, fadeEnd } = PRELOADER_ELASTIC_TIMELINE;
    for (const [i, [, target]] of hd.shapes.entries()) {
      for (const t of [envolStart(specOf(hd, i)) + flyToWindow, fadeEnd]) {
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
    expect(before).toBeCloseTo(
      (-4 * JUMP3_HEIGHT * 80 * 0.4) / PRELOADER_ELASTIC_TIMELINE.jump3.air,
      2,
    );
  });

  it('une forme seule dans son rang saute au plus haut, une cible confondue ne fait pas d’arc', () => {
    const alone: ShapeSpec = { ...specOf(hd, 0), index: 0, count: 1, rowX: 960 };
    const { rest, jump1, jump2, flyToWindow } = PRELOADER_ELASTIC_TIMELINE;
    // Le saut 2 est calculé par `blob` : au sommet du vol, le bas du corps est à sol − hauteur.
    const takeoff2 = rest + jump1.crouch + jump1.air + jump1.land + jump2.crouch;
    const apex = blob(takeoff2 + jump2.air / 2, alone);
    expect(apex.body).toBeCloseTo(560 - 3 * 80, 12);
    const from = shapeState(envolStart(alone) - 0.000001, alone);
    const there = { ...alone, target: rect(from.x - 40, from.y - 40, 80, 80) };
    expect(shapeState(envolStart(alone) + flyToWindow / 2, there).x).toBeCloseTo(from.x, 5);
  });

  it('bornes de la chorégraphie : départ de l’envol, décalé par rang', () => {
    const specs = [...hd.shapes.keys()].map((i) => specOf(hd, i));
    // Table « Après » : 2 464 × 1,15 = 2 833,6 et 2 524 × 1,15 = 2 902,6 ms.
    expect(envolStart(specs[1]!)).toBe(2833.6);
    expect(envolStart(specs[0]!)).toBe(2902.6);
  });

  it('cible à la même hauteur : envol adouci, pas une chute', () => {
    const spec = specOf(hd, 0);
    const from = shapeState(envolStart(spec), spec);
    // 1e-9 px au-dessus pour que `dy < 0` soit net (à égalité exacte, le signe dépend du dernier
    // bit du calcul flottant) : la cible est à la même hauteur que le départ, et l'arc ajoute
    // moins de 1e-9 px en x.
    const target = rect(from.x + 360, from.y - 40 - 1e-9, 80, 80);
    expect(target.y + target.height / 2).toBeCloseTo(from.y, 8);
    // Au quart de l'envol : 15,625 % des 400 px (courbe adoucie, 62,5 px), et non 25 % (linéaire,
    // 100 px).
    expect(
      shapeState(envolStart(spec) + PRELOADER_ELASTIC_TIMELINE.flyToWindow / 4, {
        ...spec,
        target,
      }).x,
    ).toBeCloseTo(from.x + 62.5, 9);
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

describe('cible exactement au point de départ : aucun arc, aucune valeur indéfinie', () => {
  it('la forme reste en place', () => {
    const spec = specOf(BOARDS[0]!, 1);
    const still = shapeState(envolStart(spec), spec);
    const target = rect(still.x - 40, still.y - 40, 80, 80);
    const state = shapeState(envolStart(spec) + PRELOADER_ELASTIC_TIMELINE.flyToWindow / 4, {
      ...spec,
      target,
    });

    expect(state.x).toBeCloseTo(still.x);
    expect(Number.isFinite(state.y)).toBe(true);
  });
});

/** Point de départ de l'envol : la forme au sol de `spec` à 30 % du vol de son 3e saut, calculée
 * avec les mêmes opérations que le module, pour que dx et dy puissent valoir exactement 0. */
function departureOf(spec: ShapeSpec): { x: number; y: number } {
  const hop = JUMP3_HEIGHT * spec.size;
  const height = spec.size * stretchState(0.3, 1, hop).scaleY;
  const bottom = spec.ground + jumpArc(0.3, 1, hop).translateY;
  return { x: spec.rowX, y: bottom - height / 2 };
}

/** Écart vertical (px) dû à la seule vitesse du saut quand départ et arrivée sont à la même hauteur :
 * terme `h10` de Hermite, fois la durée de l'envol, fois la vitesse −4·120·0,4/552 (hop = 1,5 × 80). */
const lift = (u: number): number =>
  (u ** 3 - 2 * u ** 2 + u) * PRELOADER_ELASTIC_TIMELINE.flyToWindow * (-192 / 552);

describe('envol : dx et dy exactement nuls', () => {
  const spec = specOf(BOARDS[0]!, 1);
  const from = departureOf(spec);

  it.each([0.25, 0.5, 1])(
    'cible de taille nulle au point de départ, à %s de l’envol : x et y finis, sans arc',
    (u) => {
      const target = rect(from.x, from.y, 0, 0);
      const t = envolStart(spec) + u * PRELOADER_ELASTIC_TIMELINE.flyToWindow;
      const state = shapeState(t, { ...spec, target });
      expect(state.x).toBe(from.x);
      expect(state.y).toBeCloseTo(from.y + lift(u), 9);
    },
  );

  it('cible à la même hauteur exacte : x adouci, y porté par la vitesse du saut et l’arc', () => {
    const target = rect(from.x + 360, from.y, 0, 0);
    const state = shapeState(envolStart(spec) + PRELOADER_ELASTIC_TIMELINE.flyToWindow / 4, {
      ...spec,
      target,
    });
    // 15,625 % des 360 px ; arc de 18 % de la distance, au quart de sa demi-sinusoïde.
    expect(state.x).toBeCloseTo(from.x + 56.25, 9);
    expect(state.y).toBeCloseTo(from.y + lift(0.25) + 0.18 * 360 * Math.sin(Math.PI / 4), 9);
  });
});

describe('hermiteState : valeurs à mi-course', () => {
  it('départ, arrivée et les deux vitesses pèsent chacun leur poids', () => {
    expect(hermiteState(50, 100, 10, 50, 1, 2)).toEqual({ x: 20, y: 17.5 });
  });
});
