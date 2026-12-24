import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// D89 : dans la fiche contact.sh, « Copier », « Copié » et « Ouvrir » ne prennent aucune place : la
// valeur garde sa largeur et ses lignes, la ligne sa hauteur, et le mot ne recouvre rien.

const PAGES = [
  { path: '/', button: 'Lancer l’entretien', done: 'Copié' },
  { path: '/en', button: 'Start the interview', done: 'Copied' },
] as const;
const SIZES = [
  [320, 700],
  [360, 780],
  [390, 844],
  [768, 1024],
  [1440, 900],
] as const;

async function openCard(page: Page, path: string, button: string): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.resolve() },
    });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoMounted(page, path);
  const bar = tabsMode(page) ? '.action-bar' : '.top-bar';
  await page.locator(bar).getByRole('link', { name: button }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await waitForSettledAnimations(page);
}

/** Tailles de la valeur et de la ligne, et parties que le mot affiché recouvre. */
async function measure(row: Locator) {
  await waitForSettledAnimations(row.page(), row);
  return row.evaluate((element: HTMLElement) => {
    const part = (selector: string) => element.querySelector<HTMLElement>(selector)!;
    const textRects = (selector: string): DOMRect[] => {
      const range = document.createRange();
      range.selectNodeContents(part(selector));
      return [...range.getClientRects()];
    };
    const value = part('.contact__value');
    const word = part('.contact__word');
    const shown =
      getComputedStyle(word).display !== 'none' && getComputedStyle(word).opacity !== '0';
    const box = word.getBoundingClientRect();
    const others = {
      label: textRects('.contact__label'),
      value: textRects('.contact__value'),
      icon: [part('.contact__icon').getBoundingClientRect()],
      mark: [part('.contact__hint svg').getBoundingClientRect()],
    };
    const covered = Object.entries(others)
      .filter(([, rects]) =>
        rects.some(
          (rect) =>
            box.left < rect.right &&
            box.right > rect.left &&
            box.top < rect.bottom &&
            box.bottom > rect.top,
        ),
      )
      .map(([name]) => name);
    const frame = element.getBoundingClientRect();
    return {
      sizes: [value.offsetWidth, value.offsetHeight, element.offsetWidth, element.offsetHeight],
      shown,
      covered: shown ? covered : [],
      inside: !shown || (box.right <= frame.right && box.top >= frame.top),
    };
  });
}

for (const [width, height] of SIZES) {
  for (const touch of width < 1024 ? [true, false] : [false]) {
    test.describe(`${width} px, ${touch ? 'tactile' : 'souris'}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

      for (const { path, button, done } of PAGES) {
        test(`${path} : survol, focus et copie ne déplacent rien`, async ({ page }) => {
          await openCard(page, path, button);
          for (const channel of ['linkedin', 'email', 'phone']) {
            const row = page.locator(`[data-contact-block="${channel}"]`);
            const rest = await measure(row);
            const states = [rest];
            await row.focus();
            states.push(await measure(row));
            if (!touch) {
              await row.hover();
              states.push(await measure(row));
            }
            if (channel !== 'linkedin') {
              await row.click();
              await expect(row.locator('.contact__word')).toHaveText(done);
              const copied = await measure(row);
              expect(copied.shown, channel).toBe(true);
              states.push(copied);
            }
            for (const state of states) {
              expect(state.sizes, channel).toEqual(rest.sizes);
              expect(state.covered, channel).toEqual([]);
              expect(state.inside, channel).toBe(true);
            }
          }
        });
      }
    });
  }
}
