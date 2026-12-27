import { expect, test, type Page } from '@playwright/test';

import {
  gotoMounted,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Texte agrandi à 130 % (SPEC § 10.1, WCAG 1.4.4 et 1.4.10) à chaque taille d'écran, en français et en
// anglais : la page ne déborde pas horizontalement (`scrollWidth` de la page entière), sous 1024 px à
// chaque onglet, au-delà dans la mosaïque puis dans chaque tuile agrandie. Le contenu rogné à l'intérieur
// d'un conteneur (texte tronqué) a ses tests ciblés dans defects-f8.e2e.ts.

const LOCALES = {
  fr: {
    path: '/',
    nav: 'Sections',
    tabs: ['Profil', 'XP', 'Projets', 'IA', 'Recos'],
    expand: /^Agrandir /,
    collapse: /^Réduire /,
  },
  en: {
    path: '/en',
    nav: 'Sections',
    tabs: ['Profile', 'XP', 'Projects', 'AI', 'Recs'],
    expand: /^Expand /,
    collapse: /^Collapse /,
  },
} as const;

type LocaleCode = keyof typeof LOCALES;

const SECTIONS = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** Largeur de la page en trop par rapport à la fenêtre (`scrollWidth` de la page entière). */
async function pageOverflow(page: Page): Promise<number> {
  await waitForSettledAnimations(page);
  return page.evaluate(() => {
    const root = document.documentElement;
    return Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
  });
}

async function expectNoPageOverflow(page: Page, label: string): Promise<void> {
  expect(await pageOverflow(page), `${label} : largeur de page en trop`).toBeLessThanOrEqual(0);
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  test(`${code} : texte à 130 %, la page ne déborde pas horizontalement`, async ({ page }) => {
    await storePreferences(page, { theme: 'clair', textSize: 130 });
    await gotoMounted(page, locale.path);
    await expect(page.locator('html')).toHaveAttribute('data-text-size', '130');

    if (tabsMode(page)) {
      const nav = page.getByRole('navigation', { name: locale.nav });
      for (const [index, name] of locale.tabs.entries()) {
        await nav.getByRole('button', { name, exact: true }).click();
        await expect(page.locator(`#section-${SECTIONS[index]}`)).toBeVisible();
        await expectNoPageOverflow(page, `onglet ${name}`);
      }
      return;
    }

    await expect(page.locator('.tile-grid:not(.tile-grid--instant)')).toHaveCount(1);
    // D93 : au chargement le Profil est la section ouverte.
    await expect(page.locator('[data-tile="profile"]')).toHaveClass(/tile-grid__tile--expanded/);
    await expectNoPageOverflow(page, 'Profil ouvert au chargement');
    for (const id of SECTIONS) {
      const tile = page.locator(`[data-tile="${id}"]`);
      // La section ouverte n'a plus de bouton « Réduire » ; on ouvre les autres par leur bouton.
      await expect(page.getByRole('button', { name: locale.collapse })).toHaveCount(0);
      if (id !== 'profile') {
        await tile.getByRole('button', { name: locale.expand }).click();
      }
      await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
      await expectNoPageOverflow(page, `section ${id} ouverte`);
    }
  });
}
