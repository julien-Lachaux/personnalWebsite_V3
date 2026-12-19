import { expect, test } from '@playwright/test';

import { expectAxeClean, gotoMounted } from './support/e2e.js';

// L133-02 (D72) : le Statut n'est plus une section. Un ancien lien partagé vers son ancre
// (`#section-status`, `#titre-status`) ouvre la page d'accueil, sans 404, et mène au Profil : l'ancre
// de l'adresse devient `#section-profile` et la section Profil est affichée.

for (const path of ['/', '/en']) {
  for (const anchor of ['#section-status', '#titre-status']) {
    test(`${path}${anchor} mène au Profil, sans 404`, async ({ page }) => {
      const response = await gotoMounted(page, `${path}${anchor}`);

      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(new RegExp(`${path === '/' ? '/' : '/en'}#section-profile$`));
      await expect(page.locator('#section-profile')).toBeVisible();
      await expect(page.locator('#section-status')).toHaveCount(0);
      await expectAxeClean(page, `${path}${anchor}`);
    });
  }
}
