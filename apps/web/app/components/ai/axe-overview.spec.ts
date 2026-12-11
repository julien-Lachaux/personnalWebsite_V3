import { createRequire } from 'node:module';

import { aiOverviewPageFrExample, aiOverviewTileFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';

import AiPage from './AiPage.vue';
import AiTile from './AiTile.vue';

// Contrôle axe (WCAG 2.2 AA) de la tuile et de la page IA montées seules, dans le DOM de test, même
// méthode que `axe.spec.ts` : axe-core vient de `@axe-core/playwright`. Pas de mise en page ici :
// contraste et taille de cible sont contrôlés ailleurs (tokens.spec.ts, parcours Playwright).
const resolveFromPlaywrightPackage = createRequire(
  createRequire(import.meta.url).resolve('@axe-core/playwright'),
);
interface AxeResults {
  violations: { id: string; help: string; nodes: { html: string }[] }[];
}
const axe = resolveFromPlaywrightPackage('axe-core') as {
  run: (context: Element, options: object) => Promise<AxeResults>;
};

async function violationsIn(root: Element): Promise<string[]> {
  const results = await axe.run(root, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  });
  return results.violations.map(
    ({ id, help, nodes }) => `${id} : ${help} (${nodes.map((node) => node.html).join(' | ')})`,
  );
}

const mounted: VueWrapper[] = [];
const hosts: HTMLElement[] = [];

/** Monte le composant dans un `<main>` avec le `h2` que pose la coquille. */
async function mountInPage(content: () => VNode, route = '/'): Promise<HTMLElement> {
  const host = document.createElement('main');
  document.body.append(host);
  hosts.push(host);
  const Page = {
    render: (): VNode =>
      h('section', { 'aria-labelledby': 'titre' }, [h('h2', { id: 'titre' }, 'IA'), content()]),
  };
  mounted.push(await mountSuspended(Page, { route, attachTo: host }));
  return host;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const host of hosts.splice(0)) host.remove();
});

describe('axe sur la tuile et la page IA', () => {
  it('détecte bien une violation (témoin : lien du sommaire sans nom accessible)', async () => {
    const host = await mountInPage(() => h('nav', [h('a', { href: '#x' })]));

    const violations = await violationsIn(host);

    expect(violations.some((violation) => violation.startsWith('link-name'))).toBe(true);
  });

  it('ne signale rien sur la tuile', async () => {
    const host = await mountInPage(() => h(AiTile, { tile: aiOverviewTileFrExample }));

    expect(await violationsIn(host)).toEqual([]);
  });

  it('ne signale rien sur la tuile de la colonne latérale', async () => {
    const host = await mountInPage(() => h(AiTile, { tile: aiOverviewTileFrExample, side: true }));

    expect(await violationsIn(host)).toEqual([]);
  });

  it('ne signale rien sur la page', async () => {
    const host = await mountInPage(() => h(AiPage, { page: aiOverviewPageFrExample }));

    expect(await violationsIn(host)).toEqual([]);
  });

  it('ne signale rien sur la page anglaise', async () => {
    const host = await mountInPage(() => h(AiPage, { page: aiOverviewPageFrExample }), '/en');

    expect(await violationsIn(host)).toEqual([]);
  });
});
