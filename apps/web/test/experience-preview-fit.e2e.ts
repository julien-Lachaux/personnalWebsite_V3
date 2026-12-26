import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, storePreferences, waitForSettledAnimations } from './support/e2e.js';

// Aperçu XP de la colonne latérale (D76) : le contenu tient dans la boîte `[data-preview]`. Comportement
// (Chromium, texte à 100 %, fr et en ; le CSS est dans ExperiencePreview.vue, D93) :
// - fenêtre haute de 950 px au plus : la ligne « N expériences depuis AAAA » (`.experience-preview__summary`)
//   est masquée ;
// - fenêtre haute de 850 px au plus : en plus, cartes plus serrées (marges et espacements), aucune taille
//   de texte changée ;
// - au-dessus de 950 px : rien ne change, la ligne est visible ;
// - texte à 115 ou 130 %, ou espacement augmenté : la ligne reste affichée à toutes les hauteurs, car
//   l'aperçu défile (WCAG 1.4.4, 1.4.12).

const LOCALES = { fr: '/', en: '/en' } as const;

/** Fenêtres des cas à hauteur ≤ 950 px (le constat : coupé de 5 px à 1440 × 900, 10 px à 1536 × 864, etc.). */
const LOW_HEIGHTS = [
  { width: 1440, height: 900 },
  { width: 1536, height: 864 },
  { width: 1440, height: 780 },
] as const;

/** Aperçu XP de la colonne latérale, Profil ouvert au chargement (D93). */
async function xpPreview(page: Page, path: string): Promise<Locator> {
  await gotoMounted(page, path);
  const tile = page.locator('[data-tile="experience"]');
  await expect(tile).toHaveClass(/tile-grid__tile--side/);
  const preview = tile.locator('[data-preview]');
  await expect(preview).toBeVisible();
  await waitForSettledAnimations(page);
  return preview;
}

/** Vrai si `element` et tout son contenu tiennent entièrement dans la boîte `box` (0,5 px de tolérance). */
async function fitsIn(box: Locator, element: Locator): Promise<boolean> {
  const frame = await box.elementHandle();
  try {
    return await element.evaluate((el, boxElement) => {
      const boxRect = boxElement.getBoundingClientRect();
      return [el, ...el.querySelectorAll('*')].every((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return true;
        return (
          rect.top >= boxRect.top - 0.5 &&
          rect.bottom <= boxRect.bottom + 0.5 &&
          rect.left >= boxRect.left - 0.5 &&
          rect.right <= boxRect.right + 0.5
        );
      });
    }, frame);
  } finally {
    await frame.dispose();
  }
}

/** Les trois cartes de l'aperçu tiennent entièrement dans la boîte. */
async function expectCardsFit(preview: Locator): Promise<void> {
  const cards = preview.locator('.experience-preview__card');
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    expect(await fitsIn(preview, card), 'carte entièrement dans la boîte [data-preview]').toBe(
      true,
    );
  }
}

for (const [code, path] of Object.entries(LOCALES)) {
  for (const size of LOW_HEIGHTS) {
    test.describe(`${code}, ${size.width} × ${size.height} (hauteur ≤ 950 px)`, () => {
      test.use({ viewport: size });

      test('aperçu XP : les trois cartes tiennent dans la boîte [data-preview], la ligne « N expériences depuis AAAA » est masquée', async ({
        page,
      }) => {
        const preview = await xpPreview(page, path);
        await expectCardsFit(preview);
        await expect(preview.locator('.experience-preview__summary')).toBeHidden();
      });
    });
  }

  test.describe(`${code}, 1920 × 1080 (hauteur > 950 px)`, () => {
    test.use({ viewport: { width: 1920, height: 1080 } });

    test('aperçu XP : cartes et ligne entièrement dans la boîte, ligne visible', async ({
      page,
    }) => {
      const preview = await xpPreview(page, path);
      await expectCardsFit(preview);
      const summary = preview.locator('.experience-preview__summary');
      await expect(summary).toBeVisible();
      expect(await fitsIn(preview, summary), 'ligne entièrement dans la boîte').toBe(true);
    });
  });

  test.describe(`${code}, 1440 × 900, texte 130 % ou espacement augmenté`, () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    for (const [label, preferences] of [
      ['texte 130 %', { textSize: 130 }],
      ['espacement augmenté', { textSpacing: true }],
    ] as const) {
      test(`aperçu XP : la ligne reste affichée et atteignable par défilement (${label})`, async ({
        page,
      }) => {
        await storePreferences(page, preferences);
        const preview = await xpPreview(page, path);
        const summary = preview.locator('.experience-preview__summary');
        await expect(summary).toBeVisible();
        // L'aperçu défile (WCAG 1.4.4 / 1.4.12) : la ligne tient dans la boîte en défilant.
        expect(
          await preview.evaluate((element) => element.scrollHeight > element.clientHeight),
          'aperçu défilant',
        ).toBe(true);
        await summary.scrollIntoViewIfNeeded();
        expect(await fitsIn(preview, summary), 'ligne atteinte par défilement, dans la boîte').toBe(
          true,
        );
      });
    }
  });

  for (const size of [...LOW_HEIGHTS, { width: 1920, height: 1080 }]) {
    test.describe(`${code}, ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size });

      test('les trois postes (années, intitulé, employeur) restent dans le DOM et visibles', async ({
        page,
      }) => {
        const preview = await xpPreview(page, path);
        const cards = preview.locator('.experience-preview__card');
        await expect(cards).toHaveCount(3);
        for (const card of await cards.all()) {
          await expect(card.locator('.experience-preview__years')).toBeVisible();
          await expect(card.locator('.experience-preview__title')).toBeVisible();
          await expect(card.locator('.experience-preview__organisation')).toBeVisible();
        }
      });
    });
  }
}
