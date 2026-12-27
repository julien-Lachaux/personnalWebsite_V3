import { describe, expect, it } from 'vitest';

import {
  planPreloader,
  visiblePart,
  type PreloaderBlocks,
  type PreloaderInput,
  type PreloaderPlan,
  type PreloaderWindow,
  type Rect,
  type Viewport,
} from './preloader.js';

// Lot 156 : en disposition mobile, `blocks` relève les quatre blocs de l'interface (barre de titre
// `.mobile-header`, section ouverte `.app-shell__main`, barre d'actions `.action-bar`, navigation
// `.bottom-nav`). Chaque cube avec une cible porte un `layer` (`front` pour le vert, `bar` pour le
// titre et la navigation, `back` pour la section ouverte) ; un cube sans cible n'a pas de clé `layer`.
// Le rang (tons, places, sauts, échelle) ne change pas, et au bureau `blocks` est ignoré.

const HIDDEN: Rect = { x: 0, y: 0, width: 0, height: 0 };

/**
 * Les cinq fenêtres de l'accueil dans l'ordre du DOM (l'IA est l'index 3, orange) ; seule la fenêtre
 * `opened` est visible, avec le rectangle de la section.
 */
function windows(opened: number, openedRect: Rect): PreloaderWindow[] {
  return [0, 1, 2, 3, 4].map((index) => ({
    rect: index === opened ? openedRect : HIDDEN,
    ai: index === 3,
  }));
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/** Disposition mobile : les quatre blocs se suivent de haut en bas, de bord à bord. */
interface MobileCase {
  readonly viewport: Viewport;
  readonly nav: readonly Rect[];
  readonly blocks: Required<PreloaderBlocks>;
}

const CASES: readonly MobileCase[] = [
  {
    // Repères relevés à 390 × 844 : titre 0–52,5 ; section 52,5–714 ; actions 714–780 ; navigation 780–844.
    viewport: { width: 390, height: 844 },
    nav: [
      { x: 0, y: 714, width: 390, height: 66 },
      { x: 0, y: 780, width: 390, height: 64 },
    ],
    blocks: {
      header: { x: 0, y: 0, width: 390, height: 52.5 },
      section: { x: 0, y: 52.5, width: 390, height: 661.5 },
      actions: { x: 0, y: 714, width: 390, height: 66 },
      tabs: { x: 0, y: 780, width: 390, height: 64 },
    },
  },
  {
    viewport: { width: 412, height: 839 },
    nav: [
      { x: 0, y: 709, width: 412, height: 66 },
      { x: 0, y: 775, width: 412, height: 64 },
    ],
    blocks: {
      header: { x: 0, y: 0, width: 412, height: 60 },
      section: { x: 0, y: 60, width: 412, height: 649 },
      actions: { x: 0, y: 709, width: 412, height: 66 },
      tabs: { x: 0, y: 775, width: 412, height: 64 },
    },
  },
  {
    viewport: { width: 834, height: 1112 },
    nav: [
      { x: 0, y: 1000, width: 834, height: 56 },
      { x: 0, y: 1056, width: 834, height: 56 },
    ],
    blocks: {
      header: { x: 0, y: 0, width: 834, height: 64 },
      section: { x: 0, y: 64, width: 834, height: 936 },
      actions: { x: 0, y: 1000, width: 834, height: 56 },
      tabs: { x: 0, y: 1056, width: 834, height: 56 },
    },
  },
];

function inputOf(testCase: MobileCase, opened: number, blocks?: PreloaderBlocks): PreloaderInput {
  const input: PreloaderInput = {
    viewport: testCase.viewport,
    square: 60,
    nav: testCase.nav,
    windows: windows(opened, testCase.blocks.section),
  };
  // La clé `blocks` n'est posée que si elle est donnée (`exactOptionalPropertyTypes`).
  return blocks === undefined ? input : { ...input, blocks };
}

describe('planPreloader avec blocks : profil ouvert, cinq fenêtres dont une IA', () => {
  for (const testCase of CASES) {
    const label = `${testCase.viewport.width} × ${testCase.viewport.height}`;

    it(`tons, cibles et layers des six cubes (${label})`, () => {
      const { viewport, blocks } = testCase;
      const plan = planPreloader(inputOf(testCase, 0, blocks));

      expect(plan.layout).toBe('mobile');
      expect(plan.squares.map((square) => square.tone)).toEqual([
        'window',
        'window',
        'nav',
        'window',
        'ai',
        'window',
      ]);
      // De gauche à droite : titre, rien, actions (vert), section ouverte, rien (orange), navigation.
      expect(plan.squares.map((square) => square.target)).toEqual([
        visiblePart(blocks.header, viewport),
        null,
        visiblePart(blocks.actions, viewport),
        visiblePart(blocks.section, viewport),
        null,
        visiblePart(blocks.tabs, viewport),
      ]);
      expect(plan.squares.map((square) => ('layer' in square ? square.layer : null))).toEqual([
        'bar',
        null,
        'front',
        'back',
        null,
        'bar',
      ]);
      // Le champ `layer` est absent (pas `undefined`) sur les cubes sans cible.
      for (const square of plan.squares) {
        if (square.target === null) expect(Object.hasOwn(square, 'layer')).toBe(false);
      }
    });
  }
});

describe('planPreloader avec blocks : chaque section ouverte tour à tour', () => {
  const testCase = CASES[0]!;

  for (let opened = 0; opened < 5; opened++) {
    it(`section ${opened} ouverte : cube à droite du vert, titre au violet le plus à gauche, navigation au plus à droite, jamais à l'orange`, () => {
      const { viewport, blocks } = testCase;
      const plan = planPreloader(inputOf(testCase, opened, blocks));
      const squares = plan.squares;

      expect(squares).toHaveLength(6);
      const green = squares.findIndex((square) => square.tone === 'nav');
      expect(green).toBe(2);

      // Règle 1 : la section ouverte garde le cube juste à droite du vert, même l'IA (orange).
      const section = squares[green + 1]!;
      expect(section.tone).toBe(opened === 3 ? 'ai' : 'window');
      expect(section.target).toEqual(visiblePart(blocks.section, viewport));
      expect(section.layer).toBe('back');

      // Règle 2 : parmi les autres cubes violets, le plus à gauche vise le titre, le plus à droite
      // la navigation.
      const violets = squares
        .map((square, index) => ({ square, index }))
        .filter(
          ({ square, index }) => index !== green && index !== green + 1 && square.tone === 'window',
        );
      const left = violets[0]!;
      const right = violets.at(-1)!;
      expect(squares[left.index]!.target).toEqual(visiblePart(blocks.header, viewport));
      expect(squares[left.index]!.layer).toBe('bar');
      expect(squares[right.index]!.target).toEqual(visiblePart(blocks.tabs, viewport));
      expect(squares[right.index]!.layer).toBe('bar');

      // Règle 3 : le reste n'a pas de cible — jamais l'orange hors section ouverte.
      for (const { square, index } of squares.map((square, index) => ({ square, index }))) {
        if (index === green || index === green + 1) continue;
        if (index === left.index || index === right.index) continue;
        expect(square.target, `cube ${index}`).toBeNull();
        expect(Object.hasOwn(square, 'layer'), `cube ${index}`).toBe(false);
      }
    });
  }
});

describe('planPreloader avec blocks : peu de fenêtres restantes', () => {
  const testCase = CASES[0]!;

  it('un seul violet restant : il vise le titre, la navigation n’a pas de cube', () => {
    const { blocks } = testCase;
    const plan = planPreloader({
      viewport: testCase.viewport,
      square: 60,
      nav: testCase.nav,
      windows: [
        { rect: blocks.section, ai: false },
        { rect: HIDDEN, ai: false },
        { rect: HIDDEN, ai: true },
      ],
      blocks,
    });

    // Rang : violet, vert, section ouverte, orange.
    expect(plan.squares.map((square) => square.tone)).toEqual(['window', 'nav', 'window', 'ai']);
    expect(plan.squares[0]!.target).toEqual(blocks.header);
    expect(plan.squares[0]!.layer).toBe('bar');
    expect(plan.squares[1]!.target).toEqual(blocks.actions);
    expect(plan.squares[1]!.layer).toBe('front');
    expect(plan.squares[2]!.target).toEqual(blocks.section);
    expect(plan.squares[2]!.layer).toBe('back');
    expect(plan.squares[3]!.target).toBeNull();
    expect(
      plan.squares.some((square) => square.target !== null && sameRect(square.target, blocks.tabs)),
    ).toBe(false);
  });

  it('aucun violet restant : ni le titre ni la navigation n’ont de cube', () => {
    const { blocks } = testCase;
    const plan = planPreloader({
      viewport: testCase.viewport,
      square: 60,
      nav: testCase.nav,
      windows: [
        { rect: blocks.section, ai: false },
        { rect: HIDDEN, ai: true },
      ],
      blocks,
    });

    // Rang : orange, vert, section ouverte.
    expect(plan.squares.map((square) => square.tone)).toEqual(['ai', 'nav', 'window']);
    expect(plan.squares[0]!.target).toBeNull();
    expect(plan.squares[1]!.target).toEqual(blocks.actions);
    expect(plan.squares[1]!.layer).toBe('front');
    expect(plan.squares[2]!.target).toEqual(blocks.section);
    expect(plan.squares[2]!.layer).toBe('back');
    for (const block of [blocks.header, blocks.tabs]) {
      expect(
        plan.squares.some((square) => square.target !== null && sameRect(square.target, block)),
      ).toBe(false);
    }
  });
});

describe('planPreloader avec blocks : bloc absent ou masqué (règles 4 et 5)', () => {
  const testCase = CASES[0]!;
  const keys = ['header', 'actions', 'tabs', 'section'] as const;

  for (const key of keys) {
    for (const hidden of [false, true]) {
      it(`${key} ${hidden ? 'masqué (rectangle nul)' : 'absent'} : son cube perd sa cible, qui n’est pas réattribuée, jamais deux cubes sur la même cible`, () => {
        const full = testCase.blocks;
        // Reconstruit l'objet sans écrire dans ses champs `readonly` : clé retirée (bloc absent)
        // ou remplacée par un rectangle nul (bloc masqué).
        const blocks: PreloaderBlocks = Object.fromEntries(
          Object.entries(full)
            .filter(([name]) => hidden || name !== key)
            .map(([name, rect]): [string, Rect] => [name, name === key ? HIDDEN : rect]),
        );
        // `.action-bar` absent ou masqué : la navigation visible se réduit aux onglets.
        const nav = key === 'actions' ? (hidden ? [HIDDEN, full.tabs] : [full.tabs]) : testCase.nav;
        const plan = planPreloader({
          viewport: testCase.viewport,
          square: 60,
          nav,
          windows: windows(0, full.section),
          blocks,
        });
        const squares = plan.squares;

        expect(squares.map((square) => square.tone)).toEqual([
          'window',
          'window',
          'nav',
          'window',
          'ai',
          'window',
        ]);
        const visible = (rect: Rect | undefined): Rect | null =>
          rect === undefined ? null : visiblePart(rect, testCase.viewport);
        // Règle 5 : sans `.action-bar`, le vert vise la navigation (ici : les onglets seuls).
        const actionsTarget = key === 'actions' ? visible(full.tabs) : visible(full.actions);
        // Règle 5 : le violet de droite n'a alors pas de cible (jamais deux cubes sur nav).
        const tabsTarget = key === 'tabs' || key === 'actions' ? null : visible(full.tabs);
        expect(squares.map((square) => square.target)).toEqual([
          key === 'header' ? null : visible(full.header),
          null,
          actionsTarget,
          key === 'section' ? null : visible(full.section),
          null,
          tabsTarget,
        ]);
        for (const square of squares) {
          if (square.target === null) expect(Object.hasOwn(square, 'layer')).toBe(false);
        }
        // Jamais deux cubes sur la même cible.
        const targets = squares.map((square) => square.target).filter((target) => target !== null);
        expect(new Set(targets.map((target) => JSON.stringify(target))).size).toBe(targets.length);
      });
    }
  }
});

describe('planPreloader avec blocks : partie visible des blocs', () => {
  const testCase = CASES[0]!;

  it('section plus haute que l’écran ou bloc qui déborde : seule la partie visible est la cible', () => {
    const blocks: Required<PreloaderBlocks> = {
      ...testCase.blocks,
      header: { x: -10, y: -5, width: 420, height: 70 },
      section: { x: -20, y: 52.5, width: 430, height: 2000 },
    };
    const plan = planPreloader(inputOf(testCase, 0, blocks));

    expect(plan.squares[0]!.target).toEqual({ x: 0, y: 0, width: 390, height: 65 });
    expect(plan.squares[3]!.target).toEqual({ x: 0, y: 52.5, width: 390, height: 791.5 });
  });

  it('bloc entièrement hors écran : pas de cible pour son cube (règle 4)', () => {
    const blocks: Required<PreloaderBlocks> = {
      ...testCase.blocks,
      header: { x: 0, y: -100, width: 390, height: 50 },
    };
    const plan = planPreloader(inputOf(testCase, 0, blocks));

    expect(plan.squares[0]!.target).toBeNull();
    expect(Object.hasOwn(plan.squares[0]!, 'layer')).toBe(false);
  });
});

describe('planPreloader avec blocks : le rang ne change pas', () => {
  for (const testCase of CASES) {
    it(`places, sauts et échelle identiques avec et sans blocks (${testCase.viewport.width} × ${testCase.viewport.height})`, () => {
      const base = inputOf(testCase, 0);
      const withBlocks = planPreloader({ ...base, blocks: testCase.blocks });
      const without = planPreloader(base);

      expect(withBlocks.layout).toBe(without.layout);
      expect(withBlocks.scale).toBe(without.scale);
      const shapeOf = (plan: PreloaderPlan): unknown[] =>
        plan.squares.map(({ tone, offset, jump }) => ({ tone, offset, jump }));
      expect(shapeOf(withBlocks)).toEqual(shapeOf(without));
    });
  }
});

describe('planPreloader avec blocks : bureau, blocks ignoré', () => {
  const HD: Viewport = { width: 1920, height: 1080 };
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

  it('le plan avec blocks est strictement égal au plan sans blocks, sans aucune clé layer', () => {
    const plan = planPreloader({ ...DESKTOP_INPUT, blocks: CASES[0]!.blocks });

    expect(plan).toStrictEqual(planPreloader(DESKTOP_INPUT));
    for (const square of plan.squares) expect(Object.hasOwn(square, 'layer')).toBe(false);
  });
});

describe('planPreloader avec blocks : aucune fenêtre visible, donc pas de section ouverte', () => {
  const testCase = CASES[0]!;

  it('aucun cube ne vise la section ni ne porte back ; le vert vise les actions, le violet le plus à gauche le titre, le plus à droite la navigation', () => {
    const { viewport, blocks } = testCase;
    const plan = planPreloader({
      viewport,
      square: 60,
      nav: testCase.nav,
      windows: [0, 1, 2, 3, 4].map((index) => ({ rect: HIDDEN, ai: index === 3 })),
      blocks,
    });

    expect(plan.layout).toBe('mobile');
    expect(plan.squares.map((square) => square.tone)).toEqual([
      'window',
      'window',
      'nav',
      'window',
      'ai',
      'window',
    ]);
    // De gauche à droite : titre, rien, actions (vert), rien, rien (orange), navigation.
    expect(plan.squares.map((square) => square.target)).toEqual([
      visiblePart(blocks.header, viewport),
      null,
      visiblePart(blocks.actions, viewport),
      null,
      null,
      visiblePart(blocks.tabs, viewport),
    ]);
    expect(plan.squares.map((square) => ('layer' in square ? square.layer : null))).toEqual([
      'bar',
      null,
      'front',
      null,
      null,
      'bar',
    ]);
    for (const square of plan.squares) {
      // Pas de section ouverte : aucun cube ne vise `blocks.section` ni ne porte `back`.
      if (square.target !== null) expect(sameRect(square.target, blocks.section)).toBe(false);
      expect('layer' in square && square.layer === 'back').toBe(false);
      // Le champ `layer` est absent (pas `undefined`) sur les cubes sans cible.
      if (square.target === null) expect(Object.hasOwn(square, 'layer')).toBe(false);
    }
  });
});
