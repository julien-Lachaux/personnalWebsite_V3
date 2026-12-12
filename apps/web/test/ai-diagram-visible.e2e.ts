import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Schéma IA toujours visible (L109-01, décision de Julien du 11 déc. 2026, docs/05 D63) : sur la tuile
// de la mosaïque (104 × 56 px, à droite de l'étiquette, entier dans le corps de la tuile, sans
// défilement), et dans le bloc IA agrandi ; sous 1024 px, sur la page de l'onglet IA.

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

test('schéma de la tuile IA en mosaïque : 104 × 56 px, à droite de l’étiquette, entier', async ({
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
  const ai = section(page);
  const diagram = ai.locator('svg.ai-tile__diagram');
  await expect(diagram).toBeVisible();

  const svg = await box(diagram);
  expect({ width: svg.width, height: svg.height }).toEqual({ width: 104, height: 56 });
  const tags = await box(ai.locator('.ai-tile__tags'));
  expect(svg.x).toBeGreaterThanOrEqual(tags.x + tags.width);

  // Entier dans le corps de la tuile, qui ne défile pas pour autant.
  const body = page.locator('[data-tile="ai"] .tile__body');
  const inner = await box(body);
  expect(svg.x + svg.width).toBeLessThanOrEqual(inner.x + inner.width);
  expect(svg.y).toBeGreaterThanOrEqual(inner.y);
  expect(svg.y + svg.height).toBeLessThanOrEqual(inner.y + inner.height);
  const overflow = await body.evaluate((element) => ({
    x: element.scrollWidth - element.clientWidth,
  }));
  expect(overflow.x).toBe(0);
});

test('schéma du bloc IA agrandi, à côté du titre', async ({ page }) => {
  await gotoMounted(page, '/');
  if (tabsMode(page)) return;
  await section(page)
    .getByRole('button', { name: /Explorer ma méthode IA/ })
    .click();
  await waitForSettledAnimations(page);

  await expect(section(page).locator('svg.ai-page__diagram')).toBeVisible();
});
