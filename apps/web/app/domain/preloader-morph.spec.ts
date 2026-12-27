/// <reference types="node" />
import { describe, expect, it } from 'vitest';

import {
  PRELOADER_ELASTIC_STAGGER,
  PRELOADER_ELASTIC_TIMELINE,
  PRELOADER_STAGGER,
  envolStart,
  type Rect,
  type ShapeSpec,
  shapeState,
} from './preloader.js';
import { MORPH, blob, outline, type Blob } from './preloader-morph.js';

// Contrat du module `preloader-morph.ts` (carte Trello 188, « sauts en une seule masse ») : chaque
// forme est UNE silhouette fermée, du cercle posé au carré en l'air, tracée par `outline(blob(t), inset)`.
// Contexte de la maquette validée (carte 188) : écran 390 × 844, carré central de 60 px posé au sol,
// rang de 6 formes ; cibles mobiles de la carte 187 (Profil ouvert, de gauche à droite : barre de
// titre, aucune, barre d'actions pour le vert, section ouverte, aucune, navigation).

const SQUARE = 60;
// Valeurs exactes de la maquette (la carte 188 les donne arrondies : 52,29 et 62,74) : échelle 366/420.
const SIZE = (60 * 366) / 420;
const ORIGIN_X = 195;
const GROUND = 437;
const ROW_STEP = (72 * 366) / 420;
const RANG_MIDDLE = 2.5;

/** Cibles mobiles de la carte 187, repères relevés à 390 × 844 (axe vertical, pleine largeur). */
const MOBILE_TARGETS = {
  header: { x: 0, y: 0, width: 390, height: 52.5 },
  section: { x: 0, y: 52.5, width: 390, height: 661.5 },
  actions: { x: 0, y: 714, width: 390, height: 66 },
  nav: { x: 0, y: 780, width: 390, height: 64 },
} satisfies Record<string, Rect>;

/** Cible de chaque forme du rang, de gauche à droite (carte 187) ; `null` : la forme disparaît. */
const TARGET_BY_INDEX: readonly (Rect | null)[] = [
  MOBILE_TARGETS.header,
  null,
  MOBILE_TARGETS.actions,
  MOBILE_TARGETS.section,
  null,
  MOBILE_TARGETS.nav,
];

/** Les 6 formes du rang : forme 1 = la plus à gauche, forme 3 = la verte (index 2). */
function makeShapes(targetRadius: number): ShapeSpec[] {
  return TARGET_BY_INDEX.map((target, index) => ({
    index,
    count: TARGET_BY_INDEX.length,
    green: index === 2,
    square: SQUARE,
    size: SIZE,
    originX: ORIGIN_X,
    ground: GROUND,
    rowX: ORIGIN_X + (index - RANG_MIDDLE) * ROW_STEP,
    target,
    targetRadius,
  }));
}

/** Champs relevés dans le tableau de référence de la carte 188. */
const REFERENCE_FIELDS = ['x', 'footX', 'top', 'body', 'foot', 'head', 'waist', 'base'] as const;

/** Tous les champs numériques d'une silhouette. */
const BLOB_FIELDS = [
  ...REFERENCE_FIELDS,
  'roundTop',
  'roundFoot',
  'settled',
  'rotation',
  'opacity',
] as const;

/** Valeurs de référence relevées sur la maquette validée, arrondies au dixième (carte 188). */
const REFERENCE_ROWS: readonly {
  readonly form: number;
  readonly t: number;
  readonly expected: Pick<Blob, (typeof REFERENCE_FIELDS)[number]>;
  /** Écart admis pour `x`, `footX` et `top` de cette ligne seulement (vol : voir le commentaire). */
  readonly tolerance?: number;
}[] = [
  {
    form: 3,
    t: 500,
    expected: {
      x: 195,
      footX: 195,
      top: 283.1,
      body: 343.1,
      foot: 437,
      head: 25.2,
      waist: 3,
      base: 22.3,
    },
  },
  {
    form: 3,
    t: 542,
    expected: {
      x: 195,
      footX: 195,
      top: 263.4,
      body: 323.4,
      foot: 437,
      head: 25.2,
      waist: 3,
      base: 21,
    },
  },
  {
    form: 3,
    t: 700,
    expected: {
      x: 195,
      footX: 195,
      top: 233.1,
      body: 293.1,
      foot: 312.1,
      head: 29.7,
      waist: 7.3,
      base: 10.7,
    },
  },
  {
    form: 3,
    t: 754,
    expected: {
      x: 195,
      footX: 195,
      top: 251.8,
      body: 298.7,
      foot: 298.7,
      head: 36.5,
      waist: 36.5,
      base: 36.5,
    },
  },
  {
    form: 1,
    t: 1700,
    expected: {
      x: 126.3,
      footX: 195,
      top: 271.1,
      body: 328.8,
      foot: 437,
      head: 24.3,
      waist: 2.9,
      base: 21.9,
    },
  },
  {
    form: 1,
    t: 1781,
    expected: {
      x: 103.8,
      footX: 195,
      top: 253.3,
      body: 310.2,
      foot: 437,
      head: 23.9,
      waist: 2.8,
      base: 19.9,
    },
  },
  {
    form: 6,
    t: 1781,
    expected: {
      x: 286.2,
      footX: 195,
      top: 253.3,
      body: 310.2,
      foot: 437,
      head: 23.9,
      waist: 2.8,
      base: 19.9,
    },
  },
  {
    form: 3,
    t: 1781,
    expected: {
      x: 176.8,
      footX: 195,
      top: 216.4,
      body: 273.3,
      foot: 437,
      head: 23.9,
      waist: 2.8,
      base: 19.9,
    },
  },
  {
    form: 1,
    t: 1900,
    expected: {
      x: 75.8,
      footX: 128.1,
      top: 251.6,
      body: 307.4,
      foot: 364.3,
      head: 25.8,
      waist: 2.8,
      base: 13.2,
    },
  },
  {
    form: 1,
    t: 2023,
    expected: {
      x: 54,
      footX: 54,
      top: 290.7,
      body: 335.5,
      foot: 335.5,
      head: 29.3,
      waist: 29.3,
      base: 29.3,
    },
  },
  {
    form: 3,
    t: 3100,
    expected: {
      x: 122.1,
      footX: 122.1,
      top: 312.3,
      body: 364.7,
      foot: 364.7,
      head: 50.9,
      waist: 50.9,
      base: 50.9,
    },
    // Pendant l'envol, `x` et `top` dépendent de la cible et du sol, donnés arrondis par la carte
    // (le code de la carte donne 312,364 pour 312,3) : un demi-pixel sur eux les déplace de 0,06 px.
    tolerance: 0.15,
  },
];

/** Tracé de référence de la maquette, à 1781 ms pour la forme 1, rentré de 1,5 px. */
const REFERENCE_TRACE =
  'M86.7 254.8L120.8 254.8C123.7 254.8 126.2 257.2 126.2 260.1L126.2 281.7C126.2 308.7 119.9 303.3 152.9 352.2C185.8 401 204.6 398.3 210.3 406.8C215.9 415.2 213.7 426.6 205.3 432.3L205.3 432.3C196.8 438 185.4 435.8 179.7 427.4C174 418.9 183.6 402.5 150.6 353.7C117.7 304.8 81.4 308.7 81.4 281.7L81.4 260.1C81.4 257.2 83.8 254.8 86.7 254.8Z';

/** Suite de commandes SVG du contour, toujours la même (tracé interpolable). */
const COMMAND_SEQUENCE = 'MLCLCCCLCCCLCZ';

/** Nombres d'un tracé `outline`. */
const NUMBERS = /-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g;

/** Points (x, y) d'un tracé, dans l'ordre des commandes. */
function tracePoints(d: string): [number, number][] {
  const values = [...d.matchAll(NUMBERS)].map((m) => Number(m[0]));
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < values.length; i += 2) points.push([values[i]!, values[i + 1]!]);
  return points;
}

describe('preloader-morph : une seule masse par forme (carte 188)', () => {
  it('valeurs de référence de la maquette validée, au dixième près (écart ≤ 0,06)', () => {
    const shapes = makeShapes(0);
    for (const row of REFERENCE_ROWS) {
      const b = blob(row.t, shapes[row.form - 1]!);
      for (const field of REFERENCE_FIELDS) {
        // `tolerance` ne s'applique qu'à `x`, `footX` et `top` (forme 3 à 3100 ms, en vol).
        const tolerance =
          field === 'x' || field === 'footX' || field === 'top' ? (row.tolerance ?? 0.06) : 0.06;
        expect(
          Math.abs(b[field] - row.expected[field]),
          `forme ${row.form}, t=${row.t}, champ ${field}`,
        ).toBeLessThanOrEqual(tolerance);
      }
    }
  });

  it('tracé exact de outline(blob(1781, forme 1), 1.5)', () => {
    expect(outline(blob(1781, makeShapes(0)[0]!), 1.5)).toBe(REFERENCE_TRACE);
  });

  it('mêmes commandes SVG et nombres finis à chaque milliseconde, de 0 à la fin du fondu', () => {
    const { fadeEnd } = PRELOADER_ELASTIC_TIMELINE;
    // Les écarts sont accumulés puis vérifiés en UN expect : des centaines de milliers d'appels
    // dépasseraient le délai du test.
    const problems: string[] = [];
    for (const s of makeShapes(0)) {
      for (let t = 0; t <= fadeEnd; t += 1) {
        const d = outline(blob(t, s), 1.5);
        const commands = d.match(/[MLCZ]/g)?.join('');
        if (commands !== COMMAND_SEQUENCE)
          problems.push(`forme ${s.index + 1}, t=${t} : commandes ${commands}`);
        for (const m of d.matchAll(NUMBERS)) {
          if (!Number.isFinite(Number(m[0])))
            problems.push(`forme ${s.index + 1}, t=${t} : ${m[0]} non fini`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('continuité du contour : aucun point ne bouge de plus de 4 px entre deux millisecondes (formes 1, 3 et 6)', () => {
    const { fadeEnd } = PRELOADER_ELASTIC_TIMELINE;
    const shapes = makeShapes(0);
    // Même méthode : un seul expect des écarts accumulés.
    const problems: string[] = [];
    for (const index of [0, 2, 5]) {
      let previous = tracePoints(outline(blob(0, shapes[index]!), 1.5));
      for (let t = 1; t <= fadeEnd; t += 1) {
        const current = tracePoints(outline(blob(t, shapes[index]!), 1.5));
        if (current.length !== previous.length) {
          problems.push(
            `forme ${index + 1}, t=${t} : ${current.length} points au lieu de ${previous.length}`,
          );
        } else {
          let shift = 0;
          for (let i = 0; i < current.length; i += 1) {
            shift = Math.max(
              shift,
              Math.hypot(current[i]![0] - previous[i]![0], current[i]![1] - previous[i]![1]),
            );
          }
          if (shift > 4) problems.push(`forme ${index + 1}, t=${t} : point déplacé de ${shift} px`);
        }
        previous = current;
      }
    }
    expect(problems).toEqual([]);
  });

  it('goutte commune : footX = originX et foot au sol, du décollage du 2e saut à 40 % de son vol', () => {
    const { rest, jump1, jump2 } = PRELOADER_ELASTIC_TIMELINE;
    const takeoff2 = rest + jump1.crouch + jump1.air + jump1.land + jump2.crouch;
    const until = takeoff2 + MORPH.splitStick * jump2.air;
    // Même méthode : un seul expect des écarts accumulés.
    const problems: string[] = [];
    for (const s of makeShapes(0)) {
      for (let t = takeoff2; t <= until; t += 1) {
        const b = blob(t, s);
        if (b.footX !== ORIGIN_X)
          problems.push(`forme ${s.index + 1}, t=${t} : footX ${b.footX} au lieu de ${ORIGIN_X}`);
        if (b.foot !== GROUND)
          problems.push(`forme ${s.index + 1}, t=${t} : foot ${b.foot} au lieu de ${GROUND}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('arrivée à fadeStart : le tracé rentré de 0 couvre exactement la cible (rayon 0 mobile, 6 bureau) ; opacité nulle sans cible', () => {
    const { fadeStart } = PRELOADER_ELASTIC_TIMELINE;
    for (const targetRadius of [0, 6]) {
      for (const s of makeShapes(targetRadius)) {
        const b = blob(fadeStart, s);
        const target = s.target;
        if (target === null) {
          expect(b.opacity, `forme ${s.index + 1}, rayon ${targetRadius}`).toBe(0);
          continue;
        }
        const points = tracePoints(outline(b, 0));
        const xs = points.map((p) => p[0]);
        const ys = points.map((p) => p[1]);
        const label = `forme ${s.index + 1}, rayon ${targetRadius}`;
        expect(Math.abs(Math.min(...xs) - target.x), label).toBeLessThanOrEqual(0.1);
        expect(Math.abs(Math.min(...ys) - target.y), label).toBeLessThanOrEqual(0.1);
        expect(Math.abs(Math.max(...xs) - (target.x + target.width)), label).toBeLessThanOrEqual(
          0.1,
        );
        expect(Math.abs(Math.max(...ys) - (target.y + target.height)), label).toBeLessThanOrEqual(
          0.1,
        );
      }
    }
  });

  it('au repos : un cercle de côté square posé au sol, centré sur originX', () => {
    const { rest } = PRELOADER_ELASTIC_TIMELINE;
    for (const s of makeShapes(0)) {
      for (const t of [0, Math.floor(rest / 2)]) {
        expect(blob(t, s)).toEqual({
          x: ORIGIN_X,
          footX: ORIGIN_X,
          top: GROUND - SQUARE,
          body: GROUND,
          foot: GROUND,
          head: SQUARE / 2,
          waist: SQUARE / 2,
          base: SQUARE / 2,
          roundTop: 1,
          roundFoot: 1,
          settled: 1,
          rotation: 0,
          opacity: 1,
        });
      }
    }
  });

  it('une seule forme (count 1) : valeurs finies, trajectoire centrée sur originX', () => {
    const { fadeEnd, jump3 } = PRELOADER_ELASTIC_TIMELINE;
    const solo: ShapeSpec = {
      index: 0,
      count: 1,
      green: true,
      square: SQUARE,
      size: SIZE,
      originX: ORIGIN_X,
      ground: GROUND,
      rowX: ORIGIN_X,
      target: MOBILE_TARGETS.section,
      targetRadius: 0,
    };
    const leave = envolStart(solo) - 0.3 * jump3.air;
    // Même méthode : un seul expect des écarts accumulés.
    const problems: string[] = [];
    for (let t = 0; t <= fadeEnd; t += 1) {
      const b = blob(t, solo);
      for (const field of BLOB_FIELDS) {
        if (!Number.isFinite(b[field])) problems.push(`t=${t}, champ ${field} : ${b[field]}`);
      }
      if (t < leave && (b.x !== ORIGIN_X || b.footX !== ORIGIN_X))
        problems.push(`t=${t} : x ${b.x}, footX ${b.footX} au lieu de ${ORIGIN_X}`);
    }
    expect(problems).toEqual([]);
    expect(blob(fadeEnd, solo).x).toBe(ORIGIN_X);
  });
});

describe('durées de la carte 188 (table « Après »)', () => {
  it('PRELOADER_ELASTIC_TIMELINE vaut la table « Après », clé par clé', () => {
    expect(PRELOADER_ELASTIC_TIMELINE).toEqual({
      rest: 230,
      jump1: { crouch: 138, air: 644, land: 345 },
      jump2: { crouch: 138, air: 713, land: 345 },
      jump3: { crouch: 115, air: 552 },
      flyToWindow: 828,
      captionOff: 2875,
      fadeStart: 3864,
      fadeEnd: 4485,
      neonStart: 4428,
      neonDuration: 1495,
      neonGap: 322,
      vanishMobile: 632.5,
    });
  });

  it('PRELOADER_ELASTIC_STAGGER vaut 34,5 ms ; PRELOADER_STAGGER reste à 30 ms', () => {
    expect(PRELOADER_ELASTIC_STAGGER).toBe(34.5);
    expect(PRELOADER_STAGGER).toBe(30);
  });

  it('le mouvement des six formes est fini avant 5 000 ms', () => {
    for (const s of makeShapes(0)) {
      let previous = blob(0, s);
      let lastMove = 0;
      for (let t = 1; t <= 6000; t += 1) {
        const current = blob(t, s);
        if (BLOB_FIELDS.some((field) => current[field] !== previous[field])) lastMove = t;
        previous = current;
      }
      expect(lastMove, `forme ${s.index + 1}`).toBeLessThan(5000);
    }
  });
});

// Valeurs figées, calculées avec le code de la carte 188 validé par Julien (jamais avec le module
// testé) : silhouettes complètes aux instants qui départagent les phases, tracés exacts, et contours
// de silhouettes construites à la main.

type SetName = 'mobile' | 'desktop' | 'solo';

/** Bureau : rayon 6, cible haute, cible large et plate, deux formes sans cible. */
const DESKTOP_TARGETS: readonly (Rect | null)[] = [
  { x: 252, y: 69, width: 420, height: 979 },
  { x: 684, y: 69, width: 592, height: 702 },
  { x: 0, y: 0, width: 1920, height: 57 },
  { x: 684, y: 783, width: 592, height: 285 },
  null,
  null,
];

const SETS: Record<SetName, readonly ShapeSpec[]> = {
  mobile: makeShapes(0),
  desktop: DESKTOP_TARGETS.map((target, index) => ({
    index,
    count: 6,
    green: index === 2,
    square: 80,
    size: 80,
    originX: 960,
    ground: 560,
    rowX: 960 + (index - RANG_MIDDLE) * 110,
    target,
    targetRadius: 6,
  })),
  solo: [
    {
      index: 0,
      count: 1,
      green: true,
      square: SQUARE,
      size: SIZE,
      originX: ORIGIN_X,
      ground: GROUND,
      rowX: ORIGIN_X,
      target: MOBILE_TARGETS.section,
      targetRadius: 0,
    },
  ],
};

/** [jeu, forme, instant, valeurs des champs dans l'ordre de `BLOB_FIELDS`]. */
const FROZEN_BLOBS: readonly (readonly [SetName, number, number, readonly number[]])[] = [
  [
    'mobile',
    2,
    300,
    [
      195, 195, 387.4217236057, 437, 437, 34.9469368808, 34.9469368808, 34.9469368808, 1, 1, 1, 0,
      1,
    ],
  ],
  [
    'mobile',
    2,
    368,
    [195, 195, 397.4, 437, 437, 40.3560301613, 32.1299426832, 41.8298306465, 1, 1, 0, 0, 1],
  ],
  [
    'mobile',
    2,
    385,
    [
      195, 195, 393.6348954574, 437, 437, 38.1262051658, 33.7689050932, 38.5854151169, 0.9905070598,
      1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    420,
    [
      195, 195, 354.5738509195, 414.5738509195, 437, 29.0377943384, 23.0418303597, 28.0666860295,
      0.9195957569, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    480,
    [195, 195, 294.247637051, 354.247637051, 437, 25.2, 3, 23.6082326925, 0.6939261938, 1, 0, 0, 1],
  ],
  [
    'mobile',
    2,
    520,
    [
      195, 195, 273.1373403804, 333.1373403804, 437, 25.2, 3, 21.3916580932, 0.5184395683, 1, 0, 0,
      1,
    ],
  ],
  [
    'mobile',
    2,
    541,
    [
      195, 195, 263.8335326569, 323.8335326569, 437, 25.2, 3, 21.0006892267, 0.4320728468, 1, 0, 0,
      1,
    ],
  ],
  [
    'mobile',
    2,
    545,
    [
      195, 195, 262.2002623356, 322.2002623356, 436.7651693961, 25.2098187236, 3, 20.9904459603,
      0.4166499735, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    600,
    [
      195, 195, 244.249565989, 304.249565989, 404.2581202407, 26.3838833072, 3, 18.3654397486,
      0.2610257972, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    700,
    [
      195, 195, 233.1261525404, 293.1388835307, 312.1060630304, 29.7196898426, 7.333987321,
      10.6702557242, 0.24, 0.9996559105, 0.0004527494, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    740,
    [
      195, 195, 251.2712946578, 296.4720882682, 297.905613947, 37.6287513039, 36.606274313,
      36.8739032957, 0.24, 0.2609154431, 0.9724796802, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    754,
    [
      195, 195, 251.7938363248, 298.6886694186, 298.6897929342, 36.5377886604, 36.5377880571,
      36.5377882175, 0.24, 0.2400000128, 0.9999999832, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    756,
    [
      195, 195, 251.6924937299, 299.0497665985, 299.0497665985, 36.2520781058, 36.2520781058,
      36.2520781058, 0.24, 0.24, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    800,
    [
      195, 195, 248.1308749316, 309.8049072181, 309.8049072181, 29.3467748399, 29.3467748399,
      29.3467748399, 0.24, 0.24, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    880,
    [
      195, 195, 277.0237467, 343.1369545928, 343.1369545928, 27.7595020127, 27.7595020127,
      27.7595020127, 0.2694248842, 0.2694248842, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    960,
    [
      195, 195, 325.9860814007, 394.2460939007, 394.2460939007, 27.0588393516, 27.0588393516,
      27.0588393516, 0.6156610883, 0.6156610883, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    1012,
    [195, 195, 363.8, 437, 437, 25.587826081, 25.587826081, 25.587826081, 0.75, 0.75, 1, 0, 1],
  ],
  [
    'mobile',
    2,
    1022,
    [
      195, 195, 373.5663381762, 437, 437, 28.6936917838, 28.6936917838, 28.6936917838, 0.7565503589,
      0.7565503589, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    1042,
    [
      195, 195, 388.1150786856, 437, 437, 35.3429111276, 35.3429111276, 35.3429111276, 0.8008357457,
      0.8008357457, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    1072,
    [
      195, 195, 395.7660864048, 437, 437, 40.4984694007, 40.4984694007, 40.4984694007, 0.9046380769,
      0.9046380769, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    1115.5,
    [195, 195, 386.3625238032, 437, 437, 34.360906551, 34.360906551, 34.360906551, 1, 1, 1, 0, 1],
  ],
  [
    'mobile',
    2,
    1160,
    [
      195, 195, 374.2195873004, 437, 437, 28.9322974903, 28.9322974903, 28.9322974903, 1, 1, 1, 0,
      1,
    ],
  ],
  [
    'mobile',
    2,
    1250,
    [
      195, 195, 375.5709838302, 437, 437, 29.4403797171, 29.4403797171, 29.4403797171, 1, 1, 1, 0,
      1,
    ],
  ],
  [
    'mobile',
    2,
    1400,
    [
      195, 195, 381.5116343615, 437, 437, 31.9360138857, 31.9360138857, 31.9360138857, 1, 1, 1, 0,
      1,
    ],
  ],
  [
    'mobile',
    0,
    1495,
    [195, 195, 397.4, 437, 437, 40.3560301613, 32.1299426832, 41.8298306465, 1, 1, 0, 0, 1],
  ],
  [
    'mobile',
    0,
    1520,
    [
      185.7653192369, 195, 390.74574833, 437, 437, 36.00047895, 32.3834518632, 36.4042203176,
      0.9835045372, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    1600,
    [
      157.7861022891, 195, 311.8308217063, 370.6947768255, 437, 24.7244875115, 2.9507202392,
      26.7228200549, 0.7668114894, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    1700,
    [
      126.292470196, 195, 271.0565584672, 328.8385660809, 437, 24.2684431978, 2.8891003807,
      21.894384777, 0.3864952451, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    1780,
    [
      104.0157151821, 195, 253.3932132537, 310.309662863, 437, 23.9049088359, 2.8458224805,
      19.9207699527, 0.2400011207, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    1800,
    [
      98.8688153854, 191.5177192309, 251.0546082528, 307.754668361, 432.3181838478, 23.9783386509,
      2.8350030054, 19.5804264549, 0.24, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    1850,
    [
      86.7671439775, 166.1835009607, 248.8432505298, 305.0023368852, 401.8562306113, 24.7829841004,
      2.8079543178, 16.9617419269, 0.24, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    1900,
    [
      75.7948803244, 128.1052732229, 251.5985048922, 307.4430836656, 364.2961216443, 25.8145256923,
      2.7809056301, 13.2372610216, 0.24, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2000,
    [
      57.4607507018, 60.0880399466, 284.6748489136, 327.9038119948, 329.9877788832, 29.9219417812,
      27.8174578714, 28.3726778423, 0.24, 0.2970167234, 0.9249779955, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2020,
    [
      54.4103431973, 54.4478407667, 290.1773677922, 334.4886352236, 334.5159766875, 29.4649351338,
      29.4646237812, 29.4647088737, 0.24, 0.2400084999, 0.9999888159, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2030,
    [
      52.9668809328, 52.9668809328, 291.6721097531, 338.0926315334, 338.0926315334, 28.8413043659,
      28.8413043659, 28.8413043659, 0.24, 0.24, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2100,
    [
      44.4826122712, 44.4826122712, 306.1663787094, 369.1368533487, 369.1368533487, 25.0316792744,
      25.0316792744, 25.0316792744, 0.2441914859, 0.2441914859, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2180,
    [
      38.7817392903, 38.7817392903, 354.7005640519, 417.0793518094, 417.0793518094, 24.5586321458,
      24.5586321458, 24.5586321458, 0.6729117788, 0.6729117788, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    1495,
    [195, 195, 397.4, 437, 437, 40.3560301613, 32.1299426832, 41.8298306465, 1, 1, 0, 0, 1],
  ],
  [
    'mobile',
    2,
    1900,
    [
      171.1589760649, 181.6210546446, 213.9092201404, 269.7537989138, 343.1459024862, 25.8145256923,
      2.7809056301, 13.2372610216, 0.24, 1, 0, 0, 1,
    ],
  ],
  [
    'solo',
    0,
    1700,
    [
      195, 195, 231.7251279512, 289.5071355649, 437, 24.2684431978, 2.8891003807, 21.894384777,
      0.3864952451, 1, 0, 0, 1,
    ],
  ],
  [
    'solo',
    0,
    1851.5,
    [
      195, 195, 200.8571428571, 257, 387.5483226558, 24.8139370918, 2.8071428571, 16.8574605241,
      0.24, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2208,
    [
      38.1428571429, 38.1428571429, 373.2114285714, 437, 437, 24.1439941635, 24.1439941635,
      24.1439941635, 0.75, 0.75, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2220,
    [
      38.1428571429, 38.1428571429, 383.2708970681, 437, 437, 25.8596374629, 25.8596374629,
      25.8596374629, 0.7593026371, 0.7593026371, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2250,
    [
      38.1428571429, 38.1428571429, 398.7918782438, 437, 437, 29.6376655069, 29.6376655069,
      29.6376655069, 0.8400919001, 0.8400919001, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2300,
    [
      38.1428571429, 38.1428571429, 396.0521602808, 437, 437, 28.8279572926, 28.8279572926,
      28.8279572926, 0.9914266118, 0.9914266118, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2350,
    [
      38.1428571429, 38.1428571429, 383.2788760943, 437, 437, 25.8611737341, 25.8611737341,
      25.8611737341, 1, 1, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2440,
    [
      38.1428571429, 38.1428571429, 382.9839969523, 437, 437, 25.8046094124, 25.8046094124,
      25.8046094124, 1, 1, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2600,
    [
      38.1428571429, 38.1428571429, 390.9891978271, 437, 437, 27.5145456625, 27.5145456625,
      27.5145456625, 1, 1, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2668,
    [
      38.1428571429, 38.1428571429, 402.4914285714, 437, 437, 30.6098394143, 29.1357013686,
      30.8699179741, 1, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2748,
    [
      38.1428571429, 38.1428571429, 347.8365087729, 398.1234134486, 437, 24.3306762661,
      11.1991817604, 22.2894440611, 0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2808,
    [
      38.1428571429, 38.1428571429, 330.1472086239, 377.6143667297, 437, 23.6215685862,
      4.3151626419, 19.3995513077, 0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    2848,
    [
      41.4274082523, 38.5321503507, 319.1441732465, 369.2154289496, 428.9660031994, 23.1603769938,
      2.6296628104, 17.8333488039, 0.2503895107, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    0,
    3068,
    [
      113.4506745742, 113.4506745742, 252.9724175021, 303.5156409188, 303.5156409188, 59.6134562475,
      59.6134562475, 59.6134562475, 0.1998486079, 0.1998486079, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    2737,
    [
      163.6285714286, 163.6285714286, 402.4914285714, 437, 437, 30.6098394143, 29.1357013686,
      30.8699179741, 1, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    2817,
    [
      163.6285714286, 163.6285714286, 347.8365087729, 398.1234134486, 437, 24.3306762661,
      11.1991817604, 22.2894440611, 0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    2877,
    [
      163.6285714286, 163.6285714286, 330.1472086239, 377.6143667297, 437, 23.6215685862,
      4.3151626419, 19.3995513077, 0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    2917,
    [
      160.2333084028, 163.2261563677, 318.2568014315, 368.3401646385, 428.8622646854, 23.1569426918,
      2.6159161768, 17.8333488039, 0.2503289798, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    2,
    3137,
    [
      116.4616032673, 116.4616032673, 317.8115399022, 370.9879165171, 370.9879165171, 59.6134562475,
      59.6134562475, 59.6134562475, 0.1899526346, 0.1899526346, 1, 0, 1,
    ],
  ],
  [
    'mobile',
    1,
    2702.5,
    [
      100.8857142857, 100.8857142857, 402.4914285714, 437, 437, 30.6098394143, 29.1357013686,
      30.8699179741, 1, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    1,
    2782.5,
    [
      100.8857142857, 100.8857142857, 347.8365087729, 398.1234134486, 437, 24.3306762661,
      11.1991817604, 22.2894440611, 0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    1,
    2842.5,
    [
      100.8857142857, 100.8857142857, 330.1472086239, 377.6143667297, 437, 23.6215685862,
      4.3151626419, 19.3995513077, 0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    1,
    2882.5,
    [
      102.8801112849, 101.1220952034, 319.1620489666, 368.0945291745, 428.8331513562, 22.501861173,
      2.6142857143, 17.3552935019, 0.2564466664, 1, 0, -1.3660079051, 0.9994816729,
    ],
  ],
  [
    'mobile',
    1,
    3102.5,
    [
      122.7761431346, 122.7761431346, 337.4707333108, 369.4173796089, 369.4173796089, 16.7432065623,
      16.7432065623, 16.7432065623, 0.3927977701, 0.3927977701, 1, -22.2355731225, 0.8626609133,
    ],
  ],
  [
    'mobile',
    4,
    2806,
    [
      289.1142857143, 289.1142857143, 402.4914285714, 437, 437, 30.6098394143, 29.1357013686,
      30.8699179741, 1, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    4,
    2886,
    [
      289.1142857143, 289.1142857143, 347.8365087729, 398.1234134486, 437, 24.3306762661,
      11.1991817604, 22.2894440611, 0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    4,
    2946,
    [
      289.1142857143, 289.1142857143, 330.1472086239, 377.6143667297, 437, 23.6215685862,
      4.3151626419, 19.3995513077, 0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'mobile',
    4,
    2986,
    [
      287.1198887151, 288.8779047966, 319.1620489666, 368.0945291745, 428.8331513562, 22.501861173,
      2.6142857143, 17.3552935019, 0.2564466664, 1, 0, 1.3660079051, 0.9994816729,
    ],
  ],
  [
    'mobile',
    4,
    3206,
    [
      267.2238568654, 267.2238568654, 337.4707333108, 369.4173796089, 369.4173796089, 16.7432065623,
      16.7432065623, 16.7432065623, 0.3927977701, 0.3927977701, 1, 22.2355731225, 0.8626609133,
    ],
  ],
  [
    'desktop',
    0,
    2668,
    [685, 685, 507.2, 560, 560, 46.8347269726, 44.5792152088, 47.2326613811, 1, 1, 0, 0, 1],
  ],
  [
    'desktop',
    0,
    2748,
    [
      685, 685, 423.5749861006, 500.5166981727, 560, 37.2272642323, 17.1353600705, 34.1040674159,
      0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    0,
    2808,
    [
      685, 685, 396.5093902443, 469.1367359798, 560, 36.1422907329, 6.6024346434, 29.6823735855,
      0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    0,
    2848,
    [
      679.769136698, 684.380025006, 375.1149401462, 452.5326735311, 547.262703833, 35.3626946685, 4,
      27.2362923246, 0.2479217852, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    0,
    3068,
    [
      602.6334251259, 602.6334251259, 215.9890027563, 468.6074443826, 468.6074443826, 73.9772424207,
      73.9772424207, 73.9772424207, 0.120277879, 0.120277879, 1, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    2737,
    [905, 905, 507.2, 560, 560, 46.8347269726, 44.5792152088, 47.2326613811, 1, 1, 0, 0, 1],
  ],
  [
    'desktop',
    2,
    2777,
    [
      905, 905, 471.4052565827, 553.0532228573, 560, 39.3832365738, 36.7561191957, 37.4028025575,
      0.8883958645, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    2837,
    [
      905, 905, 415.369313461, 488.7964713296, 560, 37.4147794887, 13.1836017768, 32.5729150946,
      0.5032973334, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    2877,
    [
      905, 905, 396.5093902443, 469.1367359798, 560, 36.1422907329, 6.6024346434, 29.6823735855,
      0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    2902,
    [
      905, 905, 382.9084303219, 459.4092627599, 555.910563923, 34.7499919199, 4.0045731904,
      28.2855609795, 0.2400298584, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    2917,
    [
      908.9064435646, 905.4630014561, 377.9530865198, 454.5439222306, 547.5010820564, 35.9405479897,
      4.0003239851, 27.6581925889, 0.2505984233, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    3037,
    [
      943.3537338913, 940.9821432905, 327.6521646389, 402.8784109763, 412.5939730848,
      105.6841267771, 65.0959022576, 72.3710189716, 0.24848349, 0.5206886213, 0.6377922139, 0, 1,
    ],
  ],
  [
    'desktop',
    2,
    3237,
    [
      992.1009205828, 992.1009205828, 213.9036513885, 283.5006099733, 283.5006099733,
      369.6217899391, 369.6217899391, 369.6217899391, 0.2388820874, 0.2388820874, 1, 0, 1,
    ],
  ],
  [
    'desktop',
    4,
    2806,
    [1125, 1125, 507.2, 560, 560, 46.8347269726, 44.5792152088, 47.2326613811, 1, 1, 0, 0, 1],
  ],
  [
    'desktop',
    4,
    2886,
    [
      1125, 1125, 423.5749861006, 500.5166981727, 560, 37.2272642323, 17.1353600705, 34.1040674159,
      0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    4,
    2946,
    [
      1125, 1125, 396.5093902443, 469.1367359798, 560, 36.1422907329, 6.6024346434, 29.6823735855,
      0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    4,
    2986,
    [
      1122.3408040011, 1124.6848254431, 379.555560112, 454.4249287361, 547.48697865, 34.4290772047,
      4, 26.5545474346, 0.2564466664, 1, 0, 1.3660079051, 0.9994816729,
    ],
  ],
  [
    'desktop',
    4,
    3206,
    [
      1095.8127615348, 1095.8127615348, 399.6694405962, 448.5495551507, 448.5495551507,
      25.6180209696, 25.6180209696, 25.6180209696, 0.3927977701, 0.3927977701, 1, 22.2355731225,
      0.8626609133,
    ],
  ],
  [
    'desktop',
    5,
    2840.5,
    [1235, 1235, 507.2, 560, 560, 46.8347269726, 44.5792152088, 47.2326613811, 1, 1, 0, 0, 1],
  ],
  [
    'desktop',
    5,
    2920.5,
    [
      1235, 1235, 423.5749861006, 500.5166981727, 560, 37.2272642323, 17.1353600705, 34.1040674159,
      0.6392680149, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    5,
    2980.5,
    [
      1235, 1235, 396.5093902443, 469.1367359798, 560, 36.1422907329, 6.6024346434, 29.6823735855,
      0.2888717294, 1, 0, 0, 1,
    ],
  ],
  [
    'desktop',
    5,
    3020.5,
    [
      1237.6591959989, 1235.3151745569, 379.555560112, 454.4249287361, 547.48697865, 34.4290772047,
      4, 26.5545474346, 0.2564466664, 1, 0, -1.3660079051, 0.9994816729,
    ],
  ],
  [
    'desktop',
    5,
    3240.5,
    [
      1264.1872384652, 1264.1872384652, 399.6694405962, 448.5495551507, 448.5495551507,
      25.6180209696, 25.6180209696, 25.6180209696, 0.3927977701, 0.3927977701, 1, -22.2355731225,
      0.8626609133,
    ],
  ],
  [
    'mobile',
    1,
    4200,
    [
      52.8857142857, 52.8857142857, 586.0854622383, 586.0854622383, 586.0854622383, 0, 0, 0,
      6.2742857143, 6.2742857143, 1, -60, 0,
    ],
  ],
];

/** [jeu, forme, instant, tracé rentré de 1,5 px] : formes sans cible en disparition, tracés inclinés. */
const FROZEN_TRACES: readonly (readonly [SetName, number, number, string])[] = [
  [
    'mobile',
    1,
    3002.5,
    'M100 323.4L126.8 317.3C129.9 316.6 133 318.6 133.7 321.7L136.5 333.9C138.1 341.1 132.1 342.7 133.1 347.6C133.3 348.5 134.7 348.9 134.8 349.7C135.8 354.3 132.9 358.7 128.3 359.7L114.5 362.5C109.9 363.5 105.5 360.5 104.5 356C104.4 355.2 105.7 354.2 105.5 353.3C104.5 348.4 100 349.7 98.4 342.5L95.6 330.3C94.9 327.2 96.9 324.1 100 323.4Z',
  ],
  [
    'mobile',
    1,
    3202.5,
    'M108.3 379.8L117.6 374.1C120.2 372.5 123.6 373.3 125.2 375.9L127.9 380.2C129.5 382.8 129.5 382.8 130.5 384.5C130.5 384.5 130.5 384.5 130.5 384.5C132.1 387.1 131.3 390.5 128.7 392.1L119.4 397.8C116.9 399.4 113.5 398.6 111.9 396C111.9 396 111.9 396 111.9 396C110.8 394.3 110.8 394.3 109.2 391.7L106.5 387.4C104.9 384.8 105.7 381.4 108.3 379.8Z',
  ],
  [
    'mobile',
    4,
    3106,
    'M263.2 317.3L290 323.4C293.1 324.1 295.1 327.2 294.4 330.3L291.6 342.5C290 349.7 285.5 348.4 284.5 353.3C284.3 354.2 285.6 355.2 285.5 356C284.5 360.5 280.1 363.5 275.5 362.5L261.7 359.7C257.1 358.7 254.2 354.3 255.2 349.7C255.3 348.9 256.7 348.5 256.9 347.6C257.9 342.7 251.9 341.1 253.5 333.9L256.3 321.7C257 318.6 260.1 316.6 263.2 317.3Z',
  ],
  [
    'mobile',
    4,
    3306,
    'M272.4 374.1L281.7 379.8C284.3 381.4 285.1 384.8 283.5 387.4L280.8 391.7C279.2 394.3 279.2 394.3 278.1 396C278.1 396 278.1 396 278.1 396C276.5 398.6 273.1 399.4 270.6 397.8L261.3 392.1C258.7 390.5 257.9 387.1 259.5 384.5C259.5 384.5 259.5 384.5 259.5 384.5C260.5 382.8 260.5 382.8 262.1 380.2L264.8 375.9C266.4 373.3 269.8 372.5 272.4 374.1Z',
  ],
  [
    'desktop',
    4,
    3106,
    'M1088.3 372.8L1130.3 382.3C1135.2 383.4 1138.3 388.3 1137.2 393.2L1132.9 412.4C1130.3 423.7 1122.9 421.6 1121.4 429.1C1121 430.7 1123.2 432.2 1122.9 433.4C1121.4 440.7 1114.3 445.3 1107 443.8L1085.9 439.4C1078.6 437.9 1074 430.8 1075.5 423.5C1075.7 422.3 1077.9 421.7 1078.3 420.2C1079.8 412.6 1070.5 410.2 1073 398.9L1077.4 379.7C1078.5 374.8 1083.4 371.7 1088.3 372.8Z',
  ],
  [
    'desktop',
    4,
    3306,
    'M1103 447.9L1117.8 457.1C1122 459.7 1123.3 465.1 1120.7 469.3L1116.4 476.2C1113.8 480.4 1113.8 480.4 1112.1 483.2C1112.1 483.2 1112.1 483.2 1112.1 483.2C1109.6 487.3 1104.1 488.6 1100 486L1085.1 476.8C1081 474.3 1079.7 468.8 1082.2 464.7C1082.2 464.7 1082.2 464.7 1082.2 464.7C1083.9 461.9 1083.9 461.9 1086.5 457.8L1090.8 450.8C1093.4 446.7 1098.8 445.4 1103 447.9Z',
  ],
  [
    'desktop',
    5,
    3140.5,
    'M1229.7 382.3L1271.7 372.8C1276.6 371.7 1281.5 374.8 1282.6 379.7L1287 398.9C1289.5 410.2 1280.2 412.6 1281.7 420.2C1282.1 421.7 1284.3 422.3 1284.5 423.5C1286 430.8 1281.4 437.9 1274.1 439.4L1253 443.8C1245.7 445.3 1238.6 440.7 1237.1 433.4C1236.8 432.2 1239 430.7 1238.6 429.1C1237.1 421.6 1229.7 423.7 1227.1 412.4L1222.8 393.2C1221.7 388.3 1224.8 383.4 1229.7 382.3Z',
  ],
  [
    'desktop',
    5,
    3340.5,
    'M1242.2 457.1L1257 447.9C1261.2 445.4 1266.6 446.7 1269.2 450.8L1273.5 457.8C1276.1 461.9 1276.1 461.9 1277.8 464.7C1277.8 464.7 1277.8 464.7 1277.8 464.7C1280.3 468.8 1279 474.3 1274.9 476.8L1260 486C1255.9 488.6 1250.4 487.3 1247.9 483.2C1247.9 483.2 1247.9 483.2 1247.9 483.2C1246.2 480.4 1246.2 480.4 1243.6 476.2L1239.3 469.3C1236.7 465.1 1238 459.7 1242.2 457.1Z',
  ],
  [
    'mobile',
    0,
    1900,
    'M57.3 253.1L94.3 253.1C97.5 253.1 100.1 255.7 100.1 258.9L100.1 279.5C100.1 305.9 92.4 300.1 107.3 320.5C122.2 340.8 133.8 338.9 137.6 344.1C141.4 349.4 140.3 356.7 135 360.5L135 360.5C129.8 364.4 122.5 363.2 118.6 358C114.8 352.8 120.1 342.3 105.3 322C90.4 301.6 51.5 305.9 51.5 279.5L51.5 258.9C51.5 255.7 54.1 253.1 57.3 253.1Z',
  ],
  [
    'mobile',
    0,
    1700,
    'M112.3 272.6L140.3 272.6C145.1 272.6 149.1 276.5 149.1 281.4L149.1 299.9C149.1 327.3 141.5 322.8 163.6 359.8C185.7 396.9 206.7 395 212.5 404.7C218.3 414.3 215.1 426.8 205.4 432.6L205.4 432.6C195.8 438.4 183.3 435.2 177.5 425.6C171.7 415.9 183.4 398.3 161.2 361.2C139.1 324.2 103.5 327.3 103.5 299.9L103.5 281.4C103.5 276.5 107.5 272.6 112.3 272.6Z',
  ],
  [
    'mobile',
    2,
    1022,
    'M188.4 375.1L201.6 375.1C213 375.1 222.2 384.7 222.2 396.5L222.2 405.3C222.2 410.5 222.2 410.5 222.2 414C222.2 414 222.2 414 222.2 414C222.2 425.9 213 435.5 201.6 435.5L188.4 435.5C177 435.5 167.8 425.9 167.8 414C167.8 414 167.8 414 167.8 414C167.8 410.5 167.8 410.5 167.8 405.3L167.8 396.5C167.8 384.7 177 375.1 188.4 375.1Z',
  ],
  [
    'desktop',
    2,
    2837,
    'M886.8 416.9L923.2 416.9C933 416.9 940.9 424.8 940.9 434.6L940.9 452.1C940.9 475.9 916.7 475.9 916.7 491.8C916.7 506.1 936.1 515.6 936.1 527.4C936.1 544.6 922.2 558.5 905 558.5L905 558.5C887.8 558.5 873.9 544.6 873.9 527.4C873.9 515.6 893.3 506.1 893.3 491.8C893.3 475.9 869.1 475.9 869.1 452.1L869.1 434.6C869.1 424.8 877 416.9 886.8 416.9Z',
  ],
];

const HAND_BASE: Blob = {
  x: 200,
  top: 100,
  body: 160,
  foot: 260,
  footX: 230,
  head: 30,
  waist: 8,
  base: 18,
  roundTop: 0.8,
  roundFoot: 0.7,
  settled: 0.25,
  rotation: 30,
  opacity: 1,
};

/** [cas, écarts à `HAND_BASE`, rentrée, tracé]. */
const HAND_TRACES: readonly (readonly [string, Partial<Blob>, number, string])[] = [
  [
    'goutte décalée, tournée, rondeurs entre 0,6 et 1',
    {},
    0,
    'M209.8 101L220.2 107C231.7 113.6 235.6 128.3 229 139.8L226 145C211 171 201.8 162.3 188.8 199.3C175.9 236.4 186.6 246 184.3 252.6C182 259.2 174.8 262.6 168.2 260.3L158 256.8C151.5 254.5 148 247.3 150.3 240.7C152.6 234.2 160.8 231.2 173.7 194.1C186.7 157 159 141 174 115L177 109.8C183.6 98.3 198.3 94.4 209.8 101Z',
  ],
  [
    'la même, rentrée de 1,5 px',
    {},
    1.5,
    'M209.3 102.5L219.2 108.2C230.1 114.5 233.8 128.4 227.5 139.3L224.7 144.3C210.4 168.9 200.9 160.3 187.6 198.4C174.3 236.5 185.2 245.7 183.1 251.7C181 257.7 174.4 260.9 168.4 258.8L159 255.6C153 253.5 149.8 246.9 151.9 240.9C154 234.8 162.1 232.3 175.3 194.2C188.6 156.1 161.1 140.4 175.3 115.8L178.2 110.8C184.5 99.9 198.4 96.2 209.3 102.5Z',
  ],
  [
    'coins du haut limités par la hauteur, rondeur 0,6',
    { body: 124, head: 40, roundTop: 0.6, roundFoot: 0.9 },
    1.5,
    'M177.4 86.8L233.1 119C236.1 120.7 237.2 124.6 235.4 127.6L233.3 131.3C228.1 140.3 205.9 125.3 186.8 176.7C167.7 228.1 178.5 239.1 175.6 246.8C172.8 254.4 164.2 258.4 156.5 255.5L153.4 254.4C145.8 251.5 141.8 243 144.7 235.3C147.5 227.6 155.5 223.6 174.6 172.2C193.7 120.8 161.4 101.8 166.7 92.8L168.8 89.1C170.5 86.1 174.4 85.1 177.4 86.8Z',
  ],
  [
    'coins du haut limités par la largeur',
    { head: 14, roundTop: 0.75 },
    0,
    'M212 102.3L218 105.8C223.1 108.7 223.8 116.8 219.6 124L212.1 137C197.1 163 201.8 162.3 188.8 199.3C175.9 236.4 186.6 246 184.3 252.6C182 259.2 174.8 262.6 168.2 260.3L158 256.8C151.5 254.5 148 247.3 150.3 240.7C152.6 234.2 160.8 231.2 173.7 194.1C186.7 157 172.9 149 187.9 123L195.4 110C199.5 102.8 206.9 99.4 212 102.3Z',
  ],
  [
    'coins du bas limités par la hauteur',
    { body: 130, foot: 134, footX: 204, base: 40, roundFoot: 0.65 },
    1.5,
    'M196.6 97.5L216.9 109.2C224.9 113.8 229 121.7 226 126.9L224.7 129.3C222.9 132.3 220.8 128.3 219.8 130.4C219.3 131.3 234.8 139.3 234.5 140.1C232 145.2 225.2 146.9 219.3 144.1L171.5 120.9C165.5 118.1 162.7 111.6 165.2 106.5C165.5 105.8 179.5 112.1 180 111.2C181 109.1 173.6 103.8 175.3 100.8L176.7 98.4C179.7 93.2 188.6 92.8 196.6 97.5Z',
  ],
  [
    'coins du bas limités par la largeur',
    { base: 9, roundFoot: 0.75, footX: 188 },
    0,
    'M209.8 101L220.2 107C231.7 113.6 235.6 128.3 229 139.8L226 145C211 171 188.3 158.3 163.8 194.3C139.4 230.3 137.5 232.7 135.4 235.8C133.3 238.9 129.1 239.7 126.1 237.6L122.3 235.1C119.2 233 118.4 228.8 120.5 225.7C122.6 222.6 126.2 221.4 150.6 185.3C175.1 149.3 159 141 174 115L177 109.8C183.6 98.3 198.3 94.4 209.8 101Z',
  ],
  [
    'queue courte devant la base',
    { body: 160, foot: 172, footX: 205, base: 30, head: 32, roundFoot: 0.85 },
    0,
    'M208.8 100.4L221.2 107.6C233.1 114.5 237.3 129.3 230.7 140.8L227.7 146C224.5 151.6 215.8 143.7 214.1 147.7C213.1 150 224.5 156.7 223.6 158.6C218.1 171.6 203.1 177.6 190.1 172L181.9 168.4C168.9 162.9 163 147.9 168.5 134.9C169.4 133 179.9 135.8 181 133.5C182.7 129.5 169 119.6 172.3 114L175.3 108.8C181.9 97.3 196.9 93.6 208.8 100.4Z',
  ],
  [
    'base plus haute que la place libre',
    { body: 112, foot: 118, footX: 201, base: 50, roundFoot: 1 },
    0,
    'M189.5 93L216.5 108.6C223.4 112.6 227.9 117.7 226.6 120L226 121C226 121 226 120.9 226 120.9C225.8 121.4 244.1 131.7 243.9 132C240.8 137.4 218.8 130.6 194.9 116.9L194.9 116.9C170.9 103.2 154 87.7 157.1 82.3C157.3 81.9 173.7 91.5 174 91.1C174 91.1 174 91 174 91L174.6 90C175.9 87.7 182.6 89 189.5 93Z',
  ],
  [
    'col sans hauteur, tête large et base étroite',
    { body: 160, foot: 184, footX: 200, head: 40, base: 12, waist: 2, roundFoot: 0.8 },
    0,
    'M204.6 98L225.4 110C238.8 117.8 244.3 133.3 237.6 144.8L234.6 150C224.9 166.8 192 147.8 185.5 159.1C183.1 163.2 190.2 171 188.2 174.5C185.5 179 179.7 180.6 175.1 178L170.9 175.6C166.3 172.9 164.8 167 167.4 162.5C169.4 159 179.7 161.2 182.1 157.1C188.5 145.8 155.6 126.8 165.4 110L168.4 104.8C175 93.3 191.2 90.3 204.6 98Z',
  ],
  [
    'col sans hauteur, base large et tête étroite',
    { body: 130, foot: 160, footX: 203, head: 10, base: 34, waist: 2, roundTop: 1, roundFoot: 1 },
    1.5,
    'M206.8 103.3L206.8 103.3C210.8 105.7 211.1 112.8 207.4 119.3L207.4 119.3C207.4 119.3 208 117.9 208 117.9C206.2 122.9 228.2 134.8 226.7 138.9C220.8 154.7 202.4 162.6 185.6 156.4L185.6 156.4C168.7 150.2 159.8 132.3 165.6 116.5C167.2 112.3 190.2 117 192 112.1C192 112.1 192.6 110.8 192.6 110.8L192.6 110.8C196.4 104.3 202.7 101 206.8 103.3Z',
  ],
  [
    'goutte à gauche, orientée, axe plus court que la tête',
    { body: 140, foot: 156, footX: 176, head: 45, settled: 0, rotation: -20 },
    1.5,
    'M176.1 109L211.2 96.2C224.1 91.5 236.8 94 239.6 101.6L240.9 105.1C245 116.4 199.9 132.5 197.3 140.1C195.6 145.1 202.3 151 200.9 155.1C198.9 161.1 192.3 164.4 186.2 162.3L176.9 159.1C170.8 157 167.6 150.5 169.7 144.4C171.1 140.3 183.3 140.9 185 135.9C187.6 128.3 163.2 146.2 159.1 134.9L157.9 131.4C155.1 123.7 163.2 113.7 176.1 109Z',
  ],
  [
    'au-dessus du bord haut : la silhouette translatée garde son tracé',
    { top: -200, body: -140, foot: -40 },
    0,
    'M209.8 -199L220.2 -193C231.7 -186.4 235.6 -171.7 229 -160.2L226 -155C211 -129 201.8 -137.7 188.8 -100.7C175.9 -63.6 186.6 -54 184.3 -47.4C182 -40.8 174.8 -37.4 168.2 -39.7L158 -43.2C151.5 -45.5 148 -52.7 150.3 -59.3C152.6 -65.8 160.8 -68.8 173.7 -105.9C186.7 -143 159 -159 174 -185L177 -190.2C183.6 -201.7 198.3 -205.6 209.8 -199Z',
  ],
];

describe('blob : valeurs figées de la carte 188 (≤ 1e-9)', () => {
  it.each(FROZEN_BLOBS)('%s, forme %i, t=%d', (set, index, t, expected) => {
    const actual = blob(t, SETS[set][index]!);
    const gaps = BLOB_FIELDS.flatMap((field, i) =>
      Math.abs(actual[field] - expected[i]!) <= 1e-9
        ? []
        : [`${field} : ${actual[field]} au lieu de ${expected[i]}`],
    );
    expect(gaps).toEqual([]);
  });
});

describe('outline : tracés figés de la carte 188', () => {
  it.each(FROZEN_TRACES)('%s, forme %i, t=%d', (set, index, t, expected) => {
    expect(outline(blob(t, SETS[set][index]!), 1.5)).toBe(expected);
  });

  it.each(HAND_TRACES)('%s', (_name, patch, inset, expected) => {
    expect(outline({ ...HAND_BASE, ...patch }, inset)).toBe(expected);
  });
});

describe('blob : bascule des coins au début de l’envol (carte 188)', () => {
  it.each(['mobile', 'desktop'] as const)(
    '%s : à t = envolStart, roundTop suit déjà le rayon de la trajectoire',
    (set) => {
      const shape = SETS[set][2]!;
      const t = envolStart(shape);
      const state = shapeState(t, shape);
      const corner = state.radius / (Math.min(state.width, state.height) / 2);
      // La phase précédente donnerait `cornerAir` : l'écart attendu est d'environ 0,0106.
      expect(Math.abs(corner - MORPH.cornerAir)).toBeGreaterThan(0.01);
      expect(Math.abs(blob(t, shape).roundTop - corner)).toBeLessThanOrEqual(1e-12);
    },
  );
});
