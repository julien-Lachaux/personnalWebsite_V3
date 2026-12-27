import { expect, test, type Page } from '@playwright/test';

import { tabsMode } from './support/e2e.js';

// Lot 156 : sur mobile et tablette, la section ouverte arrive sur la partie visible de
// `.app-shell__main`, de bord à bord entre le bas de la barre de titre et le haut des actions.
// Méthode de preloader-morph.e2e.ts : horloge simulée, instant réglé à fadeStart, boîte du
// remplissage élargie de 1,5 px.

/** `PRELOADER_ELASTIC_TIMELINE.fadeStart` (carte 188, table « Après »), figé ici comme dans les autres parcours. */
const FADE_START = 3864;

declare global {
  interface Window {
    __setTime?: (ms: number) => void;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    // Horloge simulée : `currentTime` réglable, 0 au chargement (origine de la chorégraphie = 0).
    let time = 0;
    Object.defineProperty(document, 'timeline', {
      configurable: true,
      get: () => ({ currentTime: time }),
    });
    window.__setTime = (ms: number) => {
      time = ms;
    };
  });
});

/** Charge la page, attend le premier tracé, puis règle l'horloge à `t` ms (une image passée). */
async function seek(page: Page, path: string, t: number): Promise<void> {
  await page.goto(path);
  await page.waitForFunction(() =>
    document.querySelector('.site-preloader__shape .site-preloader__shape-fill')?.getAttribute('d'),
  );
  await page.evaluate((ms) => window.__setTime!(ms), t);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

for (const path of ['/', '/en']) {
  test(`${path} : la section arrive de bord à bord, de la barre de titre au haut des actions`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    await seek(page, path, FADE_START);
    // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
    const { flyer, width, headerBottom, actionTop } = await page.evaluate(() => {
      const svg = document.querySelector('.site-preloader__shape--layer-back');
      if (svg === null) throw new Error('forme de la section absente');
      const path = svg.querySelector<SVGGraphicsElement>('.site-preloader__shape-fill');
      if (path === null) throw new Error('forme sans tracé de remplissage');
      const box = path.getBBox();
      // Le contour est le remplissage élargi de 1,5 px : sa boîte couvre la cible.
      const flyer = [box.x - 1.5, box.y - 1.5, box.width + 3, box.height + 3];
      const header = document.querySelector('.mobile-header')!.getBoundingClientRect();
      const actions = document.querySelector('.action-bar')!.getBoundingClientRect();
      return {
        flyer,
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
