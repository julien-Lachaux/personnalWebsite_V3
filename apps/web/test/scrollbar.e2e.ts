import { expect, test, type Locator, type Page } from '@playwright/test';

import { gotoMounted, storePreferences, waitForSettledAnimations } from './support/e2e.js';

// Barre de défilement (D93) : classe globale `scrollbar` sur chaque zone verticale qui défile (corps de
// tuile, liste d'XP, tiroir du filtre, <main> des onglets, Window, Popover, aperçu agrandi). À la
// souris (`(hover: hover) and (pointer: fine)` ; Chromium connaît `::-webkit-scrollbar`) : barre de
// 12 px (`::-webkit-scrollbar` en `var(--scrollbar-size)`), poignée arrondie d'au moins 40 px de
// haut, et ni `scrollbar-width` ni `scrollbar-color` posés dans ce bloc (Chrome les ignorerait). Les
// aperçus rognés de la colonne latérale restent sans barre (`scrollbar-width: none`, pas la classe).
// Au toucher : barre du système, inchangée. Le survol de la poignée (`::-webkit-scrollbar-thumb:hover`)
// n'est pas lisible par getComputedStyle : il est couvert par l'unitaire.
//
// Le navigateur est lancé par le service `playwright` avec `--hide-scrollbars` et on s'y connecte par
// WebSocket (`connectOptions.wsEndpoint` de playwright.config.ts) : aucune option de lancement n'est
// posable depuis ce fichier, donc la largeur réelle (offsetWidth - clientWidth) n'est PAS mesurée
// ici — seulement les styles calculés. La session principale mesurera la largeur réelle de 12 px.
// Les tokens et leurs contrastes (≥ 3:1 dans les quatre palettes) sont calculés en unitaire par
// `app/assets/css/scrollbar-tokens.spec.ts`.

const LOCALES = { fr: '/', en: '/en' } as const;

/** Valeur d'une propriété d'un pseudo-élément (barre, poignée, rail) ou d'un élément. */
async function styleOf(target: Locator, property: string, pseudoElement?: string): Promise<string> {
  return target.evaluate(
    (element, args) =>
      getComputedStyle(element, args.pseudo || null)
        .getPropertyValue(args.prop)
        .trim(),
    { prop: property, pseudo: pseudoElement ?? '' },
  );
}

/** Le contenu déborde verticalement. */
async function overflows(target: Locator): Promise<boolean> {
  return target.evaluate((element: HTMLElement) => element.scrollHeight > element.clientHeight);
}

/** Couleur résolue d'un token, lue sur une sonde posée dans le document. */
async function tokenColor(page: Page, variable: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, variable);
}

/** Vérifie la barre webkit complète d'une zone qui défile : 12 px, poignée arrondie ≥ 40 px, tokens. */
async function expectWebkitBar(page: Page, target: Locator, label: string): Promise<void> {
  // Barre de 12 px, toujours visible quand le contenu déborde.
  expect(await styleOf(target, 'width', '::-webkit-scrollbar'), `${label} : barre`).toBe('12px');
  // Poignée : au moins 40 px de haut, arrondie, en `--scrollbar-thumb`.
  expect(
    Number.parseFloat(await styleOf(target, 'min-height', '::-webkit-scrollbar-thumb')),
    `${label} : poignée ≥ 40 px`,
  ).toBeGreaterThanOrEqual(40);
  expect(
    Number.parseFloat(await styleOf(target, 'border-radius', '::-webkit-scrollbar-thumb')),
    `${label} : poignée arrondie`,
  ).toBeGreaterThan(0);
  const thumb = await tokenColor(page, '--scrollbar-thumb');
  expect(
    await styleOf(target, 'background-color', '::-webkit-scrollbar-thumb'),
    `${label} : couleur de la poignée`,
  ).toBe(thumb);
  // Rail visible mais discret, en `--scrollbar-track`.
  const track = await tokenColor(page, '--scrollbar-track');
  expect(
    await styleOf(target, 'background-color', '::-webkit-scrollbar-track'),
    `${label} : couleur du rail`,
  ).toBe(track);
  // `scrollbar-width` et `scrollbar-color` non posés dans ce bloc : Chrome ignorerait alors les
  // styles webkit (valeurs calculées par défaut).
  expect(await styleOf(target, 'scrollbar-width'), `${label} : scrollbar-width`).toBe('auto');
  expect(await styleOf(target, 'scrollbar-color'), `${label} : scrollbar-color`).toBe('auto');
}

test.describe('souris (pointer: fine), bureau 1280 × 844', () => {
  test.use({ viewport: { width: 1280, height: 844 } });

  for (const [code, path] of Object.entries(LOCALES)) {
    test(`${code} : à l’arrivée, le corps de la tuile ouverte (Profil, D93) porte la classe et la barre webkit`, async ({
      page,
    }) => {
      // Texte agrandi pour que le contenu du Profil déborde sûrement.
      await storePreferences(page, { textSize: 130 });
      await gotoMounted(page, path);
      await waitForSettledAnimations(page);

      const body = page.locator('[data-tile="profile"] .tile__body');
      await expect(body).toHaveClass(/scrollbar/);
      expect(await overflows(body), 'le Profil déborde à 130 %').toBe(true);
      await expectWebkitBar(page, body, 'tuile ouverte (Profil)');
    });

    test(`${code} : XP ouverte, la liste d'XP a la barre ; les aperçus rognés de la colonne latérale restent sans barre`, async ({
      page,
    }) => {
      await gotoMounted(page, path);
      // XP s'ouvre par son onglet de la barre du haut (D93).
      await page.locator('.top-bar__nav button').nth(1).click();
      await waitForSettledAnimations(page, page.locator('.tile-grid'));

      // La liste d'XP (qui défile seule dans sa tuile) porte la classe et a la barre.
      const list = page.locator('[data-tile="experience"] .experience-section__list');
      await expect(list).toHaveClass(/scrollbar/);
      expect(await overflows(list), 'la liste déborde').toBe(true);
      await expectWebkitBar(page, list, "liste d'XP");

      // Colonne latérale (1280 ≥ 1244) : les quatre aperçus sont rognés, sans barre : pas la
      // classe `scrollbar`, `scrollbar-width: none` gardé.
      for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
        const body = page.locator(`[data-tile="${id}"] .tile__body`);
        await expect(body, `${id} : aperçu rogné sans classe scrollbar`).not.toHaveClass(
          /scrollbar/,
        );
        expect(await styleOf(body, 'scrollbar-width'), `${id} : aperçu rogné sans barre`).toBe(
          'none',
        );
      }
    });

    test(`${code}, texte 130 % : chaque aperçu mesuré — qui défile a la barre, rogné non`, async ({
      page,
    }) => {
      await storePreferences(page, { textSize: 130 });
      await gotoMounted(page, path);
      await page.locator('.top-bar__nav button').nth(1).click();
      await waitForSettledAnimations(page, page.locator('.tile-grid'));

      // Les quatre aperçus, chacun mesuré : ceux qui défilent à 130 % portent la barre webkit ;
      // les rognés non.
      const previews = page.locator('.tile-grid__tile--side [data-preview]');
      const count = await previews.count();
      expect(count).toBe(4);
      let withBar = 0;
      for (let index = 0; index < count; index += 1) {
        const preview = previews.nth(index);
        if (await overflows(preview)) {
          await expect(preview, 'aperçu qui défile : classe scrollbar').toHaveClass(/scrollbar/);
          await expectWebkitBar(page, preview, `aperçu ${index} qui défile`);
          withBar += 1;
        } else {
          await expect(preview, 'aperçu rogné : pas de classe scrollbar').not.toHaveClass(
            /scrollbar/,
          );
          expect(
            await styleOf(preview, 'scrollbar-width'),
            `aperçu ${index} rogné : aucune barre`,
          ).toBe('none');
        }
      }
      expect(withBar, 'au moins un aperçu défile à 130 %').toBeGreaterThan(0);
    });
  }
});

test.describe('souris, onglets 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const [code, path] of Object.entries(LOCALES)) {
    test(`${code} : <main> des onglets porte la classe et la barre webkit quand le contenu déborde`, async ({
      page,
    }) => {
      await storePreferences(page, { textSize: 130 });
      await gotoMounted(page, path);

      const main = page.locator('main#contenu');
      await expect(main).toHaveClass(/scrollbar/);
      expect(await overflows(main), '<main> déborde à 130 %').toBe(true);
      await expectWebkitBar(page, main, '<main> des onglets');
    });
  }
});

test.describe('tactile (pointer: coarse) : barre du système, inchangée', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('hors souris fine : pas de styles webkit appliqués, scrollbar-width reste auto, le défilement fonctionne', async ({
    page,
  }) => {
    await storePreferences(page, { textSize: 130 });
    await gotoMounted(page, '/');

    const main = page.locator('main#contenu');
    await expect(main).toHaveClass(/scrollbar/);
    expect(await overflows(main)).toBe(true);
    // Hors `(hover: hover) and (pointer: fine)` : le bloc webkit ne s'applique pas, `scrollbar-width`
    // reste `auto` (barre du système, inchangée au toucher).
    expect(await styleOf(main, 'scrollbar-width')).toBe('auto');
    await main.hover();
    await page.mouse.wheel(0, 300);
    await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });
});
