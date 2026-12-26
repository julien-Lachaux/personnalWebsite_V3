import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectAxeClean,
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
} from './support/e2e.js';

// Pastilles néon (lot 108, décision de Julien du 11 déc. 2026, docs/05 D64) : « senior », « disponible »
// et le bouton « Explorer ma méthode IA » de l'aperçu IA (colonne latérale du bureau seulement : sous
// 1024 px, l'onglet IA montre la page ; sans colonne latérale, l'aperçu est poussé hors zone) portent le
// néon de « senior » dans leur couleur et une lueur tournante (arc `::before`, halo `::after`), arrêtée
// sous « réduire les animations » et `prefers-reduced-motion`.

const SELECTORS = {
  senior: '.senior-badge',
  // V8-1, D72 : la pastille de disponibilité est en tête du Profil, plus dans une section Statut.
  status: '#section-profile .status-pill',
  // D93 : plus de tuile IA (`AiTile`) ; le bouton « Explorer » est celui de l'aperçu IA (D76),
  // frère du contenu de la tuile : sous `[data-tile="ai"]`, pas sous `#section-ai`.
  ai: '[data-tile="ai"] [data-preview] .ai-preview__button',
} as const;

type Pill = keyof typeof SELECTORS;

/**
 * Vérifie chaque pastille affichée à cette taille d'écran (sous 1024 px, seul l'onglet Profil est
 * ouvert : « senior » et la disponibilité) ; rend les noms vérifiés.
 */
async function eachVisiblePill(
  page: Page,
  check: (name: Pill, pill: Locator) => Promise<void>,
): Promise<Pill[]> {
  const checked: Pill[] = [];
  const visit = async (name: Pill, pill: Locator): Promise<void> => {
    await expect(pill).toBeVisible();
    await check(name, pill);
    checked.push(name);
  };
  await visit('senior', page.locator(SELECTORS.senior).first());
  await visit('status', page.locator(SELECTORS.status).first());
  // D93 : l'aperçu IA (et son bouton) n'est visible qu'avec une colonne latérale (fenêtre ≥ 1244 px).
  const side = !tabsMode(page) && (page.viewportSize()?.width ?? 0) >= 1244;
  if (side) await visit('ai', page.locator(SELECTORS.ai));
  expect(checked).toEqual(side ? ['senior', 'status', 'ai'] : ['senior', 'status']);
  return checked;
}

/** Animations de l'arc et du halo, et angle courant de l'arc. */
const glowOf = (pill: Locator): Promise<{ before: string; after: string; angle: string }> =>
  pill.evaluate((element) => ({
    before: getComputedStyle(element, '::before').animationName,
    after: getComputedStyle(element, '::after').animationName,
    angle: getComputedStyle(element, '::before').getPropertyValue('--glow-a'),
  }));

const colorsOf = (pill: Locator): Promise<{ color: string; background: string; text: string }> =>
  pill.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      color: style.color,
      background: style.backgroundColor,
      text: style.textShadow,
    };
  });

for (const palette of PALETTES) {
  test(`palette ${palette.name} : néon et lueur des pastilles, axe sans violation`, async ({
    page,
  }) => {
    await storePreferences(page, { theme: palette.theme, highContrast: palette.highContrast });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await gotoMounted(page, '/');

    await eachVisiblePill(page, async (name, pill) => {
      const glow = await glowOf(pill);
      expect(glow.before, name).toMatch(/glow/);
      expect(glow.after, name).toBe(glow.before);
      expect(await pill.getAttribute('style'), name).toBeNull();
      const colors = await colorsOf(pill);
      if (name === 'status' && palette.theme === 'clair') {
        // Pastille pleine : texte blanc sur --hl (#b21677), point blanc.
        expect(colors).toMatchObject({
          color: 'rgb(255, 255, 255)',
          background: 'rgb(178, 22, 119)',
        });
        const dot = pill.locator('.status-pill__dot');
        expect(
          await dot.evaluate((element: Element) => getComputedStyle(element).backgroundColor),
        ).toBe('rgb(255, 255, 255)');
      }
      if (name === 'status' && palette.theme === 'sombre') {
        expect(colors).toMatchObject({
          color: 'rgb(255, 140, 198)',
          background: 'rgba(255, 140, 198, 0.1)',
        });
      }
      if (name === 'ai') {
        expect(colors.color).toBe(
          palette.theme === 'sombre' ? 'rgb(255, 165, 82)' : 'rgb(255, 255, 255)',
        );
      }
      if (name !== 'senior') expect(colors.text, name).toBe('none');
    });
    await expectAxeClean(page, palette.name);
  });
}

test('sans réglage ni préférence système, l’arc tourne', async ({ page }) => {
  await storePreferences(page, { theme: 'sombre' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoMounted(page, '/');

  await eachVisiblePill(page, async (name, pill) => {
    const first = (await glowOf(pill)).angle;
    await expect.poll(async () => (await glowOf(pill)).angle, { message: name }).not.toBe(first);
  });
});

test('réglage « réduire les animations » : arc et halo arrêtés', async ({ page }) => {
  await storePreferences(page, { theme: 'sombre', reduceMotion: true });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoMounted(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduit');

  await eachVisiblePill(page, async (name, pill) => {
    const glow = await glowOf(pill);
    expect([glow.before, glow.after], name).toEqual(['none', 'none']);
  });
});

test('prefers-reduced-motion : arc et halo arrêtés', async ({ page }) => {
  await storePreferences(page, { theme: 'clair' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoMounted(page, '/');

  await eachVisiblePill(page, async (name, pill) => {
    const glow = await glowOf(pill);
    expect([glow.before, glow.after], name).toEqual(['none', 'none']);
  });
});

test('prefers-reduced-motion avec « garder les animations » : l’arc tourne encore', async ({
  page,
}) => {
  await storePreferences(page, { theme: 'sombre', reduceMotion: false });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoMounted(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'normal');

  await eachVisiblePill(page, async (name, pill) => {
    expect((await glowOf(pill)).before, name).toMatch(/glow/);
  });
});
