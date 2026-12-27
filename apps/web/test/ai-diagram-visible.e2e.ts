import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Schéma IA toujours visible (L109-01, décision de Julien du 11 déc. 2026, docs/05 D63) : dans
// l'aperçu IA de la colonne latérale (104 × 56 px, entier dans la tuile, D93 : au chargement le Profil
// est ouvert), et dans la section IA ouverte ; sous 1024 px, sur la page de l'onglet IA.

const section = (page: Page): Locator => page.locator('#section-ai');

/** Boîte d'un élément, arrondie au pixel. */
async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('élément sans boîte');
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

test('schéma de l’aperçu IA en colonne latérale : 104 × 56 px, entier dans la tuile (D63, D93)', async ({
  page,
}) => {
  await gotoMounted(page, '/');
  if (tabsMode(page)) {
    // Sous 1024 px, pas de mosaïque : l'onglet IA montre la page et son schéma.
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'IA', exact: true })
      .click();
    await waitForSettledAnimations(page);
    await expect(section(page).locator('svg.ai-page__diagram')).toBeVisible();
    return;
  }
  // Sans colonne latérale (< 1244 px), l'aperçu IA est poussé hors zone.
  if ((page.viewportSize()?.width ?? 0) < 1244) return;
  // D93 : au chargement le Profil est ouvert, la tuile IA est un aperçu (D76) avec le schéma (D63) ;
  // l'aperçu est un frère du contenu de la tuile : sous `[data-tile="ai"]`, pas sous `#section-ai`.
  const diagram = page.locator('[data-tile="ai"] [data-preview] svg.ai-preview__diagram');
  await expect(diagram).toBeVisible();

  const svg = await box(diagram);
  expect({ width: svg.width, height: svg.height }).toEqual({ width: 104, height: 56 });

  // Entier dans la tuile.
  const tileBox = await box(page.locator('[data-tile="ai"]'));
  expect(svg.x).toBeGreaterThanOrEqual(tileBox.x);
  expect(svg.y).toBeGreaterThanOrEqual(tileBox.y);
  expect(svg.x + svg.width).toBeLessThanOrEqual(tileBox.x + tileBox.width);
  expect(svg.y + svg.height).toBeLessThanOrEqual(tileBox.y + tileBox.height);
});

test('schéma de la section IA ouverte, à côté du titre', async ({ page }) => {
  await gotoMounted(page, '/');
  if (tabsMode(page)) return;
  await page.locator('.top-bar__nav').getByRole('button', { name: 'IA', exact: true }).click();
  await waitForSettledAnimations(page);

  await expect(section(page).locator('svg.ai-page__diagram')).toBeVisible();
});
