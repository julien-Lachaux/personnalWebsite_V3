import { expect, test } from '@playwright/test';

import {
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Défaut RA-1 de la revue d'accessibilité du lot 106 (L106-05), test en échec attendu : WCAG 1.4.11
// (contraste du non-texte, AA) et règle D12 du dépôt. Les sept pastilles-liens du sommaire de la page
// IA ne sont identifiées comme contrôles que par leur contour (`--ia-line`), leur fond (`--ia-bg`) se
// distinguant à peine de la carte. En thème sombre et sombre renforcé, ce contour mesure 2,53 à 2,82:1
// contre la couleur adjacente, sous le seuil de 3:1. À chaque taille d'écran, fr et en : page IA dans
// la tuile agrandie (bureau) ou dans l'onglet IA (mobile, tablette) ; contraste calculé comme WCAG
// (composition des couleurs translucides, luminance relative) entre le contour et chacun de ses deux
// côtés : le fond de la pastille et le fond sur lequel elle est posée.

const LOCALES = {
  fr: { path: '/', nav: 'Sections', tab: 'IA', toc: 'Sommaire de la page IA' },
  en: { path: '/en', nav: 'Sections', tab: 'AI', toc: 'Contents of the AI page' },
} as const;

type LocaleCode = keyof typeof LOCALES;

const DARK = PALETTES.filter((palette) => palette.theme === 'sombre');

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  for (const palette of DARK) {
    test.fail(
      `RA-1 (${code}, ${palette.name}) : contour du sommaire de la page IA ≥ 3:1`,
      async ({ page }) => {
        await page.emulateMedia({ colorScheme: 'dark' });
        await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
        await gotoMounted(page, locale.path);
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre');
        if (palette.highContrast) {
          await expect(page.locator('html')).toHaveAttribute('data-contrast', 'renforce');
        }

        if (tabsMode(page)) {
          await page
            .getByRole('navigation', { name: locale.nav })
            .last()
            .getByRole('button', { name: locale.tab, exact: true })
            .click();
        } else {
          await page
            .locator('[data-tile="ai"]')
            .getByRole('button', { name: new RegExp(`^(Agrandir|Expand) ${locale.tab}$`) })
            .click();
          await expect(page.locator('[data-tile="ai"]')).toHaveClass(/tile-grid__tile--expanded/);
        }
        await waitForSettledAnimations(page);

        const links = page
          .locator('#section-ai')
          .getByRole('navigation', { name: locale.toc })
          .getByRole('link');
        await expect(links).toHaveCount(7);

        for (const link of await links.all()) {
          const ratios = await link.evaluate((element) => {
            type Rgba = [number, number, number, number];
            const parse = (value: string): Rgba => {
              const parts = (value.match(/[\d.]+/g) ?? []).map(Number);
              return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
            };
            const over = (top: Rgba, bottom: Rgba): Rgba => {
              const alpha = top[3] + bottom[3] * (1 - top[3]);
              const mix = (index: number): number =>
                alpha === 0
                  ? 0
                  : (top[index]! * top[3] + bottom[index]! * bottom[3] * (1 - top[3])) / alpha;
              return [mix(0), mix(1), mix(2), alpha];
            };
            const luminance = (color: Rgba): number => {
              const channel = (value: number): number => {
                const c = value / 255;
                return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
              };
              return (
                0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2])
              );
            };
            const contrast = (a: Rgba, b: Rgba): number => {
              const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
              return (high! + 0.05) / (low! + 0.05);
            };

            // Fond sur lequel la pastille est posée : fonds des ancêtres composés jusqu'au premier opaque.
            const layers: Rgba[] = [];
            for (let node = element.parentElement; node !== null; node = node.parentElement) {
              const color = parse(getComputedStyle(node).backgroundColor);
              if (color[3] > 0) layers.push(color);
              if (color[3] >= 1) break;
            }
            let outside: Rgba = [255, 255, 255, 1];
            for (const layer of layers.reverse()) outside = over(layer, outside);
            const style = getComputedStyle(element);
            const inside = over(parse(style.backgroundColor), outside);
            // Fond peint sous le contour (`background-clip: border-box`, défaut) ou arrêté avant lui.
            const under = style.backgroundClip === 'border-box' ? inside : outside;
            const border = over(parse(style.borderTopColor), under);
            return {
              width: Number.parseFloat(style.borderTopWidth),
              inside: contrast(border, inside),
              outside: contrast(border, outside),
            };
          });
          expect(ratios.width).toBeGreaterThan(0);
          expect(ratios.inside, 'contour contre le fond de la pastille').toBeGreaterThanOrEqual(3);
          expect(ratios.outside, 'contour contre le fond adjacent').toBeGreaterThanOrEqual(3);
        }
      },
    );
  }
}
