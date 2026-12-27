import { expect, test, type Page } from '@playwright/test';

import { gotoMounted } from './support/e2e.js';

// F12-BARRE : à partir de 1024 px, la barre du haut du bureau tient sur une ligne dans les deux
// langues (« Start the interview » est plus large que son équivalent français ; le menu du CV, D44, a
// le même libellé « CV PDF » dans les deux langues, sans mention de repli). Mesures dans le navigateur : hauteur de la barre, et ordonnée de chaque onglet, qui ne
// doit pas se replier sous les autres. Vérifié à 1024 et 1280 px ; les autres projets n'ont rien à
// comparer (barre mobile sous 1024 px, marges plus larges au-delà).

const WIDTHS = [1024, 1280];

async function measure(page: Page, path: string) {
  await gotoMounted(page, path);
  const bar = page.locator('.top-bar');
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  const tabs = await bar
    .locator('.top-bar__tab')
    .evaluateAll((elements) =>
      elements.map((element) => Math.round(element.getBoundingClientRect().top)),
    );
  const overflow = await bar.evaluate((element) => element.scrollWidth - element.clientWidth);
  return { height: box!.height, tabs, overflow };
}

// Lot 148 (PW-2) : les projets de 1024 et 1280 px sont retirés ; chaque largeur est posée par le test
// lui-même (quel que soit le projet), sans sortie muette.
for (const width of WIDTHS) {
  test.describe(`barre du haut du bureau (F12-BARRE), ${width} px`, () => {
    test.use({ viewport: { width, height: 844 } });
    test('même hauteur et une seule ligne en français et en anglais', async ({ page }) => {
      const fr = await measure(page, '/');
      const en = await measure(page, '/en');

      expect(en.height, `hauteur fr ${fr.height}, en ${en.height}`).toBe(fr.height);
      expect(new Set(fr.tabs).size, `onglets fr ${fr.tabs.join()}`).toBe(1);
      expect(new Set(en.tabs).size, `onglets en ${en.tabs.join()}`).toBe(1);
      expect(fr.overflow).toBeLessThanOrEqual(0);
      expect(en.overflow).toBeLessThanOrEqual(0);
    });
  });
}
