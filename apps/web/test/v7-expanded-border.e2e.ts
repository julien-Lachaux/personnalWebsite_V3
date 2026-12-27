import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// L106-07 (retour de Julien du 11 déc. 2026, sa décision) : en mosaïque, une section ouverte garde la
// bordure normale des tuiles, sans liseré de la couleur d'accent. Le focus visible au clavier (WCAG
// 2.4.7) ne change pas : le bouton d'ouverture d'une tuile latérale garde son contour quand il est
// atteint au clavier, et n'en montre aucun après un clic de souris (`:focus-visible`). D93 : à
// l'ouverture, le bouton activé disparaît et le focus va sur le contenu de la section ouverte.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** Ouvre `target` : bouton de sa tuile latérale, ou onglet de la barre du haut si elle est déjà ouverte (D93). */
async function openSection(page: Page, target: (typeof TILES)[number]): Promise<void> {
  const tile = page.locator(`[data-tile="${target}"]`);
  const toggle = tile.locator('.tile__toggle');
  if ((await toggle.count()) > 0) await toggle.click();
  else await page.locator('.top-bar__nav button').nth(TILES.indexOf(target)).click();
  await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
}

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
    test(`L106-07 (${palette.name}) : ${target} ouverte à la souris garde la bordure des tuiles`, async ({
      page,
    }) => {
      if (tabsMode(page)) return;
      await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
      await gotoMounted(page, '/');
      const tile = page.locator(`[data-tile="${target}"]`);
      const before = await borderColors(tile);
      const toggle = tile.locator('.tile__toggle');
      await openSection(page, target);
      await waitForSettledAnimations(page);

      expect(await borderColors(tile), 'section ouverte').toEqual(before);
      // Même bordure que les autres tuiles visibles.
      const others = page.locator(
        '[data-tile]:not(.tile-grid__tile--expanded):not(.tile-grid__tile--out)',
      );
      for (const other of await others.all()) {
        expect(await borderColors(other), 'autres tuiles').toEqual(before);
      }
      // D93 : la section ouverte n'a plus de bouton (rien à réduire), même ouverte à la souris.
      await expect(toggle).toHaveCount(0);
    });
  }

  test(`L106-07 (${palette.name}) : au clavier, le bouton d'ouverture garde son focus visible ; après Entrée, focus sur le contenu (D93)`, async ({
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
    expect(await toggle.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
    const outline = await toggle.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).not.toBe('none');
    await page.keyboard.press('Enter');
    await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
    await waitForSettledAnimations(page);
    // D93 : le bouton activé a disparu (plus rien à réduire), le focus va sur le contenu de la section.
    await expect(toggle).toHaveCount(0);
    await expect(page.locator('#section-experience')).toBeFocused();
  });
}
