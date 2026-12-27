import { expect, test, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Défaut RA-2 de la revue d'accessibilité du lot 106 (WCAG 2.4.3, décision de Julien du 11 déc. 2026) :
// au bureau, une tuile agrandie, l'ordre du focus au clavier suit l'ordre visuel des tuiles, colonne par
// colonne de gauche à droite et de haut en bas dans chaque colonne : la tuile agrandie, puis la
// colonne latérale de haut en bas. Oracle tiré des boîtes affichées, pas du code :
// depuis le dernier arrêt avant la mosaïque, Tab parcourt les tuiles visibles dans cet ordre puis sort ;
// Maj+Tab les reparcourt à l'envers. L'ordre du document (ordre de lecture D53) ne change pas.

const LOCALES = {
  fr: { path: '/' },
  en: { path: '/en' },
} as const;

type LocaleCode = keyof typeof LOCALES;

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** Nombre maximal d'appuis pour traverser la mosaïque (contenus des tuiles compris). */
const MAX_STEPS = 400;

/** Tuile du focus (`out` hors de la mosaïque). */
async function focusedTile(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      document.activeElement?.closest('[data-tile]')?.getAttribute('data-tile') ??
      (document.activeElement?.closest('.tile-grid') === null ? 'out' : 'grid'),
  );
}

/** Tuiles visibles triées par leur boîte : colonne (gauche) puis hauteur (haut). */
async function visualOrder(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll<HTMLElement>('[data-tile]')]
      .filter((tile) => getComputedStyle(tile).visibility !== 'hidden')
      .map((tile) => ({ id: tile.dataset['tile'] ?? '', box: tile.getBoundingClientRect() }));
    boxes.sort((a, b) => Math.round(a.box.left - b.box.left) || Math.round(a.box.top - b.box.top));
    return boxes.map(({ id }) => id);
  });
}

/** Focus sur le dernier élément atteignable au clavier avant la mosaïque, dans l'ordre du document. */
async function focusBeforeGrid(page: Page): Promise<void> {
  await page.evaluate(() => {
    const grid = document.querySelector('.tile-grid')!;
    const candidates = [
      ...document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]',
      ),
    ].filter(
      (element) =>
        element.tabIndex >= 0 &&
        element.closest('[inert]') === null &&
        element.checkVisibility({ visibilityProperty: true }) &&
        Boolean(grid.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING),
    );
    candidates.at(-1)!.focus();
  });
}

/** Appuie sur `key` et relève les tuiles traversées (suites d'arrêts réduites à une entrée) jusqu'à sortir. */
async function walk(page: Page, key: 'Tab' | 'Shift+Tab'): Promise<string[]> {
  const runs: string[] = [];
  for (let step = 0; step < MAX_STEPS; step += 1) {
    await page.keyboard.press(key);
    const tile = await focusedTile(page);
    if (tile === 'out') return runs;
    if (runs.at(-1) !== tile) runs.push(tile);
  }
  throw new Error(`${key} : mosaïque non quittée après ${MAX_STEPS} appuis (${runs.join(', ')})`);
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  for (const target of TILES) {
    test(`RA-2 (${code}) : ${target} agrandie, Tab suit l'ordre visuel des tuiles`, async ({
      page,
    }) => {
      if (tabsMode(page)) return;
      await gotoMounted(page, locale.path);
      const tile = page.locator(`[data-tile="${target}"]`);
      // D93 : au chargement le Profil est déjà ouvert (sans bouton) ; on passe alors par son onglet.
      const toggle = tile.locator('.tile__toggle');
      if ((await toggle.count()) > 0) await toggle.click();
      else await page.locator('.top-bar__nav button').nth(TILES.indexOf(target)).click();
      await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
      await waitForSettledAnimations(page);

      const expected = await visualOrder(page);
      expect(expected[0]).toBe(target);

      await focusBeforeGrid(page);
      expect(await walk(page, 'Tab'), 'Tab').toEqual(expected);
      expect(await walk(page, 'Shift+Tab'), 'Maj+Tab').toEqual([...expected].reverse());

      // L'ordre du document reste l'ordre de lecture des sections (D53).
      const order = await page
        .locator('[data-tile]')
        .evaluateAll((elements) => elements.map((element) => element.getAttribute('data-tile')));
      expect(order).toEqual([...TILES]);
    });
  }
}
