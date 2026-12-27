import { expect, test, type Page } from '@playwright/test';

import { computeLayout } from '../app/domain/layout.js';
import type { Rect, TileId } from '../app/domain/layout-types.js';
import { expectAxeClean, gotoMounted, waitForSettledAnimations } from './support/e2e.js';

// Saut à l'hydratation (D49, ticket F11-02, D93) : la page générée dessine déjà la même disposition que
// montée — toujours une section ouverte, le Profil au chargement — le montage ne fait que poser les
// positions calculées. À chaque taille d'écran des maquettes, en français et en anglais, dont les seuils
// 1243 / 1244 px de la colonne latérale :
// - bureau (≥ 1024 px) : rectangles des tuiles et de leur contenu avant le montage (application
//   bloquée : seul le script de thème s'exécute) égaux à ceux d'après le montage, et à ceux de
//   `computeLayout` avec `expanded: 'profile'` (la CSS et la mise en page restent d'accord) ; seul écart
//   admis, celui du bas du Profil à la hauteur de son contenu (hauteur du contenu dans la CSS, arrondie
//   au pixel supérieur par la mise en page : moins de 3 px) ;
// - sans JavaScript (D49, D93) : la page ne défile pas, les cinq sections restent lisibles (aucune tuile
//   invisible, chaque tuile montre son contenu complet et défile seule à la place de l'aperçu), le
//   bouton « agrandir » reste sans effet ; barres de titre affichées ; axe WCAG 2.2 AA ;
// - mobile et tablette : le Profil avant le montage à la place exacte de l'onglet Profil monté, sans
//   décor de tuile ni autre section.

const TILES: readonly TileId[] = ['profile', 'experience', 'projects', 'ai', 'recommendations'];
/** Tuiles à hauteur de contenu quand elles sont ouvertes, mesurées par la mosaïque. */
const CONTENT_SIZED: readonly TileId[] = ['profile', 'recommendations'];
const PATHS = ['/', '/en'] as const;
/** Écart admis (px) entre deux rectangles qui doivent être égaux (arrondis du moteur). */
const SAME = 0.02;
/** Écart admis (px) dû à l'arrondi de la hauteur de contenu du Profil (voir l'en-tête). */
const PROFILE_HEIGHT = 3;
/** Écart admis (px) pour y et hauteur d'un aperçu : strictement inférieur à 1 (arrondi admis, D93). */
const PREVIEW_ROUNDING = 1;

/**
 * Écart admis sur `key` de la tuile `id` (ou de son contenu) : arrondi de la hauteur de contenu du
 * Profil (section ouverte avant le montage) ; 1 px d'arrondi pour y et hauteur d'un aperçu (colonne
 * latérale) ; égalité sinon.
 */
function tolerance(id: TileId, key: 'x' | 'y' | 'width' | 'height', side = false): number {
  if (side && (key === 'y' || key === 'height')) return PREVIEW_ROUNDING;
  return id === 'profile' && key === 'height' ? PROFILE_HEIGHT : SAME;
}

function desktop(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 1024;
}

/**
 * Ouvre `path` avec le JavaScript de l'application bloqué (la page générée telle quelle) ; rend la
 * liste des scripts refusés, témoin que l'application n'a pas démarré.
 */
async function openStatic(page: Page, path: string): Promise<string[]> {
  const blocked: string[] = [];
  await page.route('**/_nuxt/**/*.js', (route) => {
    blocked.push(route.request().url());
    return route.abort();
  });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('.app-shell')).toHaveCount(1);
  await expect(page.locator('.app-shell[data-mode]')).toHaveCount(0);
  expect(blocked.length).toBeGreaterThan(0);
  return blocked;
}

/** Ouvre `path` avec l'application ; attend le montage, les polices, le placement et les animations. */
async function openMounted(page: Page, path: string): Promise<void> {
  await page.unrouteAll();
  await gotoMounted(page, path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  if (!desktop(page)) return;
  await expect(page.locator('.tile-grid.tile-grid--placed:not(.tile-grid--instant)')).toHaveCount(
    1,
  );
  await waitForSettledAnimations(page, page.locator('.tile-grid'));
}

interface Snapshot {
  zone: { width: number; height: number };
  tiles: Record<TileId, Rect>;
  /** Contenu de chaque tuile (`#section-<id>`) : coin haut gauche. */
  contents: Record<TileId, { x: number; y: number }>;
  /** Hauteur du contenu des tuiles à hauteur de contenu (leur hauteur naturelle à leur largeur). */
  natural: Partial<Record<TileId, number>>;
}

/** Rectangles des tuiles et de leur contenu dans le repère de la zone (racine de la mosaïque). */
async function snapshot(page: Page): Promise<Snapshot> {
  return page.locator('.tile-grid').evaluate((grid: HTMLElement, measured: readonly string[]) => {
    const origin = grid.getBoundingClientRect();
    const tiles: Record<string, Rect> = {};
    const contents: Record<string, { x: number; y: number }> = {};
    for (const node of grid.querySelectorAll<HTMLElement>('[data-tile]')) {
      const id = node.dataset['tile']!;
      const box = node.getBoundingClientRect();
      tiles[id] = {
        x: box.x - origin.x,
        y: box.y - origin.y,
        width: box.width,
        height: box.height,
      };
      const content = node.querySelector(`#section-${id}`)!.getBoundingClientRect();
      contents[id] = { x: content.x - origin.x, y: content.y - origin.y };
    }
    const natural: Record<string, number> = {};
    for (const id of measured) {
      const content = grid.querySelector<HTMLElement>(`.tile-grid__content--${id}`)!;
      natural[id] = content.getBoundingClientRect().height;
    }
    return {
      zone: { width: grid.clientWidth, height: grid.clientHeight },
      tiles,
      contents,
      natural,
    };
  }, CONTENT_SIZED);
}

function expectSameRect(
  actual: Rect,
  expected: Rect,
  id: TileId,
  label: string,
  side = false,
): void {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(actual[key] - expected[key]), `${label}, ${id} : ${key}`).toBeLessThan(
      tolerance(id, key, side),
    );
  }
}

// Lot 148 (PW-2) : les anciens projets de taille sont retirés. Chaque test pose lui-même sa fenêtre, au
// bureau (avec et sans colonne latérale, dont le seuil 1243 / 1244) comme en mobile et en tablette, au
// lieu de se taire hors de sa plage de tailles.
const DESKTOP_SIZES = [
  { width: 1024, height: 768 },
  { width: 1243, height: 768 },
  { width: 1244, height: 768 },
  { width: 1280, height: 844 },
  { width: 1920, height: 1080 },
] as const;
const TABS_SIZES = [
  { width: 390, height: 844 },
  { width: 834, height: 1112 },
] as const;

for (const path of PATHS) {
  for (const size of DESKTOP_SIZES) {
    test.describe(`${path}, ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size });

      test('bureau : tuiles avant le montage à leur place montée, celle de computeLayout (Profil ouvert, D93)', async ({
        page,
      }) => {
        await openStatic(page, path);
        const before = await snapshot(page);
        const layout = computeLayout({
          zone: before.zone,
          expanded: 'profile',
          contentHeight: (id) => {
            const natural = before.natural[id];
            return natural === undefined ? undefined : Math.ceil(natural + 0.5);
          },
        });
        if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
        for (const id of TILES) {
          if (!layout.tiles[id].visible) {
            // Poussée hors zone (pas de colonne latérale) : `display: none` avant le montage.
            expect(before.tiles[id].width, `${id} invisible avant le montage`).toBe(0);
            continue;
          }
          const side = layout.tiles[id].placement === 'side';
          expectSameRect(
            before.tiles[id],
            layout.tiles[id].rect,
            id,
            'avant / computeLayout',
            side,
          );
        }

        await openMounted(page, path);
        const after = await snapshot(page);
        expect(after.zone).toEqual(before.zone);
        for (const id of TILES) {
          if (!layout.tiles[id].visible) {
            // Toujours hors zone après le montage, à la place que computeLayout lui donne.
            expectSameRect(
              after.tiles[id],
              layout.tiles[id].rect,
              id,
              'après / computeLayout (poussée)',
            );
            continue;
          }
          const side = layout.tiles[id].placement === 'side';
          expectSameRect(after.tiles[id], before.tiles[id], id, 'après / avant', side);
          for (const key of ['x', 'y'] as const) {
            expect(
              Math.abs(after.contents[id][key] - before.contents[id][key]),
              `contenu de ${id} : ${key}`,
            ).toBeLessThan(tolerance(id, key, side));
          }
        }
      });

      test('bureau, page générée (scripts de l’application bloqués) : repli sans data-theme ni data-js, cinq tuiles visibles, axe WCAG 2.2 AA, système clair et sombre', async ({
        page,
      }) => {
        await openStatic(page, path);
        // Le script de tête a posé data-theme et data-js : on les retire pour tester les replis
        // `:root:not([data-theme])` (thème du système) et `:root:not([data-js])` (repli sans-JavaScript
        // de TileGrid, Safari < 17.4 ne connaît pas `scripting: none`).
        await page.evaluate(() => {
          document.documentElement.removeAttribute('data-theme');
          document.documentElement.removeAttribute('data-js');
        });
        expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
        expect(await page.locator('html').getAttribute('data-js')).toBeNull();
        // Repli :root:not([data-js]) : les cinq tuiles restent visibles, contenus complets affichés.
        for (const id of TILES) {
          await expect(page.locator(`[data-tile="${id}"]`), `${id} visible`).toBeVisible();
        }
        for (const scheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme: scheme });
          await expectAxeClean(
            page,
            `${path}, page générée sans data-theme/data-js, système ${scheme}`,
          );
        }
      });
    });
  }

  // Sans JavaScript : `javaScriptEnabled: false` désactive les scripts de la page, donc
  // `@media (scripting: none)` s'applique (bloquer les requêtes ne suffit pas : le moteur
  // exécuterait encore les scripts). `page.evaluate` reste possible ; axe non (il a besoin de
  // JavaScript) : la même disposition est analysée par le test « page générée » ci-dessus.
  for (const size of DESKTOP_SIZES) {
    test.describe(`${path}, ${size.width} × ${size.height}, sans JavaScript`, () => {
      test.use({ viewport: size, javaScriptEnabled: false });

      test('bureau sans JavaScript (scripting: none) : cinq sections lisibles, tuiles qui défilent seules, clic sans effet, Profil ouvert (D49, D93)', async ({
        page,
      }) => {
        await page.goto(path);
        await expect(page.locator('.app-shell')).toHaveCount(1);
        // Aucun script exécuté : la coquille n'a pas de mode, et le script de tête n'a rien posé.
        await expect(page.locator('.app-shell[data-mode]')).toHaveCount(0);
        expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
        expect(await page.locator('html').getAttribute('data-js')).toBeNull();

        await expect(page.locator('.top-bar')).toBeVisible();
        await expect(page.locator('.tile__bar:visible')).toHaveCount(TILES.length);
        // La page générée porte déjà le Profil ouvert (D93) : un seul élément ouvert, le Profil.
        await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(1);
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
        expect(
          await page.evaluate(() => document.scrollingElement!.scrollHeight <= window.innerHeight),
        ).toBe(true);

        // scripting: none : aucune tuile invisible, chaque tuile montre son contenu complet (texte
        // lisible, l'aperçu masqué) et défile seule.
        await expect(page.locator('h1')).toHaveCount(1);
        for (const id of TILES) {
          const section = page.locator(`[data-tile="${id}"] #section-${id}`);
          await expect(page.locator(`[data-tile="${id}"]`), `${id} visible`).toBeVisible();
          const box = await section.boundingBox();
          expect(box?.height ?? 0, `${id} : section rendue`).toBeGreaterThan(40);
          expect(
            (await section.innerText()).trim().length,
            `${id} : texte lisible`,
          ).toBeGreaterThan(20);
        }

        const before = await snapshot(page);
        for (const id of TILES) {
          if (id === 'experience') continue;
          const body = page.locator(`[data-tile="${id}"] .tile__body`);
          expect(await body.evaluate((element) => getComputedStyle(element).overflowY)).toBe(
            'auto',
          );
          const overflows = await body.evaluate(
            (element) => element.scrollHeight > element.clientHeight,
          );
          if (!overflows) continue;
          await body.hover();
          await page.mouse.wheel(0, 200);
          await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
          expect(await page.evaluate(() => window.scrollY)).toBe(0);
        }

        // Le bouton d'une tuile non ouverte et visible reste sans effet sans JavaScript ; le
        // Profil reste la seule tuile ouverte.
        await page.locator('[data-tile="experience"] .tile__toggle').click();
        const after = await snapshot(page);
        for (const id of TILES) expectSameRect(after.tiles[id], before.tiles[id], id, 'clic');
        await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(1);
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );

        // Pas d'analyse axe ici : axe a besoin de JavaScript. La même disposition est analysée
        // avec JavaScript actif (scripts de l'application bloqués) dans le test « page générée ».
      });
    });
  }

  for (const size of TABS_SIZES) {
    test.describe(`${path}, ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size });

      test('mobile et tablette : le Profil avant le montage à la place de l’onglet Profil monté', async ({
        page,
      }) => {
        const profile = page.locator('#contenu .profile');
        await openStatic(page, path);
        await expect(profile).toHaveCount(1);
        await expect(profile).toBeVisible();
        await expect(page.locator('.tile__bar:visible')).toHaveCount(0);
        await expect(page.locator('[data-tile]:visible')).toHaveCount(TILES.length);
        expect(
          await page
            .locator('[data-tile]:visible')
            .evaluateAll((elements) =>
              elements.map((element) => element.getAttribute('data-tile')),
            ),
        ).toEqual([...TILES]);
        await expect(page.locator('.top-bar')).toBeHidden();
        await expect(page.locator('.bottom-nav')).toBeVisible();
        const before = await profile.boundingBox();
        const text = await profile.innerText();
        await expectAxeClean(page, `${path} avant le montage`);

        await openMounted(page, path);
        await expect(page.locator('.tile-grid')).toHaveCount(0);
        const after = await profile.boundingBox();
        for (const key of ['x', 'y', 'width', 'height'] as const) {
          expect(Math.abs((after?.[key] ?? -1) - (before?.[key] ?? -2)), key).toBeLessThan(SAME);
        }
        expect(await profile.innerText()).toBe(text);
      });

      test('mobile et tablette : sans JavaScript, le texte de chaque section est lisible', async ({
        page,
      }) => {
        await openStatic(page, path);
        await expect(page.locator('h1')).toHaveCount(1);
        for (const id of TILES) {
          // D93 : la page IA complète a son propre h2 (`.ai-page__title`, décision du 15 déc. 2026),
          // en plus du h2 de la coquille `#titre-<id>` ; on ne compte que celui de la coquille.
          const heading = page.locator(
            `[data-tile="${id}"] h2:not(:is(.situation, .profile-stack) > h2):not(.ai-page h2)`,
          );
          await expect(heading, `${id} : un seul h2`).toHaveCount(1);
          await expect(heading, `${id} : titre visible`).toBeVisible();
          if (id === 'ai') {
            // Le titre de la page IA est visible une fois dans la tuile IA.
            const pageTitle = page.locator('[data-tile="ai"] .ai-page__title');
            await expect(pageTitle).toHaveCount(1);
            await expect(pageTitle).toBeVisible();
          }
          const section = page.locator(`[data-tile="${id}"] #section-${id}`);
          const box = await section.boundingBox();
          expect(box?.height ?? 0, `${id} : section rendue`).toBeGreaterThan(40);
          expect(
            (await section.innerText()).trim().length,
            `${id} : texte visible`,
          ).toBeGreaterThan(20);
        }
      });
    });
  }
}
