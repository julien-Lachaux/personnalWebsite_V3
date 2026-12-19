import { expect, test, type Page } from '@playwright/test';

import {
  analyzeWcag22AA,
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Matrice axe de la page IA au défilement (lot 106, L106-02 ; SPEC v7 § 6.2, § 10.2, § 12). Sous
// 1024 px, l'onglet IA est la page IA complète (plus de 6 000 px de haut), dans un `<main>` qui défile :
// à l'arrivée, axe classe le contraste du texte hors de la partie affichée en « incomplet »
// (`elmPartiallyObscured`, 74 nœuds à 834 px, 86 à 390 px, relevé du 11 déc. 2026) sans le mesurer, et
// les vérifications existantes (matrix, shell, status-ai : aucune violation, `color-contrast` parmi les
// règles réussies) passent sans avoir mesuré ces textes. Ce parcours fait défiler la page par tranches,
// dans les quatre palettes et les deux langues ; à chaque position :
// - aucune violation WCAG 2.2 AA (analyse complète, toutes les étiquettes) ;
// - aucun texte entièrement visible (sous l'en-tête, au-dessus de la bande de défilement, de la barre
//   d'actions et des onglets) laissé en « incomplet » pour le contraste : il est mesuré.
// Les tranches se recouvrent de 120 px : tout bloc moins haut que ce recouvrement est entièrement
// visible à l'une des positions. Une analyse axe de la page IA prend 5 à 7 s : trois positions par test,
// sept tests par palette et par langue au plus (21 positions) ; le nombre de positions est vérifié, une
// page plus longue fait échouer au lieu de laisser une fin de page sans analyse.
// La mosaïque n'est pas concernée : la page IA agrandie y laisse 2 à 5 nœuds en « incomplet »
// (`bgOverlap`), tous mesurés après défilement au relevé du 11 déc. 2026 (compte rendu du lot 106).

const LOCALES = {
  fr: { path: '/', nav: 'Sections', tab: 'IA' },
  en: { path: '/en', nav: 'Sections', tab: 'AI' },
} as const;

type LocaleCode = keyof typeof LOCALES;

/** Recouvrement de deux tranches successives (px). */
const OVERLAP = 120;
/** Positions analysées par test. */
const PER_TEST = 3;
/** Tests par palette et par langue. */
const CHUNKS = 7;

/** Partie de `<main>` où le texte est entièrement visible : bornes haute et basse (px). */
async function clearWindow(page: Page): Promise<{ top: number; bottom: number }> {
  return page.evaluate(() => {
    const main = document.querySelector('main')!.getBoundingClientRect();
    let top = Math.max(main.top, 0);
    let bottom = Math.min(main.bottom, window.innerHeight);
    const header = document.querySelector('.mobile-header');
    if (header !== null) top = Math.max(top, header.getBoundingClientRect().bottom);
    for (const selector of ['.scroll-hint-band', '.action-bar', '.bottom-nav']) {
      for (const element of document.querySelectorAll(selector)) {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        if (rect.height === 0 || style.visibility === 'hidden' || style.display === 'none')
          continue;
        if (rect.top < bottom && rect.bottom > top) bottom = Math.min(bottom, rect.top);
      }
    }
    return { top, bottom };
  });
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  for (const palette of PALETTES) {
    for (let chunk = 0; chunk < CHUNKS; chunk += 1) {
      const first = chunk * PER_TEST;
      test(`page IA au défilement, ${code}, ${palette.name} : axe aux positions ${first + 1} à ${first + PER_TEST}`, async ({
        page,
      }) => {
        // Au bureau, la page IA s'ouvre dans la tuile agrandie : voir l'en-tête du fichier.
        if (!tabsMode(page)) return;

        await page.emulateMedia({ colorScheme: palette.theme === 'sombre' ? 'dark' : 'light' });
        await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
        await gotoMounted(page, locale.path);
        const html = page.locator('html');
        await expect(html).toHaveAttribute('data-theme', palette.theme);
        if (palette.highContrast) await expect(html).toHaveAttribute('data-contrast', 'renforce');

        await page
          .getByRole('navigation', { name: locale.nav })
          .last()
          .getByRole('button', { name: locale.tab, exact: true })
          .click();
        await expect(page.locator('#section-ai')).toBeVisible();
        await waitForSettledAnimations(page);

        const main = page.locator('main');
        const max = await main.evaluate((element) => element.scrollHeight - element.clientHeight);
        const initial = await clearWindow(page);
        const step = Math.floor(initial.bottom - initial.top - OVERLAP);
        expect(step, 'hauteur visible de la page IA').toBeGreaterThan(OVERLAP);
        const positions: number[] = [];
        for (let y = 0; y < max; y += step) positions.push(y);
        positions.push(max);
        expect(positions.length, 'positions à analyser').toBeLessThanOrEqual(CHUNKS * PER_TEST);

        for (const y of positions.slice(first, first + PER_TEST)) {
          await main.evaluate((element, top) => element.scrollTo({ top, behavior: 'instant' }), y);
          await waitForSettledAnimations(page);
          // La barre d'actions se masque au défilement : `<main>` grandit et son défilement maximal
          // baisse d'autant. La position atteinte est la demandée, ou ce maximum.
          await expect
            .poll(() =>
              main.evaluate(
                (element, top) =>
                  Math.abs(
                    element.scrollTop - Math.min(top, element.scrollHeight - element.clientHeight),
                  ) <= 1,
                y,
              ),
            )
            .toBe(true);
          const label = `${code}, ${palette.name}, défilement ${y} px`;

          const results = await analyzeWcag22AA(page);
          expect(results.violations, label).toEqual([]);
          expect(
            results.passes.map((rule) => rule.id),
            label,
          ).toContain('color-contrast');

          const visible = await clearWindow(page);
          const targets = (
            results.incomplete.find((rule) => rule.id === 'color-contrast')?.nodes ?? []
          ).map((node) => String(node.target[0]));
          const unmeasured = await page.evaluate(
            ({ selectors, top, bottom }) =>
              selectors.filter((selector) => {
                const rect = document.querySelector(selector)?.getBoundingClientRect();
                return (
                  rect !== undefined && rect.height > 0 && rect.top >= top && rect.bottom <= bottom
                );
              }),
            { selectors: targets, top: visible.top, bottom: visible.bottom },
          );
          expect(unmeasured, `${label} : contraste non mesuré`).toEqual([]);
        }
      });
    }
  }
}
