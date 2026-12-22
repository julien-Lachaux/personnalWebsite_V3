import { expect, test } from '@playwright/test';

import { gotoMounted, storePreferences, tabsMode } from './support/e2e.js';

// Correction 4 de la review du 9 déc. 2026 (L97-01, planches C-mobile-390-*) : sous 1024 px, l'en-tête
// n'affiche que `>_ <fichier de la section>` ; le préfixe `julien-lachaux/` n'occupe aucune place à
// l'écran mais reste dans le texte lu (nom complet), dans les deux thèmes et les deux langues.

// Fichier de la section Recommandations dans chaque langue (SPEC v8 § V8-2) : `recommandations.md`
// en français, `recommendations.md` en anglais.
const LOCALES = {
  fr: { path: '/', nav: 'Sections', recos: 'Recos', file: 'recommandations.md' },
  en: { path: '/en', nav: 'Sections', recos: 'Recs', file: 'recommendations.md' },
} as const;

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const locale = LOCALES[code];
  for (const theme of ['sombre', 'clair'] as const) {
    test(`${code}, thème ${theme} : l’en-tête mobile montre >_ <fichier> sans préfixe visible`, async ({
      page,
    }) => {
      await storePreferences(page, { theme });
      await gotoMounted(page, locale.path);

      if (!tabsMode(page)) {
        await expect(page.locator('.mobile-header')).toHaveCount(0);
        return;
      }
      await page
        .getByRole('navigation', { name: locale.nav })
        .getByRole('button', { name: locale.recos, exact: true })
        .click();
      const title = page.locator('.mobile-header__title');
      await expect(title).toHaveText(`>_ julien-lachaux/${locale.file}`);

      const handle = title.locator('.mobile-header__handle');
      const box = await handle.boundingBox();
      expect([box?.width, box?.height], 'préfixe sans place à l’écran').toEqual([1, 1]);
      // Le texte visible commence au fichier, juste après l'invite : rien n'est tronqué à 390 px.
      const clipped = await title.evaluate((element) => element.scrollWidth > element.clientWidth);
      expect(clipped, 'titre tronqué').toBe(false);
    });
  }
}
