import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiPartTools from './AiPartTools.vue';

const tools = aiOverviewPageFrExample.tools;

describe('AiPartTools', () => {
  it('un groupe par usage : titre h4 qui nomme la liste de ses outils', async () => {
    const wrapper = await mountSuspended(AiPartTools, { props: { tools } });

    const groups = wrapper.findAll('.ai-tools__group');
    expect(groups).toHaveLength(tools.groups.length);
    groups.forEach((group, index) => {
      const heading = group.get('h4');
      expect(heading.text()).toBe(tools.groups[index]!.name);
      const list = group.get('ul');
      expect(list.attributes('aria-labelledby')).toBe(heading.attributes('id'));
      expect(list.findAll('strong').map((title) => title.text())).toEqual(
        tools.groups[index]!.tools.map((tool) => tool.title),
      );
    });
  });

  it('chaque outil : nom puis usage', async () => {
    const wrapper = await mountSuspended(AiPartTools, { props: { tools } });

    const first = wrapper.get('.ai-tools__tool');
    expect(first.get('strong').text()).toBe('Claude, en projets');
    expect(first.get('.ai-tools__text').text()).toBe('cadrage, maquettes, audits, briefs');
  });

  it('donne des identifiants distincts aux titres des groupes', async () => {
    const wrapper = await mountSuspended(AiPartTools, { props: { tools } });

    const ids = wrapper.findAll('h4').map((heading) => heading.attributes('id'));
    expect(new Set(ids).size).toBe(tools.groups.length);
  });
});
