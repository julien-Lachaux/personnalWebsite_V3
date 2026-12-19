import { expect, test, type Page } from '@playwright/test';

import { BREAKPOINTS, RECOMMENDATIONS_MIN_HEIGHT } from '../app/domain/layout.js';
import { TEXT_SIZES } from '../app/domain/preferences.js';
import {
  gotoMounted,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Pied de la tuile IA aux tailles de texte (L105-05, WCAG 1.4.4 ; SPEC v7 § 4.3 et § 6.1, planches
// `C-portable-mosaique` et `C-desktop-mosaique` : pied `padding: 10px 20px 16px` hors du corps). À chaque
// taille de texte du panneau (100 %, 115 %, 130 %), en français et en anglais, à toutes les largeurs de
// mosaïque : le bouton « Explorer » peut passer sur deux lignes, mais la bande du pied suit sa hauteur
// réelle (10 px au-dessus, le bouton, 16 px dessous). Le haut du bouton est au niveau ou en dessous du
// bas du corps qui défile, le bouton est entièrement visible, et en fin de défilement du corps le dernier
// texte est entièrement visible au-dessus du bouton (sa dernière ligne : un paragraphe plus haut que le
// corps ne peut tenir en entier). À 3 colonnes, quand la colonne de droite ne plafonne
// pas l'IA (Recos au-dessus de son minimum), la tuile tient tout son contenu : le corps ne défile pas.
// Plage 2 colonnes (1024 à 1199 px), sans projet depuis le lot 148 : vérifiée à 1024, 1100 et 1199 px.

const LOCALES = {
  fr: { path: '/', explore: /Explorer ma méthode IA/ },
  en: { path: '/en', explore: /Explore my AI method/ },
} as const;

/** Bande du pied (planche) : 10 px au-dessus du bouton, 16 px dessous. */
const FOOTER_TOP = 10;
const FOOTER_BOTTOM = 16;
/** Bordure de la tuile. */
const TILE_BORDER = 1.5;
/** Largeurs de la mosaïque 2 colonnes : le seuil de la mosaïque, 1100 et la dernière avant 3 colonnes. */
const PORTABLE_WIDTHS = [BREAKPOINTS.portable, 1100, BREAKPOINTS.desktop - 1] as const;

async function expectFooter(page: Page, explore: RegExp, label: string): Promise<void> {
  await waitForSettledAnimations(page);
  const tile = page.locator('[data-tile="ai"]');
  const body = tile.locator('.tile__body');
  const button = tile.getByRole('button', { name: explore });
  const lastText = tile.locator('.ai-tile__text');
  const width = page.viewportSize()!.width;
  const at = `${label}, ${width} px`;

  const tileBox = (await tile.boundingBox())!;
  const bodyBox = (await body.boundingBox())!;
  const buttonBox = (await button.boundingBox())!;
  const tileBottom = tileBox.y + tileBox.height - TILE_BORDER;
  const bodyBottom = bodyBox.y + bodyBox.height;

  // Le bouton ne recouvre jamais le corps qui défile : son haut au niveau ou sous le bas du corps.
  expect(buttonBox.y, `${at} : haut du bouton sous le bas du corps`).toBeGreaterThanOrEqual(
    bodyBottom - 0.5,
  );
  // Bande du pied à la hauteur réelle du bouton : 10 px au-dessus, 16 px dessous.
  expect(
    Math.abs(buttonBox.y - bodyBottom - FOOTER_TOP),
    `${at} : 10 px entre le corps et le bouton`,
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(tileBottom - (buttonBox.y + buttonBox.height) - FOOTER_BOTTOM),
    `${at} : 16 px sous le bouton`,
  ).toBeLessThanOrEqual(1);
  // Bouton entièrement visible.
  await expect(button).toBeInViewport({ ratio: 1 });

  // À 3 colonnes, l'IA non plafonnée tient tout son contenu.
  if (width >= BREAKPOINTS.desktop) {
    const recos = (await page.locator('[data-tile="recommendations"]').boundingBox())!;
    if (recos.height > RECOMMENDATIONS_MIN_HEIGHT + 1) {
      const overflow = await body.evaluate(
        (element) => element.scrollHeight - element.clientHeight,
      );
      expect(overflow, `${at} : corps de l'IA non plafonnée sans défilement`).toBeLessThanOrEqual(
        1,
      );
    }
  }

  // Fin de défilement du corps : la dernière ligne du dernier texte entièrement visible, dans le corps,
  // au-dessus du bouton.
  await body.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  const line = await lastText.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rects = [...range.getClientRects()];
    const last = rects[rects.length - 1]!;
    return { top: last.top, bottom: last.bottom };
  });
  expect(line.top, `${at} : haut de la dernière ligne dans le corps`).toBeGreaterThanOrEqual(
    bodyBox.y - 0.5,
  );
  expect(line.bottom, `${at} : bas de la dernière ligne dans le corps`).toBeLessThanOrEqual(
    bodyBottom + 0.5,
  );
  const scrolledButton = (await button.boundingBox())!;
  expect(line.bottom, `${at} : dernière ligne au-dessus du bouton`).toBeLessThanOrEqual(
    scrolledButton.y + 0.5,
  );
}

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const { path, explore } = LOCALES[code];

  for (const textSize of TEXT_SIZES) {
    test(`pied de la tuile IA (${code}, texte ${textSize} %) : bande à la hauteur du bouton, rien de recouvert`, async ({
      page,
    }) => {
      await storePreferences(page, { textSize });
      await gotoMounted(page, path);
      if (tabsMode(page)) {
        await expect(page.locator('[data-tile="ai"]')).toHaveCount(0);
        return;
      }
      await expect(page.locator('html')).toHaveAttribute('data-text-size', String(textSize));
      const label = `${code}, ${textSize} %`;
      await expectFooter(page, explore, label);
    });

    // Lot 148 (PW-2) : la plage 2 colonnes se vérifiait depuis l'ancien projet portable-1024, retiré ; chaque
    // largeur est posée par le test lui-même, quel que soit le projet.
    for (const width of PORTABLE_WIDTHS) {
      test.describe(`${width} × 768`, () => {
        test.use({ viewport: { width, height: 768 } });
        test(`pied de la tuile IA (${code}, texte ${textSize} %, ${width} px) : bande à la hauteur du bouton, rien de recouvert`, async ({
          page,
        }) => {
          await storePreferences(page, { textSize });
          await gotoMounted(page, path);
          await expect(page.locator('html')).toHaveAttribute('data-text-size', String(textSize));
          await expectFooter(page, explore, `${code}, ${textSize} %`);
        });
      });
    }
  }
}
