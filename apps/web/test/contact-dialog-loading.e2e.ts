import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { gotoMounted, tabsMode } from './support/e2e.js';

// Fiche « contact.sh » hors du JavaScript initial (budget D50) : son script est chargé à la demande,
// d'avance au survol, au focus ou au contact du bouton. Un clic pendant un chargement lent l'ouvre une
// seule fois ; un chargement qui échoue suit le lien mailto:.

const EMAIL = 'contact@example.org';
const nuxtDir = resolve(import.meta.dirname, '..', '.output/public/_nuxt');

/** Script publié de la fiche : reconnu à la classe de la sonde du repli. */
function dialogScript(): string {
  const found = readdirSync(nuxtDir).filter(
    (name) =>
      name.endsWith('.js') &&
      readFileSync(join(nuxtDir, name), 'utf8').includes('contact-fold__probe'),
  );
  expect(found).toHaveLength(1);
  return `/_nuxt/${found[0]!}`;
}

function contactButton(page: Page) {
  const bar = tabsMode(page) ? '.action-bar' : '.top-bar';
  return page.locator(bar).getByRole('link', { name: 'Lancer l’entretien' });
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Me contacter' });

test('le script de la fiche n’est demandé qu’au survol, au focus ou au contact du bouton', async ({
  page,
}) => {
  const script = dialogScript();
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  await gotoMounted(page, '/');
  await page.waitForLoadState('networkidle');
  expect(requested).not.toContain(script);

  await contactButton(page).focus();

  await expect.poll(() => requested).toContain(script);
  await expect(dialog(page)).toHaveCount(0);
});

test('clics pendant un chargement lent : une seule fiche, ouverte dès son arrivée', async ({
  page,
}) => {
  const script = dialogScript();
  let release = (): void => undefined;
  const arrived = new Promise<void>((done) => {
    release = done;
  });
  await page.route(`**${script}`, async (route) => {
    await arrived;
    await route.continue();
  });
  await gotoMounted(page, '/');

  await contactButton(page).click();
  await contactButton(page).click();
  await expect(dialog(page)).toHaveCount(0);
  release();

  await expect(dialog(page)).toHaveCount(1);
  await expect(dialog(page).getByRole('heading', { name: 'Lancer l’entretien' })).toBeFocused();
  // Pendant le repli, Échap passe l’animation sans fermer.
  await expect(page.locator('.contact-fold')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(contactButton(page)).toBeFocused();
});

test('échec du chargement : le lien mailto: est suivi, jamais un bouton mort', async ({ page }) => {
  await page.route(`**${dialogScript()}`, (route) => route.abort());
  // Le navigateur ne signale un `mailto:` que par le protocole de débogage.
  const followed: string[] = [];
  const session = await page.context().newCDPSession(page);
  await session.send('Page.enable');
  session.on('Page.frameRequestedNavigation', ({ url }) => followed.push(url));
  await gotoMounted(page, '/');

  await contactButton(page).click();

  await expect
    .poll(() => followed.filter((url) => url.startsWith(`mailto:${EMAIL}`)).length)
    .toBeGreaterThanOrEqual(1);
  await expect(dialog(page)).toHaveCount(0);
  await expect(contactButton(page)).toHaveAttribute('href', new RegExp(`^mailto:${EMAIL}`));
});
