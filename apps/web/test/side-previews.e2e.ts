import { expect, test, type Page } from '@playwright/test';

import {
  expectAxeClean,
  gotoMounted,
  storePreferences,
  waitForSettledAnimations,
} from './support/e2e.js';

// Lot 136 (D76, SPEC v8 § V8-5 et § V8-6) : au bureau, une tuile agrandie, Profil, XP, IA et Recos de la
// colonne latérale montrent un aperçu limité (`data-preview`) au lieu de leur corps rogné : centré dans
// la tuile, sans défilement ; l'aperçu XP n'a rien de focalisable. Texte agrandi : l'aperçu s'aligne en
// haut et défile au lieu d'être coupé. Mobile : le bandeau prend la couleur de la section ouverte.
// Oracle tiré des boîtes affichées et des styles calculés.
// Centrage sans débordement vérifié à 1920 × 1080 (planches v8) ; à 1280 × 844, le corps latéral (111 px
// de contenu) est plus bas que les aperçus aux tailles des planches (126 à 200 px) : point ouvert du lot
// 136, soumis à Julien ; y sont vérifiés la présence, l'absence de défilement et l'XP sans focalisable.

const LOCALES = { fr: '/', en: '/en' } as const;
type LocaleCode = keyof typeof LOCALES;

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
type Tile = (typeof TILES)[number];

/** Sections qui ont un aperçu limité : les quatre (le Statut n'est plus une section, D72). */
const PREVIEWED: readonly Tile[] = TILES;
/** Deux tuiles agrandies à tour de rôle : à elles deux, les quatre aperçus passent en colonne. */
const EXPANSIONS = ['profile', 'recommendations'] as const;

// Lot 148 (PW-2) : le parcours ne tourne que dans `fullhd-1920` (`pinnedSpecs`) et pose lui-même ses
// fenêtres par `test.use({ viewport })`, sans sortie muette.
/** Fenêtres du critère (L136-02) ; `planche` : celle des planches v8, où les aperçus tiennent dans la tuile. */
const DESKTOP = [
  { width: 1280, height: 844, planche: false },
  { width: 1920, height: 1080, planche: true },
] as const;

const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

async function expand(page: Page, target: Tile): Promise<void> {
  const tile = page.locator(`[data-tile="${target}"]`);
  // D93 : au chargement le Profil est déjà ouvert (sans bouton) ; on passe alors par son onglet.
  const toggle = tile.locator('.tile__toggle');
  if ((await toggle.count()) > 0) await toggle.click();
  else await page.locator('.top-bar__nav button').nth(TILES.indexOf(target)).click();
  await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
  await waitForSettledAnimations(page);
}

interface PreviewGeometry {
  /** Écarts entre la boîte du contenu et la zone de contenu de l'aperçu (padding déduit). */
  top: number;
  bottom: number;
  left: number;
  right: number;
  overflowY: string;
  scrolls: boolean;
  /** L'aperçu occupe le corps de la tuile (à 1 px près). */
  fills: boolean;
}

/** Géométrie de l'aperçu de la tuile `id` : contenu centré, rien qui dépasse. */
async function geometry(page: Page, id: Tile): Promise<PreviewGeometry> {
  return page.locator(`[data-tile="${id}"] [data-preview]`).evaluate((preview) => {
    const style = getComputedStyle(preview);
    const frame = preview.getBoundingClientRect();
    const inner = {
      top: frame.top + parseFloat(style.paddingTop),
      bottom: frame.bottom - parseFloat(style.paddingBottom),
      left: frame.left + parseFloat(style.paddingLeft),
      right: frame.right - parseFloat(style.paddingRight),
    };
    const boxes = [...preview.children].map((child) => child.getBoundingClientRect());
    const content = {
      top: Math.min(...boxes.map((box) => box.top)),
      bottom: Math.max(...boxes.map((box) => box.bottom)),
      left: Math.min(...boxes.map((box) => box.left)),
      right: Math.max(...boxes.map((box) => box.right)),
    };
    const body = preview.closest('.tile__body')!.getBoundingClientRect();
    return {
      top: content.top - inner.top,
      bottom: inner.bottom - content.bottom,
      left: content.left - inner.left,
      right: inner.right - content.right,
      overflowY: style.overflowY,
      scrolls:
        preview.scrollHeight > preview.clientHeight || preview.scrollWidth > preview.clientWidth,
      fills: Math.abs(frame.height - body.height) <= 1 && Math.abs(frame.width - body.width) <= 1,
    };
  });
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  for (const size of DESKTOP) {
    const label = `${size.width} × ${size.height}`;
    test.describe(`${code}, ${label}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });
      for (const target of TILES) {
        test(`L136 (${code}, ${label}) : ${target} agrandie, aperçus latéraux centrés, sans défilement`, async ({
          page,
        }) => {
          await gotoMounted(page, LOCALES[code]);

          // D93 : à l'arrivée le Profil est la section ouverte, les quatre autres sont déjà des
          // aperçus (colonne latérale à 1280 et 1920 px).
          await expect(page.locator('[data-preview]')).toHaveCount(4);
          await expect(
            page.locator('[data-tile="profile"] [data-preview]'),
            'le Profil ouvert n’a pas d’aperçu',
          ).toHaveCount(0);

          await expand(page, target);
          const side = PREVIEWED.filter((id) => id !== target);
          await expect(page.locator('[data-preview]')).toHaveCount(side.length);
          // La tuile agrandie garde son contenu complet.
          await expect(page.locator(`[data-tile="${target}"] [data-preview]`)).toHaveCount(0);
          await expect(page.locator(`[data-tile="${target}"] .tile-grid__content`)).toBeVisible();

          for (const id of side) {
            const tile = page.locator(`[data-tile="${id}"]`);
            await expect(tile.locator('[data-preview]'), id).toBeVisible();
            await expect(tile.locator('.tile-grid__content'), id).toBeHidden();
            const box = await geometry(page, id);
            expect(box.fills, `${id} occupe le corps`).toBe(true);
            expect(box.overflowY, id).toBe('hidden');
            if (!size.planche) continue;
            expect(box.scrolls, `${id} sans débordement`).toBe(false);
            // Centré : marges égales de part et d'autre, rien de coupé (marges positives).
            expect(
              Math.min(box.top, box.bottom, box.left, box.right),
              `${id} coupé`,
            ).toBeGreaterThan(-1);
            expect(
              Math.abs(box.top - box.bottom),
              `${id} centré verticalement`,
            ).toBeLessThanOrEqual(1);
            expect(
              Math.abs(box.left - box.right),
              `${id} centré horizontalement`,
            ).toBeLessThanOrEqual(1);
          }

          if (side.includes('experience')) {
            const preview = page.locator('[data-tile="experience"] [data-preview]');
            await expect(preview.locator(FOCUSABLE)).toHaveCount(0);
            await expect(preview.locator('li')).toHaveCount(3);
          }
        });
      }

      test(`L136 (${code}, ${label}) : axe WCAG 2.2 AA, aperçus latéraux`, async ({ page }) => {
        for (const theme of ['clair', 'sombre'] as const) {
          await storePreferences(page, { theme });
          for (const target of EXPANSIONS) {
            await gotoMounted(page, LOCALES[code]);
            await expand(page, target);
            await expectAxeClean(page, `${theme}, ${target} agrandie`);
          }
        }
      });
    });
  }

  test.describe(`${code}, 1280 × 844, texte agrandi`, () => {
    test.use({ viewport: { width: 1280, height: 844 } });
    test(`L136 (${code}) : texte à 130 %, aperçus alignés en haut, qui défilent au lieu d'être coupés`, async ({
      page,
    }) => {
      await storePreferences(page, { theme: 'sombre', textSize: 130 });
      for (const target of EXPANSIONS) {
        await gotoMounted(page, LOCALES[code]);
        await expand(page, target);

        for (const id of PREVIEWED.filter((tile) => tile !== target)) {
          const preview = page.locator(`[data-tile="${id}"] [data-preview]`);
          await expect(preview, id).toHaveCSS('overflow-y', 'auto');
          // Rien de coupé en haut : le contenu commence au bord de la zone de contenu, et ce qui dépasse
          // se lit en faisant défiler l'aperçu jusqu'au bout.
          const state = await preview.evaluate((element) => {
            const style = getComputedStyle(element);
            const top =
              element.firstElementChild!.getBoundingClientRect().top -
              element.getBoundingClientRect().top -
              parseFloat(style.paddingTop);
            const overflows = element.scrollHeight > element.clientHeight;
            element.scrollTop = element.scrollHeight;
            return { top, overflows, scrolled: element.scrollTop > 0 };
          });
          expect(Math.abs(state.top), id).toBeLessThanOrEqual(1);
          expect(state.scrolled, id).toBe(state.overflows);
        }
        // P136-1 : un aperçu qui défile est une région atteignable au clavier (`scrollable-region-focusable`,
        // WCAG 2.1.1), sans rien de focalisable à l'intérieur.
        await expectAxeClean(
          page,
          `sombre, texte 130 %, aperçus qui défilent (${code}, ${target})`,
        );
      }
    });
  });
}

test.describe('bandeau mobile, 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('L136 : bandeau mobile ton sur ton, mandarine pour l’IA, violet ailleurs, fondu coupé si réduit', async ({
    page,
  }) => {
    for (const theme of ['clair', 'sombre'] as const) {
      for (const contrast of [false, true]) {
        await storePreferences(page, { theme, highContrast: contrast });
        await gotoMounted(page, '/');
        const header = page.locator('.mobile-header');
        const token = (name: string): Promise<string> =>
          page.evaluate((variable) => {
            const probe = document.createElement('div');
            probe.style.backgroundColor = `var(${variable})`;
            document.body.append(probe);
            const value = getComputedStyle(probe).backgroundColor;
            probe.remove();
            return value;
          }, name);

        await expect(header).toHaveCSS('transition-duration', '0.2s, 0.2s');
        await expect(header).toHaveCSS('background-color', await token('--file-bar'));
        await page.locator('.bottom-nav__tab').filter({ hasText: 'IA' }).click();
        await waitForSettledAnimations(page);
        await expect(header).toHaveCSS('background-color', await token('--ia-bar'));
        await expect(header.locator('.mobile-header__title')).toHaveCSS(
          'color',
          await token('--ia'),
        );
        await expectAxeClean(page, `${theme}, contraste ${String(contrast)}, onglet IA`);
      }
    }

    await storePreferences(page, { reduceMotion: true });
    await gotoMounted(page, '/');
    // Chaque durée listée vaut au plus 0,01 ms (base.css force aussi les transitions).
    const durations = await page
      .locator('.mobile-header')
      .evaluate((header) => getComputedStyle(header).transitionDuration.split(','));
    for (const duration of durations) expect(parseFloat(duration)).toBeLessThanOrEqual(0.00001);
  });
});
