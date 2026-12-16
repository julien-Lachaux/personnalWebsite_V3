import { createRequire } from 'node:module';

import { aiOverviewPageV8EnExample, aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';

import AiOverviewPage from './AiOverviewPage.vue';

// Contrôle axe (WCAG 2.2 AA) de la page IA v8 (SPEC V8-8) montée seule, dans le DOM de test, même
// méthode que `axe-overview.spec.ts` : axe-core vient de `@axe-core/playwright`. Pas de mise en page
// ici : contraste et taille de cible sont contrôlés ailleurs (tokens.spec.ts, parcours Playwright).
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

/** Monte le composant dans un `<main>`, dans la section que pose la coquille (son `h2` « IA »). */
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

describe('axe sur la page IA v8', () => {
  it('détecte bien une violation (témoin : image sans texte de remplacement)', async () => {
    const host = await mountInPage(() => h('img', { src: 'x.png' }));

    const violations = await violationsIn(host);

    expect(violations.some((violation) => violation.startsWith('image-alt'))).toBe(true);
  });

  it('ne signale rien sur la page, avec le bouton vers Projets', async () => {
    const host = await mountInPage(() =>
      h(AiOverviewPage, { page: aiOverviewPageV8FrExample, projectsAvailable: true }),
    );

    expect(await violationsIn(host)).toEqual([]);
  });

  it('ne signale rien sur la page anglaise', async () => {
    const host = await mountInPage(
      () => h(AiOverviewPage, { page: aiOverviewPageV8EnExample, projectsAvailable: true }),
      '/en',
    );

    expect(await violationsIn(host)).toEqual([]);
  });
});
