import { expect, test, type Page } from '@playwright/test';

import { BREAKPOINTS, computeLayout } from '../app/domain/layout.js';
import type { Rect, TileId } from '../app/domain/layout-types.js';
import { expectAxeClean, gotoMounted, waitForSettledAnimations } from './support/e2e.js';

// Lot 148 (PW-3, brief front-001), D93 : tests ciblés des plages de largeur sans projet depuis le retrait
// des anciens projets portable-1024, desktop-1280, grand-1440 et ultra-3440 (tableau de docs/05, « Points de
// rupture et parcours »). Chaque test pose sa fenêtre par `test.use({ viewport })` :
// - de 1024 à 1243 px (pas de colonne latérale : 868 + 12 + 340 + 2 × 12 = 1244 px) : à l'arrivée le
//   Profil ouvert à la place de `computeLayout`, XP ouverte poussant les autres tuiles hors zone et les
//   rendant inertes, axe WCAG 2.2 AA ;
// - montage sans déplacement dans cette plage (D49) : rectangles des tuiles avant le montage (JavaScript
//   de l'application bloqué) égaux à ceux d'après ;
// - écran bas sous 1024 px (`max-height: 30rem`) : l'onglet Expérience laisse la page défiler, la liste
//   prend la hauteur de son contenu.

const TILES: readonly TileId[] = ['profile', 'experience', 'projects', 'ai', 'recommendations'];
const CONTENT_SIZED: readonly TileId[] = ['profile', 'recommendations'];
const LOCALES = { fr: '/', en: '/en' } as const;
/** Seuil de la mosaïque, milieu de la plage et dernière largeur sans colonne latérale (1243 px). */
const NO_SIDE = [BREAKPOINTS.portable, 1100, 1243] as const;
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

async function expectedRects(page: Page, expanded: TileId) {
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

for (const width of NO_SIDE) {
  for (const [code, path] of Object.entries(LOCALES)) {
    test.describe(`sans colonne latérale, ${width} × 768, ${code} (D93)`, () => {
      test.use({ viewport: { width, height: 768 } });

      test('à l’arrivée le Profil ouvert à la place de computeLayout ; XP ouverte : autres tuiles poussées hors zone et inertes', async ({
        page,
      }) => {
        await mosaicReady(page, path);

        // D93 : au chargement, le Profil est la section ouverte.
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
        const arrival = await expectedRects(page, 'profile');
        const actual = await tileRects(page);
        for (const id of TILES) {
          for (const key of ['x', 'y', 'width', 'height'] as const) {
            expect(
              Math.abs(actual[id][key] - arrival.tiles[id].rect[key]),
              `arrivée, ${id} : ${key}`,
            ).toBeLessThan(SAME);
          }
        }

        // XP s'ouvre par son onglet de la barre du haut (sa tuile est poussée, sans bouton atteignable).
        await page.locator('.top-bar__nav button').nth(1).click();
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
            `XP ouverte : ${key}`,
          ).toBeLessThan(SAME);
        }
      });

      test('axe WCAG 2.2 AA : arrivée (Profil ouvert) et XP ouverte', async ({ page }) => {
        await mosaicReady(page, path);
        await expectAxeClean(page, `${width} px, Profil ouvert à l’arrivée`);
        await page.locator('.top-bar__nav button').nth(1).click();
        await waitForSettledAnimations(page, page.locator('.tile-grid'));
        await expectAxeClean(page, `${width} px, XP ouverte`);
      });

      test('montage sans déplacement : Profil avant le montage à sa place montée, les autres invisibles avant comme après', async ({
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
        // De 1024 à 1243 px, pas de colonne latérale : avant le montage, les quatre autres tuiles
        // sont en `display: none` (pas de boîte).
        for (const id of TILES.filter((other) => other !== 'profile')) {
          expect(before[id].width, `${id} invisible avant le montage`).toBe(0);
        }

        await page.unrouteAll();
        await mosaicReady(page, path);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const after = await tileRects(page);
        // Le Profil seul se compare : même place avant et après (arrondi de sa hauteur de contenu
        // admis, D93 : Profil ouvert dès la page générée).
        for (const key of ['x', 'y', 'width', 'height'] as const) {
          const allowed = key === 'height' ? CONTENT_ROUNDING : SAME;
          expect(
            Math.abs(after.profile[key] - before.profile[key]),
            `profile : ${key} avant / après le montage`,
          ).toBeLessThan(allowed);
        }
        // Les autres restent invisibles après le montage : poussées hors zone, `inert` et masquées.
        for (const id of TILES.filter((other) => other !== 'profile')) {
          const other = page.locator(`[data-tile="${id}"]`);
          await expect(other, `${id} hors zone après le montage`).toBeHidden();
          await expect(other).toHaveAttribute('inert', '');
          await expect(other).toHaveAttribute('aria-hidden', 'true');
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
