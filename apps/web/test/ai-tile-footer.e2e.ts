import { expect, test, type Page } from '@playwright/test';

import { BREAKPOINTS } from '../app/domain/layout.js';
import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Pied de la tuile IA en mosaïque (L105-03, SPEC v7 § 4.3 et § 6.1 ; planches `C-portable-mosaique` et
// `C-desktop-mosaique` : pied `padding: 10px 20px 16px` hors du corps, bouton `width: 100%`,
// `height: 46px`). À toutes les largeurs de mosaïque (dès 1024 px, 2 colonnes comme 3), en français et
// en anglais, dans la vue d'ensemble : le bouton « Explorer » fait 46 px de haut, son texte tient sur
// une ligne, il occupe toute la largeur de la tuile (20 px de marge de chaque côté), il est dans le pied,
// sous le corps qui défile, et entièrement visible sans aucun défilement.
// Au petit portable (projet de 1024 px), la plage 2 colonnes se vérifie aussi à 1100 et 1199 px.
// Sous 1024 px (onglets), la tuile n'existe pas.

const LOCALES = {
  fr: { path: '/', explore: /Explorer ma méthode IA/ },
  en: { path: '/en', explore: /Explore my AI method/ },
} as const;

/** Bordure de la tuile (1,5 px de chaque côté) et marge latérale du pied (planche). */
const TILE_BORDER = 1.5;
const FOOTER_INLINE = 20;
/** Autres largeurs de la mosaïque 2 colonnes, vérifiées depuis le projet du petit portable. */
const PORTABLE_WIDTHS = [1100, BREAKPOINTS.desktop - 1] as const;

async function expectFooter(page: Page, explore: RegExp): Promise<void> {
  await waitForSettledAnimations(page);
  const tile = page.locator('[data-tile="ai"]');
  const body = tile.locator('.tile__body');
  const button = tile.getByRole('button', { name: explore });
  const width = page.viewportSize()!.width;

  // Aucun défilement : ni la page, ni le corps de la tuile.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await body.evaluate((element) => element.scrollTop)).toBe(0);

  const tileBox = (await tile.boundingBox())!;
  const bodyBox = (await body.boundingBox())!;
  const buttonBox = (await button.boundingBox())!;

  // 46 px de haut, texte sur une seule ligne.
  expect(Math.abs(buttonBox.height - 46), `${width} px : hauteur du bouton`).toBeLessThanOrEqual(
    0.5,
  );
  const lines = await button.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.bottom))).size;
  });
  expect(lines, `${width} px : lignes du texte du bouton`).toBe(1);

  // Toute la largeur de la tuile, 20 px de marge de chaque côté.
  expect(
    Math.abs(buttonBox.x - (tileBox.x + TILE_BORDER + FOOTER_INLINE)),
    `${width} px : bord gauche du bouton`,
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(
      buttonBox.x + buttonBox.width - (tileBox.x + tileBox.width - TILE_BORDER - FOOTER_INLINE),
    ),
    `${width} px : bord droit du bouton`,
  ).toBeLessThanOrEqual(1);

  // Pied hors du corps qui défile : sous le corps, dans la tuile, visible sans défilement.
  expect(buttonBox.y, `${width} px : bouton sous le corps`).toBeGreaterThanOrEqual(
    bodyBox.y + bodyBox.height - 1,
  );
  expect(buttonBox.y + buttonBox.height, `${width} px : bouton dans la tuile`).toBeLessThanOrEqual(
    tileBox.y + tileBox.height + 0.5,
  );
  await expect(button).toBeInViewport({ ratio: 1 });

  // Pied fixe : faire défiler le corps jusqu'en bas ne déplace pas le bouton.
  await body.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  const scrolledBox = (await button.boundingBox())!;
  expect(scrolledBox.y, `${width} px : bouton fixe au défilement du corps`).toBeCloseTo(
    buttonBox.y,
    0,
  );
}

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const { path, explore } = LOCALES[code];

  test(`pied de la tuile IA (${code}) : « Explorer » de 46 px sur une ligne, fixe, pleine largeur`, async ({
    page,
  }) => {
    await gotoMounted(page, path);
    if (tabsMode(page)) {
      await expect(page.locator('[data-tile="ai"]')).toHaveCount(0);
      return;
    }
    await expectFooter(page, explore);

    if (page.viewportSize()!.width === BREAKPOINTS.portable) {
      for (const width of PORTABLE_WIDTHS) {
        await page.setViewportSize({ width, height: 768 });
        await gotoMounted(page, path);
        await expectFooter(page, explore);
      }
    }
  });
}
