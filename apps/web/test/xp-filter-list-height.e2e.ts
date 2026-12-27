import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectAxeClean, gotoMounted, waitForSettledAnimations } from './support/e2e.js';

// L112-01 (décision de Julien du 11 déc. 2026) : le panneau du filtre XP prend toute la hauteur libre de
// la tuile sous le champ, au lieu de s'arrêter à `min(22.5rem, 50vh)` ; il ne défile que si son contenu
// dépasse. À 1280 × 844 (fenêtre posée par le test), XP ouverte, en français et en anglais :
// « Toutes les technos » déplié, le bas de la liste est à moins de 24 px du bas du corps de la tuile et
// la liste défile ; la seule stack principale, plus courte, ne défile pas. À l'arrivée (Profil ouvert,
// D93), XP est un aperçu de la colonne latérale : son filtre y est masqué (SPEC v7 § 13.6). À 390 px
// (onglet XP, fenêtre posée) : liste visible, dans l'écran, sans débordement horizontal.

/** Écart maximal entre le bas de la liste et le bas du corps de la tuile (critère de la carte). */
const BOTTOM_GAP = 24;

const LOCALES = {
  fr: {
    path: '/',
    allTechs: 'Toutes les technos (34)',
    hideAll: 'Masquer la liste',
    tabs: 'Sections',
    xpTab: 'XP',
  },
  en: {
    path: '/en',
    allTechs: 'All techs (34)',
    hideAll: 'Hide the list',
    tabs: 'Sections',
    xpTab: 'XP',
  },
} as const;
type LocaleCode = keyof typeof LOCALES;

interface Measure {
  /** Bas de la zone qui défile du panneau. */
  bottom: number;
  scrollHeight: number;
  clientHeight: number;
  width: number;
  scrollWidth: number;
}

async function measureList(section: Locator): Promise<Measure> {
  return section.locator('.filter-drawer__scroll').evaluate((element) => ({
    bottom: element.getBoundingClientRect().bottom,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    width: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
}

/** Ouvre le panneau par un clic dans le champ, attend la fin du glissement. */
async function openDrawer(page: Page, section: Locator): Promise<void> {
  await section.getByRole('textbox').click();
  await expect(section.locator('.filter-drawer')).toHaveClass(/filter-drawer--open/);
  await waitForSettledAnimations(page, section);
}

async function showAllTechs(page: Page, section: Locator, code: LocaleCode): Promise<void> {
  await section.getByRole('button', { name: LOCALES[code].allTechs }).click();
  // Déplié, le même bouton s'appelle « Masquer la liste ».
  await expect(section.getByRole('button', { name: LOCALES[code].hideAll })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await waitForSettledAnimations(page, section);
}

/** Toutes les technos : la liste descend jusqu'au bas du corps de la tuile et défile. */
async function expectFillsTile(section: Locator, body: Locator, at: string): Promise<void> {
  const list = await measureList(section);
  const bodyBox = (await body.boundingBox())!;
  const bodyBottom = bodyBox.y + bodyBox.height;
  expect(list.bottom, `${at} : liste dans la tuile`).toBeLessThanOrEqual(bodyBottom + 0.5);
  expect(bodyBottom - list.bottom, `${at} : bas de la liste près du bas de la tuile`).toBeLessThan(
    BOTTOM_GAP,
  );
  expect(list.scrollHeight, `${at} : la liste dépasse, donc défile`).toBeGreaterThan(
    list.clientHeight,
  );
  // Le dernier bouton (« Fermer ») s'atteint en faisant défiler la liste.
  const close = section.locator('.filter-drawer__close');
  await close.scrollIntoViewIfNeeded();
  await expect(close).toBeInViewport({ ratio: 1 });
}

/** Stack principale seule : la liste tient, elle ne défile pas. */
async function expectNoScroll(section: Locator, at: string): Promise<void> {
  const list = await measureList(section);
  expect(list.scrollHeight, `${at} : pas de défilement`).toBeLessThanOrEqual(list.clientHeight);
}

// Mouvement réduit : le glissement du panneau et de la tuile est immédiat, l'état mesuré est l'état final.
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  test.describe(`${code}, bureau 1280 × 844 (fenêtre posée)`, () => {
    test.use({ viewport: { width: 1280, height: 844 } });

    test(`L112-01 (${code}, XP ouverte) : la liste des technos prend toute la hauteur libre de la tuile XP`, async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      const tile = page.locator('[data-tile="experience"]');
      const body = tile.locator('.tile__body');
      const section = page.locator('#section-experience');
      // XP s'ouvre par son onglet de la barre du haut (D93).
      await page
        .locator('.top-bar__nav')
        .getByRole('button', { name: locale.xpTab, exact: true })
        .click();
      await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
      await waitForSettledAnimations(page);

      await openDrawer(page, section);
      await expectNoScroll(section, 'XP ouverte, stack principale');
      await showAllTechs(page, section, code);
      await expectFillsTile(section, body, 'XP ouverte, toutes les technos');
      await expectAxeClean(page, `${code}, XP ouverte, panneau ouvert`);
    });

    test(`L112-01 (${code}, arrivée : Profil ouvert, XP en aperçu) : le filtre d'XP est masqué (SPEC v7 § 13.6)`, async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      // D93 : à l'arrivée le Profil est la section ouverte, XP est un aperçu de la colonne latérale.
      await expect(page.locator('[data-tile="experience"]')).toHaveClass(/tile-grid__tile--side/);
      await expect(
        page.locator('[data-tile="experience"] .experience-section__filter'),
      ).toBeHidden();
      await expectAxeClean(page, `${code}, arrivée (Profil ouvert)`);
    });
  });

  test.describe(`${code}, mobile 390 × 844 (fenêtre posée)`, () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test(`L112-01 (${code}) : à 390 px, la liste des technos reste visible, dans l'écran et sans débordement horizontal`, async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      await page
        .getByRole('navigation', { name: locale.tabs })
        .getByRole('button', { name: locale.xpTab, exact: true })
        .click();
      const section = page.locator('#section-experience');
      await waitForSettledAnimations(page);

      await openDrawer(page, section);
      await expectNoScroll(section, 'mobile, stack principale');
      await showAllTechs(page, section, code);

      const scroll = section.locator('.filter-drawer__scroll');
      await expect(scroll).toBeVisible();
      const list = await measureList(section);
      const viewport = page.viewportSize()!;
      expect(list.bottom, 'mobile : liste dans l’écran').toBeLessThanOrEqual(viewport.height);
      expect(list.clientHeight, 'mobile : liste lisible').toBeGreaterThan(viewport.height / 2);
      expect(list.scrollWidth, 'mobile : liste sans débordement horizontal').toBeLessThanOrEqual(
        list.width,
      );
      const doc = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(doc.scrollWidth, 'mobile : page sans débordement horizontal').toBeLessThanOrEqual(
        doc.clientWidth,
      );
      await expectAxeClean(page, `${code}, mobile, panneau ouvert`);
    });
  });
}
