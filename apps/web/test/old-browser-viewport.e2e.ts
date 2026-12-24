import { expect, test, type Page } from '@playwright/test';

import { gotoMounted, tabsMode } from './support/e2e.js';

// D89 : navigateurs sans `dvh`, sur téléphone : la coquille reste fixée à l'écran. Ils sont simulés sur
// le HTML et les CSS reçus : `100dvh` devient une unité inconnue, et `100vh` dépasse l'écran de la
// hauteur d'une barre d'adresse, comme sur un téléphone (les navigateurs des parcours n'en ont pas).

const ADDRESS_BAR = 56;

/** Réécrit les réponses ; rend le nombre de `100dvh` remplacés (témoin de la simulation). */
async function oldBrowser(page: Page): Promise<() => number> {
  let replaced = 0;
  await page.route('**/*', async (route) => {
    const type = route.request().resourceType();
    if (type !== 'document' && type !== 'stylesheet') return route.continue();
    const response = await route.fetch();
    const parts = (await response.text())
      .replaceAll('100vh', `calc(100vh + ${ADDRESS_BAR}px)`)
      .split('100dvh');
    replaced += parts.length - 1;
    await route.fulfill({ response, body: parts.join('100zzz') });
  });
  return () => replaced;
}

/** Rallonge la section affichée, défile au bout, puis tente de faire défiler la page. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const section = document.querySelector('.app-shell__section--current')!;
    const scrolling =
      section.querySelector('.experience-section__list') ?? section.closest('main')!;
    const filler = document.createElement('div');
    filler.style.cssText = 'height: 2000px; flex: none';
    const last = document.createElement('div');
    last.style.cssText = 'height: 10px; flex: none';
    scrolling.append(filler, last);
    scrolling.scrollTop = scrolling.scrollHeight;
    window.scrollTo(0, 10_000);
    const measured = {
      document: document.documentElement.scrollHeight,
      screen: innerHeight,
      page: scrollY,
      menu: document.querySelector('.bottom-nav')!.getBoundingClientRect().bottom,
      menuTop: document.querySelector('.action-bar')!.getBoundingClientRect().top,
      end: last.getBoundingClientRect().bottom,
    };
    filler.remove();
    last.remove();
    return measured;
  });
}

for (const path of ['/', '/en']) {
  test(`${path} sans dvh : page fixe, menu au bas de l’écran, contenu défilé au bout`, async ({
    page,
  }) => {
    if (!tabsMode(page)) return;
    const replaced = await oldBrowser(page);
    await gotoMounted(page, path);
    expect(replaced()).toBeGreaterThan(0);
    const tabs = page.locator('.bottom-nav button');
    await expect(tabs).toHaveCount(5);
    for (let index = 0; index < 5; index++) {
      await tabs.nth(index).click();
      const measured = await measure(page);
      const label = `onglet ${index} : ${JSON.stringify(measured)}`;
      expect(measured.document, label).toBe(measured.screen);
      expect(measured.page, label).toBe(0);
      expect(Math.abs(measured.menu - measured.screen), label).toBeLessThan(1);
      expect(measured.end, label).toBeGreaterThan(0);
      expect(measured.end, label).toBeLessThanOrEqual(measured.menuTop + 1);
    }
  });
}

test('sans dvh, fenêtre basse : la page défile toujours', async ({ page }) => {
  if (!tabsMode(page)) return;
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 400 });
  await oldBrowser(page);
  await gotoMounted(page, '/');
  await page.evaluate(() => window.scrollTo(0, 10_000));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

test('sans dvh, /travaux : la page annexe défile toujours', async ({ page }) => {
  if (!tabsMode(page)) return;
  await oldBrowser(page);
  await page.goto('/travaux');
  const scrolled = await page.evaluate(() => {
    const filler = document.createElement('div');
    filler.style.height = '2000px';
    document.querySelector('main')!.append(filler);
    window.scrollTo(0, 10_000);
    return scrollY;
  });
  expect(scrolled).toBeGreaterThan(0);
});
