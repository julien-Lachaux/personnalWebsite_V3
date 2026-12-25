import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// D89 : dans la fiche contact.sh, « Ouvrir » (LinkedIn) ne prend aucune place : la valeur garde sa
// largeur et ses lignes, la ligne sa hauteur, et le mot ne recouvre rien. D92 : les lignes e-mail et
// téléphone n'ont de mot dans aucun état ; après une copie, l'icône cochée en couleur d'accent, sans
// rien déplacer.

const PAGES = [
  { path: '/', button: 'Me contacter', words: /Copié|Copier/ },
  { path: '/en', button: 'Contact me', words: /Copied|Copy/ },
] as const;
/** Coche de la copie. */
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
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
    // Absent des lignes e-mail et téléphone (D92).
    const word = element.querySelector<HTMLElement>('.contact__word');
    const shown =
      word !== null &&
      getComputedStyle(word).display !== 'none' &&
      getComputedStyle(word).opacity !== '0';
    const box = (word ?? element).getBoundingClientRect();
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
      word: word !== null,
      text: element.textContent ?? '',
      icons: [...element.querySelectorAll('.contact__hint path')].map((path) =>
        path.getAttribute('d'),
      ),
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

      for (const { path, button, words } of PAGES) {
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
              const check = row.locator(`.contact__hint path[d="${CHECK}"]`);
              await expect(check).toBeAttached();
              // Le focus (et le survol à la souris) restent sur la ligne.
              const copied = await measure(row);
              expect(copied.icons, channel).toEqual([CHECK]);
              states.push(copied);
              const accent = await row.evaluate((element) => {
                const probe = element.appendChild(document.createElement('span'));
                probe.style.color = 'var(--accent)';
                const { color } = getComputedStyle(probe);
                probe.remove();
                return color;
              });
              await expect(row.locator('.contact__hint svg')).toHaveCSS('stroke', accent);
              const status = page.getByRole('dialog').getByRole('status');
              await expect(status).not.toHaveText('');
              // Deux secondes plus tard, retour au repos.
              await expect(check).toHaveCount(0, { timeout: 4000 });
              await expect(status).toHaveText('');
              const back = await measure(row);
              expect(back.icons, channel).toEqual(rest.icons);
              states.push(back);
            }
            for (const state of states) {
              // Le mot : toujours sur LinkedIn, jamais sur les lignes à copier.
              expect(state.word, channel).toBe(channel === 'linkedin');
              if (channel !== 'linkedin') expect(state.text, channel).not.toMatch(words);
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
