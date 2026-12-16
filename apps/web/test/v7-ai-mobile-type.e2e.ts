import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Défauts de la recette V7 (lot 106, L106-05, corrigés en L106-06), repris à la page IA v8 (L135-T) :
// page IA sous 1024 px (onglet IA), écarts mesurables à la planche `S-mobile-390-clair` sur des points
// que la SPEC ne fixe pas (la planche fait alors référence) :
// - BUG-F1 : pastilles des agents de la partie 04 (« développer »…) : `font-size: 14px`,
//   `padding: 4px 8px` ;
// - BUG-F2 : titres des étapes de la partie 02 (« Cadrer »…) : `font-size: 18px`,
//   `line-height: 1.3`.
// Au bureau (≥ 1024 px), rien à vérifier ici.

const LOCALES = {
  fr: { path: '/', nav: 'Sections', tab: 'IA' },
  en: { path: '/en', nav: 'Sections', tab: 'AI' },
} as const;

type LocaleCode = keyof typeof LOCALES;

/** Ouvre l'onglet IA et rend la partie de rang `index` (1 à 6), amenée à l'écran par défilement. */
async function openPart(page: Page, code: LocaleCode, index: number): Promise<Locator> {
  const locale = LOCALES[code];
  await gotoMounted(page, locale.path);
  await page
    .getByRole('navigation', { name: locale.nav })
    .last()
    .getByRole('button', { name: locale.tab, exact: true })
    .click();
  await waitForSettledAnimations(page);
  const part = page.locator('#section-ai section.ai-part').nth(index - 1);
  await part.scrollIntoViewIfNeeded();
  return part;
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  test(`BUG-F1 (${code}) : pastilles des agents de la partie 04 à 14 px, retrait 4 px 8 px`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    const part = await openPart(page, code, 4);
    const tags = part.locator('.ai-crew__tags li');
    await expect(tags).toHaveCount(3);
    for (const tag of await tags.all()) {
      await expect(tag).toHaveCSS('font-size', '14px');
      await expect(tag).toHaveCSS('padding', '4px 8px');
    }
  });

  test(`BUG-F2 (${code}) : titres des étapes de la partie 02 à 18 px, interligne 1,3`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    const part = await openPart(page, code, 2);
    const titles = part.locator('.ai-steps__title');
    await expect(titles).toHaveCount(4);
    for (const title of await titles.all()) {
      await expect(title).toHaveCSS('font-size', '18px');
      await expect(title).toHaveCSS('line-height', '23.4px');
    }
  });
}
