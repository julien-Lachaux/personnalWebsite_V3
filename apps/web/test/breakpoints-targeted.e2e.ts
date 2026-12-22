import { expect, test, type Page } from '@playwright/test';

import { BREAKPOINTS, computeLayout } from '../app/domain/layout.js';
import type { Rect, TileId } from '../app/domain/layout-types.js';
import { expectAxeClean, gotoMounted, waitForSettledAnimations } from './support/e2e.js';

// Lot 148 (PW-3, brief front-001) : tests ciblés des plages de largeur sans projet depuis le retrait
// des anciens projets portable-1024, desktop-1280, grand-1440 et ultra-3440 (tableau de docs/05, « Points de
// rupture et parcours »). Chaque test pose sa fenêtre par `test.use({ viewport })` :
// - mosaïque 2 colonnes (1024 à 1199 px) : tuiles à la place de `computeLayout`, XP agrandie poussant
//   les autres tuiles hors zone et les rendant inertes, axe WCAG 2.2 AA ;
// - montage sans déplacement en 2 colonnes (D49) : rectangles des tuiles avant le montage (JavaScript de
//   l'application bloqué) égaux à ceux d'après ;
// - écran bas sous 1024 px (`max-height: 30rem`) : l'onglet Expérience laisse la page défiler, la liste
//   prend la hauteur de son contenu.

const TILES: readonly TileId[] = ['profile', 'experience', 'projects', 'ai', 'recommendations'];
const CONTENT_SIZED: readonly TileId[] = ['profile', 'ai', 'projects'];
const LOCALES = { fr: '/', en: '/en' } as const;
/** Seuil de la mosaïque, milieu de la plage et dernière largeur avant les 3 colonnes. */
const TWO_COLUMNS = [BREAKPOINTS.portable, 1100, BREAKPOINTS.desktop - 1] as const;
/** Écart admis (px) : égalité aux arrondis du moteur, et arrondi d'une hauteur de contenu (Profil). */
const SAME = 0.02;
const CONTENT_ROUNDING = 3;

type Snapshot = Record<TileId, Rect>;

async function tileRects(page: Page): Promise<Snapshot> {
  return page.locator('.tile-grid').evaluate((grid) => {
    const origin = grid.getBoundingClientRect();
    const entries = [...grid.querySelectorAll<HTMLElement>('[data-tile]')].map((node) => {
      const box = node.getBoundingClientRect();
      return [
        node.dataset['tile'],
        { x: box.x - origin.x, y: box.y - origin.y, width: box.width, height: box.height },
      ];
    });
    return Object.fromEntries(entries) as Snapshot;
  });
}

async function mosaicReady(page: Page, path: string): Promise<void> {
  await gotoMounted(page, path);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-mode', 'mosaic');
  await expect(page.locator('.tile-grid.tile-grid--placed:not(.tile-grid--instant)')).toHaveCount(
    1,
  );
  await waitForSettledAnimations(page, page.locator('.tile-grid'));
}

async function expectedRects(page: Page, expanded: TileId | null) {
  const heights = new Map<TileId, number>();
  for (const id of CONTENT_SIZED) {
    heights.set(
      id,
      await page
        .locator(`[data-tile="${id}"] .tile-grid__content--${id}`)
        .evaluate((element) => element.getBoundingClientRect().height),
    );
  }
  const zone = await page.locator('.tile-grid').evaluate((grid) => ({
    width: grid.clientWidth,
    height: grid.clientHeight,
  }));
  const layout = computeLayout({
    zone,
    expanded,
    contentHeight: (id) => {
      const height = heights.get(id);
      return height === undefined ? undefined : Math.ceil(height + 0.5);
    },
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout;
}

for (const width of TWO_COLUMNS) {
  for (const [code, path] of Object.entries(LOCALES)) {
    test.describe(`mosaïque 2 colonnes, ${width} × 768, ${code}`, () => {
      test.use({ viewport: { width, height: 768 } });

      test('tuiles à la place de computeLayout, XP agrandie : autres tuiles poussées hors zone et inertes', async ({
        page,
      }) => {
        await mosaicReady(page, path);

        const mosaic = await expectedRects(page, null);
        const actual = await tileRects(page);
        for (const id of TILES) {
          for (const key of ['x', 'y', 'width', 'height'] as const) {
            expect(
              Math.abs(actual[id][key] - mosaic.tiles[id].rect[key]),
              `mosaïque, ${id} : ${key}`,
            ).toBeLessThan(SAME);
          }
        }

        await page.locator('[data-tile="experience"] .tile__toggle').click();
        await waitForSettledAnimations(page, page.locator('.tile-grid'));
        // Pas de place pour une colonne latérale (868 + 12 + 340 + 2 × 12 = 1244 px) : XP seule.
        for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
          const other = page.locator(`[data-tile="${id}"]`);
          await expect(other, id).toBeHidden();
          await expect(other, id).toHaveAttribute('inert', '');
          await expect(other, id).toHaveAttribute('aria-hidden', 'true');
        }
        const expanded = await expectedRects(page, 'experience');
        const after = await tileRects(page);
        for (const key of ['x', 'y', 'width', 'height'] as const) {
          expect(
            Math.abs(after.experience[key] - expanded.tiles.experience.rect[key]),
            `XP agrandie : ${key}`,
          ).toBeLessThan(SAME);
        }
      });

      test('axe WCAG 2.2 AA : mosaïque et XP agrandie', async ({ page }) => {
        await mosaicReady(page, path);
        await expectAxeClean(page, `${width} px, mosaïque`);
        await page.locator('[data-tile="experience"] .tile__toggle').click();
        await waitForSettledAnimations(page, page.locator('.tile-grid'));
        await expectAxeClean(page, `${width} px, XP agrandie`);
      });

      test('montage sans déplacement : tuiles avant le montage à leur place montée', async ({
        page,
      }) => {
        const blocked: string[] = [];
        await page.route('**/_nuxt/**/*.js', (route) => {
          blocked.push(route.request().url());
          return route.abort();
        });
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await expect(page.locator('.app-shell[data-mode]')).toHaveCount(0);
        expect(blocked.length).toBeGreaterThan(0);
        const before = await tileRects(page);

        await page.unrouteAll();
        await mosaicReady(page, path);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const after = await tileRects(page);
        for (const id of TILES) {
          for (const key of ['x', 'y', 'width', 'height'] as const) {
            // Profil, XP et Projets sont à la hauteur de leur contenu (D86 : XP prend le reste de la
            // colonne centrale sous le plafond de Projets) : l'arrondi de la hauteur mesurée au montage
            // (et le haut de Projets, qui en découle) vaut CONTENT_ROUNDING ; le reste est exact.
            const contentSized =
              (id === 'profile' || id === 'experience' || id === 'projects') &&
              (key === 'height' || (id === 'projects' && key === 'y'));
            const allowed = contentSized ? CONTENT_ROUNDING : SAME;
            expect(
              Math.abs(after[id][key] - before[id][key]),
              `${id} : ${key} avant / après le montage`,
            ).toBeLessThan(allowed);
          }
        }
      });
    });
  }
}

// Écran bas sous 1024 px (`@media (max-width: 1023px) and (max-height: 30rem)`, AppShell et
// ExperienceSection) : 800 × 400, entre mobile et tablette.
test.describe('écran bas, 800 × 400 : onglet Expérience', () => {
  test.use({ viewport: { width: 800, height: 400 } });

  for (const [code, path] of Object.entries(LOCALES)) {
    test(`la liste prend la hauteur de son contenu et la page défile (${code})`, async ({
      page,
    }) => {
      await gotoMounted(page, path);
      await expect(page.locator('.app-shell')).toHaveAttribute('data-mode', 'tabs');
      await page
        .getByRole('navigation', { name: 'Sections' })
        .last()
        .getByRole('button', { name: 'XP', exact: true })
        .click();
      const list = page.locator('#section-experience .experience-section__list');
      await expect(list).toBeVisible();
      await waitForSettledAnimations(page);
      await expect(list).toHaveCSS('overflow-y', 'visible');
      await expect(page.locator('#section-experience .experience-section')).toHaveCSS(
        'display',
        'block',
      );
      expect(
        await page.evaluate(() => document.scrollingElement!.scrollHeight > window.innerHeight),
        'la page défile',
      ).toBe(true);
    });
  }
});
