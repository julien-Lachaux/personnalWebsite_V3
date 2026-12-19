import { expect, test } from '@playwright/test';

import { gotoMounted, storePreferences, tabsMode } from './support/e2e.js';

// Correction 3 de la review du 9 déc. 2026 (L97-01, planche C-mobile-390-recos) : sous 1024 px, la flèche
// « faire défiler » est posée dans une bande en dégradé vers le fond de la page ; la bande ne capte pas
// le pointeur et disparaît en fin de défilement, où aucun texte ne reste caché. Deux thèmes, deux langues.

const LOCALES = {
  fr: { path: '/', nav: 'Sections', recos: 'Recos', hint: 'Faire défiler vers le bas' },
  en: { path: '/en', nav: 'Sections', recos: 'Recs', hint: 'Scroll down' },
} as const;

for (const code of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) {
  const locale = LOCALES[code];
  for (const theme of ['sombre', 'clair'] as const) {
    test(`${code}, thème ${theme} : flèche dans une bande dégradée, rien de caché en fin de défilement`, async ({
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
        .getByRole('button', { name: locale.recos, exact: true })
        .click();
      const band = page.locator('.scroll-hint-band');
      await expect(band).toBeVisible();
      await expect(band.getByRole('button', { name: locale.hint })).toBeVisible();

      // Dégradé du transparent vers le fond de la page ; la bande laisse passer le pointeur.
      const style = await band.evaluate((element) => {
        const computed = getComputedStyle(element);
        return {
          image: computed.backgroundImage,
          bg: getComputedStyle(document.body).backgroundColor,
          pointer: computed.pointerEvents,
          button: getComputedStyle(element.querySelector('button')!).pointerEvents,
        };
      });
      expect(style.image).toMatch(/^linear-gradient\(/);
      expect(style.image).toContain(style.bg);
      expect([style.pointer, style.button]).toEqual(['none', 'auto']);
      const box = (await band.boundingBox())!;
      const hit = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('.scroll-hint-band') ?? null,
        { x: box.x + 8, y: box.y + box.height / 2 },
      );
      expect(hit, 'le pointeur traverse la bande').toBeNull();
      // La bande couvre toute la largeur de la zone, au ras de son bord bas.
      const main = (await page.locator('main#contenu').boundingBox())!;
      expect(Math.round(box.width)).toBe(Math.round(main.width));
      expect(Math.round(box.y + box.height)).toBe(Math.round(main.y + main.height));

      // Fin du défilement : la bande part, le dernier texte est entièrement dans la zone visible.
      await page.locator('main#contenu').evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await expect(band).toHaveCount(0);
      const last = await page.locator('main#contenu').evaluate((element) => {
        const section = element.querySelector('.app-shell__section:not([hidden])')!;
        const texts = [...section.querySelectorAll('p, li, a, h3')].filter(
          (node) => node.getBoundingClientRect().height > 0,
        );
        return {
          bottom: texts.at(-1)!.getBoundingClientRect().bottom,
          zone: element.getBoundingClientRect().bottom,
        };
      });
      expect(last.bottom).toBeLessThanOrEqual(last.zone);
    });
  }
}
