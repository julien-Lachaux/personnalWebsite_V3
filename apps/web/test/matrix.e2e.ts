import { expect, test } from '@playwright/test';

import { expectAxeClean, gotoMounted, storePreferences, tabsMode } from './support/e2e.js';

// Matrice du lot F8 : chaque taille d'écran (un projet Playwright par taille) x thème (clair, sombre) x
// langue (fr, en), avec et sans contraste renforcé, au texte agrandi à 130 % (plus un passage à 100 %
// sur le bureau, où les parcours existants ne regardent que deux sections ouvertes et deux palettes) :
// - axe WCAG 2.2 AA sur chaque section (onglets sous 1024 px) ou sur l'arrivée (Profil ouvert) et chaque
//   section ouverte (bureau, D93), après la fin des animations.
// Les débordements à 130 % sont mesurés par overflow.e2e.ts.
// Les parcours de shell.e2e.ts et mosaic.e2e.ts couvrent déjà les onglets à 100 % dans les quatre palettes.

const LOCALES = {
  fr: {
    path: '/',
    nav: 'Sections',
    tabs: ['Profil', 'XP', 'Projets', 'IA', 'Recos'],
    expand: /^Agrandir /,
  },
  en: {
    path: '/en',
    nav: 'Sections',
    tabs: ['Profile', 'XP', 'Projects', 'AI', 'Recs'],
    expand: /^Expand /,
  },
} as const;

type LocaleCode = keyof typeof LOCALES;

const PALETTES = [
  { name: 'clair', theme: 'clair', highContrast: false },
  { name: 'sombre', theme: 'sombre', highContrast: false },
  { name: 'clair renforcé', theme: 'clair', highContrast: true },
  { name: 'sombre renforcé', theme: 'sombre', highContrast: true },
] as const;

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
const SECTIONS = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  for (const palette of PALETTES) {
    for (const textSize of [100, 130] as const) {
      // Une vérification par vue (lot 100) : avec cinq sections, l'arrivée et ses cinq sections ouvertes
      // ne tiennent plus dans le délai d'un seul test ; chaque vue garde son analyse axe.
      for (const view of [null, ...TILES]) {
        const label = view === null ? 'chaque section' : `section ${view} ouverte`;
        test(`matrice ${code}, ${palette.name}, texte ${textSize} % : axe, ${label}`, async ({
          page,
        }) => {
          // Sous 1024 px, shell.e2e.ts couvre déjà le texte à 100 % dans les quatre palettes ; les
          // onglets se parcourent tous à l'arrivée.
          if (tabsMode(page) && (textSize === 100 || view !== null)) return;

          await page.emulateMedia({ colorScheme: palette.theme === 'sombre' ? 'dark' : 'light' });
          await storePreferences(page, {
            theme: palette.theme,
            highContrast: palette.highContrast,
            textSize,
          });
          await gotoMounted(page, locale.path);
          const html = page.locator('html');
          await expect(html).toHaveAttribute('data-theme', palette.theme);
          await expect(html).toHaveAttribute('data-text-size', String(textSize));
          if (palette.highContrast) await expect(html).toHaveAttribute('data-contrast', 'renforce');

          if (tabsMode(page)) {
            const nav = page.getByRole('navigation', { name: locale.nav });
            for (const [index, name] of locale.tabs.entries()) {
              await nav.getByRole('button', { name, exact: true }).click();
              await expect(page.locator(`#section-${SECTIONS[index]}`)).toBeVisible();
              await expectAxeClean(page, `onglet ${name}`);
            }
            return;
          }

          await expect(page.locator('.tile-grid:not(.tile-grid--instant)')).toHaveCount(1);
          if (view === null) {
            // D93 : à l'arrivée, le Profil est la section ouverte.
            await expect(page.locator('[data-tile="profile"]')).toHaveClass(
              /tile-grid__tile--expanded/,
            );
            await expectAxeClean(page, 'arrivée (Profil ouvert)');
            return;
          }
          const tile = page.locator(`[data-tile="${view}"]`);
          if (view === 'profile') {
            // Déjà ouverte au chargement : on la rouvre par son onglet après une autre section.
            await page
              .locator('.top-bar__nav')
              .getByRole('button', { name: locale.tabs[1], exact: true })
              .click();
          }
          await tile.getByRole('button', { name: locale.expand }).click();
          await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
          await expectAxeClean(page, `section ${view} ouverte`);
        });
      }
    }
  }
}
