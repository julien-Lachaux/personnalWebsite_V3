import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { gotoMounted, tabsMode } from './support/e2e.js';

// D91 : démarrage sur iOS 15 (Safari 15.4 à 15.6). Les fonctions que ces navigateurs n'ont pas sont
// retirées avant le premier script de la page ; les écritures qu'ils ne savent pas lire sont cherchées
// dans les fichiers .js livrés. Limite : le moteur reste celui des parcours, rien d'autre n'est simulé.

const publicDir = resolve(import.meta.dirname, '..', '.output/public');

/** Fonctions absentes de Safari 15.6 : objet qui la porte, puis nom. */
const MISSING = [
  'Array.prototype.toSorted',
  'Array.prototype.toReversed',
  'Array.prototype.toSpliced',
  'Array.prototype.with',
  'Array.fromAsync',
  'Object.groupBy',
  'Map.groupBy',
  'Promise.withResolvers',
  'String.prototype.isWellFormed',
  'String.prototype.toWellFormed',
  'Element.prototype.checkVisibility',
  'Document.prototype.startViewTransition',
  'AbortSignal.any',
  'AbortSignal.timeout',
  'window.requestIdleCallback',
  'window.cancelIdleCallback',
] as const;

/** Retire les fonctions absentes, puis relève les erreurs de la page. */
async function safari15(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript((paths) => {
    for (const path of paths) {
      const names = path.split('.');
      const name = names.pop()!;
      let owner = window as unknown as Record<string, unknown>;
      for (const part of names) owner = owner[part] as Record<string, unknown>;
      Reflect.deleteProperty(owner, name);
    }
  }, MISSING);
  return errors;
}

/** Fonctions de la liste encore présentes (témoin de la simulation). */
async function stillThere(page: Page): Promise<string[]> {
  return page.evaluate(
    (paths) =>
      paths.filter((path) => {
        let value: unknown = window;
        for (const part of path.split('.')) value = (value as Record<string, unknown>)[part];
        return value !== undefined;
      }),
    MISSING,
  );
}

/** Tuile qui porte le focus. */
async function focusedTile(page: Page): Promise<string | null> {
  return page.evaluate(
    () => document.activeElement?.closest('[data-tile]')?.getAttribute('data-tile') ?? null,
  );
}

/** Onglets sous 1024 px : changement d'onglet. */
async function changeTab(page: Page): Promise<void> {
  const tab = page.locator('.bottom-nav__tab[data-section="experience"]');
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'true');
}

/** Mosaïque : une section ouverte (D93 : toujours une, le Profil au chargement), Tab jusqu'à la suivante. */
async function tabThroughMosaic(page: Page): Promise<void> {
  // D93 : au chargement le Profil est déjà ouvert (sans bouton « Réduire ») ; on ouvre XP.
  await expect(page.locator('[data-tile="profile"]')).toHaveClass(/tile-grid__tile--expanded/);
  await page
    .locator('[data-tile="experience"]')
    .getByRole('button', { name: /^(Agrandir|Expand) / })
    .click();
  await expect(page.locator('[data-tile="experience"]')).toHaveClass(/tile-grid__tile--expanded/);
  const reached = new Set<string | null>();
  for (let step = 0; step < 60 && reached.size < 2; step += 1) {
    await page.keyboard.press('Tab');
    reached.add(await focusedTile(page));
  }
  expect(reached.size).toBeGreaterThan(1);
}

for (const path of ['/', '/en']) {
  test(`${path} : démarre, navigue et ouvre la fiche contact sans les fonctions récentes`, async ({
    page,
  }) => {
    const errors = await safari15(page);

    await gotoMounted(page, path);
    expect(await stillThere(page)).toEqual([]);

    if (tabsMode(page)) await changeTab(page);
    else await tabThroughMosaic(page);

    await page.locator('[data-contact-trigger]').filter({ visible: true }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('[data-contact-block="email"]')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('les scripts livrés n’ont ni bloc statique de classe ni assertion arrière', () => {
  const scripts = readdirSync(publicDir, { recursive: true, encoding: 'utf8' }).filter((name) =>
    name.endsWith('.js'),
  );
  expect(scripts.length).toBeGreaterThan(0);
  const unreadable = scripts.filter((name) =>
    /\bstatic\s*\{|\(\?<[=!]/.test(readFileSync(join(publicDir, name), 'utf8')),
  );
  expect(unreadable).toEqual([]);
});
