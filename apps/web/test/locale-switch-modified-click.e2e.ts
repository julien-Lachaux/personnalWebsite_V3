import { expect, test } from '@playwright/test';

import { expectAxeClean, gotoMounted } from './support/e2e.js';

// Ctrl+clic (Cmd sur macOS) sur le lien de langue : l'autre langue s'ouvre dans un nouvel onglet, la page
// d'origine ne change pas de langue. La page montée ensuite ici ne doit pas reprendre le focus sur le
// sélecteur. Entrée au clavier suit le lien et garde le focus sur le sélecteur (D93).

const LOCALES = [
  {
    code: 'fr',
    path: '/',
    link: 'EN',
    target: /\/en\/?$/,
    panelTrigger: 'Options d’accessibilité',
    declaration: 'Déclaration d’accessibilité',
    declarationUrl: /\/accessibilite\/?$/,
  },
  {
    code: 'en',
    path: '/en',
    link: 'FR',
    target: /\/$/,
    panelTrigger: 'Accessibility options',
    declaration: 'Accessibility statement',
    declarationUrl: /\/en\/accessibility\/?$/,
  },
] as const;

for (const locale of LOCALES) {
  test.describe(`lien de langue depuis ${locale.code}`, () => {
    test('après un Ctrl+clic, la page suivante ne prend pas le focus sur le sélecteur', async ({
      page,
      context,
    }) => {
      await gotoMounted(page, locale.path);
      const origin = page.url();
      const opened = context.waitForEvent('page');
      await page
        .locator('.language-switch a:visible', { hasText: locale.link })
        .click({ modifiers: ['ControlOrMeta'] });
      await (await opened).close();
      expect(page.url()).toBe(origin);

      await page.getByRole('button', { name: locale.panelTrigger, exact: true }).click();
      await page.getByRole('link', { name: locale.declaration, exact: true }).click();
      await expect(page).toHaveURL(locale.declarationUrl);

      // L'URL change avant le DOM : attendre la page d'arrivée, sinon l'ancien lien satisfait tout.
      const link = page.locator('.annex-layout .language-switch a:visible');
      await expect(link).toHaveText(locale.link);
      await expect(page.locator('.app-shell')).toHaveCount(0);
      await expect(link).not.toBeFocused();
      await expectAxeClean(page, `${locale.code} déclaration après Ctrl+clic`);
    });

    test('Entrée au clavier suit le lien et garde le focus sur le sélecteur', async ({ page }) => {
      await gotoMounted(page, locale.path);
      await page.locator('.language-switch a:visible', { hasText: locale.link }).focus();
      await page.keyboard.press('Enter');

      await expect(page).toHaveURL(locale.target);
      // Le texte du lien de la nouvelle page est la langue quittée : ce n'est pas l'ancien lien.
      const link = page.locator('.language-switch a:visible');
      await expect(link).toHaveText(locale.code.toUpperCase());
      await expect(link).toBeFocused();
    });
  });
}
