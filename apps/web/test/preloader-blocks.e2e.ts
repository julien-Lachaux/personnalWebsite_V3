import { expect, test, type Page } from '@playwright/test';

import { storePreferences, tabsMode } from './support/e2e.js';

// Lot 156 : en disposition mobile (onglets), quatre blocs de la page d'accueil reçoivent un cube de
// l'envol — barre de titre (.mobile-header), section ouverte (.app-shell__main), barre d'actions
// (.action-bar), navigation (.bottom-nav) — posés exactement dessus à l'arrivée ; les deux autres
// cubes disparaissent. Méthode de preloader-mobile.e2e.ts : une seule évaluation, animations
// arrêtées aux instants clés, `navigator.webdriver` à faux.

const CLASS = 'preloading';

/** Les quatre blocs relevés dans la page, de haut en bas. */
const BLOCKS = ['.mobile-header', '.app-shell__main', '.action-bar', '.bottom-nav'] as const;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Flyer {
  readonly rect: Box;
  readonly layer: string | null;
  readonly z: string;
  readonly opacity: number;
}

interface Measured {
  readonly blocks: Box[];
  readonly atStart: {
    readonly squares: number;
    readonly opacities: number[];
    readonly flyers: number;
  };
  readonly flyers: Flyer[];
  readonly rowsOpacity: number[];
}

/** Charge `path`, puis mesure en une seule évaluation : blocs, rang à 1 600 ms, envol à 3 900 ms. */
async function measure(page: Page, path: string): Promise<Measured> {
  await page.goto(path);
  await page.waitForFunction(() =>
    document.querySelector('.site-preloader__square--flying')?.getAnimations().at(0),
  );
  // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
  return page.evaluate(
    (selectors) => {
      const animations = document
        .getAnimations()
        .filter((animation) => !(animation instanceof CSSAnimation));
      const seek = (time: number): void => {
        for (const animation of animations) {
          animation.pause();
          animation.currentTime = time;
        }
      };
      const boxOf = (element: Element): Box => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const blocks = selectors.map((selector) => {
        const element = document.querySelector(selector);
        if (element === null) throw new Error(`bloc absent de la page : ${selector}`);
        return boxOf(element);
      });
      seek(1600);
      const squares = [
        ...document.querySelectorAll(
          '.site-preloader__square--row, .site-preloader__square--origin',
        ),
      ];
      const atStart = {
        squares: squares.length,
        opacities: squares.map((element) => Number(getComputedStyle(element).opacity)),
        flyers: document.querySelectorAll('.site-preloader__square--flying').length,
      };
      seek(3900);
      const flyers = [
        ...document.querySelectorAll<HTMLElement>('.site-preloader__square--flying'),
      ].map((element) => ({
        rect: boxOf(element),
        layer: [...element.classList].find((cls) => cls.includes('--layer-')) ?? null,
        z: getComputedStyle(element).zIndex,
        opacity: Number(getComputedStyle(element).opacity),
      }));
      const rowsOpacity = [
        ...document.querySelectorAll<HTMLElement>('.site-preloader__square--row'),
      ].map((element) => Number(getComputedStyle(element).opacity));
      return { blocks, atStart, flyers, rowsOpacity };
    },
    [...BLOCKS],
  );
}

/** Les quatre éléments de vol triés par y sont posés sur les quatre blocs triés par y (< 1 px). */
function expectFlyersOnBlocks(measured: Measured, label: string): void {
  const blocks = [...measured.blocks].sort((a, b) => a.y - b.y);
  const flyers = [...measured.flyers].sort((a, b) => a.rect.y - b.rect.y);
  for (const [index, flyer] of flyers.entries()) {
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(
        Math.abs(flyer.rect[key] - blocks[index]![key]),
        `${label} : ${key} du bloc ${index} (${BLOCKS[index]})`,
      ).toBeLessThan(1);
    }
  }
}

test.beforeEach(async ({ page }) => {
  // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
  });
});

for (const path of ['/', '/en']) {
  test(`${path} : quatre éléments de vol posés sur les quatre blocs, qui se suivent sans trou ni chevauchement`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    const measured = await measure(page, path);

    // D'abord que tout existe.
    expect(measured.blocks).toHaveLength(4);
    expect(measured.flyers).toHaveLength(4);
    expect(measured.atStart.squares).toBe(6);

    // Les blocs se suivent sans trou ni chevauchement.
    const blocks = [...measured.blocks].sort((a, b) => a.y - b.y);
    for (let index = 1; index < blocks.length; index++) {
      const gap = blocks[index]!.y - (blocks[index - 1]!.y + blocks[index - 1]!.height);
      expect(
        Math.abs(gap),
        `${path} : trou ou chevauchement entre ${BLOCKS[index - 1]} et ${BLOCKS[index]}`,
      ).toBeLessThan(1);
    }

    // Chaque élément de vol est posé sur son bloc, visible à l'arrivée.
    expectFlyersOnBlocks(measured, path);
    for (const flyer of measured.flyers) expect(flyer.opacity).toBe(1);

    // Six cubes au départ (1 600 ms), dont deux sans élément de vol, invisibles à 3 900 ms.
    expect(measured.atStart.opacities).toEqual([1, 1, 1, 1, 1, 1]);
    expect(measured.atStart.flyers).toBe(4);
    expect(measured.atStart.squares - measured.flyers.length).toBe(2);
    expect(measured.rowsOpacity).toHaveLength(5);
    expect(measured.rowsOpacity.every((opacity) => opacity === 0)).toBe(true);

    // Superposition réelle : le vert devant les barres, les barres devant la section.
    const zOf = (layer: string): number[] =>
      measured.flyers.filter((flyer) => flyer.layer === layer).map((flyer) => Number(flyer.z));
    const front = zOf('site-preloader__square--layer-front');
    const bars = zOf('site-preloader__square--layer-bar');
    const back = zOf('site-preloader__square--layer-back');
    expect(front, 'un cube front').toHaveLength(1);
    expect(bars, 'deux cubes bar').toHaveLength(2);
    expect(back, 'un cube back').toHaveLength(1);
    for (const bar of bars) {
      expect(front[0]!, 'front au-dessus de bar').toBeGreaterThan(bar);
      expect(bar, 'bar au-dessus de back').toBeGreaterThan(back[0]!);
    }
  });
}

test.describe('412 × 839', () => {
  test.use({ viewport: { width: 412, height: 839 } });

  for (const theme of ['sombre', 'clair'] as const) {
    test(`thème ${theme} : les quatre blocs reçoivent leur cube à l’arrivée`, async ({ page }) => {
      if (!tabsMode(page)) return;
      await storePreferences(page, { theme });
      const measured = await measure(page, '/');

      expect(measured.blocks).toHaveLength(4);
      expect(measured.flyers).toHaveLength(4);
      expectFlyersOnBlocks(measured, `412 × 839 ${theme}`);
    });
  }
});

test('Échap ferme la surcouche', async ({ page }) => {
  if (!tabsMode(page)) return;
  await page.goto('/');
  await page.waitForFunction((cls) => document.documentElement.classList.contains(cls), CLASS);

  await page.keyboard.press('Escape');

  await page.waitForFunction((cls) => !document.documentElement.classList.contains(cls), CLASS);
  await expect(page.locator('.site-preloader')).toBeHidden();
});

test.describe('mouvement réduit par le système', () => {
  test.use({ reducedMotion: 'reduce' });

  test('rien d’animé, la surcouche n’est jamais affichée', async ({ page }) => {
    if (!tabsMode(page)) return;
    await page.goto('/');
    await page.waitForLoadState('load');

    const state = await page.evaluate(
      (cls) => ({
        preloading: document.documentElement.classList.contains(cls),
        webAnimations: document
          .getAnimations()
          .filter((animation) => !(animation instanceof CSSAnimation)).length,
      }),
      CLASS,
    );
    expect(state.preloading).toBe(false);
    expect(state.webAnimations).toBe(0);
    await expect(page.locator('.site-preloader')).toBeHidden();
  });
});

for (const path of ['/', '/en']) {
  test(`${path} : surcouche aria-hidden, aucun élément focalisable`, async ({ page }) => {
    if (!tabsMode(page)) return;
    await page.goto(path);
    await page.waitForFunction(() => document.querySelector('.site-preloader__square--flying'));

    const state = await page.evaluate(() => ({
      ariaHidden: document.querySelector('.site-preloader')?.getAttribute('aria-hidden') ?? null,
      focusable: document.querySelectorAll(
        '.site-preloader a, .site-preloader button, .site-preloader input, ' +
          '.site-preloader select, .site-preloader textarea, .site-preloader [tabindex]',
      ).length,
    }));
    expect(state.ariaHidden).toBe('true');
    expect(state.focusable).toBe(0);
  });
}
