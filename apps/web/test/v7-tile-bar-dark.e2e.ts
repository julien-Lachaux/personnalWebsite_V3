import { expect, test, type Locator } from '@playwright/test';

import { gotoMounted, PALETTES, storePreferences, tabsMode } from './support/e2e.js';

// L106-08 (carte 144, décision de Julien du 11 déc. 2026) : en thème sombre seulement, les barres de
// titre de Profil, XP et Recos suivent la mécanique de l'IA : fond #2D2750, trait inférieur
// rgba(189, 176, 242, 0.45), invite `>_` et nom de fichier en `--violet`. Thème clair inchangé (barre
// lilas, titre en `--text`, invite en `--accent`). Contraste titre/barre ≥ 4,5:1 pour les quatre tuiles
// dans les quatre palettes. Valeurs attendues relues sur la page (`--violet`, `--text`, `--accent`,
// `--bar`, `--line` de la palette), pas recopiées.

const FILE_TILES = ['profile', 'experience', 'projects', 'recommendations'] as const;
const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

interface Bar {
  background: string;
  line: string;
  prompt: string;
  title: string;
}

async function bar(tile: Locator): Promise<Bar> {
  return tile.evaluate((element) => {
    const barStyle = getComputedStyle(element.querySelector('.tile__bar')!);
    return {
      background: barStyle.backgroundColor,
      line: barStyle.borderBottomColor,
      prompt: getComputedStyle(element.querySelector('.tile__prompt')!).color,
      title: getComputedStyle(element.querySelector('.tile__title')!).color,
    };
  });
}

/** Couleur calculée d'une valeur CSS (variable de la racine ou littéral), sur un témoin. */
async function resolve(tile: Locator, value: string): Promise<string> {
  return tile.evaluate((element, css) => {
    const probe = document.createElement('span');
    probe.style.color = css;
    element.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, value);
}

/** Rapport de contraste WCAG de deux couleurs `rgb()` opaques. */
function contrast(first: string, second: string): number {
  const luminance = (color: string): number => {
    const [r = 0, g = 0, b = 0] = (/rgba?\(([^)]+)\)/.exec(color)?.[1] ?? '')
      .split(',')
      .map((part) => {
        const c = Number(part.trim()) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

for (const palette of PALETTES) {
  test(`L106-08 (${palette.name}) : barres de titre de Profil, XP et Recos`, async ({ page }) => {
    if (tabsMode(page)) return;
    await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
    await gotoMounted(page, '/');
    for (const id of FILE_TILES) {
      const tile = page.locator(`[data-tile="${id}"]`);
      const expected: Bar =
        palette.theme === 'sombre'
          ? {
              background: await resolve(tile, '#2d2750'),
              line: await resolve(tile, 'rgba(189, 176, 242, 0.45)'),
              prompt: await resolve(tile, 'var(--violet)'),
              title: await resolve(tile, 'var(--violet)'),
            }
          : {
              background: await resolve(tile, 'var(--bar)'),
              line: await resolve(tile, 'var(--line)'),
              prompt: await resolve(tile, 'var(--accent)'),
              title: await resolve(tile, 'var(--text)'),
            };
      expect(await bar(tile), id).toEqual(expected);
    }
  });

  test(`L106-08 (${palette.name}) : titre ≥ 4,5:1 sur sa barre, quatre tuiles`, async ({
    page,
  }) => {
    if (tabsMode(page)) return;
    await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
    await gotoMounted(page, '/');
    for (const id of TILES) {
      const { background, title } = await bar(page.locator(`[data-tile="${id}"]`));
      expect(
        contrast(title, background),
        `${id} : ${title} sur ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
}
