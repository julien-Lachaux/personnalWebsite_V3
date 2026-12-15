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
// D68 (décision de Julien du 14 déc. 2026) : les quatre autres tuiles sont toutes des aperçus de la
// colonne, dans l'ordre des sections.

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

/** Éléments de la tuile `id` (elle comprise) dont le défilement n'est pas à zéro. */
async function scrolled(page: Page, id: Tile): Promise<string[]> {
  return page.evaluate((tileId) => {
    const tile = document.querySelector<HTMLElement>(`[data-tile="${tileId}"]`)!;
    return [tile, ...tile.querySelectorAll<HTMLElement>('*')]
      .filter((element) => element.scrollTop !== 0 || element.scrollLeft !== 0)
      .map((element) => `${element.tagName.toLowerCase()}.${element.className}`);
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
        expect(column).toEqual(TILES.filter((id) => id !== target));
        const open = page.locator('.tile-grid__tile--side');
        await expect(open).toHaveCount(4);

        // D76 : au texte agrandi (130 %), l'aperçu limité s'aligne en haut et défile ; il est le seul
        // élément qui défile dans sa tuile. Le Statut, sans aperçu limité, reste rogné (D68).
        const allowed = (id: Tile): string[] =>
          textSize === 130 && id !== 'status' ? ['div.tile-grid__preview'] : [];
        for (const id of column) {
          expect(await scrollers(page, id), id).toEqual(allowed(id));
          await page.locator(`[data-tile="${id}"]`).hover();
          await page.mouse.wheel(0, 600);
        }
        for (const id of column) {
          await expect(page.locator(`[data-tile="${id}"] .tile__body`), id).toHaveCSS(
            'scrollbar-width',
            'none',
          );
        }
        for (const id of column) {
          // Seul l'aperçu autorisé à défiler a pu bouger sous la molette.
          const moved = (await scrolled(page, id)).filter((name) => !allowed(id).includes(name));
          expect(moved, `${id} défilée`).toEqual([]);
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
    test(`D68 (${code}) : ${target} agrandie, aperçus de même hauteur, contenu de chacun (maquette)`, async ({
      page,
    }, testInfo) => {
      if (testInfo.project.name !== PROJECT) return;
      await gotoMounted(page, LOCALES[code]);
      await expand(page, target);
      const column = await sideColumn(page, target);
      expect(column).toEqual(TILES.filter((id) => id !== target));

      // Hauteurs égales (bornes arrondies au pixel), une gouttière de 12 px entre deux aperçus.
      const boxes = await Promise.all(
        column.map(async (id) => (await page.locator(`[data-tile="${id}"]`).boundingBox())!),
      );
      for (const [index, box] of boxes.entries()) {
        expect(Math.abs(box.height - boxes[0]!.height), column[index]).toBeLessThanOrEqual(1);
        if (index > 0) {
          const previous = boxes[index - 1]!;
          expect(Math.abs(box.y - (previous.y + previous.height) - 12)).toBeLessThanOrEqual(1);
        }
      }

      for (const id of column) {
        const tile = page.locator(`[data-tile="${id}"]`);
        await expect(tile.locator('.tile__body'), id).not.toHaveAttribute('inert');
        await expect(tile.locator('.tile__body'), id).not.toHaveAttribute('tabindex');
      }
      if (column.includes('status')) {
        // Statut centré verticalement dans son corps quand son contenu y tient.
        const gaps = await page.locator('[data-tile="status"] .tile__body').evaluate((body) => {
          const frame = body.getBoundingClientRect();
          const content = body
            .querySelector('.tile-grid__content--status')!
            .getBoundingClientRect();
          return {
            fits: content.height <= frame.height,
            top: content.top - frame.top,
            bottom: frame.bottom - content.bottom,
          };
        });
        expect(gaps.fits).toBe(true);
        expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThanOrEqual(1);
      }
      if (column.includes('profile')) {
        // Profil à l'échelle 1 (D41).
        await expect(page.locator('.tile-grid__content--profile')).toHaveCSS('transform', 'none');
      }
      if (column.includes('experience')) {
        await expect(
          page.locator('[data-tile="experience"] .experience-section__filter'),
        ).toBeHidden();
      }
      if (column.includes('ai')) {
        // IA (D76) : aperçu limité avec le schéma, l'accroche et le bouton, sans étiquette.
        const ai = page.locator('[data-tile="ai"]');
        await expect(ai.locator('[data-preview] .ai-diagram')).toBeVisible();
        await expect(ai.locator('[data-preview] .ai-preview__hook')).toBeVisible();
        await expect(ai.locator('[data-preview] .ai-preview__button')).toBeInViewport({
          ratio: 1,
        });
        await expect(ai.locator('.ai-tile__tags')).toBeHidden();
      }
    });

    test(`D68 (${code}) : ${target} agrandie, écran bas (1280 × 500), rien ne déborde ni ne passe sur une barre de titre`, async ({
      page,
    }, testInfo) => {
      if (testInfo.project.name !== PROJECT) return;
      await page.setViewportSize({ width: 1280, height: 500 });
      await gotoMounted(page, LOCALES[code]);
      await expand(page, target);
      const column = await sideColumn(page, target);
      expect(column).toEqual(TILES.filter((id) => id !== target));

      for (const id of column) {
        // Éléments rendus de l'aperçu, dans leur partie visible (intersection avec chacun des ancêtres
        // qui les rognent, tuile comprise ; un élément en position absolue n'est rogné que par les
        // ancêtres de son bloc conteneur) : aucun ne sort de la tuile, aucun ne touche la barre de titre
        // (hors la barre elle-même).
        const intruders = await page.locator(`[data-tile="${id}"]`).evaluate((tile) => {
          const frame = tile.getBoundingClientRect();
          const bar = tile.querySelector('.tile__bar')!;
          const barBottom = bar.getBoundingClientRect().bottom;
          const visibleBox = (element: Element): DOMRect | null => {
            let { top, bottom, left, right } = element.getBoundingClientRect();
            let node: Element = element;
            let container: Element | null = null;
            while (node !== tile) {
              const position = getComputedStyle(node).position;
              if (position === 'absolute' || position === 'fixed') {
                container = (node as HTMLElement).offsetParent;
              }
              node = node.parentElement!;
              // La tuile rogne tout ce qu'elle contient, bloc conteneur ou non.
              if (container !== null && node !== container && node !== tile) continue;
              container = null;
              const style = getComputedStyle(node);
              if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
                const clip = node.getBoundingClientRect();
                top = Math.max(top, clip.top);
                bottom = Math.min(bottom, clip.bottom);
                left = Math.max(left, clip.left);
                right = Math.min(right, clip.right);
              }
            }
            return bottom - top > 0.5 && right - left > 0.5
              ? new DOMRect(left, top, right - left, bottom - top)
              : null;
          };
          return (
            [...tile.querySelectorAll('*')]
              // Hors de la barre ; un élément rogné par son propre `clip-path` (`.visually-hidden`, lu seulement
              // par les lecteurs d'écran) ne s'affiche pas.
              .filter((element) => {
                if (bar.contains(element) || !element.checkVisibility()) return false;
                const style = getComputedStyle(element);
                return style.clipPath === 'none';
              })
              .flatMap((element) => {
                const box = visibleBox(element);
                if (box === null) return [];
                const outside =
                  box.top < frame.top - 0.5 ||
                  box.bottom > frame.bottom + 0.5 ||
                  box.left < frame.left - 0.5 ||
                  box.right > frame.right + 0.5;
                const overBar = box.top < barBottom - 0.5;
                return outside || overBar
                  ? [`${element.tagName.toLowerCase()}.${element.className}`]
                  : [];
              })
          );
        });
        expect(intruders, `${target} agrandie, ${id}`).toEqual([]);
      }
    });

    test(`D68 (${code}) : ${target} agrandie, Tab dans un aperçu : l'élément focalisé reste visible`, async ({
      page,
    }, testInfo) => {
      if (testInfo.project.name !== PROJECT) return;
      await gotoMounted(page, LOCALES[code]);
      await expand(page, target);

      for (const id of TILES.filter((tile) => tile !== target)) {
        const tile = page.locator(`[data-tile="${id}"]`);
        await tile.locator('.tile__toggle').focus();
        await page.keyboard.press('Tab');
        // Premier arrêt après le bouton : dans le corps de l'aperçu s'il a un élément focalisable.
        const shown = await tile.evaluate((element) => {
          const body = element.querySelector('.tile__body')!;
          const focused = document.activeElement;
          if (focused === null || !body.contains(focused)) return null;
          // Partie visible de la tuile sous sa barre de titre (le bouton de l'IA est posé sur la tuile).
          const frame = element.getBoundingClientRect();
          const top = element.querySelector('.tile__bar')!.getBoundingClientRect().bottom;
          const box = focused.getBoundingClientRect();
          const width = Math.min(frame.right, box.right) - Math.max(frame.left, box.left);
          const height = Math.min(frame.bottom, box.bottom) - Math.max(top, box.top);
          return width > 0 && height > 0;
        });
        if (shown !== null) expect(shown, `${target} agrandie, ${id}`).toBe(true);
      }
    });

    for (const id of TILES.filter((tile) => tile !== target)) {
      test(`L111 (${code}) : ${target} agrandie, ${id} s'atteint au clavier et s'ouvre`, async ({
        page,
      }, testInfo) => {
        if (testInfo.project.name !== PROJECT) return;
        await gotoMounted(page, LOCALES[code]);
        await expand(page, target);
        const tile = page.locator(`[data-tile="${id}"]`);

        // D68 : toute autre tuile est un aperçu de la colonne latérale.
        expect(await sideColumn(page, target)).toContain(id);
        await expect(tile.locator('.tile__body')).not.toHaveAttribute('inert');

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
