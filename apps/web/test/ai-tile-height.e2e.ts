import { expect, test, type Page } from '@playwright/test';

import { GAP, RECOMMENDATIONS_MIN_HEIGHT } from '../app/domain/layout.js';
import { TEXT_SIZES } from '../app/domain/preferences.js';
import {
  expectAxeClean,
  gotoMounted,
  storePreferences,
  waitForSettledAnimations,
} from './support/e2e.js';

// Hauteur de la tuile IA à 3 colonnes (L113-01, recette 3 du lot 105 ; SPEC v7 § 4.3) : la tuile compte la
// hauteur réelle du bouton « Explorer », qui passe sur deux lignes avec l'espacement augmenté (WCAG 1.4.12)
// ou un grand texte. À 1920 px, à chaque taille de texte, espacement normal et augmenté, police du
// handoff et police lisible, en français et en anglais : quand Recos ne plafonne pas l'IA, le corps de la
// tuile ne défile pas ; plafonnée, la tuile laisse exactement 240 px à Recos ; le bouton est entièrement
// visible, 16 px au-dessus du bas de la tuile. Les autres projets n'ont pas la largeur demandée.

const WIDTH = 1920;
const LOCALES = {
  fr: { path: '/', explore: /Explorer ma méthode IA/ },
  en: { path: '/en', explore: /Explore my AI method/ },
} as const;
const FONTS = [false, true] as const;
/** Bordure de la tuile et marge sous le bouton (planche). */
const TILE_BORDER = 1.5;
const FOOTER_BOTTOM = 16;

async function expectAiTile(page: Page, explore: RegExp, at: string): Promise<void> {
  await waitForSettledAnimations(page);
  const tile = page.locator('[data-tile="ai"]');
  const body = tile.locator('.tile__body');
  const button = tile.getByRole('button', { name: explore });
  const tileBox = (await tile.boundingBox())!;
  const recos = (await page.locator('[data-tile="recommendations"]').boundingBox())!;

  if (recos.height > RECOMMENDATIONS_MIN_HEIGHT + 1) {
    const overflow = await body.evaluate((element) => element.scrollHeight - element.clientHeight);
    expect(overflow, `${at} : corps de l'IA non plafonnée sans défilement`).toBeLessThanOrEqual(1);
  } else {
    // Plafonnée : Recos garde son minimum, juste sous l'IA.
    expect(
      Math.abs(recos.y - (tileBox.y + tileBox.height) - GAP),
      `${at} : Recos sous l'IA`,
    ).toBeLessThanOrEqual(1);
  }

  await expect(button).toBeInViewport({ ratio: 1 });
  const buttonBox = (await button.boundingBox())!;
  const tileBottom = tileBox.y + tileBox.height - TILE_BORDER;
  expect(
    Math.abs(tileBottom - (buttonBox.y + buttonBox.height) - FOOTER_BOTTOM),
    `${at} : 16 px sous le bouton`,
  ).toBeLessThanOrEqual(1);
  expect(buttonBox.y + buttonBox.height, `${at} : bouton dans la tuile`).toBeLessThanOrEqual(
    tileBottom,
  );
}

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const { path, explore } = LOCALES[code];

  for (const textSize of TEXT_SIZES) {
    for (const textSpacing of [false, true] as const) {
      const spacing = textSpacing ? 'espacement augmenté' : 'espacement normal';
      test(`tuile IA à 3 colonnes (${code}, texte ${textSize} %, ${spacing}) : le corps non plafonné ne défile pas, bouton visible`, async ({
        page,
      }) => {
        if (page.viewportSize()!.width !== WIDTH) {
          await gotoMounted(page, path);
          await expect(page.locator('.app-shell[data-mode]')).toHaveCount(1);
          return;
        }
        for (const readableFont of FONTS) {
          await storePreferences(page, { textSize, textSpacing, readableFont });
          await gotoMounted(page, path);
          const html = page.locator('html');
          await expect(html).toHaveAttribute('data-text-size', String(textSize));
          if (textSpacing) await expect(html).toHaveAttribute('data-spacing', 'augmente');
          else await expect(html).not.toHaveAttribute('data-spacing', /.*/);
          if (readableFont) await expect(html).toHaveAttribute('data-font', 'lisible');
          else await expect(html).not.toHaveAttribute('data-font', /.*/);
          await page.evaluate(() => document.fonts.ready);
          const at = `${code}, ${textSize} %, ${spacing}, police ${readableFont ? 'lisible' : 'du handoff'}`;
          await expectAiTile(page, explore, at);
          if (readableFont) await expectAxeClean(page, at);
        }
      });
    }
  }
}
