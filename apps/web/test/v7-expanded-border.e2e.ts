import { expect, test, type Locator } from '@playwright/test';

import {
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// L106-07 (retour de Julien du 11 déc. 2026, sa décision) : en mosaïque, une tuile agrandie garde la
// bordure normale des tuiles, sans liseré de la couleur d'accent. Le focus visible au clavier (WCAG
// 2.4.7) ne change pas : le bouton d'agrandissement garde son contour quand il est atteint au clavier,
// et n'en montre aucun après un clic de souris (`:focus-visible`).

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** Couleurs des quatre côtés de la bordure d'une tuile. */
async function borderColors(tile: Locator): Promise<string[]> {
  return tile.evaluate((element) => {
    const style = getComputedStyle(element);
    return [
      style.borderTopColor,
      style.borderRightColor,
      style.borderBottomColor,
      style.borderLeftColor,
    ];
  });
}

for (const palette of PALETTES) {
  for (const target of TILES) {
    test(`L106-07 (${palette.name}) : ${target} agrandie à la souris garde la bordure des tuiles`, async ({
      page,
    }) => {
      if (tabsMode(page)) return;
      await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
      await gotoMounted(page, '/');
      const tile = page.locator(`[data-tile="${target}"]`);
      const before = await borderColors(tile);
      const toggle = tile.locator('.tile__toggle');
      await toggle.click();
      await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
      await waitForSettledAnimations(page);

      expect(await borderColors(tile), 'tuile agrandie').toEqual(before);
      // Même bordure que les autres tuiles visibles.
      const others = page.locator(
        '[data-tile]:not(.tile-grid__tile--expanded):not(.tile-grid__tile--out)',
      );
      for (const other of await others.all()) {
        expect(await borderColors(other), 'autres tuiles').toEqual(before);
      }
      // Clic de souris : aucun contour de focus sur le bouton.
      expect(await toggle.evaluate((element) => element.matches(':focus-visible'))).toBe(false);
    });
  }

  test(`L106-07 (${palette.name}) : au clavier, le bouton d'agrandissement garde son focus visible`, async ({
    page,
  }) => {
    if (tabsMode(page)) return;
    await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
    await gotoMounted(page, '/');
    const tile = page.locator('[data-tile="experience"]');
    const toggle = tile.locator('.tile__toggle');
    // Focus posé par le clavier : Tab depuis l'arrêt qui précède le bouton.
    await toggle.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
    await waitForSettledAnimations(page);
    await expect(toggle).toBeFocused();
    expect(await toggle.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
    const outline = await toggle.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).not.toBe('none');
  });
}
