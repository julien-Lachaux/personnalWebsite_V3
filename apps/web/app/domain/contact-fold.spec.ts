import { describe, expect, it } from 'vitest';

import {
  captionFrames,
  CONTACT_EASING,
  CONTACT_FADE_MS,
  CONTACT_TIMELINE,
  dialogFrames,
  flip,
  foldCells,
  overlayFrames,
  planFold,
  rowFrames,
  sourceFrames,
  targetFrames,
  toneFrames,
  veilFrames,
  type FoldBlock,
  type FoldCube,
  type FoldTarget,
} from './contact-fold.js';
import type { Frame, Rect } from './preloader.js';

const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});

const DESKTOP = { width: 1920, height: 1080 };

const block = (tone: FoldBlock['tone'], x: number): FoldBlock => ({
  tone,
  rect: rect(x, 100, 200, 300),
});

const TARGETS: FoldTarget[] = [
  { role: 'bar', rect: rect(620, 290, 680, 48) },
  { role: 'window', rect: rect(620, 290, 680, 500) },
  { role: 'linkedin', rect: rect(653, 453, 613, 80) },
  { role: 'email', rect: rect(653, 549, 613, 80) },
  { role: 'phone', rect: rect(653, 645, 613, 80) },
];

/** Barre du haut puis cinq tuiles, comme la mosaïque. */
const PAGE: FoldBlock[] = [
  block('nav', 0),
  block('window', 200),
  block('window', 400),
  block('window', 600),
  block('ai', 800),
  block('window', 1000),
];

function plan(blocks = PAGE, targets = TARGETS, viewport = DESKTOP, size = 80, gap = 30) {
  return planFold({ viewport, size, gap, blocks, targets });
}

describe('foldCells', () => {
  it('pose un rang centré, un peu au-dessus du milieu (maquette bureau : 645 à 1195, haut 480)', () => {
    const { mosaic, cells } = foldCells(6, 80, 30, DESKTOP);
    expect(mosaic).toBe(false);
    expect(cells.map((cell) => cell.x)).toEqual([645, 755, 865, 975, 1085, 1195]);
    expect(cells.map((cell) => cell.y)).toEqual([480, 480, 480, 480, 480, 480]);
    expect(cells[0]).toEqual(rect(645, 480, 80, 80));
  });

  it('garde un seul rang quand il tient juste, avec un écart de chaque côté', () => {
    // 6 × 52 + 5 × 8 = 352, plus 2 × 8 = 368.
    expect(foldCells(6, 52, 8, { width: 368, height: 844 }).mosaic).toBe(false);
    expect(foldCells(6, 52, 8, { width: 367, height: 844 }).mosaic).toBe(true);
  });

  it('forme une mosaïque carrée de ceil(√n) colonnes quand le rang ne tient pas (3 × 3 pour 7)', () => {
    const { mosaic, cells } = foldCells(7, 52, 8, { width: 390, height: 844 });
    expect(mosaic).toBe(true);
    expect([...new Set(cells.map((cell) => cell.x))]).toEqual([109, 169, 229]);
    expect([...new Set(cells.map((cell) => cell.y))]).toEqual([323, 383, 443]);
    expect(cells.map((cell) => cell.x)).toEqual([109, 169, 229, 109, 169, 229, 109]);
  });

  it('prend deux colonnes pour quatre cubes à l’étroit', () => {
    const { cells } = foldCells(4, 80, 10, { width: 300, height: 600 });
    expect(cells.map((cell) => [cell.x, cell.y])).toEqual([
      [65, 195],
      [155, 195],
      [65, 285],
      [155, 285],
    ]);
  });
});

describe('planFold', () => {
  it('met le vert au milieu du rang, les autres blocs dans l’ordre de la page autour de lui', () => {
    const cubes = plan()!.cubes;
    expect(cubes.map((cube) => cube.tone)).toEqual([
      'window',
      'window',
      'nav',
      'window',
      'ai',
      'window',
    ]);
    expect(cubes.map((cube) => cube.source.x)).toEqual([200, 400, 0, 600, 800, 1000]);
  });

  it('envoie le vert vers la barre, la mandarine vers le téléphone, les violets vers le reste', () => {
    const cubes = plan()!.cubes;
    expect(cubes.map((cube) => cube.role)).toEqual([
      'window',
      'linkedin',
      'bar',
      'email',
      'phone',
      'window',
    ]);
    expect(cubes[4]!.target).toEqual(TARGETS[4]!.rect);
    expect(cubes[5]!.target).toEqual(TARGETS[1]!.rect);
  });

  it('fait sauter les cubes en vague : 90 px puis 70 px pour un cube de 80', () => {
    expect(plan()!.cubes.map((cube) => cube.lift)).toEqual([90, 70, 90, 70, 90, 70]);
  });

  it('pose chaque cube à sa place dans le rang et la commande sous les cubes', () => {
    const result = plan()!;
    expect(result.mosaic).toBe(false);
    expect(result.cubes[2]!.cell).toEqual(rect(865, 480, 80, 80));
    expect(result.captionTop).toBe(620);
  });

  it('place la commande sous la dernière ligne d’une mosaïque', () => {
    const page = PAGE.map((entry) => ({ ...entry, rect: rect(0, 100, 200, 300) }));
    const result = plan(page, TARGETS, { width: 700, height: 844 }, 52, 8)!;
    expect(result.cubes).toHaveLength(6);
    expect(result.mosaic).toBe(false);
    // Cibles dans la fenêtre étroite (celles du bureau en sortiraient).
    const inView = TARGETS.map((target) => ({ ...target, rect: rect(0, 200, 280, 80) }));
    const narrow = plan(page, inView, { width: 300, height: 844 }, 52, 8)!;
    expect(narrow.mosaic).toBe(true);
    expect(narrow.captionTop).toBe(narrow.cubes[5]!.cell.y + 91);
  });

  it('ajoute des cubes quand la page a moins de blocs que la fiche (page annexe)', () => {
    const cubes = plan([block('nav', 0), block('window', 200)])!.cubes;
    expect(cubes).toHaveLength(5);
    expect(cubes.map((cube) => cube.role).sort()).toEqual(
      ['bar', 'email', 'linkedin', 'phone', 'window'].sort(),
    );
    // Faute de bloc libre, le cube de plus part du bloc violet, pas de la barre.
    expect(cubes.filter((cube) => cube.tone === 'nav')).toHaveLength(1);
    expect(cubes.filter((cube) => cube.source.x === 200)).toHaveLength(4);
  });

  it('fait partir un cube de plus du premier bloc quand aucun n’a la bonne couleur', () => {
    const cubes = plan([block('window', 0)], [TARGETS[0]!, TARGETS[4]!])!.cubes;
    expect(cubes.map((cube) => [cube.role, cube.source.x, cube.tone])).toEqual([
      ['bar', 0, 'window'],
      ['phone', 0, 'window'],
    ]);
  });

  it('sans bloc mandarine, sert le téléphone par un bloc libre', () => {
    const cubes = plan([block('nav', 0), block('window', 200)], [TARGETS[0]!, TARGETS[4]!])!.cubes;
    expect(cubes.map((cube) => [cube.role, cube.tone])).toEqual([
      ['bar', 'nav'],
      ['phone', 'window'],
    ]);
  });

  it('sans numéro, la mandarine rejoint la fenêtre', () => {
    const cubes = plan(PAGE, TARGETS.slice(0, 4))!.cubes;
    expect(cubes.find((cube) => cube.tone === 'ai')!.role).toBe('window');
    expect(cubes).toHaveLength(6);
  });

  it('sans fenêtre parmi les cibles, envoie les blocs de trop sur la première', () => {
    const cubes = plan(PAGE.slice(0, 3), [TARGETS[0]!])!.cubes;
    expect(cubes.map((cube) => cube.role)).toEqual(['bar', 'bar', 'bar']);
  });

  it('rogne blocs et cibles à la fenêtre du navigateur et écarte les invisibles', () => {
    const result = plan(
      [
        { tone: 'nav', rect: rect(-10, -10, 100, 100) },
        { tone: 'window', rect: rect(0, 2000, 5, 5) },
      ],
      [
        { role: 'bar', rect: rect(0, 1000, 100, 200) },
        { role: 'email', rect: rect(0, 1200, 1, 1) },
      ],
    )!;
    expect(result.cubes).toHaveLength(1);
    expect(result.cubes[0]!.source).toEqual(rect(0, 0, 90, 90));
    expect(result.cubes[0]!.target).toEqual(rect(0, 1000, 100, 80));
  });

  /** Couple (cible, bloc de départ) de chaque cube, dans l'ordre du rang. */
  const paired = (blocks: FoldBlock[], targets: FoldTarget[]) =>
    plan(blocks, targets)!.cubes.map((cube) => [cube.role, cube.tone, cube.source.x]);

  it('donne à chaque cible le bloc de sa couleur, puis range les cubes dans l’ordre de la page', () => {
    const blocks = [block('ai', 0), block('window', 200), block('nav', 400)];
    expect(paired(blocks, [TARGETS[0]!, TARGETS[1]!, TARGETS[4]!])).toEqual([
      ['phone', 'ai', 0],
      ['bar', 'nav', 400],
      ['window', 'window', 200],
    ]);
  });

  it('réserve le vert à la barre et la mandarine au téléphone, le bloc de trop à la fenêtre', () => {
    const blocks = [block('window', 0), block('window', 200), block('nav', 400), block('ai', 600)];
    const result = paired(blocks, [TARGETS[1]!, TARGETS[0]!, TARGETS[4]!]);
    expect(result).toEqual([
      ['window', 'window', 0],
      ['bar', 'nav', 400],
      ['window', 'window', 200],
      ['phone', 'ai', 600],
    ]);
  });

  it('donne à l’adresse un bloc violet, même s’il n’est pas le premier libre', () => {
    const blocks = [block('ai', 0), block('window', 200)];
    expect(paired(blocks, [TARGETS[3]!])).toEqual([
      ['email', 'ai', 0],
      ['email', 'window', 200],
    ]);
  });

  it('laisse à la fenêtre son bloc violet quand le téléphone n’a pas de mandarine', () => {
    const blocks = [block('nav', 0), block('window', 200)];
    expect(paired(blocks, [TARGETS[4]!, TARGETS[1]!])).toEqual([
      ['phone', 'nav', 0],
      ['window', 'window', 200],
    ]);
  });

  it('fait partir un cube de plus d’un bloc de la même couleur, avant tout autre', () => {
    const blocks = [block('nav', 0), block('ai', 200), block('window', 400)];
    const targets = [TARGETS[0]!, TARGETS[1]!, TARGETS[4]!, TARGETS[3]!];
    const extra = paired(blocks, targets).find(([role]) => role === 'email');
    expect(extra).toEqual(['email', 'window', 400]);
  });

  it('sans bloc vert, garde l’ordre de la page', () => {
    const blocks = [block('window', 0), block('window', 200), block('window', 400)];
    expect(plan(blocks, [TARGETS[1]!])!.cubes.map((cube) => cube.source.x)).toEqual([0, 200, 400]);
  });

  it('ne planifie rien sans bloc de page ou sans cible visible', () => {
    expect(plan([], TARGETS)).toBeNull();
    expect(plan(PAGE, [])).toBeNull();
  });
});

const CUBE: FoldCube = {
  tone: 'window',
  role: 'email',
  source: rect(0, 0, 400, 200),
  cell: rect(100, 300, 80, 80),
  target: rect(500, 500, 800, 40),
  lift: 90,
};

/** Instant (ms) et valeurs de chaque image clé. */
const timed = (frames: Frame[]) =>
  frames.map(({ offset, opacity, transform }) => [
    Math.round(Number(offset) * CONTACT_TIMELINE.end),
    opacity,
    transform,
  ]);

describe('images clés', () => {
  it('décrit une transformation depuis la place propre de l’élément', () => {
    expect(flip(CUBE.source, CUBE.cell)).toBe('translate(100px, 300px) scale(0.2, 0.4)');
  });

  it('suit les jalons des maquettes, environ 3,5 s', () => {
    expect(CONTACT_TIMELINE).toEqual({
      appear: 300,
      hold: 500,
      row: 1400,
      squash: 1530,
      stand: 1725,
      leap: 1850,
      apex: 2100,
      ground: 2360,
      impact: 2425,
      takeoff: 2550,
      arrive: 3200,
      end: 3500,
    });
    expect(Object.isFrozen(CONTACT_TIMELINE)).toBe(true);
    expect(CONTACT_FADE_MS).toBe(200);
    // Sans dépassement : les deux points de contrôle restent entre 0 et 1.
    expect(CONTACT_EASING).toBe('cubic-bezier(0.5, 0, 0.3, 1)');
  });

  it('fait apparaître le bloc plein puis le ratatine jusqu’au rang', () => {
    const still = 'translate(0px, 0px) scale(1, 1)';
    const small = 'translate(100px, 300px) scale(0.2, 0.4)';
    const frames = sourceFrames(CUBE);
    expect(timed(frames)).toEqual([
      [0, 0, still],
      [300, 1, still],
      [500, 1, still],
      [1400, 1, small],
      [1400, 0, small],
      [3500, 0, small],
    ]);
    expect(frames.map((frame) => frame['easing'])).toEqual([
      'linear',
      'linear',
      CONTACT_EASING,
      'linear',
      'linear',
      'linear',
    ]);
  });

  it('écrase le cube sur sa base, le fait sauter, l’écrase encore, puis le relève', () => {
    const rest = 'translate(0px, 0px) scale(1, 1)';
    const flat = 'translate(-6px, 10px) scale(1.15, 0.875)';
    expect(timed(rowFrames(CUBE))).toEqual([
      [0, 0, rest],
      [1400, 0, rest],
      [1400, 1, rest],
      [1530, 1, flat],
      [1725, 1, rest],
      [1850, 1, rest],
      [2100, 1, 'translate(0px, -90px) scale(1, 1)'],
      [2360, 1, rest],
      [2425, 1, flat],
      [2550, 1, rest],
      [2550, 0, rest],
      [3500, 0, rest],
    ]);
  });

  it('adoucit les mouvements du rang sans dépassement, les bascules restent franches', () => {
    expect(rowFrames(CUBE).map((frame) => frame['easing'])).toEqual([
      'linear',
      'linear',
      ...Array.from({ length: 8 }, () => CONTACT_EASING),
      'linear',
      'linear',
    ]);
  });

  it('fait voler le cube du rang jusqu’à sa cible, où il reste', () => {
    const small = 'translate(-400px, -200px) scale(0.1, 2)';
    const still = 'translate(0px, 0px) scale(1, 1)';
    const frames = targetFrames(CUBE);
    expect(timed(frames)).toEqual([
      [0, 0, small],
      [2550, 0, small],
      [2550, 1, small],
      [3200, 1, still],
      [3500, 1, still],
    ]);
    expect(frames[2]!['easing']).toBe(CONTACT_EASING);
  });

  it('efface la couleur de départ pendant le vol', () => {
    const frames = toneFrames();
    expect(timed(frames).map(([ms, opacity]) => [ms, opacity])).toEqual([
      [0, 1],
      [2550, 1],
      [3200, 0],
      [3500, 0],
    ]);
    expect(frames[1]!['easing']).toBe(CONTACT_EASING);
  });

  it('pose le voile après l’apparition des blocs', () => {
    expect(timed(veilFrames()).map(([ms, opacity]) => [ms, opacity])).toEqual([
      [0, 0],
      [300, 0],
      [500, 1],
      [3500, 1],
    ]);
  });

  it('montre la commande d’un coup, du rang à l’envol', () => {
    expect(timed(captionFrames()).map(([ms, opacity]) => [ms, opacity])).toEqual([
      [0, 0],
      [1400, 0],
      [1400, 1],
      [2550, 1],
      [2550, 0],
      [3500, 0],
    ]);
  });

  it('efface la surcouche après la pose, la fiche paraissant à la pose', () => {
    expect(timed(overlayFrames()).map(([ms, opacity]) => [ms, opacity])).toEqual([
      [0, 1],
      [3200, 1],
      [3500, 0],
    ]);
    expect(timed(dialogFrames()).map(([ms, opacity]) => [ms, opacity])).toEqual([
      [0, 0],
      [3200, 0],
      [3200, 1],
      [3500, 1],
    ]);
  });
});
