import { expect, test } from '@playwright/test';

// Forme du Profil sur la page générée (D49, D93) : le contenu est toujours complet, la stack comprise,
// dès la page générée (le Profil y est la section ouverte au bureau). Jamais de bouton « Lire mon
// parcours et ma stack » (D85).

for (const path of ['/', '/en']) {
  test.describe(path, () => {
    test.describe('JavaScript désactivé', () => {
      test.use({ javaScriptEnabled: false });

      test('la stack est lisible, sans bouton inerte', async ({ page }) => {
        await page.goto(path);
        const profile = page.locator('#contenu .profile');
        await expect(profile.locator('.profile-stack')).toBeVisible();
        await expect(profile.locator('.profile-stack__item').first()).toBeVisible();
        await expect(profile.locator('button')).toHaveCount(0);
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
      // D93 : contenu complet dès la page générée, à toutes les largeurs.
      await expect(profile.locator('.profile-stack')).toBeVisible();
      await expect(profile.locator('button')).toHaveCount(0);
    });
  });
}
