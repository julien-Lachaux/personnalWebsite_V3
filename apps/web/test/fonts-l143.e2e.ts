import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// L143-05 (décision de Julien du 17 déc. 2026 : « pour les polices d'écriture, on prend la police de la
// maquette ») : police calculée relevée par `getComputedStyle` sur les planches v8 `S-mobile-390` et
// `S-fullhd-1920`, élément par élément, FR et EN. Deux écarts : le bouton « Lire mon parcours et ma
// stack » (tuile du bureau) et les étiquettes de la pile du Profil, en Space Grotesk sur la maquette.
// Le titre « stack » est le témoin : il reste en JetBrains Mono.

const LOCALES = {
  fr: { path: '/', more: 'Lire mon parcours et ma stack' },
  en: { path: '/en', more: 'Read my background and stack' },
} as const;

const SANS = /^"?Space Grotesk"?,/;
const MONO = /^"?JetBrains Mono"?,/;

/** Premier élément visible du sélecteur. */
const visible = (page: Page, selector: string): Locator =>
  page.locator(selector).filter({ visible: true }).first();

/** Ouvre le Profil : onglet de la barre du haut au bureau (il est déjà affiché sous 1024 px). */
async function openProfile(page: Page): Promise<void> {
  if (tabsMode(page)) return;
  await page.locator('.top-bar__tab[data-section="profile"]').click();
  await waitForSettledAnimations(page);
}

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const locale = LOCALES[code];

  test.describe(`polices de la maquette v8 (L143-05, ${code})`, () => {
    test('Profil : étiquettes de la pile en Space Grotesk, titre « stack » en mono', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      await openProfile(page);
      const items = page.locator('.profile-stack__item').filter({ visible: true });
      await expect(items.first()).toBeVisible();
      for (const item of await items.all()) {
        await expect(item).toHaveCSS('font-family', SANS);
      }
      await expect(visible(page, '.profile-stack__title')).toHaveCSS('font-family', MONO);
    });

    test('Profil : « Lire mon parcours et ma stack » en Space Grotesk au bureau', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      const more = page.getByRole('button', { name: locale.more, exact: true });
      if (tabsMode(page)) {
        // Le bouton n'existe que dans la tuile du bureau.
        await expect(more.filter({ visible: true })).toHaveCount(0);
        return;
      }
      await expect(more).toHaveCSS('font-family', SANS);
      await expect(more).toHaveCSS('font-size', '15px');
    });
  });
}
