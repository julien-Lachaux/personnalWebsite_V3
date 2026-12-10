import { expect, test, type Page } from '@playwright/test';

import { gotoMounted, storePreferences, tabsMode } from './support/e2e.js';

// Recette du lot 97 (L97-01, WCAG 2.4.11 « focus non masqué ») : sous 1024 px, la bande dégradée de la
// flèche « faire défiler » ne cache jamais entièrement l'élément qui a le focus. Parcours au clavier de
// toute la liste de l'onglet XP (Tab), deux thèmes, deux langues : à chaque pas, si la bande est affichée,
// l'élément focalisé commence au-dessus d'elle.

const LOCALES = {
  fr: { path: '/', nav: 'Sections', xp: 'XP', list: 'Liste des expériences' },
  en: { path: '/en', nav: 'Sections', xp: 'XP', list: 'List of experiences' },
} as const;

/** Nombre maximal de Tab dans la liste (54 éléments focalisables avec les fixtures). */
const MAX_STEPS = 200;

/** Attend que la zone qui défile ne bouge plus pendant trois images. */
async function settled(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const list = document.querySelector('.experience-section__list')!;
        let last = -1;
        let still = 0;
        const tick = (): void => {
          still = list.scrollTop === last ? still + 1 : 0;
          last = list.scrollTop;
          if (still >= 3) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const locale = LOCALES[code];
  for (const theme of ['sombre', 'clair'] as const) {
    test(`${code}, thème ${theme} : au clavier dans l’XP, la bande ne cache jamais le focus`, async ({
      page,
    }) => {
      await storePreferences(page, { theme });
      await gotoMounted(page, locale.path);

      if (!tabsMode(page)) {
        await expect(page.locator('.scroll-hint-band')).toHaveCount(0);
        return;
      }
      await page
        .getByRole('navigation', { name: locale.nav })
        .getByRole('button', { name: locale.xp, exact: true })
        .click();
      const list = page.getByRole('region', { name: locale.list });
      await expect(list).toBeVisible();
      await expect(page.locator('.scroll-hint-band')).toBeVisible();
      await list.focus();

      const hidden: string[] = [];
      let checked = 0;
      for (let step = 0; step < MAX_STEPS; step += 1) {
        await page.keyboard.press('Tab');
        await settled(page);
        const state = await page.evaluate(() => {
          const focused = document.activeElement;
          const zone = document.querySelector('.experience-section__list')!;
          if (!(focused instanceof HTMLElement) || !zone.contains(focused)) return null;
          const band = document.querySelector('.scroll-hint-band');
          const rect = focused.getBoundingClientRect();
          return {
            name: (focused.getAttribute('aria-label') ?? focused.textContent ?? '').trim(),
            top: rect.top,
            bandTop: band === null ? null : band.getBoundingClientRect().top,
          };
        });
        if (state === null) break;
        checked += 1;
        if (state.bandTop !== null && state.top >= state.bandTop) {
          hidden.push(`${state.name} (${state.top} ≥ ${state.bandTop})`);
        }
      }
      expect(checked, 'éléments focalisés dans la liste').toBeGreaterThan(10);
      expect(hidden, 'éléments focalisés entièrement sous la bande').toEqual([]);
    });
  }
}
