import { expect, test, type Page } from '@playwright/test';

import { computeLayout } from '../app/domain/layout.js';
import type { Rect, TileId } from '../app/domain/layout-types.js';
import { expectAxeClean, gotoMounted, waitForSettledAnimations } from './support/e2e.js';

// Saut à l'hydratation (D49, ticket F11-02) : la page générée dessine déjà la mosaïque de la vue
// d'ensemble, le montage ne fait que poser les positions calculées. À chaque taille d'écran des
// maquettes, en français et en anglais :
// - bureau (≥ 1024 px) : rectangles des tuiles et de leur contenu avant le montage (application
//   bloquée : seul le script de thème s'exécute) égaux à ceux d'après le montage, et à ceux de
//   `computeLayout` (la CSS et la mise en page restent d'accord) ; seul écart admis, celui des tuiles à
//   hauteur de contenu (SPEC v7 § 4.3, v8 § V8-3 et § V8-4 : Profil, IA en 3 colonnes, Projets dans la
//   colonne centrale ; hauteur du contenu dans la CSS, arrondie au pixel supérieur par la mise en page :
//   moins de 3 px), de ce qui les suit dans leur colonne (Recos sous l'IA en 3 colonnes ; XP au-dessus
//   du plafond de Projets dans la colonne centrale, aux deux tailles) ;
// - sans JavaScript (D49) : la page ne défile pas, chaque tuile défile seule, le bouton « agrandir »
//   reste sans effet ; barres de titre affichées ; axe WCAG 2.2 AA ;
// - mobile et tablette : le Profil avant le montage à la place exacte de l'onglet Profil monté, sans
//   décor de tuile ni autre section.

const TILES: readonly TileId[] = ['profile', 'experience', 'projects', 'ai', 'recommendations'];
/** Tuiles à hauteur de contenu dans la vue d'ensemble, mesurées par la mosaïque. */
const CONTENT_SIZED: readonly TileId[] = ['profile', 'ai', 'projects'];
const PATHS = ['/', '/en'] as const;
/** Écart admis (px) entre deux rectangles qui doivent être égaux (arrondis du moteur). */
const SAME = 0.02;
/** Écart admis (px) dû à l'arrondi d'une hauteur de contenu (voir l'en-tête). */
const PROFILE_HEIGHT = 3;

/**
 * Écart admis sur `key` de la tuile `id` (ou de son contenu) : arrondi d'une hauteur de contenu pour la
 * tuile qui la porte et pour celle qui la suit dans sa colonne (voir l'en-tête), égalité sinon.
 */
function tolerance(page: Page, id: TileId, key: 'x' | 'y' | 'width' | 'height'): number {
  const rounded: Partial<Record<TileId, readonly string[]>> = threeColumns(page)
    ? {
        profile: ['height'],
        experience: ['height'],
        projects: ['y', 'height'],
        ai: ['height'],
        recommendations: ['y', 'height'],
      }
    : {
        profile: ['height'],
        experience: ['height'],
        projects: ['y', 'height'],
      };
  return rounded[id]?.includes(key) === true ? PROFILE_HEIGHT : SAME;
}

function desktop(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 1024;
}

function threeColumns(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 1200;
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
      // Bouton « Explorer » de la tuile IA dans le flux (avant le placement, L113-R1) : l'application
      // l'exclut de la hauteur de contenu et `computeLayout` ajoute sa bande ; on retire son emprise,
      // écart de la pile flex qui le précède compris (s'il n'est pas le premier enfant).
      const button = content.querySelector<HTMLElement>('.ai-tile__button');
      if (button !== null && getComputedStyle(button).position !== 'absolute') {
        const style = getComputedStyle(button);
        const parent = button.parentElement!;
        const gap =
          parent.firstElementChild === button
            ? 0
            : Number.parseFloat(getComputedStyle(parent).rowGap) || 0;
        natural[id] -=
          gap +
          button.getBoundingClientRect().height +
          Number.parseFloat(style.marginTop) +
          Number.parseFloat(style.marginBottom);
      }
    }
    return {
      zone: { width: grid.clientWidth, height: grid.clientHeight },
      tiles,
      contents,
      natural,
    };
  }, CONTENT_SIZED);
}

function expectSameRect(page: Page, actual: Rect, expected: Rect, id: TileId, label: string): void {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(actual[key] - expected[key]), `${label}, ${id} : ${key}`).toBeLessThan(
      tolerance(page, id, key),
    );
  }
}

// Lot 148 (PW-2) : les projets de 1024, 1280, 1440 et 3440 px sont retirés. Chaque test pose lui-même
// sa fenêtre, au bureau (2 colonnes à 1024, 3 colonnes dès 1200) comme en mobile et en tablette, au
// lieu de se taire hors de sa plage de tailles.
const DESKTOP_SIZES = [
  { width: 1024, height: 768 },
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

      test('bureau : tuiles avant le montage à leur place montée, celle de computeLayout', async ({
        page,
      }) => {
        await openStatic(page, path);
        const before = await snapshot(page);
        const layout = computeLayout({
          zone: before.zone,
          expanded: null,
          contentHeight: (id) => {
            const natural = before.natural[id];
            return natural === undefined ? undefined : Math.ceil(natural + 0.5);
          },
        });
        if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
        for (const id of TILES) {
          expectSameRect(
            page,
            before.tiles[id],
            layout.tiles[id].rect,
            id,
            'avant / computeLayout',
          );
        }

        await openMounted(page, path);
        const after = await snapshot(page);
        expect(after.zone).toEqual(before.zone);
        for (const id of TILES) {
          expectSameRect(page, after.tiles[id], before.tiles[id], id, 'après / avant');
          for (const key of ['x', 'y'] as const) {
            expect(
              Math.abs(after.contents[id][key] - before.contents[id][key]),
              `contenu de ${id} : ${key}`,
            ).toBeLessThan(tolerance(page, id, key));
          }
        }
      });

      test('bureau sans JavaScript : la page ne défile pas, chaque tuile défile seule, « agrandir » sans effet, axe', async ({
        page,
      }) => {
        await openStatic(page, path);
        await expect(page.locator('.top-bar')).toBeVisible();
        await expect(page.locator('.tile__bar:visible')).toHaveCount(TILES.length);
        expect(
          await page.evaluate(() => document.scrollingElement!.scrollHeight <= window.innerHeight),
        ).toBe(true);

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

        await page.locator('[data-tile="profile"] .tile__toggle').click();
        const after = await snapshot(page);
        for (const id of TILES) expectSameRect(page, after.tiles[id], before.tiles[id], id, 'clic');
        await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(0);

        await expectAxeClean(page, `${path} avant le montage`);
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
          const heading = page.locator(
            `[data-tile="${id}"] h2:not(:is(.situation, .profile-stack) > h2)`,
          );
          await expect(heading, `${id} : un seul h2`).toHaveCount(1);
          await expect(heading, `${id} : titre visible`).toBeVisible();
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
