import { type Locator, expect, test } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Paragraphes de l'intro du Profil (D88, D93 : le contenu est toujours complet, le Profil ouvert au
// chargement au bureau). Les fixtures n'ont qu'un paragraphe : le parcours double le `<p>` affiché (le
// découpage est prouvé par les tests de composant) et mesure la mise en page réelle.

interface Measure {
  readonly gap: number;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly lines: number;
  readonly overflow: number;
}

/** Remplace les paragraphes affichés par deux paragraphes témoins et les mesure. */
async function measure(intro: Locator): Promise<Measure> {
  return intro.evaluate((block) => {
    const first = block.querySelector('p')!;
    const second = first.cloneNode(true) as HTMLParagraphElement;
    first.textContent = 'Premier paragraphe.';
    second.textContent = 'Deuxième paragraphe.\nAprès un retour simple.';
    block.replaceChildren(first, second);
    const style = getComputedStyle(second);
    const lineHeight = parseFloat(style.lineHeight);
    return {
      gap: second.getBoundingClientRect().top - first.getBoundingClientRect().bottom,
      fontSize: parseFloat(style.fontSize),
      lineHeight,
      lines: Math.round(second.getBoundingClientRect().height / lineHeight),
      overflow: Math.max(
        block.scrollWidth - block.clientWidth,
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    };
  });
}

function expectReadable(measured: Measure): void {
  // Blanc entre deux lignes d'un paragraphe : l'interligne moins la taille du texte.
  expect(measured.gap).toBeGreaterThanOrEqual(measured.fontSize - 0.5);
  expect(measured.gap).toBeGreaterThan(1.5 * (measured.lineHeight - measured.fontSize));
  expect(measured.lines).toBeGreaterThanOrEqual(2);
  expect(measured.overflow).toBeLessThanOrEqual(0);
}

for (const path of ['/', '/en']) {
  test.describe(path, () => {
    test('onglet ou Profil ouvert au bureau (D93) : écart et retour simple', async ({ page }) => {
      await gotoMounted(page, path);
      const intro = page.locator('#contenu .profile__intro');
      expectReadable(await measure(intro));

      if (!tabsMode(page)) {
        // D93 : au chargement le Profil est déjà la section ouverte ; on ouvre une autre section puis
        // on revient, l'intro ne change pas de forme.
        await page.locator('.top-bar__nav button').nth(1).click();
        await waitForSettledAnimations(page, page.locator('.tile-grid'));
        await page.locator('.top-bar__nav button').nth(0).click();
        await waitForSettledAnimations(page, page.locator('.tile-grid'));
        expectReadable(await measure(intro));
      }
    });

    test('application pas encore chargée : même écart', async ({ page }) => {
      await page.route('**/_nuxt/**/*.js', (route) => route.abort());
      await page.goto(path);
      expectReadable(await measure(page.locator('#contenu .profile__intro')));
    });
  });
}
