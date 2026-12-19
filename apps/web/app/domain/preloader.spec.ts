/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import {
  flyFrames,
  planPreloader,
  PRELOADER_CLASS,
  PRELOADER_EASING,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  PRELOADER_TIMELINE,
  preloaderLayout,
  rowRect,
  splitFrames,
  unionRect,
  vanishFrames,
  visiblePart,
  type PlannedSquare,
  type PreloaderInput,
  type PreloaderPlan,
} from './preloader.js';

// Préloader « carrés » (D83) : plan calculé depuis les rectangles du DOM. Les cas « maquette » reprennent
// les positions des planches `design/handoff-v8/preloader/source/` (full HD 1920 × 1080, mobile 390 × 844).

const HD = { width: 1920, height: 1080 };
const MOBILE = { width: 390, height: 844 };

/** Bureau, comme la planche full HD : barre du haut et cinq fenêtres dans l'ordre du DOM. */
const DESKTOP_INPUT: PreloaderInput = {
  viewport: HD,
  square: 80,
  nav: [{ x: 0, y: 0, width: 1920, height: 57 }],
  windows: [
    { rect: { x: 252, y: 69, width: 420, height: 979 }, ai: false },
    { rect: { x: 684, y: 69, width: 592, height: 702 }, ai: false },
    { rect: { x: 684, y: 783, width: 592, height: 285 }, ai: false },
    { rect: { x: 1288, y: 69, width: 380, height: 317 }, ai: true },
    { rect: { x: 1288, y: 398, width: 380, height: 670 }, ai: false },
  ],
};

/** Mobile, comme la planche 390 : barre d'actions et onglets en bas, un onglet ouvert, trois masqués. */
const HIDDEN = { x: 0, y: 0, width: 0, height: 0 };
const MOBILE_INPUT: PreloaderInput = {
  viewport: MOBILE,
  square: 60,
  nav: [
    { x: 0, y: 713, width: 390, height: 67 },
    { x: 0, y: 780, width: 390, height: 64 },
  ],
  windows: [
    { rect: { x: 16, y: 60, width: 358, height: 900 }, ai: false },
    { rect: HIDDEN, ai: false },
    { rect: HIDDEN, ai: true },
    { rect: HIDDEN, ai: false },
  ],
};

describe('unionRect', () => {
  it('rend null sans rectangle', () => {
    expect(unionRect([])).toBeNull();
  });

  it('rend le rectangle qui contient tous les autres', () => {
    expect(
      unionRect([
        { x: 10, y: 50, width: 30, height: 10 },
        { x: 0, y: 70, width: 20, height: 40 },
        { x: 5, y: 60, width: 50, height: 5 },
      ]),
    ).toEqual({ x: 0, y: 50, width: 55, height: 60 });
  });

  it('mesure largeur et hauteur depuis le coin haut gauche commun, loin de l’origine', () => {
    expect(
      unionRect([
        { x: 10, y: 20, width: 30, height: 10 },
        { x: 30, y: 25, width: 20, height: 15 },
      ]),
    ).toEqual({ x: 10, y: 20, width: 40, height: 20 });
  });
});

describe('visiblePart', () => {
  it('rogne un rectangle qui déborde de chaque côté', () => {
    expect(visiblePart({ x: -10, y: -20, width: 420, height: 900 }, MOBILE)).toEqual({
      x: 0,
      y: 0,
      width: 390,
      height: 844,
    });
  });

  it('garde un rectangle entièrement visible', () => {
    expect(visiblePart({ x: 16, y: 60, width: 100, height: 50 }, MOBILE)).toEqual({
      x: 16,
      y: 60,
      width: 100,
      height: 50,
    });
  });

  it.each([
    ['à gauche', { x: -100, y: 10, width: 100, height: 10 }],
    ['à droite', { x: 390, y: 10, width: 50, height: 10 }],
    ['au-dessus', { x: 10, y: -30, width: 10, height: 30 }],
    ['en dessous', { x: 10, y: 844, width: 10, height: 30 }],
    ['sans largeur', { x: 10, y: 10, width: 0, height: 30 }],
    ['sans hauteur', { x: 10, y: 10, width: 30, height: 0 }],
  ])('rend null pour un rectangle %s de la fenêtre', (_label, rect) => {
    expect(visiblePart(rect, MOBILE)).toBeNull();
  });
});

describe('preloaderLayout : variante selon la navigation affichée', () => {
  it('navigation en haut : bureau', () => {
    expect(preloaderLayout({ x: 0, y: 0, width: 1920, height: 57 }, HD)).toBe('desktop');
  });

  it('navigation en bas : mobile, quelle que soit la largeur', () => {
    expect(preloaderLayout({ x: 0, y: 713, width: 390, height: 131 }, MOBILE)).toBe('mobile');
    expect(preloaderLayout({ x: 0, y: 1000, width: 1920, height: 80 }, HD)).toBe('mobile');
  });

  it('navigation centrée sur la moitié exacte : bureau', () => {
    expect(preloaderLayout({ x: 0, y: 490, width: 100, height: 100 }, HD)).toBe('desktop');
    expect(preloaderLayout({ x: 0, y: 491, width: 100, height: 100 }, HD)).toBe('mobile');
  });

  it('sans navigation : bureau', () => {
    expect(preloaderLayout(null, MOBILE)).toBe('desktop');
  });
});

describe('planPreloader : bureau (planche full HD)', () => {
  // Calculé dans un crochet : un mutant qui lève échoue aux tests, pas au chargement du fichier.
  let plan: PreloaderPlan;
  beforeAll(() => {
    plan = planPreloader(DESKTOP_INPUT);
  });

  it('variante bureau, rang à taille réelle', () => {
    expect(plan.layout).toBe('desktop');
    expect(plan.scale).toBe(1);
  });

  it('un carré par fenêtre et un pour la navigation, le vert au milieu, l’IA en orange', () => {
    expect(plan.squares.map((square) => square.tone)).toEqual([
      'window',
      'window',
      'nav',
      'window',
      'ai',
      'window',
    ]);
  });

  it('places du rang : pas de 110 px (carré de 80, écart de 30), centrées', () => {
    expect(plan.squares.map((square) => square.offset)).toEqual([-275, -165, -55, 55, 165, 275]);
    const center = { x: 920, y: 480, width: 80, height: 80 };
    expect(plan.squares.map((square) => rowRect(center, square, plan.scale).x)).toEqual([
      645, 755, 865, 975, 1085, 1195,
    ]);
  });

  it('sauts plus hauts près du milieu du rang (maquette : 90, 70 et 50 px)', () => {
    expect(plan.squares.map((square) => square.jump)).toEqual([50, 70, 90, 90, 70, 50]);
  });

  it('cibles : la barre du haut pour le vert, chaque fenêtre pour son carré', () => {
    expect(plan.squares.map((square) => square.target)).toEqual([
      DESKTOP_INPUT.windows[0]?.rect,
      DESKTOP_INPUT.windows[1]?.rect,
      DESKTOP_INPUT.nav[0],
      DESKTOP_INPUT.windows[2]?.rect,
      DESKTOP_INPUT.windows[3]?.rect,
      DESKTOP_INPUT.windows[4]?.rect,
    ]);
  });
});

describe('planPreloader : chaque fenêtre une seule fois, dans l’ordre du DOM', () => {
  // Plan calculé dans le test lui-même (pas dans un crochet) : il compte aussi quand les mutants
  // statiques sont ignorés (D71, `--ignoreStatic` des pull requests).
  it('trois fenêtres distinctes : la première avant le vert, les deux autres après, sans doublon', () => {
    const first = { x: 10, y: 100, width: 300, height: 200 };
    const second = { x: 320, y: 100, width: 300, height: 200 };
    const third = { x: 630, y: 100, width: 300, height: 200 };
    const plan = planPreloader({
      viewport: HD,
      square: 80,
      nav: [{ x: 0, y: 0, width: 1920, height: 60 }],
      windows: [
        { rect: first, ai: false },
        { rect: second, ai: true },
        { rect: third, ai: false },
      ],
    });

    expect(plan.squares.map((square) => [square.tone, square.target])).toEqual([
      ['window', first],
      ['nav', { x: 0, y: 0, width: 1920, height: 60 }],
      ['ai', second],
      ['window', third],
    ]);
  });
});

describe('planPreloader : mobile (planche 390)', () => {
  // Calculé dans un crochet : un mutant qui lève échoue aux tests, pas au chargement du fichier.
  let plan: PreloaderPlan;
  beforeAll(() => {
    plan = planPreloader(MOBILE_INPUT);
  });

  it('variante mobile : navigation en bas', () => {
    expect(plan.layout).toBe('mobile');
    expect(plan.scale).toBe(1);
  });

  it('rang serré (écart de 12 px pour un carré de 60), dans l’ordre de la maquette', () => {
    // Maquette : violet, orange, vert, violet de la section ouverte, violet.
    expect(plan.squares.map((square) => square.tone)).toEqual([
      'window',
      'ai',
      'nav',
      'window',
      'window',
    ]);
    expect(plan.squares.map((square) => square.offset)).toEqual([-144, -72, 0, 72, 144]);
    const jumps = plan.squares.map((square) => square.jump);
    [50, 75, 100, 75, 50].forEach((jump, index) => expect(jumps[index]).toBeCloseTo(jump, 9));
  });

  it('le carré de la section ouverte se pose juste à droite du vert, les autres dans l’ordre du DOM', () => {
    expect(plan.squares.map((square) => square.target)).toEqual([
      null,
      null,
      { x: 0, y: 713, width: 390, height: 131 },
      { x: 16, y: 60, width: 358, height: 784 },
      null,
    ]);
  });
});

describe('planPreloader : cas limites', () => {
  it('rang réduit pour tenir dans un écran étroit, marges comprises', () => {
    const plan = planPreloader({
      viewport: { width: 320, height: 600 },
      square: 60,
      nav: [{ x: 0, y: 540, width: 320, height: 60 }],
      windows: Array.from({ length: 5 }, () => ({ rect: HIDDEN, ai: false })),
    });
    const scale = (320 - 24) / (6 * 60 + 5 * 12);
    expect(plan.scale).toBeCloseTo(scale, 12);
    expect(plan.squares[0]?.offset).toBeCloseTo(-2.5 * 72 * scale, 9);
    expect(plan.squares[5]?.offset).toBeCloseTo(2.5 * 72 * scale, 9);
    expect(plan.squares[2]?.jump).toBeCloseTo(60 * scale * (5 / 3 - 5 / 24), 9);
    expect(plan.squares[0]?.jump).toBeCloseTo(60 * scale * (5 / 3 - 25 / 24), 9);
    const center = { x: 130, y: 270, width: 60, height: 60 };
    const first = rowRect(center, plan.squares[0]!, plan.scale);
    const last = rowRect(center, plan.squares[5]!, plan.scale);
    expect(first.x).toBeCloseTo(12, 9);
    expect(last.x + last.width).toBeCloseTo(308, 9);
  });

  it('navigation : seuls ses éléments visibles comptent, rognés', () => {
    const plan = planPreloader({
      viewport: MOBILE,
      square: 60,
      nav: [
        { x: 0, y: 800, width: 390, height: 80 },
        { x: 0, y: 900, width: 390, height: 40 },
      ],
      windows: [],
    });
    expect(plan.squares).toEqual([
      { tone: 'nav', offset: 0, jump: 100, target: { x: 0, y: 800, width: 390, height: 44 } },
    ]);
    expect(plan.layout).toBe('mobile');
  });

  it('sans navigation visible : bureau, le vert disparaît', () => {
    const plan = planPreloader({
      viewport: HD,
      square: 80,
      nav: [{ x: 0, y: -60, width: 1920, height: 57 }],
      windows: [{ rect: { x: 100, y: 100, width: 600, height: 400 }, ai: false }],
    });
    expect(plan.layout).toBe('desktop');
    expect(plan.squares).toEqual([
      { tone: 'nav', offset: -55, jump: 90, target: null },
      {
        tone: 'window',
        offset: 55,
        jump: 90,
        target: { x: 100, y: 100, width: 600, height: 400 },
      },
    ]);
  });
});

describe('images clés', () => {
  const square: PlannedSquare = { tone: 'window', offset: -110, jump: 80, target: null };

  it('division : un carré de fenêtre sort du vert, saute et se pose à sa place, à l’échelle du rang', () => {
    const at = (x: number, y: string, sx: number, sy: number): string =>
      `translate(${x}px, ${y}) scale(${sx}, ${sy})`;
    expect(splitFrames(square, 0.5)).toEqual([
      { offset: 0, transform: at(0, '0%', 1, 1), easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
      {
        offset: 0.15,
        transform: at(0, '10%', 1.2, 0.8),
        easing: 'cubic-bezier(0.333, 0, 0.667, 0.687)',
      },
      {
        offset: 0.242,
        transform: at(0, '-27.5%', 0.8375, 1.2),
        easing: 'cubic-bezier(0.333, 0.424, 0.667, 0.76)',
      },
      {
        offset: 0.433,
        transform: at(0, '-85%', 0.4, 0.4),
        easing: 'cubic-bezier(0.333, 0.667, 0.667, 1)',
      },
      {
        offset: 0.683,
        transform: at(-110, '-80px', 0.5, 0.5),
        easing: 'cubic-bezier(0.333, 0, 0.667, 0.333)',
      },
      {
        offset: 0.833,
        transform: at(-110, `${(0.5 * (1 - 1.12) * 100) / 2}%`, 0.45, 0.56),
        easing: 'cubic-bezier(0.13, 1, 0.5, 1)',
      },
      {
        offset: 0.9,
        transform: at(-110, '3.125%', 0.58125, 0.4375),
        easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
      },
      { offset: 1, transform: at(-110, '0px', 0.5, 0.5) },
    ]);
  });

  it('division : le vert saute à sa taille, sans la réduction de naissance', () => {
    const frames = splitFrames({ ...square, tone: 'nav' }, 1);
    expect(frames[3]?.['transform']).toBe('translate(0px, -85%) scale(1, 1)');
  });

  it('vol (FLIP) : de la place dans le rang à la cible, transformation ramenée à l’identité', () => {
    expect(
      flyFrames({ x: 865, y: 480, width: 80, height: 80 }, { x: 0, y: 0, width: 1920, height: 57 }),
    ).toEqual([
      { transform: `translate(865px, 480px) scale(${80 / 1920}, ${80 / 57})` },
      { transform: 'translate(0px, 0px) scale(1, 1)' },
    ]);
  });

  it('vol vers une cible éloignée de l’origine : le décalage est la différence des coins', () => {
    expect(
      flyFrames(
        { x: 100, y: 400, width: 60, height: 60 },
        { x: 16, y: 60, width: 358, height: 600 },
      ),
    ).toEqual([
      { transform: `translate(84px, 340px) scale(${60 / 358}, ${60 / 600})` },
      { transform: 'translate(0px, 0px) scale(1, 1)' },
    ]);
  });

  it('disparition : un huitième de tour et réduction à rien, sur place', () => {
    expect(vanishFrames(square, 0.8)).toEqual([
      { transform: 'translate(-110px, 0px) rotate(0deg) scale(0.8)' },
      { transform: 'translate(-110px, 0px) rotate(45deg) scale(0)' },
    ]);
  });

  it('rowRect : carré à l’échelle du rang, centré sur sa place', () => {
    expect(rowRect({ x: 100, y: 200, width: 80, height: 80 }, square, 0.5)).toEqual({
      x: 100 + 40 - 110 - 20,
      y: 220,
      width: 40,
      height: 40,
    });
  });
});

describe('durées et constantes', () => {
  it('jalons croissants, fondu fini avant la fermeture de secours', () => {
    const { intro, land, arrive, fade, end } = PRELOADER_TIMELINE;
    expect([intro, land, arrive, fade, end]).toEqual([1500, 2500, 3330, 3515, 3705]);
    expect(PRELOADER_ELASTIC_MAX_MS).toBe(4900);
    expect(PRELOADER_ELASTIC_MAX_MS).toBeLessThan(5000);
    expect(PRELOADER_ELASTIC_MAX_MS - PRELOADER_ELASTIC_TIMELINE.fadeEnd).toBe(1000);
  });

  it('l’introduction CSS dure exactement le premier jalon (`--dur-preloader-intro` de motion.css)', () => {
    const css = readFileSync(join(import.meta.dirname, '../assets/css/motion.css'), 'utf8');
    expect(css).toContain(`--dur-preloader-intro: ${PRELOADER_TIMELINE.intro}ms;`);
  });

  it('courbe sans dépassement : pas de rebond à l’arrivée', () => {
    expect(PRELOADER_EASING).toBe('cubic-bezier(0.5, 0, 0.3, 1)');
    const [, y1, , y2] = /cubic-bezier\(([^)]*)\)/
      .exec(PRELOADER_EASING)?.[1]
      ?.split(',')
      .map(Number) ?? [NaN, NaN, NaN, NaN];
    expect(y1).toBeGreaterThanOrEqual(0);
    expect(y2).toBeLessThanOrEqual(1);
  });

  it('marqueur de <html>', () => {
    expect(PRELOADER_CLASS).toBe('preloading');
  });
});
