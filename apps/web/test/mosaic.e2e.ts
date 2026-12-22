import { expect, test, type Locator, type Page } from '@playwright/test';

import { computeLayout, EXPANDED_MAX_WIDTH, GAP } from '../app/domain/layout.js';
import type { MosaicLayout, Rect, TileId } from '../app/domain/layout-types.js';
import {
  expectAxeClean,
  gotoMounted,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Mosaïque du bureau (lot F6, SPEC § 3.3 à § 4.2 ; tuiles du lot 100 sans Statut, SPEC v7 § 3.3 à
// § 4.4, v8 § V8-4 et § V8-3 : Projets sous XP, carte 155), à chaque taille d'écran des maquettes, en
// français et en anglais, thèmes clair et sombre :
// - positions des tuiles conformes à `computeLayout` (zone = place sous la barre du haut, mesurée),
//   dont les cas des captures de référence recalculés à la main (1280 mosaïque, 1280 XP agrandie,
//   1024 XP agrandie) ;
// - agrandir puis réduire au clavier (bouton de la tuile, onglets de la barre du haut), focus ;
// - colonne latérale (≥ 1244 px, D68 : les quatre autres tuiles en aperçus de même hauteur, rognés,
//   sans défilement) ou poussée hors zone (portable) ; Profil à la taille de texte normale qui défile
//   en mosaïque (D41) ; aucun recalcul après la fin de l'animation ;
// - axe WCAG 2.2 AA dans la mosaïque et en tuile agrandie ; mouvement réduit.
// Sous 1024 px, la vue par onglets est inchangée : chaque test le vérifie puis s'arrête.

const TILES: readonly TileId[] = ['profile', 'experience', 'projects', 'ai', 'recommendations'];

/** Tuiles à la hauteur de leur contenu dans la vue d'ensemble (SPEC v7 § 4.1 à § 4.3 ; Projets, V8-3). */
const CONTENT_SIZED: readonly TileId[] = ['profile', 'ai', 'projects'];

const LOCALES = {
  fr: {
    path: '/',
    expandXp: 'Agrandir Expérience',
    collapseXp: 'Réduire Expérience',
    overview: 'Vue d’ensemble',
  },
  en: {
    path: '/en',
    expandXp: 'Expand Experience',
    collapseXp: 'Collapse Experience',
    overview: 'Overview',
  },
} as const;

type LocaleCode = keyof typeof LOCALES;

const THEMES = ['clair', 'sombre'] as const;

/** Fenêtres des captures de référence recalculées à la main (lot 148 : posées par le test). */
const CAPTURE_VIEWPORTS = [
  { width: 1280, height: 844 },
  { width: 1024, height: 768 },
] as const;

function grid(page: Page): Locator {
  return page.locator('.tile-grid');
}

function tile(page: Page, id: TileId): Locator {
  return page.locator(`[data-tile="${id}"]`);
}

/**
 * Page chargée et hydratée. Sous 1024 px, vérifie que la vue par onglets est là sans mosaïque et rend
 * `false` ; sinon attend le premier placement des tuiles.
 */
async function open(page: Page, path: string): Promise<boolean> {
  await gotoMounted(page, path);
  if (tabsMode(page)) {
    await expect(page.locator('.app-shell')).toHaveAttribute('data-mode', 'tabs');
    await expect(grid(page)).toHaveCount(0);
    await expect(page.locator('.bottom-nav')).toBeVisible();
    return false;
  }
  await expect(page.locator('.app-shell')).toHaveAttribute('data-mode', 'mosaic');
  await expect(page.locator('.tile-grid:not(.tile-grid--instant)')).toHaveCount(1);
  await waitForSettledAnimations(page, grid(page));
  return true;
}

/** Rectangles des tuiles dans le repère de la zone (la racine de la mosaïque). */
async function rects(page: Page): Promise<Record<TileId, Rect>> {
  return grid(page).evaluate((element) => {
    const origin = element.getBoundingClientRect();
    const entries = [...element.querySelectorAll<HTMLElement>('[data-tile]')].map((node) => {
      const box = node.getBoundingClientRect();
      return [
        node.dataset['tile'],
        { x: box.x - origin.x, y: box.y - origin.y, width: box.width, height: box.height },
      ];
    });
    return Object.fromEntries(entries) as Record<TileId, Rect>;
  });
}

async function zone(page: Page): Promise<{ width: number; height: number }> {
  return grid(page).evaluate((element) => ({
    width: element.clientWidth,
    height: element.clientHeight,
  }));
}

/**
 * Mise en page attendue : `computeLayout` avec les hauteurs du Profil et de l'IA lues dans
 * la page (hauteur de contenu = hauteur naturelle à la largeur de la tuile, D41 : jamais réduite).
 */
async function expectedLayout(page: Page, expanded: TileId | null): Promise<MosaicLayout> {
  const heights = new Map<TileId, number>();
  for (const id of CONTENT_SIZED) {
    heights.set(
      id,
      await tile(page, id)
        .locator(`.tile-grid__content--${id}`)
        // Hauteur fractionnaire, comme la mesure de la mosaïque (pas `offsetHeight`, arrondi).
        .evaluate((element: HTMLElement) => element.getBoundingClientRect().height),
    );
  }
  const layout = computeLayout({
    zone: await zone(page),
    expanded,
    contentHeight: (id) => {
      const height = heights.get(id);
      return height === undefined ? undefined : Math.ceil(height + 0.5);
    },
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  return layout;
}

function expectRect(actual: Rect, expected: Rect, label: string): void {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(actual[key] - expected[key]), `${label} : ${key}`).toBeLessThan(0.02);
  }
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  test.describe(`${code} (${locale.path})`, () => {
    test('zone : sous la barre du haut réelle, jusqu’au bas de la fenêtre, page sans défilement', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;

      const bar = await page.locator('.top-bar').boundingBox();
      const area = await grid(page).boundingBox();
      const viewport = page.viewportSize()!;
      expect(Math.abs((area?.y ?? 0) - ((bar?.y ?? 0) + (bar?.height ?? 0)))).toBeLessThan(0.5);
      expect(Math.abs((area?.y ?? 0) + (area?.height ?? 0) - viewport.height)).toBeLessThan(0.5);
      expect(area?.width).toBe(viewport.width);
      for (const rect of Object.values(await rects(page))) {
        expect(rect.y + rect.height).toBeLessThanOrEqual((area?.height ?? 0) - GAP + 0.02);
      }
      expect(
        await page.evaluate(() => document.scrollingElement!.scrollHeight <= window.innerHeight),
      ).toBe(true);
    });

    test('positions : mosaïque et XP agrandie conformes à computeLayout', async ({ page }) => {
      if (!(await open(page, locale.path))) return;

      const mosaic = await expectedLayout(page, null);
      const actual = await rects(page);
      for (const id of TILES) expectRect(actual[id], mosaic.tiles[id].rect, `mosaïque, ${id}`);

      await tile(page, 'experience').getByRole('button', { name: locale.expandXp }).click();
      await waitForSettledAnimations(page, grid(page));
      const expanded = await expectedLayout(page, 'experience');
      const after = await rects(page);
      for (const id of TILES) {
        expect(await tile(page, id).isVisible(), `${id} visible`).toBe(expanded.tiles[id].visible);
        if (expanded.tiles[id].visible) {
          expectRect(after[id], expanded.tiles[id].rect, `XP agrandie, ${id}`);
        }
      }
    });

    for (const target of TILES) {
      test(`positions : ${target} agrandie, aperçus de la colonne latérale conformes à computeLayout (D68)`, async ({
        page,
      }) => {
        if (!(await open(page, locale.path))) return;
        const { width } = await zone(page);
        if (Math.min(width, 1440) - 2 * GAP - EXPANDED_MAX_WIDTH - GAP < 340) return;

        await tile(page, target).locator('.tile__toggle').click();
        await waitForSettledAnimations(page, grid(page));
        const expected = await expectedLayout(page, target);
        const actual = await rects(page);
        for (const id of TILES.filter((other) => other !== target)) {
          expect(expected.tiles[id].placement, `${target} agrandie, ${id}`).toBe('side');
          expectRect(actual[id], expected.tiles[id].rect, `${target} agrandie, ${id}`);
        }
      });
    }

    // Lot 148 (PW-2) : les projets de 1280 et 1024 px sont retirés ; chaque cas pose sa fenêtre.
    for (const capture of CAPTURE_VIEWPORTS) {
      test.describe(`${capture.width} × ${capture.height}`, () => {
        test.use({ viewport: capture });
        test(`cas des captures recalculés : ${capture.width} × ${capture.height}`, async ({
          page,
        }) => {
          expect(await open(page, locale.path), 'mosaïque affichée').toBe(true);
          // Le cas se décide d'après la fenêtre et la langue, jamais d'après la mesure. La barre du haut fait
          // 56 px quand elle tient sur une ligne : zone de 788 px (1280) ou 712 (1024), en français et en
          // anglais (F12-BARRE : la barre ne passe plus sur deux lignes à 1024 en anglais). Les autres largeurs
          // n'ont pas de capture recalculée à la main.
          const width = page.viewportSize()!.width;
          const zones: Record<number, { width: number; height: number } | undefined> = {
            1280: { width: 1280, height: 788 },
            1024: { width: 1024, height: 712 },
          };
          const expectedZone = zones[width];
          expect(await zone(page), `zone à ${width} px (${code})`).toEqual(expectedZone);

          if (width === 1280) {
            const mosaic = await rects(page);
            // SPEC v8 § V8-4 et § V8-3 : Profil seul à gauche (420), à la hauteur de son contenu
            // plafonnée à 764 ; colonne centrale : XP en haut, Projets dessous (hauteur de son contenu,
            // au plus 45 % de 764 arrondi : 344), XP prend le reste ; colonne de droite 380 : IA en haut
            // (son contenu + 72 px, au plus 764 − 12 − 240 = 512), Recos sur le reste (≥ 240).
            expect([mosaic.profile.x, mosaic.profile.y, mosaic.profile.width]).toEqual([
              12, 12, 420,
            ]);
            expect(mosaic.profile.height).toBeLessThanOrEqual(764);
            expect(mosaic.projects.height).toBeLessThanOrEqual(344);
            expectRect(
              mosaic.experience,
              { x: 444, y: 12, width: 432, height: 764 - 12 - mosaic.projects.height },
              'XP',
            );
            expectRect(
              mosaic.projects,
              {
                x: 444,
                y: 12 + mosaic.experience.height + 12,
                width: 432,
                height: mosaic.projects.height,
              },
              'Projets',
            );
            expect([mosaic.ai.x, mosaic.ai.y, mosaic.ai.width]).toEqual([888, 12, 380]);
            expect(mosaic.ai.height).toBeLessThanOrEqual(512);
            expectRect(
              mosaic.recommendations,
              {
                x: 888,
                y: 12 + mosaic.ai.height + 12,
                width: 380,
                height: 764 - mosaic.ai.height - 12,
              },
              'Recos',
            );

            await tile(page, 'experience').getByRole('button', { name: locale.expandXp }).click();
            await waitForSettledAnimations(page, grid(page));
            const expanded = await rects(page);
            // XP de 868 px à gauche ; colonne latérale de 376 px, D68 : Profil, Projets, IA et Recos en
            // aperçus de même hauteur à un pixel près (764 + 12 = 776 en quatre parts de 194 : 182
            // chacune), gouttière de 12.
            expectRect(expanded.experience, { x: 12, y: 12, width: 868, height: 764 }, 'XP');
            expectRect(expanded.profile, { x: 892, y: 12, width: 376, height: 182 }, 'Profil');
            expectRect(expanded.projects, { x: 892, y: 206, width: 376, height: 182 }, 'Projets');
            expectRect(expanded.ai, { x: 892, y: 400, width: 376, height: 182 }, 'IA');
            expectRect(
              expanded.recommendations,
              { x: 892, y: 594, width: 376, height: 182 },
              'Recos',
            );
            return;
          }

          const mosaic = await rects(page);
          // SPEC v7 § 3.3, v8 § V8-4 et § V8-3 (D86) : Profil seul à gauche (360 px), à la hauteur de
          // son contenu plafonnée à 688 ; la rangée IA + Recos prend 44 % de 688 (302.72), la colonne
          // centrale (XP + Projets) les 56 % moins une gouttière (373.28) : Projets à la hauteur de son
          // contenu, au plus round(373.28 × 0.45) = 168, XP prend le reste (parts exactes, D86).
          expect([mosaic.profile.x, mosaic.profile.y, mosaic.profile.width]).toEqual([12, 12, 360]);
          expect(mosaic.profile.height).toBeLessThanOrEqual(688);
          expect(mosaic.projects.height).toBeLessThanOrEqual(168);
          const middle = 688 - 12 - 688 * 0.44;
          const experienceHeight = middle - 12 - mosaic.projects.height;
          expectRect(
            mosaic.experience,
            { x: 384, y: 12, width: 628, height: experienceHeight },
            'XP',
          );
          expectRect(
            mosaic.projects,
            { x: 384, y: 12 + experienceHeight + 12, width: 628, height: mosaic.projects.height },
            'Projets',
          );
          expectRect(
            mosaic.ai,
            { x: 384, y: 12 + middle + 12, width: 308, height: 688 * 0.44 },
            'IA',
          );
          expectRect(
            mosaic.recommendations,
            { x: 704, y: 12 + middle + 12, width: 308, height: 688 * 0.44 },
            'Recos',
          );

          await tile(page, 'experience').getByRole('button', { name: locale.expandXp }).click();
          await waitForSettledAnimations(page, grid(page));
          const expanded = await rects(page);
          // Pas de place à côté : XP centrée (x = 78), les autres poussées hors de la zone : Profil à
          // gauche, Recos à droite, Projets et IA (même colonne que XP, en dessous) par le bas (D10).
          expectRect(expanded.experience, { x: 78, y: 12, width: 868, height: 688 }, 'XP');
          expect(expanded.profile.x + expanded.profile.width).toBeLessThanOrEqual(0);
          expect(expanded.projects.y).toBeGreaterThanOrEqual(712);
          expect(expanded.ai.y).toBeGreaterThanOrEqual(712);
          expect(expanded.recommendations.x).toBeGreaterThanOrEqual(1024);
        });
      });
    }

    test('agrandir puis réduire au clavier : bouton de la tuile, focus gardé', async ({ page }) => {
      if (!(await open(page, locale.path))) return;
      const nav = page.locator('.top-bar__nav');
      const toggle = tile(page, 'experience').locator('.tile__toggle');

      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAccessibleName(locale.collapseXp);
      await expect(toggle).toBeFocused();
      await expect(nav.getByRole('button').nth(2)).toHaveAttribute('aria-current', 'true');
      await expect(tile(page, 'experience')).toHaveClass(/tile-grid__tile--expanded/);
      await waitForSettledAnimations(page, grid(page));
      const zoneWidth = (await zone(page)).width;
      const expandedWidth = Math.min(Math.min(zoneWidth, 1440) - 2 * GAP, EXPANDED_MAX_WIDTH);
      expect((await rects(page)).experience.width).toBeCloseTo(expandedWidth, 1);

      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAccessibleName(locale.expandXp);
      await expect(toggle).toBeFocused();
      await expect(nav.getByRole('button', { name: locale.overview })).toHaveAttribute(
        'aria-current',
        'true',
      );
      await waitForSettledAnimations(page, grid(page));
      const mosaic = await expectedLayout(page, null);
      expectRect((await rects(page)).experience, mosaic.tiles.experience.rect, 'XP réduite');
    });

    test('onglets de la barre du haut au clavier : focus dans la tuile agrandie, vue d’ensemble', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      const tabs = page.locator('.top-bar__nav').getByRole('button');

      // Vue d'ensemble, Profil, XP, Projets, IA, Recos : Recos est le sixième bouton.
      await tabs.nth(5).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#section-recommendations')).toBeFocused();
      await expect(tile(page, 'recommendations')).toHaveClass(/tile-grid__tile--expanded/);
      await expect(tile(page, 'recommendations')).not.toHaveAttribute('inert');

      // Tab depuis le contenu : le prochain arrêt (lien source LinkedIn) est dans la tuile agrandie.
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(
          () => document.activeElement?.closest('[data-tile]')?.getAttribute('data-tile') ?? null,
        ),
      ).toBe('recommendations');

      await tabs.nth(0).focus();
      await page.keyboard.press('Enter');
      await expect(tabs.nth(0)).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(0);
      await waitForSettledAnimations(page, grid(page));
      for (const id of TILES) await expect(tile(page, id)).toBeVisible();
    });

    test('colonne latérale ou poussée hors zone, tuiles sorties inertes', async ({ page }) => {
      if (!(await open(page, locale.path))) return;
      const { width } = await zone(page);
      const innerWidth = Math.min(width, 1440) - 2 * GAP;
      const side = innerWidth - EXPANDED_MAX_WIDTH - GAP >= 340;

      await tile(page, 'experience').locator('.tile__toggle').click();
      await waitForSettledAnimations(page, grid(page));

      for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
        const other = tile(page, id);
        if (side) {
          // D68 : chaque autre tuile est un aperçu ouvert dans la colonne, lu et atteignable.
          await expect(other).toBeVisible();
          await expect(other).not.toHaveAttribute('inert');
          await expect(other).not.toHaveAttribute('aria-hidden');
          await expect(other.locator('.tile__body')).not.toHaveAttribute('inert');
          await expect(other.locator('.tile__body')).not.toHaveAttribute('aria-hidden');
          await expect(other.locator('.tile__toggle')).toBeVisible();
        } else {
          await expect(other).toBeHidden();
          await expect(other).toHaveAttribute('inert', '');
          await expect(other).toHaveAttribute('aria-hidden', 'true');
          await expect(other).toHaveCSS('visibility', 'hidden');
        }
      }
      if (!side) {
        // Rien d'une tuile sortie n'est atteignable au clavier.
        const reachable = await page.evaluate(() =>
          [...document.querySelectorAll('[data-tile][inert] a, [data-tile][inert] button')].some(
            (element) => {
              (element as HTMLElement).focus();
              return document.activeElement === element;
            },
          ),
        );
        expect(reachable).toBe(false);
      }
    });

    test('Profil : taille de texte normale, jamais réduit, défile quand il dépasse (D41)', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      const body = tile(page, 'profile').locator('.tile__body');
      const content = tile(page, 'profile').locator('.tile-grid__content--profile');

      await expect(content).toHaveCSS('transform', 'none');
      await expect(body).toHaveAttribute('tabindex', '0');
      await expect(body).toHaveCSS('overflow-y', 'auto');
      await expect(page.locator('#section-profile .profile-title')).toBeVisible();

      const { width } = await zone(page);
      if (Math.min(width, 1440) - 2 * GAP - EXPANDED_MAX_WIDTH - GAP < 340) return;
      await tile(page, 'experience').locator('.tile__toggle').click();
      await waitForSettledAnimations(page, grid(page));
      // D68 : XP agrandie, le Profil est un aperçu de la colonne latérale, à l'échelle 1 (D41) : corps
      // rogné, sans défilement ni arrêt de tabulation, jamais inerte.
      await expect(content).toHaveCSS('transform', 'none');
      await expect(body).not.toHaveAttribute('tabindex');
      await expect(body).not.toHaveAttribute('inert');
      await expect(body).toHaveCSS('overflow-y', 'hidden');
    });

    test('tuile agrandie : XP et les autres en aperçus de même hauteur dans la colonne latérale (D68)', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      const { width } = await zone(page);
      if (Math.min(width, 1440) - 2 * GAP - EXPANDED_MAX_WIDTH - GAP < 340) return;

      await tile(page, 'recommendations').locator('.tile__toggle').click();
      await waitForSettledAnimations(page, grid(page));

      const list = tile(page, 'experience').locator('.experience-section__list');
      await expect(tile(page, 'experience')).toBeVisible();
      // Aperçu (D68) : la liste d'XP est rognée, sans défilement.
      await expect(list).toHaveCSS('overflow-y', 'hidden');
      // SPEC v7 § 13.6 : dans la colonne latérale, XP n'a pas de zone de filtre.
      await expect(tile(page, 'experience').locator('.experience-section__filter')).toBeHidden();
      const heights: number[] = [];
      for (const id of ['profile', 'experience', 'projects', 'ai'] as const) {
        heights.push((await tile(page, id).boundingBox())!.height);
        await expect(tile(page, id).locator('.tile__body')).not.toHaveAttribute('inert');
      }
      for (const height of heights) expect(Math.abs(height - heights[0]!)).toBeLessThanOrEqual(1);
      expect(heights[0]!).toBeGreaterThan(100);
    });

    test('aucun recalcul après la fin de l’animation', async ({ page }) => {
      if (!(await open(page, locale.path))) return;

      for (const id of TILES) {
        await tile(page, id).locator('.tile__toggle').click();
        await waitForSettledAnimations(page, grid(page));
        const end = await rects(page);
        await page.waitForTimeout(300);
        expect(await rects(page), `${id} agrandie`).toEqual(end);
        // Animations finies seulement : les boucles décoratives de l'IA (schéma, flèche du bouton,
        // SPEC v7 § 6) tournent sans fin et ne déplacent aucune tuile.
        expect(
          await grid(page).evaluate(
            (element) =>
              element
                .getAnimations({ subtree: true })
                .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
                .length,
          ),
        ).toBe(0);
        expect(
          await grid(page).evaluate((element) =>
            element
              .getAnimations({ subtree: true })
              .filter((animation) => animation.effect?.getComputedTiming().endTime === Infinity)
              .every(
                (animation) =>
                  animation instanceof CSSAnimation &&
                  !(animation.effect as KeyframeEffect).target!.matches('[data-tile]'),
              ),
          ),
        ).toBe(true);
        await tile(page, id).locator('.tile__toggle').click();
        await waitForSettledAnimations(page, grid(page));
      }
    });

    test('animation : position et taille en 550 ms sur la courbe de la maquette, sortie différée', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;

      // Profil agrandi : sa place et sa taille changent ensemble.
      await tile(page, 'profile').locator('.tile__toggle').click();
      // Transitions des tuiles (pas celles du bouton pressé).
      const transitions = await grid(page).evaluate((element) =>
        element
          .getAnimations({ subtree: true })
          .filter((animation) =>
            (animation.effect as KeyframeEffect).target!.matches('[data-tile]'),
          )
          .map((animation) => {
            const timing = animation.effect!.getComputedTiming();
            return {
              property: (animation as CSSTransition).transitionProperty,
              out: (animation.effect as KeyframeEffect).target!.classList.contains(
                'tile-grid__tile--out',
              ),
              duration: timing.duration,
              delay: timing.delay,
              easing: timing.easing,
            };
          }),
      );
      const moving = transitions.filter(({ property }) => property !== 'visibility');
      // Seules bougent les propriétés qui changent (à 1024, le Profil garde son `top`), parmi la place
      // et la taille.
      const properties = moving.map(({ property }) => property);
      expect(properties).toEqual(expect.arrayContaining(['left', 'width']));
      for (const property of properties) {
        expect(['left', 'top', 'width', 'height']).toContain(property);
      }
      for (const transition of moving) {
        expect(transition).toMatchObject({
          duration: 550,
          delay: 0,
          easing: 'cubic-bezier(0.4, 0, 0.15, 1)',
        });
      }
      // Les tuiles sorties restent visibles pendant le mouvement, puis `visibility: hidden`.
      for (const transition of transitions.filter(({ property }) => property === 'visibility')) {
        expect(transition).toMatchObject({ out: true, duration: 0, delay: 550 });
      }
      await waitForSettledAnimations(page, grid(page));
    });

    test('mouvement réduit : aucune transition, géométrie finale tout de suite', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (!(await open(page, locale.path))) return;

      await tile(page, 'ai').locator('.tile__toggle').click();
      const durations = await grid(page).evaluate((element) =>
        element.getAnimations({ subtree: true }).map((animation) => {
          const timing = animation.effect!.getComputedTiming();
          return Number(timing.duration) + Number(timing.delay);
        }),
      );
      for (const duration of durations) expect(duration).toBeLessThan(1);
      await waitForSettledAnimations(page, grid(page));
      // Place et largeur de la tuile agrandie (sa hauteur est celle de son contenu, non lue ici).
      const expected = (await expectedLayout(page, 'ai')).tiles.ai.rect;
      const actual = (await rects(page)).ai;
      expectRect(actual, { ...expected, height: actual.height }, 'IA agrandie');
    });

    for (const theme of THEMES) {
      test(`axe WCAG 2.2 AA, thème ${theme} : mosaïque, XP agrandie, Profil agrandi`, async ({
        page,
      }) => {
        await storePreferences(page, { theme });
        if (!(await open(page, locale.path))) return;
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

        await expectAxeClean(page, `${theme}, mosaïque`);
        for (const id of ['experience', 'profile'] as const) {
          await tile(page, id).locator('.tile__toggle').click();
          await waitForSettledAnimations(page, grid(page));
          await expectAxeClean(page, `${theme}, ${id} agrandie`);
          await tile(page, id).locator('.tile__toggle').click();
          await waitForSettledAnimations(page, grid(page));
        }
      });
    }
  });
}
