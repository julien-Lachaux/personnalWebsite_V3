import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectAxeClean,
  gotoMounted,
  storePreferences,
  tabsMode,
  waitForSettledAnimations,
} from './support/e2e.js';

// Parcours des sections Statut et IA branchées sur le CV (L105-01, SPEC v7 § 4.2, § 4.3, § 5, § 6), à
// chaque taille d'écran des maquettes, sur les fixtures. Le mode se déduit de la largeur du projet :
// chaque test vérifie le comportement de la sienne.
// - Statut : ligne courte dans la tuile de la mosaïque, bloc complet dans la tuile agrandie ; dans
//   l'onglet, bloc complet sous un titre h2 visible (SPEC v7 § 3.1) ;
// - IA : tuile (accroche, bouton « Explorer »), le bouton ouvre la page complète (tuile agrandie) ;
//   l'onglet la montre sous un h2 visible ; six parties, Tab mène au contact ;
// - bureau 3 colonnes : le bouton « Explorer » occupe la bande de 72 px du bas de la tuile
//   (`AI_EXTRA_HEIGHT`), hors du corps mesuré : pas de double comptage (SPEC v7 § 4.3) ;
// - axe WCAG 2.2 AA sur les vues courtes et complètes, thèmes sombre et clair.

const FR = {
  status: 'Statut',
  ai: 'IA',
  seeking: 'ce que je recherche',
  now: 'en ce moment',
  explore: /Explorer ma méthode IA/,
  toc: 'Sommaire de la page IA',
  contact: 'Lancer l’entretien',
};

/** Section de la page par son identifiant. */
const section = (page: Page, id: 'status' | 'ai'): Locator => page.locator(`#section-${id}`);

/** Ouvre une section : onglet du bas sous 1024 px, entrée de la barre du haut au-delà. */
async function open(page: Page, name: string): Promise<void> {
  const nav = tabsMode(page)
    ? page.getByRole('navigation', { name: 'Sections' })
    : page.locator('.top-bar__nav');
  await nav.getByRole('button', { name, exact: true }).click();
  await waitForSettledAnimations(page);
}

test.describe('Statut', () => {
  test('ligne courte dans la tuile, bloc complet agrandi ou dans l’onglet', async ({ page }) => {
    await gotoMounted(page, '/');
    const status = section(page, 'status');

    if (!tabsMode(page)) {
      await expect(status.locator('.status-section--short')).toHaveCount(1);
      await expect(status.locator('.status-section__format-short')).toBeVisible();
      await expect(status.getByText(FR.seeking)).toHaveCount(0);
    }

    await open(page, FR.status);
    await expect(status.locator('.status-section--full')).toHaveCount(1);
    await expect(status.getByRole('heading', { name: FR.seeking })).toBeVisible();
    await expect(status.getByRole('heading', { name: FR.now })).toBeVisible();
    if (tabsMode(page)) {
      await expect(status.getByRole('heading', { level: 2, name: FR.status })).toBeVisible();
    }
  });
});

test.describe('IA', () => {
  test('« Explorer » ouvre la page complète : accroche h2, six parties, Tab mène au contact', async ({
    page,
  }) => {
    await gotoMounted(page, '/');
    const ai = section(page, 'ai');

    if (tabsMode(page)) {
      // Onglets : l'onglet IA montre directement la page complète, sous un h2 visible.
      await open(page, FR.ai);
      await expect(ai.getByRole('heading', { level: 2, name: FR.ai, exact: true })).toBeVisible();
    } else {
      await expect(ai.locator('.ai-tile')).toHaveCount(1);
      await expect(ai.locator('.ai-page')).toHaveCount(0);
      await ai.getByRole('button', { name: FR.explore }).click();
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
    await page.keyboard.press('Tab');
    await expect(ai.getByRole('link', { name: FR.contact })).toBeFocused();
  });

  test('bureau 3 colonnes : « Explorer » dans la bande de 72 px du bas de la tuile', async ({
    page,
  }) => {
    // Seule la mosaïque 3 colonnes ajoute `AI_EXTRA_HEIGHT` à la tuile IA (SPEC v7 § 4.3).
    if ((page.viewportSize()?.width ?? 0) < 1200) return;
    await gotoMounted(page, '/');
    await waitForSettledAnimations(page);

    const tile = page.locator('[data-tile="ai"]');
    const tileBox = (await tile.boundingBox())!;
    const bodyBox = (await tile.locator('.tile__body').boundingBox())!;
    const buttonBox = (await tile.getByRole('button', { name: FR.explore }).boundingBox())!;
    const tileBottom = tileBox.y + tileBox.height;

    // Corps de la tuile arrêté 72 px au-dessus du bas : la bande du bouton, comptée une seule fois.
    expect(Math.abs(tileBottom - (bodyBox.y + bodyBox.height) - 72)).toBeLessThanOrEqual(2);
    // Bouton tout entier dans cette bande, son bas à 16 px du bas de la tuile (planche).
    expect(buttonBox.y).toBeGreaterThanOrEqual(bodyBox.y + bodyBox.height - 1);
    expect(Math.abs(tileBottom - (buttonBox.y + buttonBox.height) - 16)).toBeLessThanOrEqual(2);
  });
});

for (const theme of ['sombre', 'clair'] as const) {
  test(`axe : Statut et IA, versions courtes et complètes, thème ${theme}`, async ({ page }) => {
    await storePreferences(page, { theme });
    await gotoMounted(page, '/');

    if (!tabsMode(page)) await expectAxeClean(page, `mosaïque, ${theme}`);
    await open(page, FR.status);
    await expectAxeClean(page, `Statut complet, ${theme}`);
    await open(page, FR.ai);
    await expectAxeClean(page, `IA complète, ${theme}`);
  });
}
