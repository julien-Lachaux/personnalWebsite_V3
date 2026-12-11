import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Recette des maquettes V7 (lot 106, L106-01 ; SPEC v7 § 2.1, § 4.2 à § 4.4, § 5.1, § 6, § 12, § 13.6), à
// chaque taille d'écran des maquettes, en français et en anglais, sur les fixtures. Ce fichier complète
// les parcours existants sans les répéter : onglet actif coloré (shell), en-tête mobile (mobile-header),
// bande de défilement (scroll-hint-band, scroll-hint-focus), pied de la tuile IA (ai-tile-footer*),
// ouverture de la page IA à la souris et dernier lien du sommaire (status-ai), géométrie de la vue
// d'ensemble et d'XP agrandie (mosaic). Il vérifie :
// - l'ordre des cinq sections, nom accessible compris, dans le menu du haut ou les onglets du bas, et
//   le même ordre de lecture au clavier (Tab) ; dans la mosaïque, l'ordre des tuiles au clavier ;
// - la tuile Statut courte : pastille et ligne « format · lieu », tout le texte visible sans défiler
//   (« rien de coupé », texte à 100 %) ;
// - la paire Profil + Statut à l'agrandissement ; XP et IA agrandies sur toute la hauteur, Statut à la
//   hauteur de son contenu ;
// - la colonne latérale : XP montre d'abord le dernier poste, le schéma IA n'y est jamais visible ;
// - la page IA au clavier : « Explorer » (Entrée) ouvre le bloc et y met le focus, sommaire de sept
//   liens parcourus dans l'ordre (Tab) et suivis (Entrée), cibles de 44 px (onglets) ou 36 px (bureau),
//   sept parties numérotées, Nopillo en dernier, appel final aux couleurs de la section, pas de
//   pastille « à relire » ; titres h2 visibles de 30 px des onglets Statut et IA.
// Le mode se déduit de la largeur du projet : chaque test vérifie le comportement de la sienne.

/** Marge et gouttière de la mosaïque (SPEC v7 § 3.4). */
const GAP = 12;
/** Largeur maximale d'une tuile agrandie (spec v6 § 4.2). */
const EXPANDED_MAX_WIDTH = 868;
/** Place minimale de la colonne latérale (spec v6 § 4.2). */
const SIDE_MIN_WIDTH = 340;
/** Plafond de la mosaïque (SPEC v7 § 3.5). */
const MOSAIC_MAX_WIDTH = 1440;

const LOCALES = {
  fr: {
    path: '/',
    nav: 'Sections',
    overview: 'Vue d’ensemble',
    tabs: ['Profil', 'Statut', 'XP', 'IA', 'Recos'],
    expand: (name: string) => `Agrandir ${name}`,
    tileNames: ['Profil', 'Statut', 'Expérience', 'IA', 'Recommandations'],
    explore: /Explorer ma méthode IA/,
    toc: 'Sommaire de la page IA',
    contact: 'Lancer l’entretien',
    toReview: /à relire/i,
  },
  en: {
    path: '/en',
    nav: 'Sections',
    overview: 'Overview',
    tabs: ['Profile', 'Status', 'XP', 'AI', 'Recs'],
    expand: (name: string) => `Expand ${name}`,
    tileNames: ['Profile', 'Status', 'Experience', 'AI', 'Recommendations'],
    explore: /Explore my AI method/,
    toc: 'Contents of the AI page',
    contact: 'Start the interview',
    toReview: /to review|à relire/i,
  },
} as const;

type LocaleCode = keyof typeof LOCALES;

const TILES = ['profile', 'status', 'experience', 'ai', 'recommendations'] as const;
type TileId = (typeof TILES)[number];

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

function tile(page: Page, id: TileId): Locator {
  return page.locator(`[data-tile="${id}"]`);
}

async function box(locator: Locator): Promise<Box> {
  return locator.evaluate((element) => {
    const { top, bottom, left, right, width, height } = element.getBoundingClientRect();
    return { top, bottom, left, right, width, height };
  });
}

/** Mosaïque chargée et placée ; `false` sous 1024 px (onglets). */
async function openMosaic(page: Page, path: string): Promise<boolean> {
  await gotoMounted(page, path);
  if (tabsMode(page)) return false;
  await expect(page.locator('.tile-grid:not(.tile-grid--instant)')).toHaveCount(1);
  await waitForSettledAnimations(page);
  return true;
}

/** Agrandit une tuile par son bouton et attend la fin de l'animation. */
async function expand(page: Page, id: TileId, name: string): Promise<void> {
  await tile(page, id).getByRole('button', { name, exact: true }).click();
  await expect(tile(page, id)).toHaveClass(/tile-grid__tile--expanded/);
  await waitForSettledAnimations(page);
}

/** Vrai si la zone laisse une colonne latérale à côté de la tuile agrandie (sinon : poussée). */
async function hasSideColumn(page: Page): Promise<boolean> {
  const width = await page.locator('.tile-grid').evaluate((element) => element.clientWidth);
  return Math.min(width, MOSAIC_MAX_WIDTH) - 2 * GAP - EXPANDED_MAX_WIDTH - GAP >= SIDE_MIN_WIDTH;
}

/** Nom accessible de l'élément qui a le focus. */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    return (element?.getAttribute('aria-label') ?? element?.textContent ?? '').trim();
  });
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  test.describe(`recette V7, ${code} (${locale.path})`, () => {
    test('ordre des cinq sections : navigation et lecture au clavier', async ({ page }) => {
      await gotoMounted(page, locale.path);
      const names = tabsMode(page) ? [...locale.tabs] : [locale.overview, ...locale.tabs];
      const nav = tabsMode(page)
        ? page.getByRole('navigation', { name: locale.nav }).last()
        : page.getByRole('banner').getByRole('navigation', { name: locale.nav });
      const buttons = nav.getByRole('button');
      await expect(buttons).toHaveCount(names.length);
      for (const [index, name] of names.entries()) {
        await expect(buttons.nth(index)).toHaveAccessibleName(name);
      }

      // Lecture au clavier : Tab parcourt les entrées dans le même ordre.
      await buttons.first().focus();
      const visited = [await focusedName(page)];
      for (let step = 1; step < names.length; step += 1) {
        await page.keyboard.press('Tab');
        visited.push(await focusedName(page));
      }
      expect(visited).toEqual(names);

      if (tabsMode(page)) return;
      // Mosaïque : les tuiles se lisent au clavier dans l'ordre Profil, Statut, XP, IA, Recos.
      await expect(page.locator('[data-tile]')).toHaveCount(TILES.length);
      const order = await page
        .locator('[data-tile]')
        .evaluateAll((elements) => elements.map((element) => element.getAttribute('data-tile')));
      expect(order).toEqual([...TILES]);
      const toggles = locale.tileNames.map((name) =>
        page.getByRole('button', { name: locale.expand(name), exact: true }),
      );
      await toggles[0]!.focus();
      for (const toggle of toggles.slice(1)) {
        // Le contenu d'une tuile peut avoir ses propres arrêts : on avance jusqu'au bouton suivant.
        let reached = false;
        for (let step = 0; step < 80 && !reached; step += 1) {
          await page.keyboard.press('Tab');
          reached = await toggle.evaluate((element) => element === document.activeElement);
        }
        expect(reached, `${await toggle.getAttribute('aria-label')} atteint au clavier`).toBe(true);
      }
    });

    test('tuile Statut : pastille et ligne « format · lieu », rien de coupé', async ({ page }) => {
      if (!(await openMosaic(page, locale.path))) return;
      const status = tile(page, 'status');
      const body = status.locator('.tile__body');
      await expect(status.getByRole('heading', { name: /recherche|looking/i })).toHaveCount(0);
      await expect(status.locator('.status-pill')).toBeVisible();
      await expect(status.locator('.status-section__format-short')).toBeVisible();
      await expect(status.locator('.status-section__place')).toBeVisible();
      expect(await body.evaluate((element) => element.scrollTop)).toBe(0);

      // Chaque texte visible de la tuile tient dans la partie affichée du corps, sans défiler.
      const clipped = await body.evaluate((element) => {
        const frame = element.getBoundingClientRect();
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const outside: string[] = [];
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          const text = node.textContent?.trim() ?? '';
          const parent = node.parentElement;
          if (text === '' || (parent?.closest('.visually-hidden') ?? null) !== null) {
            continue;
          }
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects()) {
            if (rect.top < frame.top - 0.5 || rect.bottom > frame.bottom + 0.5) outside.push(text);
          }
        }
        return outside;
      });
      expect(clipped).toEqual([]);
    });

    test('paire Profil + Statut : l’autre vient dessous, à la même largeur', async ({ page }) => {
      if (!(await openMosaic(page, locale.path))) return;
      const profileContent = await box(
        tile(page, 'profile').locator('.tile-grid__content--profile'),
      );

      await expand(page, 'profile', locale.expand(locale.tileNames[0]));
      const profile = await box(tile(page, 'profile'));
      const statusBelow = await box(tile(page, 'status'));
      await expect(tile(page, 'status')).toBeVisible();
      await expect(tile(page, 'status')).not.toHaveAttribute('inert');
      expect(Math.abs(statusBelow.left - profile.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(statusBelow.width - profile.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(statusBelow.top - profile.bottom - GAP)).toBeLessThanOrEqual(1);

      await expand(page, 'status', locale.expand(locale.tileNames[1]));
      const grid = await box(page.locator('.tile-grid'));
      const status = await box(tile(page, 'status'));
      const room = grid.bottom - GAP - (status.bottom + GAP);
      if (room >= profileContent.height + 1) {
        // Les deux tiennent l'un sous l'autre : le Profil vient sous le Statut.
        const profileBelow = await box(tile(page, 'profile'));
        await expect(tile(page, 'profile')).not.toHaveAttribute('inert');
        expect(Math.abs(profileBelow.left - status.left)).toBeLessThanOrEqual(1);
        expect(Math.abs(profileBelow.width - status.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(profileBelow.top - status.bottom - GAP)).toBeLessThanOrEqual(1);
      } else {
        // Sinon le Profil ne recouvre pas le Statut agrandi.
        const other = await box(tile(page, 'profile'));
        const overlap =
          Math.max(0, Math.min(other.right, status.right) - Math.max(other.left, status.left)) *
          Math.max(0, Math.min(other.bottom, status.bottom) - Math.max(other.top, status.top));
        expect(overlap).toBe(0);
      }
    });

    test('hauteur agrandie : toute la zone pour XP et IA, le contenu pour Statut', async ({
      page,
    }) => {
      if (!(await openMosaic(page, locale.path))) return;
      const grid = await box(page.locator('.tile-grid'));

      for (const [id, name] of [
        ['experience', locale.tileNames[2]],
        ['ai', locale.tileNames[3]],
      ] as const) {
        await expand(page, id, locale.expand(name));
        const expanded = await box(tile(page, id));
        expect(Math.abs(expanded.top - grid.top - GAP), `${id} : haut`).toBeLessThanOrEqual(1);
        expect(Math.abs(grid.bottom - GAP - expanded.bottom), `${id} : bas`).toBeLessThanOrEqual(1);
        // Retour à la vue d'ensemble : au petit portable, les autres tuiles sont poussées et inertes.
        await page.getByRole('button', { name: locale.overview, exact: true }).click();
        await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(0);
        await waitForSettledAnimations(page);
      }

      await expand(page, 'status', locale.expand(locale.tileNames[1]));
      const body = tile(page, 'status').locator('.tile__body');
      // Hauteur du contenu : le corps ne défile pas et ne laisse aucune bande vide sous le contenu.
      const fit = await body.evaluate((element) => {
        const style = getComputedStyle(element);
        const inner =
          element.clientHeight -
          Number.parseFloat(style.paddingTop) -
          Number.parseFloat(style.paddingBottom);
        const content = [...element.children].reduce(
          (sum, child) => Math.max(sum, child.getBoundingClientRect().bottom),
          element.getBoundingClientRect().top + Number.parseFloat(style.paddingTop),
        );
        return {
          overflow: element.scrollHeight - element.clientHeight,
          blank:
            element.getBoundingClientRect().top +
            Number.parseFloat(style.paddingTop) +
            inner -
            content,
        };
      });
      expect(fit.overflow).toBeLessThanOrEqual(1);
      // Arrondi de la mise en page : contenu mesuré arrondi au pixel supérieur après + 0,5 px (jusqu'à
      // 1,5 px) et décor de 48,5 px compté 48 (`TILE_CHROME`) : au plus 2 px et une fraction de vide.
      expect(fit.blank).toBeGreaterThanOrEqual(-1);
      expect(fit.blank).toBeLessThan(2.5);
      const status = await box(tile(page, 'status'));
      expect(status.bottom).toBeLessThan(grid.bottom - GAP - 1);
    });

    test('colonne latérale : XP montre d’abord le dernier poste, schéma IA jamais visible', async ({
      page,
    }) => {
      if (!(await openMosaic(page, locale.path))) return;
      if (!(await hasSideColumn(page))) return;
      const cards = tile(page, 'experience').getByRole('article');
      const latest = (await cards.first().getByRole('heading', { level: 3 }).textContent()) ?? '';
      expect(latest.trim()).not.toBe('');

      for (const [id, name] of [
        ['profile', locale.tileNames[0]],
        ['status', locale.tileNames[1]],
        ['recommendations', locale.tileNames[4]],
      ] as const) {
        await expand(page, id, locale.expand(name));
        const xp = tile(page, 'experience');
        await expect(xp).toHaveClass(/tile-grid__tile--side/);
        // XP : la liste commence en haut, par le premier poste de la liste (le plus récent).
        const list = xp.locator('.experience-section__list');
        expect(await list.evaluate((element) => element.scrollTop)).toBe(0);
        const heading = xp.getByRole('article').first().getByRole('heading', { level: 3 });
        await expect(heading).toHaveText(latest);
        const frame = await box(list);
        const title = await box(heading);
        expect(title.top, `${id} agrandi : titre du dernier poste visible`).toBeGreaterThanOrEqual(
          frame.top - 0.5,
        );
        expect(title.bottom).toBeLessThanOrEqual(frame.bottom + 0.5);

        // IA : aucun pixel du schéma dans la tuile telle qu'elle est affichée.
        const visibleDiagram = await tile(page, 'ai').evaluate((element) => {
          const diagram = element.querySelector('.ai-tile__diagram');
          if (diagram === null) return 0;
          const frameBox = element.getBoundingClientRect();
          const boxes = diagram.getBoundingClientRect();
          if (getComputedStyle(diagram).visibility === 'hidden') return 0;
          const width = Math.min(frameBox.right, boxes.right) - Math.max(frameBox.left, boxes.left);
          const height =
            Math.min(frameBox.bottom, boxes.bottom) - Math.max(frameBox.top, boxes.top);
          return Math.max(0, width) * Math.max(0, height);
        });
        expect(visibleDiagram, `${id} agrandi : schéma IA visible`).toBe(0);

        await page.getByRole('button', { name: locale.overview, exact: true }).click();
        await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(0);
        await waitForSettledAnimations(page);
      }
    });

    test('page IA au clavier : Explorer, sommaire, sept parties, appel final', async ({ page }) => {
      await gotoMounted(page, locale.path);
      const ai = page.locator('#section-ai');

      if (tabsMode(page)) {
        // Onglets Statut puis IA : titre h2 visible de 30 px (SPEC v7 § 3.1) ; l'onglet IA est la page.
        const nav = page.getByRole('navigation', { name: locale.nav }).last();
        for (const [index, id] of [
          [1, '#section-status'],
          [3, '#section-ai'],
        ] as const) {
          await nav.getByRole('button', { name: locale.tabs[index], exact: true }).click();
          await waitForSettledAnimations(page);
          const heading = page
            .locator(id)
            .getByRole('heading', { level: 2, name: locale.tabs[index], exact: true });
          await expect(heading).toBeVisible();
          await expect(heading).toHaveCSS('font-size', '30px');
        }
      } else {
        const explore = tile(page, 'ai').getByRole('button', { name: locale.explore });
        await explore.focus();
        await page.keyboard.press('Enter');
        await expect(tile(page, 'ai')).toHaveClass(/tile-grid__tile--expanded/);
        await waitForSettledAnimations(page);
        await expect(ai).toBeFocused();
      }

      // Sommaire : sept liens, parcourus dans l'ordre au clavier.
      const toc = ai.getByRole('navigation', { name: locale.toc });
      const links = toc.getByRole('link');
      await expect(links).toHaveCount(7);
      const height = tabsMode(page) ? 44 : 36;
      for (let index = 0; index < 7; index += 1) {
        expect((await box(links.nth(index))).height).toBeGreaterThanOrEqual(height - 0.5);
      }
      await links.first().focus();
      for (let index = 1; index < 7; index += 1) {
        await page.keyboard.press('Tab');
        await expect(links.nth(index)).toBeFocused();
      }

      // Chaque lien mène à sa partie : étiquette numérotée et titre h3 de 24 px sous 1024 px, 22 px au
      // bureau (planches, décision de Julien du 11 déc. 2026, L106-09).
      const parts: string[] = [];
      for (let index = 0; index < 7; index += 1) {
        const link = links.nth(index);
        const href = (await link.getAttribute('href')) ?? '';
        expect(href).toMatch(/^#./);
        await link.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        const target = page.locator(href);
        await expect(target).toBeInViewport();
        await expect(target).toContainText(new RegExp(`^\\s*0${index + 1} · `));
        const title = target.getByRole('heading', { level: 3 }).first();
        await expect(title).toHaveCSS('font-size', tabsMode(page) ? '24px' : '22px');
        parts.push(href);
      }
      // Nopillo, « dans le produit », en dernier.
      expect(parts.at(-1)).toMatch(/product$/);

      // Appel final aux couleurs de la section ; pas de pastille « à relire ».
      const contact = ai.getByRole('link', { name: locale.contact });
      await expect(contact).toHaveCount(1);
      const colors = await contact.evaluate((element) => {
        const probe = (variable: string): string => {
          const span = document.createElement('span');
          span.style.color = `var(${variable})`;
          document.body.append(span);
          const color = getComputedStyle(span).color;
          span.remove();
          return color;
        };
        const style = getComputedStyle(element);
        return {
          background: style.backgroundColor,
          color: style.color,
          ia: probe('--ia'),
          iaOn: probe('--ia-on'),
        };
      });
      expect(colors.background).toBe(colors.ia);
      expect(colors.color).toBe(colors.iaOn);
      await expect(ai).not.toContainText(locale.toReview);
    });
  });
}
