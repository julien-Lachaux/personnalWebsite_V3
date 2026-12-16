import { expect, test } from '@playwright/test';

import { tabsMode } from './support/e2e.js';

// Forme du Profil sur la page générée (D49) : sous 1024 px, celle de l'onglet Profil (stack, sans le
// bouton de la mosaïque) ; au bureau, celle de la tuile (bouton, sans la stack) tant que le JavaScript
// peut s'exécuter ; sans JavaScript, le bouton ne ferait rien : la stack est affichée à sa place.

for (const path of ['/', '/en']) {
  test.describe(path, () => {
    test.describe('JavaScript désactivé', () => {
      test.use({ javaScriptEnabled: false });

      test('la stack est lisible, sans bouton inerte', async ({ page }) => {
        await page.goto(path);
        const profile = page.locator('#contenu .profile');
        await expect(profile.locator('.profile-stack')).toBeVisible();
        await expect(profile.locator('.profile-stack__item').first()).toBeVisible();
        await expect(profile.locator('.profile__more')).toBeHidden();
      });
    });

    test('application pas encore chargée : la forme de la largeur', async ({ page }) => {
      let blocked = 0;
      await page.route('**/_nuxt/**/*.js', (route) => {
        blocked += 1;
        return route.abort();
      });
      await page.goto(path);
      expect(blocked).toBeGreaterThan(0);
      await expect(page.locator('.app-shell[data-mode]')).toHaveCount(0);
      const profile = page.locator('#contenu .profile');
      await expect(profile.locator('.profile-stack')).toBeVisible({ visible: tabsMode(page) });
      await expect(profile.locator('.profile__more')).toBeVisible({ visible: !tabsMode(page) });
    });
  });
}
