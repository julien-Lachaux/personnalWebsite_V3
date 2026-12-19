import { expect, test } from '@playwright/test';

import { gotoMounted, storePreferences, waitForSettledAnimations } from './support/e2e.js';

// Défaut RA-3 de la revue d'accessibilité du lot 106 (WCAG 1.4.10, au-delà du critère strict, décision
// de Julien du 11 déc. 2026) : à 320 px de large (zoom de 400 % sur 1280 px) avec le texte à 115 et
// 130 %, espacement 1.4.12 ou non, l'onglet IA ne crée aucun défilement horizontal de la page. Le
// schéma décoratif de l'en-tête de la page IA débordait à droite du titre. Une fois par langue, dans le
// projet mobile (la fenêtre est réduite à 320 × 256 px ; les autres projets n'apportent rien).

const LOCALES = {
  fr: { path: '/', nav: 'Sections', tab: 'IA' },
  en: { path: '/en', nav: 'Sections', tab: 'AI' },
} as const;

type LocaleCode = keyof typeof LOCALES;

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  for (const textSize of [115, 130] as const) {
    for (const textSpacing of [false, true]) {
      test(`RA-3 (${code}) : onglet IA à 320 px, texte ${textSize} %, espacement 1.4.12 ${
        textSpacing ? 'oui' : 'non'
      }, aucun défilement horizontal`, async ({ page }, testInfo) => {
        if (testInfo.project.name !== 'mobile-390') return;
        await page.setViewportSize({ width: 320, height: 256 });
        await storePreferences(page, { theme: 'sombre', textSize, textSpacing });
        await gotoMounted(page, locale.path);
        await expect(page.locator('html')).toHaveAttribute('data-text-size', String(textSize));

        await page
          .getByRole('navigation', { name: locale.nav })
          .last()
          .getByRole('button', { name: locale.tab, exact: true })
          .click();
        await expect(page.locator('#section-ai .ai-page')).toBeVisible();
        await waitForSettledAnimations(page);

        const overflow = await page.evaluate(() => {
          const root = document.documentElement;
          return Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
        });
        expect(overflow, 'largeur de page en trop').toBeLessThanOrEqual(0);
      });
    }
  }
}
