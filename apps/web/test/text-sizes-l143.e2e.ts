import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// L143 (décision de Julien du 16 déc. 2026 : « Tout doit être identique à la maquette ») : tailles de
// texte relevées par `getComputedStyle` sur les planches v8 `S-mobile-390` (référence sous 1024 px,
// coquille en onglets) et `S-fullhd-1920` (référence dès 1024 px, mosaïque). Chaque valeur est en
// pixels à la taille de texte par défaut (racine à 16 px) ; le dernier test vérifie qu'elle suit le
// réglage « taille du texte » (jetons en rem). Un élément absent des planches garde sa taille : le
// titre du Profil entre 768 et 1023 px reste à 60 px, le bouton « Lancer l'entretien » à 16 px sous
// 1024 px.

const LOCALES = {
  fr: { path: '/', a11y: 'Options d’accessibilité', reset: 'Réinitialiser' },
  en: { path: '/en', a11y: 'Accessibility options', reset: 'Reset' },
} as const;

type LocaleCode = keyof typeof LOCALES;

/** Taille attendue selon le mode : planche 390 en onglets, planche 1920 en mosaïque. */
const bySheet = (page: Page, mobile: number, desktop: number): string =>
  `${tabsMode(page) ? mobile : desktop}px`;

/** Premier élément visible du sélecteur. */
const visible = (page: Page, selector: string): Locator =>
  page.locator(selector).filter({ visible: true }).first();

/** Ouvre une section : onglet du bas sous 1024 px, onglet de la barre du haut au-delà. */
async function openSection(page: Page, section: string): Promise<void> {
  const tab = tabsMode(page)
    ? `.bottom-nav__tab[data-section="${section}"]`
    : `.top-bar__tab[data-section="${section}"]`;
  await page.locator(tab).click();
  await waitForSettledAnimations(page);
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  test.describe(`tailles de texte de la maquette v8 (L143, ${code})`, () => {
    test('Profil : titre, format recherché et lien vers le parcours', async ({ page }) => {
      await gotoMounted(page, locale.path);
      const width = page.viewportSize()!.width;
      // Titre : 36 px sur la planche 390, 40 px sur la planche 1920, 60 px (inchangé) en tablette.
      const title = width < 768 ? '36px' : width < 1024 ? '60px' : '40px';
      await expect(visible(page, '.profile-title')).toHaveCSS('font-size', title);
      await expect(visible(page, '.situation__format')).toHaveCSS(
        'font-size',
        bySheet(page, 20, 18),
      );
      await expect(visible(page, '.situation__muted')).toHaveCSS(
        'font-size',
        bySheet(page, 20, 18),
      );
      // « Lire mon parcours et ma stack » n'existe que dans la tuile du bureau.
      if (!tabsMode(page)) {
        await expect(visible(page, '.profile__more')).toHaveCSS('font-size', '15px');
      }
    });

    test('coquille : sélecteur de langue, barre d’actions et panneau d’accessibilité', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      const language = bySheet(page, 12, 13);
      await expect(visible(page, '.language-switch__current')).toHaveCSS('font-size', language);
      await expect(visible(page, '.language-switch .shell-icon-button')).toHaveCSS(
        'font-size',
        language,
      );
      if (tabsMode(page)) {
        await expect(visible(page, '.action-bar__cv .cv-menu__trigger')).toHaveCSS(
          'font-size',
          '15px',
        );
        // Témoin : « Lancer l'entretien », à côté, reste à 16 px comme sur la planche.
        await expect(visible(page, '.action-bar__contact')).toHaveCSS('font-size', '16px');
      }

      await page.getByRole('button', { name: locale.a11y, exact: true }).first().click();
      const reset = page.getByRole('button', { name: locale.reset, exact: true });
      await expect(reset).toBeVisible();
      await expect(reset).toHaveCSS('font-size', '14px');
      // Témoin : les options du panneau gardent leurs 15 px.
      await expect(visible(page, '.a11y-panel .segmented__option')).toHaveCSS('font-size', '15px');
    });

    test('IA : accroche, textes des parties et bouton de fin de page', async ({ page }) => {
      await gotoMounted(page, locale.path);
      await openSection(page, 'ai');
      await expect(page.locator('.ai-page').filter({ visible: true })).toHaveCount(1);
      const expected: readonly (readonly [string, number, number])[] = [
        ['.ai-page__intro', 18, 17],
        ['.ai-scale__label', 17, 16],
        ['.ai-scale__note', 17, 16],
        ['.ai-steps__text', 16, 15],
        ['.ai-loops__text', 16, 15],
        ['.ai-cards__text', 16, 15],
        ['.ai-crew__principles', 17, 16],
        ['.ai-page__contact', 16, 15],
      ];
      for (const [selector, mobile, desktop] of expected) {
        await expect(page.locator(`.ai-page ${selector}`).first(), selector).toHaveCSS(
          'font-size',
          bySheet(page, mobile, desktop),
        );
      }
    });

    test('Expérience : bouton « Toutes les technos » du tiroir', async ({ page }) => {
      await gotoMounted(page, locale.path);
      await openSection(page, 'experience');
      const section = page.locator('#section-experience');
      await section.getByRole('textbox').click();
      await expect(section.locator('.filter-drawer')).toHaveClass(/filter-drawer--open/);
      await expect(section.locator('.filter-drawer__actions .base-button--link')).toHaveCSS(
        'font-size',
        '15px',
      );
      // Témoin : « Fermer », du même type de bouton, reste à 14 px comme sur la planche.
      await expect(section.locator('.filter-drawer__close')).toHaveCSS('font-size', '14px');
    });
  });
}

test('Recos (en) : note et options de langue des recommandations', async ({ page }) => {
  await gotoMounted(page, LOCALES.en.path);
  await openSection(page, 'recommendations');
  await expect(visible(page, '.recos__note')).toHaveCSS('font-size', '13px');
  await expect(visible(page, '.recos__versions .segmented__option')).toHaveCSS('font-size', '14px');
});

test('les tailles corrigées suivent le réglage « taille du texte » (jetons en rem)', async ({
  page,
}) => {
  await gotoMounted(page, LOCALES.fr.path);
  await page.evaluate(() => document.documentElement.setAttribute('data-text-size', '130'));
  await expect(page.locator('html')).toHaveCSS('font-size', '20.8px');
  const scaled = (px: number): string => `${Math.round(px * 1.3 * 100) / 100}px`;
  await expect(visible(page, '.situation__format')).toHaveCSS(
    'font-size',
    scaled(tabsMode(page) ? 20 : 18),
  );
  await expect(visible(page, '.language-switch__current')).toHaveCSS(
    'font-size',
    scaled(tabsMode(page) ? 12 : 13),
  );
});
