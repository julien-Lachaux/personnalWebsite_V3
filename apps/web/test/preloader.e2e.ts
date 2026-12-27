import { expect, test, type Page } from '@playwright/test';

import { analyzeWcag22AA, expectAxeClean, PALETTES, storePreferences } from './support/e2e.js';

// Préloader « carrés » (D83, lot 139) sur la page générée, à chaque taille d'écran des projets :
// - posé à chaque chargement (rechargement compris, pages annexes comprises), fermé au plus tard
//   à 5,485 s, sans décalage de mise en page venant de la surcouche ;
// - variante selon la disposition affichée : navigation en bas → mobile (le vert part en bas, une
//   seule fenêtre reçoit un carré), sinon bureau (le vert part en haut, chaque fenêtre reçoit le sien) ;
// - toute touche (Échap) le ferme sans déplacer le focus ;
// - absent dans un navigateur piloté (`navigator.webdriver`), que cette suite remet à faux ;
// - absent sous `prefers-reduced-motion`, avec « Réduire les animations » et sans JavaScript ;
// - axe (WCAG 2.2 AA) pendant la surcouche (horloge de la page arrêtée) et après, par thème et langue.

const CLASS = 'preloading';
/** Marge de mesure de 100 ms au-delà de la fermeture de secours (5 485 ms, carte 188) — comme avant
 * 5 000 ms pour une fermeture à 4 900 ms. */
const MAX_MS = 5585;
/** `PRELOADER_ELASTIC_TIMELINE.fadeStart` (carte 188, table « Après »), figé ici comme dans les autres parcours. */
const FADE_START = 3864;
/** Navigation affichée, comme la lit le préloader (barre du haut, barre d'actions, onglets du bas). */
const NAV = '.top-bar, .action-bar, .bottom-nav, .annex-layout__header';

interface Recorder {
  added: number[];
  removed: number[];
  shifts: number;
}

declare global {
  interface Window {
    __preloader?: Recorder;
  }
}

/** Relève, dès le début du document, la pose et le retrait de la classe et les décalages venus de la surcouche. */
async function record(page: Page): Promise<void> {
  await page.addInitScript((cls) => {
    const recorder: Recorder = { added: [], removed: [], shifts: 0 };
    window.__preloader = recorder;
    let on = false;
    // `<html>` n'existe pas encore : le document entier est observé.
    new MutationObserver(() => {
      const now = document.documentElement?.classList.contains(cls) ?? false;
      if (now !== on) (now ? recorder.added : recorder.removed).push(performance.now());
      on = now;
    }).observe(document, { attributes: true, attributeFilter: ['class'], subtree: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        sources?: { node?: Node | null }[];
      })[]) {
        for (const source of entry.sources ?? []) {
          const node = source.node;
          if (node instanceof Element && node.closest('.site-preloader') !== null)
            recorder.shifts++;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  }, CLASS);
}

async function recorded(page: Page): Promise<Recorder> {
  return page.evaluate(() => window.__preloader!);
}

async function waitClosed(page: Page): Promise<void> {
  await page.waitForFunction((cls) => !document.documentElement.classList.contains(cls), CLASS);
}

test('jamais posé dans un navigateur piloté (`navigator.webdriver`)', async ({ page }) => {
  await record(page);
  await page.goto('/');
  await page.waitForLoadState('load');
  expect((await recorded(page)).added).toEqual([]);
  await expect(page.locator('.site-preloader')).toBeHidden();
});

test.describe('préloader', () => {
  // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`) : cette suite
  // se présente comme un navigateur ordinaire pour le tester.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    });
  });

  test('posé à chaque chargement, fermé au plus tard à 5,485 s, sans décalage de mise en page', async ({
    page,
  }) => {
    await record(page);
    for (const path of ['/', '/en', '/accessibilite']) {
      await page.goto(path);
      await waitClosed(page);
      const { added, removed, shifts } = await recorded(page);
      expect(added, path).toHaveLength(1);
      expect(removed, path).toHaveLength(1);
      expect(removed[0]!, path).toBeLessThan(MAX_MS);
      expect(shifts, path).toBe(0);
      await expect(page.locator('.site-preloader')).toBeHidden();
    }
    await page.reload();
    await waitClosed(page);
    expect((await recorded(page)).added).toHaveLength(1);
  });

  test('variante selon la position de la navigation affichée', async ({ page }) => {
    // Horloge simulée (méthode de preloader-morph.e2e.ts) : l'arrivée des formes se lit à fadeStart.
    await page.addInitScript(() => {
      let time = 0;
      Object.defineProperty(document, 'timeline', {
        configurable: true,
        get: () => ({ currentTime: time }),
      });
      (window as unknown as { __setTime?: (ms: number) => void }).__setTime = (ms: number) => {
        time = ms;
      };
    });
    await page.goto('/');
    await page.waitForFunction(() =>
      document
        .querySelector('.site-preloader__shape .site-preloader__shape-fill')
        ?.getAttribute('d'),
    );
    await page.evaluate(
      (ms) => (window as unknown as { __setTime: (m: number) => void }).__setTime(ms),
      FADE_START,
    );
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const flight = await page.evaluate(() => {
      const shapes = [...document.querySelectorAll<SVGElement>('.site-preloader__shape')];
      const visible = shapes.filter((svg) => Number(svg.getAttribute('opacity') ?? '1') > 0);
      const green = visible.find((svg) => svg.classList.contains('site-preloader__shape--nav'));
      if (green === undefined) throw new Error('forme verte absente');
      const path = green.querySelector<SVGGraphicsElement>('.site-preloader__shape-fill');
      if (path === null) throw new Error('forme sans tracé de remplissage');
      const box = path.getBBox();
      return {
        greenTop: box.y - 1.5,
        targeted: visible.length,
        shapes: shapes.length,
      };
    });
    await waitClosed(page);
    const navCenter = await page.evaluate((selector) => {
      const rects = [...document.querySelectorAll(selector)]
        .map((element) => element.getBoundingClientRect())
        .filter((rect) => rect.width > 0 && rect.height > 0);
      const top = Math.min(...rects.map((rect) => rect.top));
      const bottom = Math.max(...rects.map((rect) => rect.bottom));
      return (top + bottom) / 2;
    }, NAV);
    const height = page.viewportSize()!.height;

    expect(flight.shapes).toBe(6);
    if (navCenter > height / 2) {
      expect(flight.greenTop).toBeGreaterThan(height / 2);
      expect(flight.targeted).toBe(4);
    } else {
      expect(flight.greenTop).toBeLessThan(height / 2);
      // Bureau : la barre du haut et les cinq tuiles visibles, comme le composant les compte.
      expect(flight.targeted).toBe(6);
    }
  });

  test('toute touche le ferme sans déplacer le focus', async ({ page }) => {
    await record(page);
    await page.goto('/');
    await page.waitForFunction((cls) => document.documentElement.classList.contains(cls), CLASS);
    const before = await page.evaluate(() => document.activeElement?.tagName);
    await page.keyboard.press('Escape');

    await waitClosed(page);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(before);
    await expect(page.locator('.site-preloader')).toBeHidden();
  });

  test.describe('mouvement réduit par le système', () => {
    test.use({ reducedMotion: 'reduce' });

    test('jamais posé', async ({ page }) => {
      await record(page);
      await page.goto('/');
      await page.waitForLoadState('load');
      expect((await recorded(page)).added).toEqual([]);
      await expect(page.locator('.site-preloader')).toBeHidden();
    });
  });

  test('jamais posé avec « Réduire les animations »', async ({ page }) => {
    await record(page);
    await storePreferences(page, { reduceMotion: true });
    await page.goto('/');
    await page.waitForLoadState('load');
    expect((await recorded(page)).added).toEqual([]);
  });

  test.describe('sans JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('jamais affiché', async ({ page }) => {
      await page.goto('/');
      expect(await page.evaluate(() => document.documentElement.className)).not.toContain(CLASS);
      await expect(page.locator('.site-preloader')).toBeHidden();
    });
  });

  for (const palette of PALETTES.filter((entry) => !entry.highContrast)) {
    for (const path of ['/', '/en']) {
      test(`axe avec la surcouche affichée, puis après (${palette.name}, ${path})`, async ({
        page,
      }) => {
        await storePreferences(page, { theme: palette.theme });
        await page.goto(path);
        await waitClosed(page);
        await expectAxeClean(page, `après, ${palette.name} ${path}`);

        // axe dure plus que la surcouche (et a besoin des minuteries de la page) : elle est
        // réaffichée dans son état de départ, cercle vert et texte du bas, animations du
        // composant annulées.
        await page.evaluate((cls) => {
          for (const animation of document.getAnimations()) {
            if ((animation.effect as KeyframeEffect | null)?.target?.closest('.site-preloader'))
              animation.cancel();
          }
          document.querySelector('.site-preloader__origin')?.removeAttribute('hidden');
          document.documentElement.classList.add(cls);
        }, CLASS);
        await expect(page.locator('.site-preloader__caption')).toBeVisible();
        expect((await analyzeWcag22AA(page)).violations).toEqual([]);
      });
    }
  }
});
