import { createRequire } from 'node:module';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';

import StatusPill from './StatusPill.vue';

// Contrôle axe (WCAG 2.2 AA) de la pastille du Statut montée seule, dans le DOM de test, même méthode que
// `components/recommendations/axe.spec.ts` : axe-core vient de `@axe-core/playwright`. Pas de mise en
// page ici : les contrastes de `--hl` dans les quatre palettes sont vérifiés par tokens.spec.ts.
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

/** Monte le composant dans un `<main>`, sous un `h2`. */
async function mountInPage(content: () => VNode, route = '/'): Promise<HTMLElement> {
  const host = document.createElement('main');
  document.body.append(host);
  hosts.push(host);
  const Page = {
    render: (): VNode =>
      h('section', { 'aria-labelledby': 'titre' }, [h('h2', { id: 'titre' }, 'Statut'), content()]),
  };
  mounted.push(await mountSuspended(Page, { route, attachTo: host }));
  return host;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const host of hosts.splice(0)) host.remove();
});

describe('axe sur la pastille du Statut', () => {
  it('détecte bien une violation (témoin : définition hors liste)', async () => {
    const host = await mountInPage(() => h('dd', 'valeur orpheline'));

    const violations = await violationsIn(host);

    expect(violations.some((violation) => violation.startsWith('dlitem'))).toBe(true);
  });

  it.each([
    ['/', 'immédiatement'],
    ['/en', 'immediately'],
  ])('ne signale rien, page %s', async (route, availability) => {
    const host = await mountInPage(() => h(StatusPill, { availability }), route);

    expect(host.querySelector('.status-pill')).not.toBeNull();
    expect(await violationsIn(host)).toEqual([]);
  });
});
