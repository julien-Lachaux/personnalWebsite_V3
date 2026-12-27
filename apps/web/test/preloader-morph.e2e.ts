import { expect, test, type Page } from '@playwright/test';

import { tabsMode } from './support/e2e.js';

// Préloader « sauts en une seule masse » (carte Trello 188, lot 156) : sur `/` et `/en`, dans les
// trois projets (mobile-390, tablette-834, fullhd-1920). L'horloge de la page est simulée avant tout
// script (`document.timeline` remplacé par un `currentTime` réglable) : à chaque instant mesuré, on
// règle le temps puis on laisse passer une image, le composant ne met à jour les tracés que dans son
// unique `requestAnimationFrame`.

const CLASS = 'preloading';
/** `PRELOADER_ELASTIC_TIMELINE.fadeStart` (carte 188, table « Après »), figé ici comme dans les autres parcours. */
const FADE_START = 3864;
/** Instant du vol du 2e saut où la goutte est encore au centre (q = 205/713 < splitStick 0,4). */
const SPLIT = 1700;

declare global {
  interface Window {
    __setTime?: (ms: number) => void;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    // Horloge simulée : `currentTime` réglable, 0 au chargement (origine de la chorégraphie = 0).
    let time = 0;
    Object.defineProperty(document, 'timeline', {
      configurable: true,
      get: () => ({ currentTime: time }),
    });
    window.__setTime = (ms: number) => {
      time = ms;
    };
  });
});

/** Charge la page et attend le premier tracé des formes. */
async function playing(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForFunction(() =>
    document.querySelector('.site-preloader__shape .site-preloader__shape-fill')?.getAttribute('d'),
  );
}

/** Règle l'horloge simulée à `t` ms et laisse passer une image (le tracé est mis à jour). */
async function seek(page: Page, t: number): Promise<void> {
  await page.evaluate((ms) => window.__setTime!(ms), t);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

for (const path of ['/', '/en']) {
  test.describe(`${path}`, () => {
    test('six formes tracées à 1 600 ms', async ({ page }) => {
      await playing(page, path);
      await seek(page, 1600);
      const count = await page.evaluate(
        () => document.querySelectorAll('.site-preloader__shape').length,
      );
      expect(count).toBe(6);
    });

    test('à fadeStart, chaque forme avec cible couvre son bloc ou sa fenêtre à moins de 1 px', async ({
      page,
    }) => {
      await playing(page, path);
      await seek(page, FADE_START);
      // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
      const measured = await page.evaluate((tabs) => {
        const boxOf = (element: Element): Box => {
          const rect = element.getBoundingClientRect();
          return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
        };
        const shapes = [...document.querySelectorAll<SVGElement>('.site-preloader__shape')];
        // Formes avec cible : opacité non nulle à l'arrivée.
        const fills = shapes
          .filter((svg) => Number(svg.getAttribute('opacity') ?? '1') > 0)
          .map((svg) => {
            const path = svg.querySelector<SVGGraphicsElement>('.site-preloader__shape-fill');
            if (path === null) throw new Error('forme sans tracé de remplissage');
            const box = path.getBBox();
            // Le contour est le remplissage élargi de 1,5 px (inset de `outline`) : sa boîte couvre la cible.
            return { x: box.x - 1.5, y: box.y - 1.5, width: box.width + 3, height: box.height + 3 };
          });
        const targets: Box[] = [];
        if (tabs) {
          // Les quatre blocs de l'interface, de haut en bas.
          for (const selector of [
            '.mobile-header',
            '.app-shell__main',
            '.action-bar',
            '.bottom-nav',
          ]) {
            const element = document.querySelector(selector);
            if (element === null) throw new Error(`bloc absent de la page : ${selector}`);
            targets.push(boxOf(element));
          }
        } else {
          // Au bureau : la barre du haut et les fenêtres du PREMIER sélecteur présent dans la
          // page, comme le composant (`windowsOf`) : `[data-tile]`, sinon `.app-shell__section`,
          // sinon `.annex-page__window`.
          const bar = document.querySelector('.top-bar');
          if (bar === null) throw new Error('barre du haut absente');
          targets.push(boxOf(bar));
          const windowSelector =
            document.querySelector('[data-tile]') !== null
              ? '[data-tile]'
              : document.querySelector('.app-shell__section') !== null
                ? '.app-shell__section'
                : '.annex-page__window';
          for (const element of document.querySelectorAll(windowSelector)) {
            const rect = element.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) targets.push(boxOf(element));
          }
        }
        return { fills, targets };
      }, tabsMode(page));

      // D'abord que tout existe : autant de formes avec cible que de cibles — quatre blocs en
      // mobile et tablette, la barre et les cinq tuiles visibles au bureau (6 formes tracées).
      const tabs = tabsMode(page);
      expect(measured.targets.length).toBe(tabs ? 4 : 6);
      expect(measured.fills).toHaveLength(tabs ? 4 : 6);
      for (const fill of measured.fills) {
        const gap = Math.min(
          ...measured.targets.map((target) =>
            Math.max(
              Math.abs(target.x - fill.x),
              Math.abs(target.y - fill.y),
              Math.abs(target.width - fill.width),
              Math.abs(target.height - fill.height),
            ),
          ),
        );
        expect(gap, JSON.stringify(fill)).toBeLessThan(1);
      }
    });

    test('une seule masse à la division : la goutte centrale est dans les six remplissages', async ({
      page,
    }) => {
      await playing(page, path);
      await seek(page, SPLIT);
      const state = await page.evaluate(() => {
        const origin = document.querySelector<HTMLElement>('.site-preloader__origin');
        if (origin === null) throw new Error('cercle d’origine absent');
        // Le sol est le bas du cercle d'origine ; à 1 700 ms la goutte y est encore, au centre.
        // Le composant cache le cercle au premier tracé : réaffiché le temps de la mesure, avec la
        // même boîte de mise en page que lui (`offsetTop + offsetHeight` est son sol).
        const hidden = origin.hidden;
        origin.hidden = false;
        const ground = origin.offsetTop + origin.offsetHeight;
        origin.hidden = hidden;
        if (ground === 0) throw new Error('cercle d’origine sans boîte');
        const point = new DOMPoint(innerWidth / 2, ground - 10);
        const shapes = [...document.querySelectorAll('.site-preloader__shape')];
        return {
          count: shapes.length,
          fusionFills: document.querySelectorAll(
            '.site-preloader__fusion .site-preloader__shape-fill',
          ).length,
          // Les tracés s'inclinent vers leur carré : le point le plus bas n'est pas au centre,
          // c'est l'appartenance au remplissage qui compte.
          inside: shapes.map((svg) => {
            const path = svg.querySelector<SVGGeometryElement>('.site-preloader__shape-fill');
            if (path === null) throw new Error('forme sans tracé de remplissage');
            return path.isPointInFill(point);
          }),
        };
      });
      expect(state.count).toBe(6);
      // La fusion redessine les six remplissages pendant le 2e vol.
      expect(state.fusionFills).toBe(6);
      // Le point (centre de l'écran, sol − 10 px) est à l'intérieur du remplissage des SIX formes.
      expect(state.inside).toEqual([true, true, true, true, true, true]);
    });

    test('Échap ferme la surcouche', async ({ page }) => {
      await page.goto(path);
      await page.waitForFunction((cls) => document.documentElement.classList.contains(cls), CLASS);
      await page.keyboard.press('Escape');
      await page.waitForFunction((cls) => !document.documentElement.classList.contains(cls), CLASS);
      await expect(page.locator('.site-preloader')).toBeHidden();
    });

    test('un clic ferme la surcouche', async ({ page }) => {
      await page.goto(path);
      await page.waitForFunction((cls) => document.documentElement.classList.contains(cls), CLASS);
      const viewport = page.viewportSize()!;
      await page.mouse.click(viewport.width / 2, viewport.height / 2);
      await page.waitForFunction((cls) => !document.documentElement.classList.contains(cls), CLASS);
      await expect(page.locator('.site-preloader')).toBeHidden();
    });

    test('un toucher ferme la surcouche', async ({ page }, testInfo) => {
      await page.goto(path);
      await page.waitForFunction((cls) => document.documentElement.classList.contains(cls), CLASS);
      if (testInfo.project.use.hasTouch === true) {
        // Projet tactile : le vrai toucher.
        const viewport = page.viewportSize()!;
        await page.touchscreen.tap(viewport.width / 2, viewport.height / 2);
      } else {
        // Au bureau, `touchscreen` exige un projet tactile : un appui tactile est envoyé depuis
        // la page.
        await page.evaluate(() => {
          document.body.dispatchEvent(
            new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }),
          );
        });
      }
      await page.waitForFunction((cls) => !document.documentElement.classList.contains(cls), CLASS);
      await expect(page.locator('.site-preloader')).toBeHidden();
    });

    test('HTML reçu : aucun attribut style dans la surcouche de la page générée', async ({
      page,
    }) => {
      const response = await page.goto(path);
      const html = await response!.text();
      const styled = await page.evaluate((source) => {
        const doc = new DOMParser().parseFromString(source, 'text/html');
        return [...doc.querySelectorAll('.site-preloader, .site-preloader *')]
          .filter((element) => element.hasAttribute('style'))
          .map((element) => element.outerHTML.slice(0, 120));
      }, html);
      expect(styled).toEqual([]);
    });

    test('surcouche aria-hidden, aucun élément focalisable', async ({ page }) => {
      await playing(page, path);
      const state = await page.evaluate(() => ({
        ariaHidden: document.querySelector('.site-preloader')?.getAttribute('aria-hidden') ?? null,
        focusable: document.querySelectorAll(
          '.site-preloader a, .site-preloader button, .site-preloader input, ' +
            '.site-preloader select, .site-preloader textarea, .site-preloader [tabindex]',
        ).length,
      }));
      expect(state.ariaHidden).toBe('true');
      expect(state.focusable).toBe(0);
    });

    test.describe('mouvement réduit par le système', () => {
      test.use({ reducedMotion: 'reduce' });

      test('rien n’est animé, la surcouche n’est jamais affichée', async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState('load');
        expect(
          await page.evaluate((cls) => document.documentElement.classList.contains(cls), CLASS),
        ).toBe(false);
        await expect(page.locator('.site-preloader')).toBeHidden();
      });
    });
  });
}
