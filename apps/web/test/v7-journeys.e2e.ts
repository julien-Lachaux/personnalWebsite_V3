import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Recette des maquettes V7 (lot 106, L106-01 ; SPEC v7 § 2.1, § 4.2 à § 4.4, § 5.1, § 6, § 12, § 13.6), à
// chaque taille d'écran des maquettes, en français et en anglais, sur les fixtures. Ce fichier complète
// les parcours existants sans les répéter : onglet actif coloré (shell), en-tête mobile (mobile-header),
// bande de défilement (scroll-hint-band, scroll-hint-focus), ouverture de la page IA à la souris et
// dernier lien du sommaire (status-ai), géométrie à l'arrivée (Profil ouvert, D93) et d'XP ouverte
// (mosaic). Il vérifie :
// - l'ordre des sections (D73 : Profil, XP, IA, Recos ; le Statut n'est plus une section, D72), nom
//   accessible compris, dans le menu du haut ou les onglets du bas, et le même ordre de lecture au
//   clavier (Tab) ; dans la mosaïque, l'ordre des tuiles au clavier ;
// - XP et IA agrandies sur toute la hauteur ;
// - la colonne latérale : XP montre d'abord le dernier poste, le schéma IA y est visible (aperçu de la
//   maquette, D63 et D68) ;
// - la page IA au clavier : « Explorer » (Entrée) ouvre le bloc et y met le focus, accroche en h2 sans
//   sommaire, six parties numérotées 01 à 06, Nopillo en dernier, « Voir tous les projets » puis appel
//   final atteints par Tab, ce dernier aux couleurs de la section, pas de pastille « à relire » ; titre
//   h2 visible de 30 px de l'onglet IA.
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
    tabs: ['Profil', 'XP', 'Projets', 'IA', 'Recos'],
    expand: (name: string) => `Agrandir ${name}`,
    tileNames: ['Profil', 'Expérience', 'Projets', 'IA', 'Recommandations'],
    explore: /Explorer ma méthode IA/,
    toc: 'Sommaire de la page IA',
    contact: 'Me contacter',
    projects: 'Voir tous les projets',
    toReview: /à relire/i,
  },
  en: {
    path: '/en',
    nav: 'Sections',
    tabs: ['Profile', 'XP', 'Projects', 'AI', 'Recs'],
    expand: (name: string) => `Expand ${name}`,
    tileNames: ['Profile', 'Experience', 'Projects', 'AI', 'Recommendations'],
    explore: /Explore my AI method/,
    toc: 'Contents of the AI page',
    contact: 'Contact me',
    projects: 'See all projects',
    toReview: /to review|à relire/i,
  },
} as const;

type LocaleCode = keyof typeof LOCALES;

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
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
    test('ordre des sections (D73, D93) : navigation et lecture au clavier', async ({ page }) => {
      await gotoMounted(page, locale.path);
      // D93 : cinq onglets partout, plus de « Vue d'ensemble » au bureau.
      const names = [...locale.tabs];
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
      // Mosaïque : les tuiles se lisent au clavier dans l'ordre Profil, XP, Projets, IA, Recos.
      await expect(page.locator('[data-tile]')).toHaveCount(TILES.length);
      const order = await page
        .locator('[data-tile]')
        .evaluateAll((elements) => elements.map((element) => element.getAttribute('data-tile')));
      expect(order).toEqual([...TILES]);
      // Sans colonne latérale, les tuiles latérales sont poussées (inertes) : pas de bouton.
      if (!(await hasSideColumn(page))) return;
      // D93 : au chargement le Profil est ouvert (sans bouton « Agrandir ») ; les quatre autres
      // tuiles latérales l'ont, et il est atteignable au clavier.
      const toggles = locale.tileNames
        .slice(1)
        .map((name) => page.getByRole('button', { name: locale.expand(name), exact: true }));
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

    test('hauteur agrandie : toute la zone pour XP, Projets et IA (SPEC v8 § V8-3)', async ({
      page,
    }) => {
      if (!(await openMosaic(page, locale.path))) return;
      const grid = await box(page.locator('.tile-grid'));

      for (const [id, name] of [
        ['experience', locale.tileNames[1]],
        ['projects', locale.tileNames[2]],
        ['ai', locale.tileNames[3]],
      ] as const) {
        await expand(page, id, locale.expand(name));
        const expanded = await box(tile(page, id));
        expect(Math.abs(expanded.top - grid.top - GAP), `${id} : haut`).toBeLessThanOrEqual(1);
        expect(Math.abs(grid.bottom - GAP - expanded.bottom), `${id} : bas`).toBeLessThanOrEqual(1);
        // Retour au Profil (D93 : toujours une section ouverte) : au petit portable, les autres tuiles
        // sont poussées et inertes.
        await page.getByRole('button', { name: locale.tabs[0], exact: true }).click();
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
        await expect(page.locator('.tile-grid__tile--expanded')).toHaveCount(1);
        await waitForSettledAnimations(page);
      }
    });

    test('colonne latérale : XP montre d’abord le dernier poste, schéma IA visible', async ({
      page,
    }) => {
      if (!(await openMosaic(page, locale.path))) return;
      if (!(await hasSideColumn(page))) return;
      // D93 : au chargement, XP est un aperçu de la colonne latérale (son contenu complet est monté
      // mais masqué) ; le dernier poste se lit dans la liste de la section.
      const latest =
        (await page.locator('#section-experience article h3').first().textContent()) ?? '';
      expect(latest.trim()).not.toBe('');

      // D93 : au chargement le Profil est déjà ouvert et XP est latérale ; on ouvre Projets, IA et
      // Recos par leur bouton de tuile latérale, XP reste un aperçu de la colonne.
      for (const [id, name] of [
        ['projects', locale.tileNames[2]],
        ['ai', locale.tileNames[3]],
        ['recommendations', locale.tileNames[4]],
      ] as const) {
        await expand(page, id, locale.expand(name));
        const xp = tile(page, 'experience');
        await expect(xp).toHaveClass(/tile-grid__tile--side/);
        // XP (D76) : l'aperçu limité commence par le poste le plus récent, celui de la liste de la section
        // (tirée des données), et son titre est visible dans la tuile.
        const preview = xp.locator('[data-preview]');
        expect(await preview.evaluate((element) => element.scrollTop)).toBe(0);
        const heading = preview.locator('.experience-preview__title').first();
        await expect(heading).toHaveText(latest.trim());
        const frame = await box(preview);
        const title = await box(heading);
        expect(title.top, `${id} agrandi : titre du dernier poste visible`).toBeGreaterThanOrEqual(
          frame.top - 0.5,
        );
        expect(title.bottom).toBeLessThanOrEqual(frame.bottom + 0.5);

        // IA latérale (id ≠ ai) : le schéma est dans l'aperçu limité (D63 et D76) ; IA ouverte, il
        // est dans la page IA (couvert par ai-diagram-visible.e2e.ts).
        if (id !== 'ai') {
          const visibleDiagram = await tile(page, 'ai').evaluate((element) => {
            const diagram = element.querySelector('[data-preview] .ai-diagram');
            if (diagram === null) return 0;
            const frameBox = element.getBoundingClientRect();
            const boxes = diagram.getBoundingClientRect();
            if (getComputedStyle(diagram).visibility === 'hidden') return 0;
            const width =
              Math.min(frameBox.right, boxes.right) - Math.max(frameBox.left, boxes.left);
            const height =
              Math.min(frameBox.bottom, boxes.bottom) - Math.max(frameBox.top, boxes.top);
            return Math.max(0, width) * Math.max(0, height);
          });
          expect(visibleDiagram, `${id} ouverte : schéma IA visible dans l’aperçu`).toBeGreaterThan(
            0,
          );
        }

        // D93 : retour au Profil, toujours une section ouverte.
        await page.getByRole('button', { name: locale.tabs[0], exact: true }).click();
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
        await waitForSettledAnimations(page);
      }
    });

    test('page IA au clavier : Explorer, accroche h2, six parties 01 à 06, appel final', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      const ai = page.locator('#section-ai');

      if (tabsMode(page)) {
        // Onglet IA : titre h2 visible de 30 px (SPEC v7 § 3.1) ; l'onglet IA est la page.
        const nav = page.getByRole('navigation', { name: locale.nav }).last();
        for (const [index, id] of [[3, '#section-ai']] as const) {
          await nav.getByRole('button', { name: locale.tabs[index], exact: true }).click();
          await waitForSettledAnimations(page);
          const heading = page
            .locator(id)
            .getByRole('heading', { level: 2, name: locale.tabs[index], exact: true });
          await expect(heading).toBeVisible();
          await expect(heading).toHaveCSS('font-size', '30px');
        }
      } else if (await hasSideColumn(page)) {
        // Colonne latérale : l'aperçu IA garde le bouton « Explorer » (D93).
        const explore = tile(page, 'ai')
          .locator('[data-preview]')
          .getByRole('button', { name: locale.explore });
        await explore.focus();
        await page.keyboard.press('Enter');
        await expect(tile(page, 'ai')).toHaveClass(/tile-grid__tile--expanded/);
        await waitForSettledAnimations(page);
        await expect(ai).toBeFocused();
      } else {
        // Pas de colonne latérale : l'aperçu IA est poussé hors zone, on passe par l'onglet IA.
        const tab = page
          .locator('.top-bar__nav')
          .getByRole('button', { name: locale.tabs[3], exact: true });
        await tab.focus();
        await page.keyboard.press('Enter');
        await expect(tile(page, 'ai')).toHaveClass(/tile-grid__tile--expanded/);
        await waitForSettledAnimations(page);
        await expect(ai).toBeFocused();
      }

      // Pas de sommaire (SPEC v8 § V8-8) : l'accroche est un h2, puis six parties.
      await expect(ai.getByRole('navigation', { name: locale.toc })).toHaveCount(0);
      await expect(ai.locator('.ai-page').getByRole('heading', { level: 2 })).toHaveCount(1);
      const parts = ai.locator('section.ai-part');
      await expect(parts).toHaveCount(6);

      // Six parties numérotées 01 à 06, titre h3 de 24 px sous 1024 px, 26 px au bureau (planches v8,
      // D84), Nopillo (« dans le produit ») en dernier.
      for (let index = 0; index < 6; index += 1) {
        const target = parts.nth(index);
        await target.scrollIntoViewIfNeeded();
        await expect(target).toContainText(new RegExp(`^\\s*0${index + 1} · `));
        const title = target.getByRole('heading', { level: 3 }).first();
        await expect(title).toHaveCSS('font-size', tabsMode(page) ? '24px' : '26px');
      }
      await expect(parts.last()).toHaveAttribute('id', /product$/);

      // Au clavier, le premier contrôle de la page est le bouton vers Projets, sous les exemples
      // (carte 155), puis l'appel final : les autres parties n'en ont aucun.
      const contact = ai.getByRole('link', { name: locale.contact });
      await expect(contact).toHaveCount(1);
      const projects = ai.getByRole('button', { name: locale.projects, exact: true });
      await expect(projects).toHaveCount(1);
      await expect(ai.locator('.ai-overview__projects')).toHaveCount(1);
      await page.evaluate(() => {
        const start = document.querySelector('#section-ai');
        if (start instanceof HTMLElement) {
          start.setAttribute('tabindex', '-1');
          start.focus();
        }
      });
      await page.keyboard.press('Tab');
      await expect(projects).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(contact).toBeFocused();

      // Appel final aux couleurs de la section ; pas de pastille « à relire ».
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
