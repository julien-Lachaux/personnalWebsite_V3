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

// Mosaïque du bureau (lot F6, D93) : toujours une section ouverte — le Profil au chargement —, les quatre
// autres en aperçus à droite (D68, D76) quand la colonne latérale tient (fenêtre d'au moins 1244 px), sinon
// poussées hors zone ; on change de section par le bouton d'une tuile latérale, un onglet de la barre du haut
// ou l'aperçu IA, et le focus va sur le contenu de la section ouverte. À chaque taille d'écran des
// maquettes, en français et en anglais, thèmes clair et sombre :
// - arrivée sur le Profil (fr, en, 1024, 1243, 1244 et 1440 px) et positions conformes à `computeLayout`,
//   dont les cas des captures de référence recalculés à la main (1280 et 1024) ;
// - aucun bouton « Vue d'ensemble » ni « Réduire » nulle part ;
// - ouverture par un aperçu, un onglet et l'aperçu IA, focus sur le contenu ; onglet courant (aria-current) ;
// - colonne latérale (≥ 1244 px) ou poussée hors zone ; Profil à la taille de texte normale qui défile (D41) ;
//   aucun recalcul après la fin de l'animation ;
// - axe WCAG 2.2 AA à l'arrivée et sur deux sections ouvertes ; mouvement réduit.
// Sous 1024 px, la vue par onglets est inchangée : chaque test le vérifie puis s'arrête.

const TILES: readonly TileId[] = ['profile', 'experience', 'projects', 'ai', 'recommendations'];

/** Tuiles à la hauteur de leur contenu quand elles sont ouvertes (les autres prennent toute la hauteur). */
const CONTENT_SIZED: readonly TileId[] = ['profile', 'recommendations'];

const LOCALES = {
  fr: {
    path: '/',
    tabs: ['Profil', 'XP', 'Projets', 'IA', 'Recos'],
    tileNames: ['Profil', 'Expérience', 'Projets', 'IA', 'Recommandations'],
    expand: (name: string) => `Agrandir ${name}`,
    explore: /Explorer ma méthode IA/,
    overview: 'Vue d’ensemble',
    collapse: /^Réduire /,
  },
  en: {
    path: '/en',
    tabs: ['Profile', 'XP', 'Projects', 'AI', 'Recs'],
    tileNames: ['Profile', 'Experience', 'Projects', 'AI', 'Recommendations'],
    expand: (name: string) => `Expand ${name}`,
    explore: /Explore my AI method/,
    overview: 'Overview',
    collapse: /^Collapse /,
  },
} as const;

type LocaleCode = keyof typeof LOCALES;

const THEMES = ['clair', 'sombre'] as const;

/** Fenêtres des cas recalculés à la main (lot 148 : posées par le test). */
const CAPTURE_VIEWPORTS = [
  { width: 1280, height: 844 },
  { width: 1024, height: 768 },
] as const;

/** Largeurs d'arrivée sur le Profil exigées par le brief (D93), posées par le test. */
const ARRIVAL_WIDTHS = [1024, 1243, 1244, 1440] as const;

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
 * Mise en page attendue : `computeLayout` avec les hauteurs du Profil et de Recos lues dans la page
 * (hauteur de contenu = hauteur naturelle à la largeur de la tuile, jamais réduite, D41).
 */
async function expectedLayout(page: Page, expanded: TileId): Promise<MosaicLayout> {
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
    contentHeight: (id, innerWidth) => {
      const height = heights.get(id);
      if (height === undefined) return undefined;
      void innerWidth;
      return Math.ceil(height + 0.5);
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

/** Vrai si la zone laisse une colonne latérale à côté de la section ouverte. */
async function hasSideColumn(page: Page): Promise<boolean> {
  const { width } = await zone(page);
  return Math.min(width, 1440) - 2 * GAP - EXPANDED_MAX_WIDTH - GAP >= 340;
}

/**
 * Ouvre la section `id` : bouton de sa tuile si elle est latérale et visible, onglet de la barre du
 * haut sinon (la section ouverte n'a pas de bouton, une tuile poussée est inerte — D93).
 */
async function openSection(
  page: Page,
  id: TileId,
  locale: (typeof LOCALES)[LocaleCode],
): Promise<void> {
  const button = tile(page, id).getByRole('button', {
    name: locale.expand(locale.tileNames[TILES.indexOf(id)]!),
    exact: true,
  });
  if (await button.isVisible()) await button.click();
  else await page.locator('.top-bar__nav button').nth(TILES.indexOf(id)).click();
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

    test('arrivée : le Profil est la section ouverte, positions conformes à computeLayout (D93)', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;

      // Tuile ouverte, onglet courant « Profil », aucune classe de vue d'ensemble.
      await expect(tile(page, 'profile')).toHaveClass(/tile-grid__tile--expanded/);
      const nav = page.locator('.top-bar__nav');
      await expect(nav.getByRole('button', { name: locale.tabs[0], exact: true })).toHaveAttribute(
        'aria-current',
        'true',
      );
      await expect(page.locator('.tile-grid--overview')).toHaveCount(0);
      await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(1);

      const expected = await expectedLayout(page, 'profile');
      const actual = await rects(page);
      for (const id of TILES) expectRect(actual[id], expected.tiles[id].rect, `arrivée, ${id}`);
    });

    test('aucun bouton « Vue d’ensemble » ni « Réduire » (D93)', async ({ page }) => {
      if (!(await open(page, locale.path))) return;

      await expect(
        page.getByRole('button', { name: locale.overview, exact: true }),
        'bouton « Vue d’ensemble »',
      ).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: locale.collapse }),
        'bouton « Réduire … »',
      ).toHaveCount(0);
      // La barre du haut n'a que les cinq onglets de section.
      await expect(page.locator('.top-bar__nav').getByRole('button')).toHaveCount(5);
      // La tuile ouverte n'a pas de bouton ; chaque tuile latérale a le sien (« Agrandir … »).
      await expect(tile(page, 'profile').locator('.tile__toggle')).toHaveCount(0);
      for (const id of TILES.slice(1)) {
        await expect(
          tile(page, id).getByRole('button', {
            name: locale.expand(locale.tileNames[TILES.indexOf(id)]!),
            exact: true,
          }),
        ).toBeVisible();
      }
    });

    for (const target of TILES) {
      test(`positions : ${target} ouverte, aperçus de la colonne latérale conformes à computeLayout (D68)`, async ({
        page,
      }) => {
        if (!(await open(page, locale.path))) return;
        if (!(await hasSideColumn(page))) return;

        // Bouton de la tuile latérale quand elle en a un, onglet de la barre du haut sinon.
        await openSection(page, target, locale);
        await waitForSettledAnimations(page, grid(page));
        const expected = await expectedLayout(page, target);
        const actual = await rects(page);
        for (const id of TILES.filter((other) => other !== target)) {
          expect(expected.tiles[id].placement, `${target} ouverte, ${id}`).toBe('side');
          expectRect(actual[id], expected.tiles[id].rect, `${target} ouverte, ${id}`);
        }
        expectRect(actual[target], expected.tiles[target].rect, `${target} ouverte`);
      });
    }

    test('ouverture par un aperçu de la colonne latérale : section ouverte, focus sur son contenu', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      if (!(await hasSideColumn(page))) return;

      const button = tile(page, 'experience').getByRole('button', {
        name: locale.expand(locale.tileNames[1]),
        exact: true,
      });
      await button.click();
      await waitForSettledAnimations(page, grid(page));

      await expect(tile(page, 'experience')).toHaveClass(/tile-grid__tile--expanded/);
      await expect(tile(page, 'experience').locator('.tile__toggle')).toHaveCount(0);
      await expect(page.locator('#section-experience')).toBeFocused();
      await expect(
        page.locator('.top-bar__nav').getByRole('button', { name: locale.tabs[1], exact: true }),
      ).toHaveAttribute('aria-current', 'true');
    });

    test('ouverture par un onglet de la barre du haut au clavier : focus sur le contenu, onglet courant', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      const tabs = page.locator('.top-bar__nav').getByRole('button');
      // Profil, XP, Projets, IA, Recos : Recos est le cinquième bouton (D93 : plus de « Vue d'ensemble »).
      await tabs.nth(4).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#section-recommendations')).toBeFocused();
      await expect(tile(page, 'recommendations')).toHaveClass(/tile-grid__tile--expanded/);
      await expect(tile(page, 'recommendations')).not.toHaveAttribute('inert');
      await expect(tabs.nth(4)).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('.top-bar__nav [aria-current="true"]')).toHaveCount(1);

      // Tab depuis le contenu : le prochain arrêt (lien source LinkedIn) est dans la tuile ouverte.
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(
          () => document.activeElement?.closest('[data-tile]')?.getAttribute('data-tile') ?? null,
        ),
      ).toBe('recommendations');
    });

    test('ouverture par l’aperçu IA : section IA ouverte, focus sur son contenu', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      if (!(await hasSideColumn(page))) return;

      await tile(page, 'ai')
        .locator('[data-preview]')
        .getByRole('button', { name: locale.explore })
        .click();
      await waitForSettledAnimations(page, grid(page));

      await expect(tile(page, 'ai')).toHaveClass(/tile-grid__tile--expanded/);
      await expect(page.locator('#section-ai')).toBeFocused();
      await expect(
        page.locator('.top-bar__nav').getByRole('button', { name: locale.tabs[3], exact: true }),
      ).toHaveAttribute('aria-current', 'true');
      // La page IA est le contenu de la section (D93 : toujours le contenu complet).
      await expect(tile(page, 'ai').locator('.ai-page')).toBeVisible();
    });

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
          // anglais (F12-BARRE : la barre ne passe plus sur deux lignes à 1024 en anglais).
          const width = page.viewportSize()!.width;
          const zones: Record<number, { width: number; height: number } | undefined> = {
            1280: { width: 1280, height: 788 },
            1024: { width: 1024, height: 712 },
          };
          expect(await zone(page), `zone à ${width} px (${code})`).toEqual(zones[width]);

          // D93 : à l'arrivée, le Profil est ouvert.
          const arrival = await rects(page);
          const expectedArrival = await expectedLayout(page, 'profile');
          if (width === 1280) {
            // Profil ouvert à gauche (868 px), colonne latérale de 376 px : XP, Projets, IA et Recos en
            // aperçus de même hauteur (764 + 12 = 776 en quatre parts de 194, gouttière ôtée : 182).
            // x, y et largeur exacts ; la hauteur est celle de computeLayout (contenu plafonné).
            expectRect(arrival.profile, expectedArrival.tiles.profile.rect, 'Profil');
            expect(arrival.profile.x).toBe(12);
            expect(arrival.profile.y).toBe(12);
            expect(arrival.profile.width).toBe(868);
            expectRect(arrival.experience, { x: 892, y: 12, width: 376, height: 182 }, 'XP');
            expectRect(arrival.projects, { x: 892, y: 206, width: 376, height: 182 }, 'Projets');
            expectRect(arrival.ai, { x: 892, y: 400, width: 376, height: 182 }, 'IA');
            expectRect(
              arrival.recommendations,
              { x: 892, y: 594, width: 376, height: 182 },
              'Recos',
            );

            await openSection(page, 'experience', locale);
            await waitForSettledAnimations(page, grid(page));
            const expanded = await rects(page);
            // XP de 868 px à gauche, pleine hauteur ; Profil, Projets, IA et Recos en aperçus (D68).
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

          // 1024 px : pas de colonne latérale, le Profil seul centré (x = 78), les autres poussées
          // hors zone : Profil précède XP dans TILE_ORDER → les autres à droite (x = 1024), même taille
          // que la tuile ouverte, pleine hauteur utile (D93).
          // x, y et largeur exacts ; la hauteur est celle de computeLayout (contenu plafonné).
          expectRect(arrival.profile, expectedArrival.tiles.profile.rect, 'Profil');
          expect(arrival.profile.x).toBe(78);
          expect(arrival.profile.y).toBe(12);
          expect(arrival.profile.width).toBe(868);
          for (const id of ['experience', 'projects', 'ai', 'recommendations'] as const) {
            expect(arrival[id].x).toBe(1024);
            expect(arrival[id].y).toBe(12);
            expect(arrival[id].width).toBe(868);
            expect(arrival[id].height).toBe(688);
          }

          // À 1024 px, XP est poussée (inerte, sans bouton) : on l'ouvre par l'onglet de la barre du haut.
          await openSection(page, 'experience', locale);
          await waitForSettledAnimations(page, grid(page));
          const expanded = await rects(page);
          // XP ouverte, centrée ; le Profil (qui précède XP) poussé à gauche, les autres à droite.
          expectRect(expanded.experience, { x: 78, y: 12, width: 868, height: 688 }, 'XP');
          expect(expanded.profile.x + expanded.profile.width).toBeLessThanOrEqual(0);
          expect(expanded.projects.x).toBeGreaterThanOrEqual(1024);
          expect(expanded.ai.x).toBeGreaterThanOrEqual(1024);
          expect(expanded.recommendations.x).toBeGreaterThanOrEqual(1024);
        });
      });
    }

    // Arrivée sur le Profil aux largeurs exigées par le brief (D93), fenêtre posée par le test.
    for (const width of ARRIVAL_WIDTHS) {
      test.describe(`arrivée à ${width} px`, () => {
        test.use({ viewport: { width, height: 844 } });
        test(`le Profil ouvert, seul centré ou avec la colonne latérale`, async ({ page }) => {
          expect(await open(page, locale.path), 'mosaïque affichée').toBe(true);
          await expect(tile(page, 'profile')).toHaveClass(/tile-grid__tile--expanded/);
          const actual = await rects(page);
          const expected = await expectedLayout(page, 'profile');
          for (const id of TILES)
            expectRect(actual[id], expected.tiles[id].rect, `${width} px, ${id}`);
          if (width >= 1244) {
            // Colonne latérale : 868 px à gauche, 4 aperçus à droite.
            expect(actual.profile.x).toBe(12);
            expect(actual.profile.width).toBe(868);
            for (const id of TILES.slice(1)) expect(actual[id].x).toBeGreaterThan(868);
          } else {
            // Pas de colonne latérale : Profil seul centré, les autres poussées hors zone.
            expect(actual.profile.x).toBeGreaterThan(0);
            for (const id of TILES.slice(1)) {
              const outside = actual[id].x + actual[id].width <= 0 || actual[id].x >= width;
              expect(outside, `${id} poussée hors zone à ${width} px`).toBe(true);
            }
          }
        });
      });
    }

    test('section ouverte au clavier : bouton d’une tuile latérale, focus sur le contenu', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      // Un seul parcours par le bouton d'une tuile latérale : il en faut une (colonne latérale).
      if (!(await hasSideColumn(page))) return;
      const nav = page.locator('.top-bar__nav');
      const button = tile(page, 'experience').locator('.tile__toggle');

      await button.focus();
      await page.keyboard.press('Enter');
      await expect(tile(page, 'experience')).toHaveClass(/tile-grid__tile--expanded/);
      await expect(page.locator('#section-experience')).toBeFocused();
      await expect(nav.getByRole('button', { name: locale.tabs[1], exact: true })).toHaveAttribute(
        'aria-current',
        'true',
      );
      // La tuile ouverte n'a plus de bouton ; la barre n'a plus « Vue d'ensemble ».
      await expect(button).toHaveCount(0);
      await waitForSettledAnimations(page, grid(page));
      const zoneWidth = (await zone(page)).width;
      const expandedWidth = Math.min(Math.min(zoneWidth, 1440) - 2 * GAP, EXPANDED_MAX_WIDTH);
      expect((await rects(page)).experience.width).toBeCloseTo(expandedWidth, 1);
    });

    test('colonne latérale ou poussée hors zone, tuiles sorties inertes', async ({ page }) => {
      if (!(await open(page, locale.path))) return;
      const side = await hasSideColumn(page);

      // Bouton de la tuile latérale si colonne, onglet de la barre du haut sinon (tuile poussée).
      await openSection(page, 'experience', locale);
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

      if (!(await hasSideColumn(page))) return;
      await openSection(page, 'experience', locale);
      await waitForSettledAnimations(page, grid(page));
      // D68 : XP ouverte, le Profil est un aperçu de la colonne latérale, à l'échelle 1 (D41) : corps
      // rogné, sans défilement ni arrêt de tabulation, jamais inerte.
      await expect(content).toHaveCSS('transform', 'none');
      await expect(body).not.toHaveAttribute('tabindex');
      await expect(body).not.toHaveAttribute('inert');
      await expect(body).toHaveCSS('overflow-y', 'hidden');
    });

    test('section ouverte : les quatre autres en aperçus de même hauteur dans la colonne latérale (D68)', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;
      if (!(await hasSideColumn(page))) return;

      await openSection(page, 'recommendations', locale);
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
        await openSection(page, id, locale);
        await waitForSettledAnimations(page, grid(page));
        const end = await rects(page);
        await page.waitForTimeout(300);
        expect(await rects(page), `${id} ouverte`).toEqual(end);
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
      }
    });

    test('animation : position et taille en 550 ms sur la courbe de la maquette, sortie différée', async ({
      page,
    }) => {
      if (!(await open(page, locale.path))) return;

      // Ouvrir l'XP : sa place et sa taille changent ensemble.
      await openSection(page, 'experience', locale);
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

      await openSection(page, 'ai', locale);
      const durations = await grid(page).evaluate((element) =>
        element.getAnimations({ subtree: true }).map((animation) => {
          const timing = animation.effect!.getComputedTiming();
          return Number(timing.duration) + Number(timing.delay);
        }),
      );
      for (const duration of durations) expect(duration).toBeLessThan(1);
      await waitForSettledAnimations(page, grid(page));
      // Place et largeur de la section ouverte (sa hauteur est celle de son contenu, non lue ici).
      const expected = (await expectedLayout(page, 'ai')).tiles.ai.rect;
      const actual = (await rects(page)).ai;
      expectRect(actual, { ...expected, height: actual.height }, 'IA ouverte');
    });

    for (const theme of THEMES) {
      test(`axe WCAG 2.2 AA, thème ${theme} : arrivée (Profil ouvert), XP ouverte, IA ouverte`, async ({
        page,
      }) => {
        await storePreferences(page, { theme });
        if (!(await open(page, locale.path))) return;
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

        await expectAxeClean(page, `${theme}, arrivée (Profil ouvert)`);
        for (const id of ['experience', 'ai'] as const) {
          await openSection(page, id, locale);
          await waitForSettledAnimations(page, grid(page));
          await expectAxeClean(page, `${theme}, ${id} ouverte`);
        }
      });
    }
  });
}
