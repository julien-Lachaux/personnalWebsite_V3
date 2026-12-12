import { expect, test, type Page } from '@playwright/test';

import type { Rect } from '../app/domain/layout-types.js';
import { gotoMounted, storePreferences, waitForSettledAnimations } from './support/e2e.js';

// Tuile IA à 3 colonnes avant le montage (L113-R1, recette du lot 113 ; D49, L113-01) : la page générée
// réserve déjà la hauteur réelle du bouton « Explorer », qui passe sur deux lignes avec un grand texte et
// l'espacement augmenté (WCAG 1.4.12). À 1920 px, en français et en anglais, aux réglages par défaut, texte
// 130 %, espacement augmenté et les deux ensemble : la tuile IA, Recos et le bouton avant le montage
// (application bloquée : seul le script de thème s'exécute) sont à leur place montée, à l'arrondi d'une
// hauteur de contenu près (moins de 3 px, comme `hydration-shift`) ; avant le montage, le bouton ne
// recouvre pas le texte de la tuile. Les autres projets n'ont pas la largeur demandée.

const WIDTH = 1920;
const PATHS = ['/', '/en'] as const;
const SETTINGS = [
  { textSize: 100, textSpacing: false },
  { textSize: 130, textSpacing: false },
  { textSize: 100, textSpacing: true },
  { textSize: 130, textSpacing: true },
] as const;
/** Écart admis (px) : arrondi d'une hauteur de contenu par la mise en page. */
const ROUNDING = 3;

interface Snapshot {
  ai: Rect;
  recommendations: Rect;
  button: Rect;
  /** Bas du dernier paragraphe de la tuile IA, dans le repère de la page. */
  textBottom: number;
}

async function snapshot(page: Page): Promise<Snapshot> {
  return page.locator('.tile-grid').evaluate((grid: HTMLElement) => {
    const rect = (element: Element): Rect => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const ai = grid.querySelector('[data-tile="ai"]')!;
    return {
      ai: rect(ai),
      recommendations: rect(grid.querySelector('[data-tile="recommendations"]')!),
      button: rect(ai.querySelector('.ai-tile__button')!),
      textBottom: ai.querySelector('.ai-tile__text')!.getBoundingClientRect().bottom,
    };
  });
}

function expectClose(actual: Rect, expected: Rect, label: string): void {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(actual[key] - expected[key]), `${label} : ${key}`).toBeLessThan(ROUNDING);
  }
}

for (const path of PATHS) {
  for (const { textSize, textSpacing } of SETTINGS) {
    const spacing = textSpacing ? 'espacement augmenté' : 'espacement normal';
    test(`tuile IA à 3 colonnes (${path}, texte ${textSize} %, ${spacing}) : avant le montage à sa place montée`, async ({
      page,
    }) => {
      if (page.viewportSize()!.width !== WIDTH) {
        await gotoMounted(page, path);
        await expect(page.locator('.app-shell[data-mode]')).toHaveCount(1);
        return;
      }
      await storePreferences(page, { textSize, textSpacing });
      const blocked: string[] = [];
      await page.route('**/_nuxt/**/*.js', (route) => {
        blocked.push(route.request().url());
        return route.abort();
      });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expect(page.locator('.app-shell[data-mode]')).toHaveCount(0);
      expect(blocked.length).toBeGreaterThan(0);
      await expect(page.locator('html')).toHaveAttribute('data-text-size', String(textSize));
      if (textSpacing)
        await expect(page.locator('html')).toHaveAttribute('data-spacing', 'augmente');
      const before = await snapshot(page);
      expect(before.button.y, 'avant le montage : bouton sous le texte').toBeGreaterThanOrEqual(
        before.textBottom,
      );

      await page.unrouteAll();
      await gotoMounted(page, path);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expect(
        page.locator('.tile-grid.tile-grid--placed:not(.tile-grid--instant)'),
      ).toHaveCount(1);
      await waitForSettledAnimations(page, page.locator('.tile-grid'));
      const after = await snapshot(page);

      expectClose(before.ai, after.ai, 'tuile IA');
      expectClose(before.recommendations, after.recommendations, 'Recos');
      expectClose(before.button, after.button, 'bouton « Explorer »');
    });
  }
}
