import { expect, test } from '@playwright/test';

import { gotoMounted } from './support/e2e.js';

// D92 : à 320 px, le bouton de contact de la barre d'actions tient sur une ligne, sans débordement.

test.use({ viewport: { width: 320, height: 700 } });

for (const { path, name } of [
  { path: '/', name: 'Me contacter' },
  { path: '/en', name: 'Contact me' },
]) {
  test(`${path} : « ${name} » tient sur une ligne à 320 px`, async ({ page }) => {
    await gotoMounted(page, path);
    const button = page.locator('.action-bar').getByRole('link', { name, exact: true });
    await expect(button).toBeVisible();
    const measured = await button.evaluate((element: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
      const box = element.getBoundingClientRect();
      return {
        lines: lines.size,
        overflow: element.scrollWidth - element.clientWidth,
        inside: box.left >= 0 && box.right <= innerWidth,
        page: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(measured).toEqual({ lines: 1, overflow: 0, inside: true, page: 0 });
  });
}
