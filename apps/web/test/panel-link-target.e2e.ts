import { expect, test } from '@playwright/test';

// Cible du lien « Déclaration d'accessibilité » du panneau : 44 px de haut au moins à toutes les largeurs
// (constat RA-9 sous 1024 px, puis correction 6 de la review de Julien du 9 déc. 2026, planche
// `C-mobile-390-a11y` : `min-height: 44px` sans condition de largeur). Le lien du pied du panneau n'avait
// que la hauteur de sa ligne de texte au bureau. La taille de fenêtre est celle du projet Playwright, une
// par largeur des maquettes (390 à 3440 px).

const LOCALES = {
  fr: { path: '/', trigger: 'Options d’accessibilité', link: 'Déclaration d’accessibilité' },
  en: { path: '/en', trigger: 'Accessibility options', link: 'Accessibility statement' },
} as const;

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  test(`${code} : le lien de la déclaration a une cible de 44 px au moins`, async ({ page }) => {
    const locale = LOCALES[code];
    await page.goto(locale.path);
    await expect(page.locator('.app-shell[data-mode]')).toHaveCount(1);
    await page.getByRole('button', { name: locale.trigger, exact: true }).click();
    const link = page.getByRole('dialog').getByRole('link', { name: locale.link });
    await expect(link).toBeVisible();

    const box = (await link.boundingBox())!;
    expect(box.height, 'hauteur de la cible').toBeGreaterThanOrEqual(44);
  });
}
