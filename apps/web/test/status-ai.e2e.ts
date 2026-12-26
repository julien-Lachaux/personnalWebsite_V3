import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectAxeClean,
  gotoMounted,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Parcours de la section IA branchée sur le CV (L105-01, SPEC v7 § 6, D93), à chaque taille d'écran
// des maquettes, sur les fixtures ; le Statut n'est plus une section (D72). Le mode se déduit de la
// largeur du projet : chaque test vérifie le comportement de la sienne.
// - IA : la section montre la page complète dès le départ (D93) ; l'onglet la montre sous un h2
//   visible ; six parties, Tab mène à « Voir tous les projets » puis au contact ;
// - axe WCAG 2.2 AA à l'arrivée (Profil ouvert) et sur la section IA ouverte, thèmes sombre et clair.

const FR = {
  ai: 'IA',
  explore: /Explorer ma méthode IA/,
  toc: 'Sommaire de la page IA',
  contact: 'Me contacter',
  projects: 'Voir tous les projets',
};

/** Section de la page par son identifiant. */
const section = (page: Page, id: 'ai'): Locator => page.locator(`#section-${id}`);

/** Ouvre une section : onglet du bas sous 1024 px, entrée de la barre du haut au-delà. */
async function open(page: Page, name: string): Promise<void> {
  const nav = tabsMode(page)
    ? page.getByRole('navigation', { name: 'Sections' })
    : page.locator('.top-bar__nav');
  await nav.getByRole('button', { name, exact: true }).click();
  await waitForSettledAnimations(page);
}

test.describe('IA', () => {
  test('« Explorer » ouvre la page complète : accroche h2, six parties, Tab mène aux projets puis au contact', async ({
    page,
  }) => {
    await gotoMounted(page, '/');
    const ai = section(page, 'ai');

    if (tabsMode(page)) {
      // Onglets : l'onglet IA montre directement la page complète, sous un h2 visible.
      await open(page, FR.ai);
      await expect(ai.getByRole('heading', { level: 2, name: FR.ai, exact: true })).toBeVisible();
    } else {
      // D93 : la page IA est le contenu de la section IA dès le départ ; on ouvre la section IA.
      await expect(ai.locator('.ai-page')).toHaveCount(1);
      await expect(ai.locator('.ai-tile')).toHaveCount(0);
      await open(page, FR.ai);
      await waitForSettledAnimations(page);
      await expect(page.locator('.top-bar__nav [aria-current="true"]')).toHaveText(FR.ai);
    }

    await expect(ai.locator('.ai-page')).toHaveCount(1);
    await expect(ai.locator('.ai-tile')).toHaveCount(0);
    await expect(ai.getByRole('navigation', { name: FR.toc })).toHaveCount(0);
    await expect(ai.locator('.ai-page').getByRole('heading', { level: 2 })).toBeVisible();
    await expect(ai.locator('section.ai-part')).toHaveCount(6);

    await page.evaluate(() => {
      const start = document.querySelector('#section-ai');
      if (start instanceof HTMLElement) {
        start.setAttribute('tabindex', '-1');
        start.focus();
      }
    });
    const projects = ai.getByRole('button', { name: FR.projects, exact: true });
    await expect(projects).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(projects).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(ai.getByRole('link', { name: FR.contact })).toBeFocused();
  });

  test('bureau : l’aperçu IA de la colonne latérale garde son bouton « Explorer », qui ouvre la section', async ({
    page,
  }) => {
    // Colonne latérale seulement (fenêtre d'au moins 1244 px).
    if ((page.viewportSize()?.width ?? 0) < 1244) return;
    await gotoMounted(page, '/');
    await waitForSettledAnimations(page);

    // D93 : au chargement le Profil est ouvert, la tuile IA est un aperçu avec le bouton.
    const tile = page.locator('[data-tile="ai"]');
    await expect(tile).toHaveClass(/tile-grid__tile--side/);
    const explore = tile.locator('[data-preview]').getByRole('button', { name: FR.explore });
    await expect(explore).toBeVisible();
    await explore.click();
    await waitForSettledAnimations(page);
    await expect(tile).toHaveClass(/tile-grid__tile--expanded/);
    await expect(page.locator('#section-ai')).toBeFocused();
  });
});

for (const theme of ['sombre', 'clair'] as const) {
  test(`axe : IA, versions courte et complète, thème ${theme}`, async ({ page }) => {
    await storePreferences(page, { theme });
    await gotoMounted(page, '/');

    if (!tabsMode(page)) await expectAxeClean(page, `mosaïque, ${theme}`);
    await open(page, FR.ai);
    await expectAxeClean(page, `IA complète, ${theme}`);
  });
}
