import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Défauts de la recette V7 (lot 106, L106-05), tests en échec attendu : page IA sous 1024 px (onglet
// IA), écarts mesurables aux planches mobile et tablette (`C-mobile-390-ia-clair`, `V-mobile-390-ia`,
// `V-tablette-834-ia`), sur des points que la SPEC v7 ne fixe pas (la planche fait alors référence) :
// - BUG-F1 : pastilles de rôle de la partie 02 (« architecte »…) : `font-size: 16px`,
//   `padding: 7px 10px` sur les planches ; le site garde les valeurs du bureau (14 px, 5 px 9 px) ;
// - BUG-F2 : titres des étapes de la partie 01 (« Cadrer »…) : `font-size: 18px`,
//   `line-height: 1.3` sur les planches ; le site affiche 17 px.
// Au bureau (≥ 1024 px), les planches `C-desktop-ia-clair` donnent 14 px et 16 px : rien à vérifier.

const LOCALES = {
  fr: { path: '/', nav: 'Sections', tab: 'IA', toc: 'Sommaire de la page IA' },
  en: { path: '/en', nav: 'Sections', tab: 'AI', toc: 'Contents of the AI page' },
} as const;

type LocaleCode = keyof typeof LOCALES;

/** Ouvre l'onglet IA et rend la partie visée par le n-ième lien du sommaire (1 à 7). */
async function openPart(page: Page, code: LocaleCode, index: number): Promise<Locator> {
  const locale = LOCALES[code];
  await gotoMounted(page, locale.path);
  await page
    .getByRole('navigation', { name: locale.nav })
    .last()
    .getByRole('button', { name: locale.tab, exact: true })
    .click();
  await waitForSettledAnimations(page);
  const link = page
    .locator('#section-ai')
    .getByRole('navigation', { name: locale.toc })
    .getByRole('link')
    .nth(index - 1);
  const href = (await link.getAttribute('href')) ?? '';
  expect(href).toMatch(/^#./);
  return page.locator(href);
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  test(`BUG-F1 (${code}) : pastilles de rôle de la partie 02 à 16 px, retrait 7 px 10 px`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    test.fail();
    const part = await openPart(page, code, 2);
    const roles = part.locator('.ai-team__role');
    expect(await roles.count()).toBeGreaterThan(0);
    for (const role of await roles.all()) {
      await expect(role).toHaveCSS('font-size', '16px');
      await expect(role).toHaveCSS('padding', '7px 10px');
    }
  });

  test(`BUG-F2 (${code}) : titres des étapes de la partie 01 à 18 px, interligne 1,3`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    test.fail();
    const part = await openPart(page, code, 1);
    const titles = part.locator('.ai-method__title');
    await expect(titles).toHaveCount(5);
    for (const title of await titles.all()) {
      await expect(title).toHaveCSS('font-size', '18px');
      await expect(title).toHaveCSS('line-height', '23.4px');
    }
  });
}
