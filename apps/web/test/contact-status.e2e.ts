import { expect, test, type Page } from '@playwright/test';

import { gotoMounted } from './support/e2e.js';

// D92 : le message de réussite d'une copie est réservé aux lecteurs d'écran ; le message d'échec, lui, se
// voit. La place de la ligne est gardée : la fiche ne bouge pas.

const PAGES = [
  { path: '/', done: '✓ Adresse copiée dans le presse-papiers', failed: /^Copie impossible/ },
  { path: '/en', done: '✓ Address copied to the clipboard', failed: /^Copy failed/ },
] as const;

async function openCard(page: Page, path: string, accepted: boolean): Promise<void> {
  await page.addInitScript((ok) => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => (ok ? Promise.resolve() : Promise.reject(new Error('refusé'))) },
    });
  }, accepted);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoMounted(page, path);
  await page.locator('[data-contact-trigger]').filter({ visible: true }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

for (const { path, done, failed } of PAGES) {
  test(`${path} : copie réussie, message annoncé mais pas affiché`, async ({ page }) => {
    await openCard(page, path, true);
    const card = page.locator('.contact');
    const height = await card.evaluate((element: HTMLElement) => element.offsetHeight);

    await page.locator('[data-contact-block="email"]').click();

    // Trouvé par son rôle : le message reste dans l'arbre d'accessibilité.
    const status = page.getByRole('dialog').getByRole('status').filter({ hasText: done });
    await expect(status).toHaveCSS('opacity', '0');
    expect(await card.evaluate((element: HTMLElement) => element.offsetHeight)).toBe(height);
  });

  test(`${path} : copie refusée, message affiché`, async ({ page }) => {
    await openCard(page, path, false);

    await page.locator('[data-contact-block="email"]').click();

    const status = page.getByRole('dialog').getByRole('status').filter({ hasText: failed });
    await expect(status).toBeVisible();
    await expect(status).toHaveCSS('opacity', '1');
  });
}
