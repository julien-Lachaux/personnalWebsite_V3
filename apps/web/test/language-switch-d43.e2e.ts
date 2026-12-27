import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted } from './support/e2e.js';

// D43 (lot F12) : le séparateur de « FR | EN » ne bouge pas au changement de langue et la langue
// courante prend la couleur d'accent ; D84, qui l'emporte sur D41 : le texte du Profil et celui de la
// section IA ont au bureau les tailles de la maquette v8.
// Mesures dans le navigateur (boîtes et styles calculés), à la taille de chaque projet : 1280 (bureau) et
// 390 (mobile) en particulier. Preuves de comportement, sans lecture du source CSS.

function switcher(page: Page): Locator {
  return page.locator('.language-switch:visible').first();
}

async function separatorBox(page: Page, path: string) {
  await gotoMounted(page, path);
  const separator = switcher(page).locator('.language-switch__separator');
  await expect(separator).toBeVisible();
  const box = await separator.boundingBox();
  expect(box).not.toBeNull();
  return box!;
}

test.describe('sélecteur de langue (D43)', () => {
  test('le séparateur garde la même position et la même largeur entre / et /en', async ({
    page,
  }) => {
    const fr = await separatorBox(page, '/');
    const en = await separatorBox(page, '/en');

    expect(en.width).toBeCloseTo(fr.width, 1);
    expect(en.x).toBeCloseTo(fr.x, 1);
    expect(en.y).toBeCloseTo(fr.y, 1);
  });

  test('la langue courante prend la couleur calculée de --accent', async ({ page }) => {
    for (const path of ['/', '/en']) {
      await gotoMounted(page, path);
      const current = switcher(page).locator('[aria-current="true"]');
      await expect(current).toBeVisible();

      const { actual, accent } = await current.evaluate((element) => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--accent)';
        element.parentElement!.append(probe);
        const resolved = getComputedStyle(probe).color;
        probe.remove();
        return { actual: getComputedStyle(element).color, accent: resolved };
      });

      expect(actual, path).toBe(accent);
      // Témoin : la couleur du texte ordinaire n'est pas l'accent.
      const text = await page.locator('body').evaluate((body) => getComputedStyle(body).color);
      expect(text).not.toBe(accent);
    }
  });
});

test.describe('tailles de texte du Profil et de l’IA (maquette v8, D84)', () => {
  test('intro du Profil à 17 px ; phrase de l’encadré et texte de la section IA à 16 px', async ({
    page,
  }) => {
    // Valeurs de la planche 1920, en vigueur dès 1024 px ; celles de la planche 390 sont vérifiées
    // ailleurs (`text-sizes-l143.e2e.ts`, `profile/text-sizes.spec.ts`).
    if (page.viewportSize()!.width < 1024) return;
    await page.goto('/');
    await expect(page.locator('.app-shell[data-mode="mosaic"]')).toHaveCount(1);

    await expect(page.locator('.profile__intro').first()).toHaveCSS('font-size', '17px');
    // La mission est la phrase de l'encadré Statut du Profil (V8-1).
    await expect(page.locator('.situation__sentence').first()).toHaveCSS('font-size', '16px');
    // Texte courant de la section IA (SPEC v8 § V8-8), hors cartes, sur la page affichée dans la
    // section ouverte (D93 : la page IA est toujours le contenu de la section IA).
    await page.locator('.top-bar__nav').getByRole('button', { name: 'IA', exact: true }).click();
    await expect(page.locator('.ai-page')).toHaveCount(1);
    for (const selector of ['.ai-scale__note', '.ai-crew__principles']) {
      const text = page.locator(`.ai-page ${selector}`);
      await expect(text, selector).toHaveCount(1);
      await expect(text, selector).toHaveCSS('font-size', '16px');
    }
  });
});
