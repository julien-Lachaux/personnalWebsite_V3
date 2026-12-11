import { expect, test, type Locator, type Page } from '@playwright/test';

import type { Rect, TileId } from '../app/domain/layout-types.js';
import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Animation des tuiles dont le contenu change à l'agrandissement (SPEC v7 § 4.2 : position et taille
// ensemble en `--dur-tile`, 550 ms) : IA (page IA, L107-01) et Statut (variante complète, RC106-1).
// Agrandir, réduire, passer à XP agrandie et retour, passer du Statut à l'IA et retour s'animent comme
// pour les autres tuiles : la tuile en mouvement passe par des rectangles intermédiaires, image après
// image, entre sa place de départ et sa place d'arrivée. Sous mouvement réduit, elle passe de l'une à
// l'autre sans aucun rectangle intermédiaire. En français et en anglais, à chaque taille de mosaïque ;
// sous 1024 px (onglets), les tuiles n'existent pas.

const LOCALES = {
  fr: { path: '/' },
  en: { path: '/en' },
} as const;

/** Tolérance (px) entre deux rectangles « égaux » (arrondis sous-pixel). */
const EPSILON = 0.5;

function grid(page: Page): Locator {
  return page.locator('.tile-grid');
}

function toggle(page: Page, id: TileId): Locator {
  return page.locator(`[data-tile="${id}"] .tile__toggle`);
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
 * Clique le bouton de la barre de titre de `trigger` et relève, à chaque image pendant `duration` ms,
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
      root.querySelector<HTMLButtonElement>(`[data-tile="${trigger}"] .tile__toggle`)!.click();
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

/** Tuiles dont le contenu change à l'agrandissement (page IA ; Statut complet). */
const VARIANTS = [
  { id: 'ai', name: 'l’IA' },
  { id: 'status', name: 'le Statut' },
] as const satisfies readonly { id: TileId; name: string }[];

async function expectExpanded(page: Page, id: TileId): Promise<void> {
  await waitForSettledAnimations(page, grid(page));
  await expect(page.locator(`[data-tile="${id}"].tile-grid__tile--expanded`)).toHaveCount(1);
}

for (const [code, locale] of Object.entries(LOCALES)) {
  test.describe(`tuiles IA et Statut animées (${code})`, () => {
    for (const { id, name } of VARIANTS) {
      test(`agrandir puis réduire ${name} : la tuile passe par des positions intermédiaires`, async ({
        page,
      }) => {
        if (!(await open(page, locale.path))) return;

        expectAnimated(await framesAfterToggle(page, id, id), `${id} : agrandissement`);
        await expectExpanded(page, id);

        expectAnimated(await framesAfterToggle(page, id, id), `${id} : repli`);
        await waitForSettledAnimations(page, grid(page));
        await expect(page.locator('.tile-grid--overview')).toHaveCount(1);
      });

      test(`de ${name} agrandi à XP agrandie et retour : la tuile s’anime`, async ({ page }) => {
        if (!(await open(page, locale.path))) return;

        await toggle(page, id).click();
        await expectExpanded(page, id);

        expectAnimated(await framesAfterToggle(page, 'experience', id), `${id} quittée pour XP`);
        await expectExpanded(page, 'experience');

        expectAnimated(await framesAfterToggle(page, id, id), `XP quittée pour ${id}`);
        await expectExpanded(page, id);
      });

      test(`mouvement réduit : agrandir et réduire ${name} restent immédiats`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        if (!(await open(page, locale.path))) return;

        for (const label of ['agrandissement', 'repli']) {
          const frames = await framesAfterToggle(page, id, id);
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

    test('du Statut agrandi à l’IA agrandie et retour : les deux tuiles s’animent', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;

      await toggle(page, 'status').click();
      await expectExpanded(page, 'status');

      expectAnimated(await framesAfterToggle(page, 'ai', 'ai'), 'IA agrandie depuis le Statut');
      await expectExpanded(page, 'ai');
      expectAnimated(await framesAfterToggle(page, 'status', 'ai'), 'IA quittée pour le Statut');
      await expectExpanded(page, 'status');
      expectAnimated(await framesAfterToggle(page, 'ai', 'status'), 'Statut quitté pour l’IA');
      await expectExpanded(page, 'ai');
    });
  });
}
