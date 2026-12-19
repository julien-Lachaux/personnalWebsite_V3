import { expect, test, type Page } from '@playwright/test';

import { buildPolicy, collectHashes } from '../../../scripts/deploy/csp-hashes.mjs';
import { message, profileTitle } from './support/content.js';
import { PUBLIC_DIR, watch as watchPage } from './support/csp-watch.js';
import { analyzeWcag22AA, gotoMounted } from './support/e2e.js';

// CSP stricte (lot F9a, BF-14) : le site généré s'affiche sous la politique que le proxy de
// production pose (aucun domaine tiers, scripts et styles en ligne autorisés par leur seule empreinte,
// ni `'unsafe-inline'` ni `'unsafe-eval'`), sans aucune violation ni erreur de console, au chargement
// comme après une navigation dans l'application.
//
// La politique est celle du déploiement : elle vient de `scripts/deploy/csp-hashes.mjs`, importé
// ici (RC-8, D40), sans copie ; les empreintes sont relevées sur les pages générées. Le document est servi par
// `page.route` depuis `.output/public` avec l'en-tête, selon les règles du proxy (`{path}`, puis
// `{path}/index.html`, sinon `404.html` en 404) ; les autres ressources viennent du serveur statique
// des parcours. Un témoin vérifie que la politique est bien appliquée et les violations relevées.

// La surveillance (service du document, violations, erreurs) est commune avec
// work-in-progress.e2e.ts : support/csp-watch.ts.

/** Politique servie par le déploiement, empreintes relevées sur les pages générées. */
function deployedPolicy(): string {
  return buildPolicy(collectHashes(PUBLIC_DIR));
}

/** Le 404 attendu d'une adresse inconnue (statut vérifié par le parcours) n'est pas une erreur. */
const watch = (page: Page, policy: string) =>
  watchPage(page, policy, { tolerateNotFoundDocument: true });

// Titres attendus lus dans les données du site (P122-1, support/content.ts) : titre du profil pour
// l'accueil, libellés d'interface pour les pages annexes et d'erreur.
const pages = [
  { path: '/', status: 200, lang: 'fr', heading: profileTitle('fr') },
  { path: '/en', status: 200, lang: 'en', heading: profileTitle('en') },
  { path: '/accessibilite', status: 200, lang: 'fr', heading: message('fr', 'declaration.title') },
  {
    path: '/en/accessibility',
    status: 200,
    lang: 'en',
    heading: message('en', 'declaration.title'),
  },
  { path: '/route-inconnue', status: 404, lang: 'fr', heading: message('fr', 'notFound.title') },
  { path: '/en/route-inconnue', status: 404, lang: 'en', heading: message('en', 'notFound.title') },
] as const;

test.describe('CSP stricte du déploiement', () => {
  for (const { path, status, lang, heading } of pages) {
    test(`${path} : aucune violation, script de thème exécuté, page affichée`, async ({ page }) => {
      const observed = await watch(page, deployedPolicy());

      const response = await page.goto(path, { waitUntil: 'networkidle' });

      expect(response?.status()).toBe(status);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.locator('main#contenu')).toHaveCount(1);
      // Le script de thème (D5) a tourné sous la CSP : il pose toujours `data-theme`.
      await expect(page.locator('html')).toHaveAttribute('data-theme', /^(clair|sombre)$/);
      const results = await analyzeWcag22AA(page);
      expect(results.violations).toEqual([]);
      expect(await observed.violations()).toEqual([]);
      expect(observed.errors).toEqual([]);
    });
  }

  for (const { from, to, lang } of [
    { from: '/', to: '/en', lang: 'en' },
    { from: '/en', to: '/', lang: 'fr' },
  ] as const) {
    test(`navigation ${from} → ${to} dans l'application : aucune violation`, async ({ page }) => {
      const observed = await watch(page, deployedPolicy());
      await gotoMounted(page, from, { waitUntil: 'networkidle' });

      await page.locator(`.language-switch a[hreflang="${lang}"]`).click();

      await expect(page).toHaveURL(to);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await page.waitForLoadState('networkidle');
      expect(await observed.violations()).toEqual([]);
      expect(observed.errors).toEqual([]);
    });
  }

  // Témoin de l'oracle : sans les empreintes, la même page sous la même politique viole la CSP (le
  // script de thème et les styles en ligne sont bloqués) ; sinon une liste vide ne prouverait rien.
  test('témoin : une politique sans les empreintes est appliquée et ses violations relevées', async ({
    page,
  }) => {
    const observed = await watch(page, buildPolicy({ scripts: [], styles: [] }));

    await page.goto('/', { waitUntil: 'networkidle' });

    const violations = await observed.violations();
    expect(
      violations.some((violation) => violation.startsWith('script-src-elem bloque inline ')),
    ).toBe(true);
    expect(
      violations.some((violation) => violation.startsWith('style-src-elem bloque inline ')),
    ).toBe(true);
  });
});
