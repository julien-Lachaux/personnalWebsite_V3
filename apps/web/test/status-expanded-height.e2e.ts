import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectAxeClean, gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Statut agrandi à la hauteur de son contenu (L110-01, SPEC v7 § 4.4) : la tuile prend la hauteur réelle
// de son contenu, polices du site chargées, plafonnée à la hauteur disponible (zone moins les deux marges
// de 12 px) ; aucun élément ne défile tant que le contenu tient, et la tuile ne s'étire pas jusqu'en bas.
// Au-delà du plafond seulement, le corps défile. En français et en anglais, à chaque taille de mosaïque ;
// sous 1024 px (onglets), les tuiles n'existent pas.

const LOCALES = { fr: '/', en: '/en' } as const;

/** Marges haute et basse de la zone des tuiles (`GAP`, px). */
const MARGINS = 24;
/** Tolérance (px) des arrondis sous-pixel. */
const EPSILON = 1;

function tile(page: Page): Locator {
  return page.locator('.tile-grid [data-tile="status"]');
}

/** Mesures de la tuile Statut, de son corps et de la zone, une fois l'animation finie. */
async function geometry(page: Page): Promise<{
  zone: number;
  top: number;
  height: number;
  scrollHeight: number;
  clientHeight: number;
  scrollers: string[];
}> {
  await waitForSettledAnimations(page, page.locator('.tile-grid'));
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('.tile-grid')!;
    const element = root.querySelector<HTMLElement>('[data-tile="status"]')!;
    const body = element.querySelector<HTMLElement>('.tile__body')!;
    const origin = root.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    // Éléments de la tuile dont le contenu dépasse leur boîte et qui défilent (ou montrent une barre).
    const scrollers = [element, ...element.querySelectorAll<HTMLElement>('*')]
      .filter((node) => {
        const overflow = getComputedStyle(node).overflowY;
        return (
          (overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight
        );
      })
      .map((node) => node.className);
    return {
      zone: root.clientHeight,
      top: box.y - origin.y,
      height: box.height,
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      scrollers,
    };
  });
}

/** Page chargée en mosaïque, Statut agrandi par le bouton de sa barre de titre ; `false` en onglets. */
async function expandStatus(page: Page, path: string): Promise<boolean> {
  await gotoMounted(page, path);
  if (tabsMode(page)) {
    await expect(page.locator('.tile-grid')).toHaveCount(0);
    return false;
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await tile(page).locator('.tile__toggle').click();
  await expect(tile(page)).toHaveClass(/tile-grid__tile--expanded/);
  await expect(tile(page).locator('.status-section--full')).toHaveCount(1);
  return true;
}

for (const [code, path] of Object.entries(LOCALES)) {
  test.describe(`Statut agrandi à la hauteur de son contenu (${code})`, () => {
    test('le contenu tient : aucun élément ne défile, la tuile ne va pas jusqu’en bas', async ({
      page,
    }) => {
      if (!(await expandStatus(page, path))) return;

      const box = await geometry(page);
      expect(box.scrollers, JSON.stringify(box)).toEqual([]);
      expect(box.scrollHeight, JSON.stringify(box)).toBeLessThanOrEqual(box.clientHeight);
      expect(box.top, JSON.stringify(box)).toBeCloseTo(MARGINS / 2, 0);
      expect(box.height, JSON.stringify(box)).toBeLessThan(box.zone - MARGINS - EPSILON);
      await expectAxeClean(page, `Statut agrandi (${code})`);
    });

    test('contenu plus long que la zone : la tuile est plafonnée et son corps défile', async ({
      page,
    }) => {
      if (!(await expandStatus(page, path))) return;

      // Contenu long simulé : un bloc plus haut que la fenêtre ajouté au bas du Statut complet.
      await page.evaluate(() => {
        const filler = document.createElement('div');
        filler.className = 'filler-l110';
        filler.style.height = `${window.innerHeight * 2}px`;
        document.querySelector('[data-tile="status"] .status-section--full')!.append(filler);
      });

      await expect
        .poll(async () => {
          const box = await geometry(page);
          return Math.abs(box.height - (box.zone - MARGINS)) <= EPSILON;
        })
        .toBe(true);
      const box = await geometry(page);
      expect(box.scrollHeight, JSON.stringify(box)).toBeGreaterThan(box.clientHeight);
      expect(box.scrollers, JSON.stringify(box)).toEqual([expect.stringContaining('tile__body')]);
    });
  });
}
