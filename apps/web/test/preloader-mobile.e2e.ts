import { expect, test } from '@playwright/test';

import { tabsMode } from './support/e2e.js';

// D89 : sur mobile et tablette, la section ouverte arrive sur tout l'écran au-dessus de la navigation.

test.beforeEach(async ({ page }) => {
  // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
  });
});

for (const path of ['/', '/en']) {
  test(`${path} : arrivée de bord à bord, jusqu’au haut de la navigation`, async ({ page }) => {
    if (!tabsMode(page)) return;
    await page.goto(path);
    await page.waitForFunction(() =>
      document.querySelector('.site-preloader__square--flying')?.getAnimations().at(0),
    );
    // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
    const { flyer, width, top } = await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        if (animation instanceof CSSAnimation) continue;
        animation.pause();
        animation.currentTime = 3900;
      }
      const flyer = document
        .querySelector('.site-preloader__square--flying.site-preloader__square--window')!
        .getBoundingClientRect();
      return {
        flyer: [flyer.x, flyer.y, flyer.width, flyer.height],
        width: innerWidth,
        top: document.querySelector('.action-bar')!.getBoundingClientRect().top,
      };
    });
    for (const [index, expected] of [0, 0, width, top].entries()) {
      expect(Math.abs(flyer[index]! - expected), `${index} : ${flyer.join()}`).toBeLessThan(1);
    }
  });
}
