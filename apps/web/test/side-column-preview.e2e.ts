import { expect, test, type Page } from '@playwright/test';

import {
  expectAxeClean,
  gotoMounted,
  storePreferences,
  waitForSettledAnimations,
} from './support/e2e.js';

// Lot 111 (carte « Colonne latérale : aperçus sans défilement ni barre », décision de Julien du
// 11 déc. 2026) : au bureau (1280 × 844), une tuile agrandie, les tuiles de la colonne latérale sont des
// aperçus. Aucun élément n'y défile (ni corps de tuile ni liste d'XP), aucune barre de défilement ; chaque
// tuile de la colonne reste atteignable au clavier par son bouton et s'ouvre. En mosaïque et dans la tuile
// agrandie, le corps défile toujours. Oracle tiré des styles calculés et des boîtes affichées.
// Le centrage vertical du Statut en colonne latérale n'est pas vérifié ici : avec D42, le Statut n'y est
// jamais ouvert (replié sur sa barre, ou empilé sous le Profil) ; point laissé à l'orchestrateur.

const LOCALES = { fr: '/', en: '/en' } as const;
type LocaleCode = keyof typeof LOCALES;

const TILES = ['profile', 'status', 'experience', 'ai', 'recommendations'] as const;
type Tile = (typeof TILES)[number];

const THEMES = ['clair', 'sombre'] as const;

/** Thème et taille du texte : les deux thèmes, et la plus grande taille, où les aperçus sont rognés. */
const SETTINGS = [
  ['clair', 100],
  ['sombre', 100],
  ['sombre', 130],
] as const;

/** Viewport des maquettes visé par le critère (projet `desktop-1280`). */
const PROJECT = 'desktop-1280';

/** Agrandit `target` par son bouton et attend la fin de l'animation. */
async function expand(page: Page, target: Tile): Promise<void> {
  const tile = page.locator(`[data-tile="${target}"]`);
  await tile.locator('.tile__toggle').click();
  await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
  await waitForSettledAnimations(page);
}

/** Tuiles visibles à droite de la tuile agrandie (colonne latérale), de haut en bas. */
async function sideColumn(page: Page, target: Tile): Promise<Tile[]> {
  return page.evaluate((expanded) => {
    const right = document
      .querySelector(`[data-tile="${expanded}"]`)!
      .getBoundingClientRect().right;
    return [...document.querySelectorAll<HTMLElement>('[data-tile]')]
      .filter(
        (tile) =>
          getComputedStyle(tile).visibility !== 'hidden' &&
          tile.getBoundingClientRect().left >= right,
      )
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map((tile) => tile.dataset['tile'] as Tile);
  }, target);
}

/** Éléments de la tuile `id` (elle comprise) qui défilent ou montrent une barre de défilement. */
async function scrollers(page: Page, id: Tile): Promise<string[]> {
  return page.evaluate((tileId) => {
    const tile = document.querySelector<HTMLElement>(`[data-tile="${tileId}"]`)!;
    return [tile, ...tile.querySelectorAll<HTMLElement>('*')]
      .filter((element) => {
        // Un élément non rendu (filtre d'XP masqué dans la colonne) ne défile pas.
        if (!element.checkVisibility()) return false;
        const style = getComputedStyle(element);
        return [style.overflowX, style.overflowY].some(
          (value) => value === 'auto' || value === 'scroll',
        );
      })
      .map((element) => `${element.tagName.toLowerCase()}.${element.className}`);
  }, id);
}

/** Décalages de défilement non nuls dans la tuile `id`. */
async function scrolled(page: Page, id: Tile): Promise<number> {
  return page.evaluate((tileId) => {
    const tile = document.querySelector<HTMLElement>(`[data-tile="${tileId}"]`)!;
    return [tile, ...tile.querySelectorAll<HTMLElement>('*')].filter(
      (element) => element.scrollTop !== 0 || element.scrollLeft !== 0,
    ).length;
  }, id);
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  for (const [theme, textSize] of SETTINGS) {
    for (const target of TILES) {
      test(`L111 (${code}, ${theme}, texte ${textSize} %) : ${target} agrandie, colonne latérale sans défilement ni barre`, async ({
        page,
      }, testInfo) => {
        if (testInfo.project.name !== PROJECT) return;
        await storePreferences(page, { theme, textSize });
        await gotoMounted(page, LOCALES[code]);

        // Mosaïque : les corps défilent toujours (rien ne change hors de la colonne latérale).
        await expect(page.locator('[data-tile="profile"] .tile__body')).toHaveCSS(
          'overflow-y',
          'auto',
        );

        await expand(page, target);
        const column = await sideColumn(page, target);
        expect(column.length).toBeGreaterThan(0);
        const open = page.locator('.tile-grid__tile--side');
        await expect(open).toHaveCount(1);

        for (const id of column) {
          expect(await scrollers(page, id), id).toEqual([]);
          await page.locator(`[data-tile="${id}"]`).hover();
          await page.mouse.wheel(0, 600);
        }
        await expect(open.locator('.tile__body')).toHaveCSS('scrollbar-width', 'none');
        for (const id of column) {
          expect(await scrolled(page, id), `${id} défilée`).toBe(0);
        }

        // La tuile agrandie défile toujours (XP : sa liste).
        await expect(
          page.locator(
            target === 'experience'
              ? '[data-tile="experience"] .experience-section__list'
              : `[data-tile="${target}"] .tile__body`,
          ),
        ).toHaveCSS('overflow-y', 'auto');
      });
    }
  }

  for (const theme of THEMES) {
    for (const target of TILES) {
      test(`L111 (${code}, ${theme}) : ${target} agrandie, axe WCAG 2.2 AA`, async ({
        page,
      }, testInfo) => {
        if (testInfo.project.name !== PROJECT) return;
        await storePreferences(page, { theme });
        await gotoMounted(page, LOCALES[code]);
        await expand(page, target);
        await expectAxeClean(page, `${theme}, ${target} agrandie`);
      });
    }
  }

  for (const target of TILES) {
    for (const id of TILES.filter((tile) => tile !== target)) {
      test(`L111 (${code}) : ${target} agrandie, ${id} s'atteint au clavier et s'ouvre`, async ({
        page,
      }, testInfo) => {
        if (testInfo.project.name !== PROJECT) return;
        await gotoMounted(page, LOCALES[code]);
        await expand(page, target);
        const tile = page.locator(`[data-tile="${id}"]`);

        if (!(await sideColumn(page, target)).includes(id)) {
          // Hors de la colonne latérale : la tuile est empilée sous la tuile agrandie (SPEC v7 § 4.4).
          const [expanded, stacked] = await Promise.all([
            page.locator(`[data-tile="${target}"]`).boundingBox(),
            tile.boundingBox(),
          ]);
          expect(stacked!.x).toBe(expanded!.x);
          expect(stacked!.y).toBeGreaterThan(expanded!.y + expanded!.height);
          return;
        }

        // Le bouton est dans l'ordre de tabulation : Maj+Tab le quitte, Tab y revient.
        const toggle = tile.locator('.tile__toggle');
        await toggle.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(toggle).not.toBeFocused();
        await page.keyboard.press('Tab');
        await expect(toggle).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
      });
    }
  }
}
