import { expect, test } from '@playwright/test';

import { tabsMode } from './support/e2e.js';

// Lot 156 : sur mobile et tablette, la section ouverte arrive sur la partie visible de
// `.app-shell__main`, de bord à bord entre le bas de la barre de titre et le haut des actions.

test.beforeEach(async ({ page }) => {
  // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
  });
});

for (const path of ['/', '/en']) {
  test(`${path} : la section arrive de bord à bord, de la barre de titre au haut des actions`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    await page.goto(path);
    await page.waitForFunction(() =>
      document.querySelector('.site-preloader__square--flying')?.getAnimations().at(0),
    );
    // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
    const { flyer, width, headerBottom, actionTop } = await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        if (animation instanceof CSSAnimation) continue;
        animation.pause();
        animation.currentTime = 3900;
      }
      const flyer = document
        .querySelector('.site-preloader__square--flying.site-preloader__square--layer-back')!
        .getBoundingClientRect();
      const header = document.querySelector('.mobile-header')!.getBoundingClientRect();
      const actions = document.querySelector('.action-bar')!.getBoundingClientRect();
      return {
        flyer: [flyer.x, flyer.y, flyer.width, flyer.height],
        width: innerWidth,
        headerBottom: header.bottom,
        actionTop: actions.top,
      };
    });
    for (const [index, expected] of [0, headerBottom, width, actionTop - headerBottom].entries()) {
      expect(Math.abs(flyer[index]! - expected), `${index} : ${flyer.join()}`).toBeLessThan(1);
    }
  });
}
