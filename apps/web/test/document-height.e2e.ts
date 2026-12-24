import { expect, test, type Page } from '@playwright/test';

import { gotoMounted, tabsMode } from './support/e2e.js';

// D89 : sur mobile et tablette, seule la zone de contenu défile ; le document ne dépasse jamais
// l'écran, même quand le contenu est long (les textes masqués en `position: absolute` compris).

/** Rallonge la section affichée et y pose tout en bas un texte masqué, puis mesure. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const section = document.querySelector('.app-shell__section--current')!;
    // La zone qui défile : la liste de l'XP, sinon <main>.
    const scrolling =
      section.querySelector('.experience-section__list') ?? section.closest('main')!;
    const filler = document.createElement('div');
    filler.style.cssText = 'height: 2000px; flex: none';
    const hidden = document.createElement('span');
    hidden.className = 'visually-hidden';
    hidden.textContent = 'fin';
    scrolling.append(filler, hidden);
    scrolling.scrollTop = scrolling.scrollHeight;
    window.scrollTo(0, 10_000);
    return {
      document: document.documentElement.scrollHeight,
      screen: innerHeight,
      page: scrollY,
      overscroll: getComputedStyle(scrolling).overscrollBehaviorY,
    };
  });
}

for (const path of ['/', '/en']) {
  test(`${path} : le document ne dépasse pas l’écran, onglet par onglet`, async ({ page }) => {
    await gotoMounted(page, path);
    if (!tabsMode(page)) return;
    const tabs = page.locator('.bottom-nav button');
    await expect(tabs).toHaveCount(5);
    for (let index = 0; index < 5; index++) {
      await tabs.nth(index).click();
      const measured = await measure(page);
      expect(measured.document, `onglet ${index}`).toBe(measured.screen);
      expect(measured.page, `onglet ${index}`).toBe(0);
      expect(measured.overscroll, `onglet ${index}`).toBe('contain');
    }
  });
}

for (const path of ['/travaux', '/en/work-in-progress']) {
  test(`${path} : page annexe courte, rien à faire défiler sous l’écran`, async ({ page }) => {
    await page.goto(path);
    if (!tabsMode(page)) return;
    const sizes = await page.evaluate(() => ({
      document: document.documentElement.scrollHeight,
      screen: innerHeight,
    }));
    expect(sizes.document).toBe(sizes.screen);
  });
}
