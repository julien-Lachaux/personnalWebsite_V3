import { expect, test, type Locator, type Page } from '@playwright/test';

import type { Rect, TileId } from '../app/domain/layout-types.js';
import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Animation des tuiles dont le contenu change à l'ouverture (SPEC v7 § 4.2 : position et taille
// ensemble en `--dur-tile`, 550 ms) : IA (page IA, L107-01 ; le Statut n'est plus une tuile, D72).
// Ouvrir, passer à une autre section ouverte et revenir s'animent comme pour les autres tuiles : la tuile
// en mouvement passe par des rectangles intermédiaires, image après image, entre sa place de départ et
// sa place d'arrivée. Sous mouvement réduit, elle passe de l'une à l'autre sans aucun rectangle
// intermédiaire. En français et en anglais, à chaque taille de mosaïque ; sous 1024 px (onglets), les
// tuiles n'existent pas. D93 : toujours une section ouverte (le Profil au chargement) ; on ouvre par
// l'onglet de la barre du haut, présent à toutes les largeurs.

const LOCALES = {
  fr: { path: '/' },
  en: { path: '/en' },
} as const;

/** Tolérance (px) entre deux rectangles « égaux » (arrondis sous-pixel). */
const EPSILON = 0.5;

function grid(page: Page): Locator {
  return page.locator('.tile-grid');
}

/** Onglet de la barre du haut qui ouvre la section `id` (présent à toutes les largeurs, D93). */
function tabOf(page: Page, id: TileId): Locator {
  const TILE_IDS: readonly TileId[] = [
    'profile',
    'experience',
    'projects',
    'ai',
    'recommendations',
  ];
  return page.locator('.top-bar__nav button').nth(TILE_IDS.indexOf(id));
}

/** Page chargée, mosaïque placée et immobile ; `false` sous 1024 px (onglets). */
async function open(page: Page, path: string): Promise<boolean> {
  await gotoMounted(page, path);
  if (tabsMode(page)) {
    await expect(page.locator('.tile-grid')).toHaveCount(0);
    return false;
  }
  await expect(page.locator('.tile-grid.tile-grid--placed:not(.tile-grid--instant)')).toHaveCount(
    1,
  );
  await waitForSettledAnimations(page, grid(page));
  return true;
}

/**
 * Clique l'onglet de la barre du haut de `trigger` et relève, à chaque image pendant `duration` ms,
 * le rectangle de la tuile `watched` dans le repère de la mosaïque.
 */
async function framesAfterToggle(
  page: Page,
  trigger: TileId,
  watched: TileId,
  duration = 800,
): Promise<Rect[]> {
  return page.evaluate(
    async ({ trigger, watched, duration }) => {
      const root = document.querySelector<HTMLElement>('.tile-grid')!;
      const tile = root.querySelector<HTMLElement>(`[data-tile="${watched}"]`)!;
      const order = ['profile', 'experience', 'projects', 'ai', 'recommendations'];
      const read = (): Rect => {
        const origin = root.getBoundingClientRect();
        const box = tile.getBoundingClientRect();
        return {
          x: box.x - origin.x,
          y: box.y - origin.y,
          width: box.width,
          height: box.height,
        };
      };
      const frames: Rect[] = [read()];
      document
        .querySelectorAll<HTMLButtonElement>('.top-bar__nav button')
        [order.indexOf(trigger)]!.click();
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const step = (): void => {
          frames.push(read());
          if (performance.now() - start < duration) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
      return frames;
    },
    { trigger, watched, duration },
  );
}

function same(a: Rect, b: Rect): boolean {
  return (['x', 'y', 'width', 'height'] as const).every(
    (key) => Math.abs(a[key] - b[key]) <= EPSILON,
  );
}

/** Rectangles strictement entre le départ et l'arrivée (ni l'un ni l'autre). */
function intermediate(frames: readonly Rect[]): Rect[] {
  const first = frames[0]!;
  const last = frames.at(-1)!;
  return frames.filter((rect) => !same(rect, first) && !same(rect, last));
}

/** La tuile a bougé et est passée par plusieurs rectangles intermédiaires. */
function expectAnimated(frames: readonly Rect[], label: string): void {
  expect(same(frames[0]!, frames.at(-1)!), `${label} : la tuile change de place`).toBe(false);
  expect(
    intermediate(frames).length,
    `${label} : rectangles intermédiaires (${JSON.stringify(frames)})`,
  ).toBeGreaterThanOrEqual(3);
}

/** Tuile dont le contenu change à l'ouverture (page IA). */
const VARIANTS = [{ id: 'ai', name: 'l’IA' }] as const satisfies readonly {
  id: TileId;
  name: string;
}[];

async function expectExpanded(page: Page, id: TileId): Promise<void> {
  await waitForSettledAnimations(page, grid(page));
  await expect(page.locator(`[data-tile="${id}"].tile-grid__tile--expanded`)).toHaveCount(1);
}

for (const [code, locale] of Object.entries(LOCALES)) {
  test.describe(`tuile IA animée (${code})`, () => {
    for (const { id, name } of VARIANTS) {
      test(`ouvrir ${name} puis revenir au Profil : la tuile passe par des positions intermédiaires (D93)`, async ({
        page,
      }) => {
        if (!(await open(page, locale.path))) return;

        expectAnimated(await framesAfterToggle(page, id, id), `${id} : ouverture`);
        await expectExpanded(page, id);

        expectAnimated(await framesAfterToggle(page, 'profile', id), `${id} : retour au Profil`);
        await waitForSettledAnimations(page, grid(page));
        // D93 : toujours une section ouverte, jamais de vue d'ensemble.
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
        await expect(page.locator('.tile-grid--overview')).toHaveCount(0);
      });

      test(`de ${name} ouverte à XP ouverte et retour : la tuile s’anime`, async ({ page }) => {
        if (!(await open(page, locale.path))) return;

        await tabOf(page, id).click();
        await expectExpanded(page, id);

        expectAnimated(await framesAfterToggle(page, 'experience', id), `${id} quittée pour XP`);
        await expectExpanded(page, 'experience');

        expectAnimated(await framesAfterToggle(page, id, id), `XP quittée pour ${id}`);
        await expectExpanded(page, id);
      });

      test(`mouvement réduit : ouvrir ${name} et revenir au Profil restent immédiats`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        if (!(await open(page, locale.path))) return;

        for (const [label, target] of [
          ['ouverture', id],
          ['retour au Profil', 'profile'],
        ] as const) {
          const frames = await framesAfterToggle(page, target, id);
          expect(
            same(frames[0]!, frames.at(-1)!),
            `${id} ${label} : la tuile change de place (${JSON.stringify(frames)})`,
          ).toBe(false);
          // Aucun rectangle intermédiaire : la tuile passe de sa place de départ à celle d'arrivée.
          expect(intermediate(frames), `${id} ${label} : ${JSON.stringify(frames)}`).toEqual([]);
          await waitForSettledAnimations(page, grid(page));
        }
      });
    }
  });
}
