import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectAxeClean,
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Néon du schéma IA (L109-02, décision de Julien du 11 déc. 2026) : double halo court aux couleurs de
// la section en thème sombre (contraste normal ou renforcé), aucun filtre en clair ; sur la tuile de la
// mosaïque au bureau, sur la page IA de l'onglet sous 1024 px. Le halo est fixe : sous « réduire les
// animations », les traits ne bougent plus et le halo reste. Au bureau, la section IA est ouverte par
// son onglet (D93 : le Profil est ouvert à l'arrivée).

/** Premier schéma visible de la section IA (page IA ouverte au bureau, onglet IA sous 1024 px). */
async function diagram(page: Page): Promise<Locator> {
  if (tabsMode(page)) {
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'IA', exact: true })
      .click();
  } else {
    // D93 : au chargement le Profil est ouvert ; on ouvre l'IA par son onglet de la barre du haut.
    await page.locator('.top-bar__nav').getByRole('button', { name: 'IA', exact: true }).click();
  }
  await waitForSettledAnimations(page);
  const svg = page.locator('#section-ai svg.ai-diagram').first();
  await expect(svg).toBeVisible();
  return svg;
}

const filterOf = (svg: Locator): Promise<string> =>
  svg.evaluate((element) => getComputedStyle(element).filter);

for (const palette of PALETTES) {
  test(`schéma IA, palette ${palette.name} : néon en sombre seulement`, async ({ page }) => {
    await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
    await gotoMounted(page, '/');

    const filter = await filterOf(await diagram(page));

    if (palette.theme === 'sombre') {
      // `--ia` sombre (#ffa552 : 255/255, 165/255, 82/255) à 90 % puis 45 % ; `color-mix` calculé
      // est rendu en `color(srgb …)`.
      expect(filter).toBe(
        'drop-shadow(color(srgb 1 0.647059 0.321569 / 0.9) 0px 0px 1.5px) ' +
          'drop-shadow(color(srgb 1 0.647059 0.321569 / 0.45) 0px 0px 4px)',
      );
    } else {
      expect(filter).toBe('none');
    }
    await expectAxeClean(page, palette.name);
  });
}

test('système en sombre sans thème posé : néon (repli sans attribut)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await gotoMounted(page, '/');
  const svg = await diagram(page);
  await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));

  expect(await filterOf(svg)).toContain('drop-shadow');
});

/** Noms d'animation des traits et du dernier nœud du schéma. */
const animationNames = (svg: Locator): Promise<string[]> =>
  svg.evaluate((element) =>
    [...element.querySelectorAll('.ai-diagram__flow, .ai-diagram__end')].map(
      (node) => getComputedStyle(node).animationName,
    ),
  );

test('traits animés sans réglage ni préférence système', async ({ page }) => {
  await storePreferences(page, { theme: 'sombre' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoMounted(page, '/');

  const names = await animationNames(await diagram(page));
  expect(names).toHaveLength(7);
  expect(names).not.toContain('none');
});

test('réglage « réduire les animations » : traits fixes, néon conservé', async ({ page }) => {
  await storePreferences(page, { theme: 'sombre', reduceMotion: true });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoMounted(page, '/');

  const svg = await diagram(page);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduit');
  expect(new Set(await animationNames(svg))).toEqual(new Set(['none']));
  expect(await filterOf(svg)).toContain('drop-shadow');
});

test('prefers-reduced-motion : traits fixes, néon conservé', async ({ page }) => {
  await storePreferences(page, { theme: 'sombre' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoMounted(page, '/');

  const svg = await diagram(page);
  expect(new Set(await animationNames(svg))).toEqual(new Set(['none']));
  expect(await filterOf(svg)).toContain('drop-shadow');
});
