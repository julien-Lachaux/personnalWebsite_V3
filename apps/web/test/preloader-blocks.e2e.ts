import { expect, test, type Page } from '@playwright/test';

import { storePreferences, tabsMode } from './support/e2e.js';

// Lot 156 : en disposition mobile (onglets), quatre blocs de la page d'accueil reçoivent une forme de
// l'envol — barre de titre (.mobile-header), section ouverte (.app-shell__main), barre d'actions
// (.action-bar), navigation (.bottom-nav) — posée exactement dessus à l'arrivée ; les deux autres
// formes disparaissent. Méthode de preloader-morph.e2e.ts : horloge simulée, une seule évaluation,
// boîte du remplissage élargie de 1,5 px.

const CLASS = 'preloading';
/** Vol du 2e saut, 1 600 ms. */
const SPLIT = 1600;
/** `PRELOADER_ELASTIC_TIMELINE.fadeStart` (carte 188, table « Après »), figé ici comme dans les autres parcours. */
const FADE_START = 3864;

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
    readonly shapes: number;
    readonly opacities: number[];
  };
  readonly flyers: Flyer[];
  readonly hidden: number;
}

declare global {
  interface Window {
    __setTime?: (ms: number) => void;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    // Horloge simulée : `currentTime` réglable, 0 au chargement (origine de la chorégraphie = 0).
    let time = 0;
    Object.defineProperty(document, 'timeline', {
      configurable: true,
      get: () => ({ currentTime: time }),
    });
    window.__setTime = (ms: number) => {
      time = ms;
    };
  });
});

/** Charge `path`, puis mesure en une seule évaluation : blocs, rang à 1 600 ms, formes à fadeStart. */
async function measure(page: Page, path: string): Promise<Measured> {
  await page.goto(path);
  await page.waitForFunction(() =>
    document.querySelector('.site-preloader__shape .site-preloader__shape-fill')?.getAttribute('d'),
  );
  // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
  return page.evaluate(
    async ([selectors, split, fadeStart]) => {
      const seek = async (t: number): Promise<void> => {
        window.__setTime!(t);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      };
      const boxOf = (element: Element): Box => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      /** Boîte du remplissage d'une forme, élargie de 1,5 px : couvre la cible à l'arrivée. */
      const traceBox = (svg: Element): Box => {
        const path = svg.querySelector<SVGGraphicsElement>('.site-preloader__shape-fill');
        if (path === null) throw new Error('forme sans tracé de remplissage');
        const box = path.getBBox();
        return { x: box.x - 1.5, y: box.y - 1.5, width: box.width + 3, height: box.height + 3 };
      };
      const opacityOf = (svg: Element): number => Number(svg.getAttribute('opacity') ?? '1');
      const blocks = selectors.map((selector) => {
        const element = document.querySelector(selector);
        if (element === null) throw new Error(`bloc absent de la page : ${selector}`);
        return boxOf(element);
      });
      await seek(split);
      const shapes = [...document.querySelectorAll('.site-preloader__shape')];
      const atStart = {
        shapes: shapes.length,
        opacities: shapes.map(opacityOf),
      };
      await seek(fadeStart);
      const flyers = shapes
        .filter((svg) => opacityOf(svg) > 0)
        .map((svg) => ({
          rect: traceBox(svg),
          layer: [...svg.classList].find((cls) => cls.includes('--layer-')) ?? null,
          z: getComputedStyle(svg).zIndex,
          opacity: opacityOf(svg),
        }));
      const hidden = shapes.filter((svg) => opacityOf(svg) === 0).length;
      return { blocks, atStart, flyers, hidden };
    },
    [[...BLOCKS], SPLIT, FADE_START] as [string[], number, number],
  );
}

/** Les quatre formes avec cible triées par y sont posées sur les quatre blocs triés par y (< 1 px). */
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

for (const path of ['/', '/en']) {
  test(`${path} : quatre formes posées sur les quatre blocs, qui se suivent sans trou ni chevauchement`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    const measured = await measure(page, path);

    // D'abord que tout existe.
    expect(measured.blocks).toHaveLength(4);
    expect(measured.flyers).toHaveLength(4);
    expect(measured.atStart.shapes).toBe(6);

    // Les blocs se suivent sans trou ni chevauchement.
    const blocks = [...measured.blocks].sort((a, b) => a.y - b.y);
    for (let index = 1; index < blocks.length; index++) {
      const gap = blocks[index]!.y - (blocks[index - 1]!.y + blocks[index - 1]!.height);
      expect(
        Math.abs(gap),
        `${path} : trou ou chevauchement entre ${BLOCKS[index - 1]} et ${BLOCKS[index]}`,
      ).toBeLessThan(1);
    }

    // Chaque forme avec cible est posée sur son bloc, visible à l'arrivée.
    expectFlyersOnBlocks(measured, path);
    for (const flyer of measured.flyers) expect(flyer.opacity).toBe(1);

    // Six formes au départ (1 600 ms), toutes visibles, dont deux sans cible, invisibles à fadeStart.
    expect(measured.atStart.opacities).toEqual([1, 1, 1, 1, 1, 1]);
    expect(measured.atStart.shapes - measured.flyers.length).toBe(2);
    expect(measured.hidden).toBe(2);

    // Superposition réelle : le vert devant les barres, les barres devant la section.
    const zOf = (layer: string): number[] =>
      measured.flyers.filter((flyer) => flyer.layer === layer).map((flyer) => Number(flyer.z));
    const front = zOf('site-preloader__shape--layer-front');
    const bars = zOf('site-preloader__shape--layer-bar');
    const back = zOf('site-preloader__shape--layer-back');
    expect(front, 'une forme front').toHaveLength(1);
    expect(bars, 'deux formes bar').toHaveLength(2);
    expect(back, 'une forme back').toHaveLength(1);
    for (const bar of bars) {
      expect(front[0]!, 'front au-dessus de bar').toBeGreaterThan(bar);
      expect(bar, 'bar au-dessus de back').toBeGreaterThan(back[0]!);
    }
  });
}

test.describe('412 × 839', () => {
  test.use({ viewport: { width: 412, height: 839 } });

  for (const theme of ['sombre', 'clair'] as const) {
    test(`thème ${theme} : les quatre blocs reçoivent leur forme à l’arrivée`, async ({ page }) => {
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
    await page.waitForFunction(() => document.querySelector('.site-preloader__shape'));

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
