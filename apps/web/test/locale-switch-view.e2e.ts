import { expect, test, type Page } from '@playwright/test';

import { expectAxeClean, gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Recette du 17 déc. 2026, D93 : (1) changer de langue garde la section ouverte au bureau (le Profil au
// chargement compris) et l'onglet sous 1024 px, et met le focus sur le lien de langue de la nouvelle
// page, pas sur `<body>` (WCAG 3.2.2, 2.4.3) ; (2) passer d'une section ouverte à une autre s'anime
// toujours : la mosaïque ne passe jamais en `tile-grid--instant` pendant ces déplacements (un aperçu
// latéral qui change de hauteur ne relance pas la mesure qui coupait l'animation).

const LOCALES = [
  { code: 'fr', path: '/', link: 'EN', target: /\/en\/?$/ },
  { code: 'en', path: '/en', link: 'FR', target: /\/$/ },
] as const;

/** Lien de langue affiché (le seul visible des sélecteurs montés). */
function languageLink(page: Page, text: string) {
  return page.locator('.language-switch a:visible', { hasText: text });
}

for (const locale of LOCALES) {
  test.describe(`changement de langue depuis ${locale.code}`, () => {
    test('depuis l’arrivée (Profil ouvert au bureau, D93), la section ouverte est gardée', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      if (!tabsMode(page)) {
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
      }

      const link = languageLink(page, locale.link);
      await link.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(locale.target);
      await expect(page.locator('.app-shell[data-mode]')).toHaveCount(1);

      if (!tabsMode(page)) {
        // Toujours le Profil ouvert sur la nouvelle page, et onglet courant « Profil ».
        await expect(page.locator('[data-tile="profile"]')).toHaveClass(
          /tile-grid__tile--expanded/,
        );
        // Libellé dans la langue de la page d'arrivée (l'autre langue que celle de départ).
        await expect(page.locator('.top-bar__nav [aria-current="true"]')).toHaveText(
          locale.code === 'fr' ? 'Profile' : 'Profil',
        );
      }
      await expect(page.locator('.language-switch a:visible')).toBeFocused();
    });

    test('la vue est gardée et le focus reste sur le sélecteur de langue', async ({ page }) => {
      await gotoMounted(page, locale.path);
      const tabs = tabsMode(page);
      if (tabs) {
        // Onglets : Profil, XP, Projets, IA, Recos (D73 ; Projets, carte 155) : l'IA est le quatrième.
        await page.locator('.bottom-nav button').nth(3).click();
      } else {
        // D93 : on ouvre l'IA par son onglet de la barre du haut (présent à toutes les largeurs).
        await page.locator('.top-bar__nav button').nth(3).click();
        await waitForSettledAnimations(page, page.locator('.tile-grid'));
      }

      const link = languageLink(page, locale.link);
      await link.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(locale.target);
      await expect(page.locator('.app-shell[data-mode]')).toHaveCount(1);

      if (tabs) {
        await expect(page.locator('.bottom-nav button').nth(3)).toHaveAttribute(
          'aria-current',
          'true',
        );
      } else {
        await expect(page.locator('[data-tile="ai"].tile-grid__tile--expanded')).toHaveCount(1);
      }
      await expect(page.locator('.language-switch a:visible')).toBeFocused();
      await expectAxeClean(page, `${locale.code} après changement de langue`);
    });
  });
}

test('d’une tuile agrandie à l’autre, la mosaïque ne coupe jamais l’animation', async ({
  page,
}) => {
  await gotoMounted(page, '/');
  if (tabsMode(page)) return;
  await expect(page.locator('.tile-grid.tile-grid--placed:not(.tile-grid--instant)')).toHaveCount(
    1,
  );
  await waitForSettledAnimations(page, page.locator('.tile-grid'));

  await page.evaluate(() => {
    const root = document.querySelector('.tile-grid')!;
    const seen: string[] = [];
    (window as unknown as { instantSeen: string[] }).instantSeen = seen;
    new MutationObserver(() => {
      if (root.classList.contains('tile-grid--instant')) seen.push(root.className);
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  });

  // Par la barre du haut : à 1024 px, la section ouverte occupe toute la mosaïque et les autres tuiles
  // n'ont plus de bouton visible ; l'onglet de la barre fait le même déplacement à toutes les tailles.
  // Menu (D93) : Profil, XP, Projets, IA, Recos — plus de « Vue d'ensemble ».
  const tabs = { profile: 0, experience: 1, projects: 2, ai: 3, recommendations: 4 } as const;
  for (const id of [
    'experience',
    'projects',
    'ai',
    'recommendations',
    'profile',
    'ai',
    'experience',
  ] as const) {
    await page.locator('.top-bar__nav button').nth(tabs[id]).click();
    await waitForSettledAnimations(page, page.locator('.tile-grid'));
    await expect(page.locator(`[data-tile="${id}"].tile-grid__tile--expanded`)).toHaveCount(1);
  }

  expect(
    await page.evaluate(() => (window as unknown as { instantSeen: string[] }).instantSeen),
  ).toEqual([]);
});
