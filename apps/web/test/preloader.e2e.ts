import { expect, test, type Page } from '@playwright/test';

import { analyzeWcag22AA, expectAxeClean, PALETTES, storePreferences } from './support/e2e.js';

// Préloader « carrés » (D83, lot 139) sur la page générée, à chaque taille d'écran des projets :
// - posé à chaque chargement (rechargement compris, pages annexes comprises), fermé en 4,4 s au plus,
//   sans décalage de mise en page venant de la surcouche ;
// - variante selon la disposition affichée : navigation en bas → mobile (le vert part en bas, une
//   seule fenêtre reçoit un carré), sinon bureau (le vert part en haut, chaque fenêtre reçoit le sien) ;
// - toute touche (Échap) le ferme sans déplacer le focus ;
// - absent dans un navigateur piloté (`navigator.webdriver`), que cette suite remet à faux ;
// - absent sous `prefers-reduced-motion`, avec « Réduire les animations » et sans JavaScript ;
// - axe (WCAG 2.2 AA) pendant la surcouche (horloge de la page arrêtée) et après, par thème et langue.

const CLASS = 'preloading';
/** Fermeture au plus tard (D83, recette du 17 déc. 2026) ; le script de tête ferme à 4,205 s. */
const MAX_MS = 4405;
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

  test('posé à chaque chargement, fermé en 4,4 s au plus, sans décalage de mise en page', async ({
    page,
  }) => {
    await record(page);
    for (const path of ['/', '/en', '/accessibilite']) {
      await page.goto(path);
      await waitClosed(page);
      const { added, removed, shifts } = await recorded(page);
      expect(added, path).toHaveLength(1);
      expect(removed, path).toHaveLength(1);
      expect(removed[0]!, path).toBeLessThanOrEqual(MAX_MS);
      expect(shifts, path).toBe(0);
      await expect(page.locator('.site-preloader')).toBeHidden();
    }
    await page.reload();
    await waitClosed(page);
    expect((await recorded(page)).added).toHaveLength(1);
  });

  test('variante selon la position de la navigation affichée', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('.site-preloader__square--flying'));
    // Éléments de vol, vert compris (`--nav`) : leur arrivée se lit à la fin de leur animation.
    const flight = await page.evaluate(() => {
      const flyers = [...document.querySelectorAll<HTMLElement>('.site-preloader__square--flying')];
      const green = flyers.find((square) =>
        square.classList.contains('site-preloader__square--nav'),
      )!;
      const [animation] = green.getAnimations();
      animation!.pause();
      animation!.currentTime = 3900;
      return {
        greenTop: green.getBoundingClientRect().top,
        flying: flyers.length - 1,
        others: document.querySelectorAll('.site-preloader__square--row').length,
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

    if (navCenter > height / 2) {
      expect(flight.greenTop).toBeGreaterThan(height / 2);
      expect(flight.flying).toBe(1);
      expect(flight.others).toBeGreaterThan(1);
    } else {
      expect(flight.greenTop).toBeLessThan(height / 2);
      expect(flight.flying).toBeGreaterThan(1);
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
        // réaffichée dans son état de départ, carré vert et texte du bas, animations du composant
        // annulées.
        await page.evaluate((cls) => {
          for (const animation of document.getAnimations()) {
            if ((animation.effect as KeyframeEffect | null)?.target?.closest('.site-preloader'))
              animation.cancel();
          }
          document.querySelector('.site-preloader__square--nav')?.removeAttribute('style');
          document.documentElement.classList.add(cls);
        }, CLASS);
        await expect(page.locator('.site-preloader__caption')).toBeVisible();
        expect((await analyzeWcag22AA(page)).violations).toEqual([]);
      });
    }
  }
});
