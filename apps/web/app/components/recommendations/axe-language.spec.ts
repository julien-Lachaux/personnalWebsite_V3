import { createRequire } from 'node:module';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';

import { type LinkView, type RecommendationView } from '../../data/cv-view.js';
import RecommendationsSection from './RecommendationsSection.vue';

// Contrôle axe (WCAG 2.2 AA) de la bascule « Translation / Version originale » (L134-01), même
// méthode que `axe.spec.ts` : section montée seule dans un `<main>` avec le `h2` de la coquille.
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

async function mountInPage(content: () => VNode): Promise<HTMLElement> {
  const host = document.createElement('main');
  document.body.append(host);
  hosts.push(host);
  const Page = {
    render: (): VNode =>
      h('section', { 'aria-labelledby': 'titre' }, [
        h('h2', { id: 'titre' }, 'Recommendations'),
        content(),
      ]),
  };
  mounted.push(await mountSuspended(Page, { route: '/en', attachTo: host }));
  return host;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const host of hosts.splice(0)) host.remove();
});

const source: LinkView = {
  url: 'https://www.linkedin.com/in/example/details/recommendations/',
  label: 'Recommendations published on LinkedIn',
};
const recommendations: (RecommendationView & {
  original?: { lang: 'fr'; paragraphs: string[] } | null;
})[] = [
  {
    slug: 'traduite',
    author: 'Auteur Un',
    role: 'CTO',
    context: 'Julien’s direct manager · 8 December 2025',
    paragraphs: ['Translated paragraph.'],
    lang: 'en',
    original: { lang: 'fr', paragraphs: ['Paragraphe original.'] },
  },
];

describe('axe sur la bascule des recommandations traduites', () => {
  it('ne signale rien en position « Translation »', async () => {
    const host = await mountInPage(() => h(RecommendationsSection, { recommendations, source }));

    expect(host.querySelector('[role="group"]')).not.toBeNull();
    expect(await violationsIn(host)).toEqual([]);
  });

  it('ne signale rien en position « Version originale »', async () => {
    const host = await mountInPage(() => h(RecommendationsSection, { recommendations, source }));
    const original = host.querySelectorAll<HTMLButtonElement>('[role="group"] button')[1]!;

    original.click();
    await mounted[0]!.vm.$nextTick();

    expect(original.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('blockquote')!.getAttribute('lang')).toBe('fr');
    expect(await violationsIn(host)).toEqual([]);
  });
});
