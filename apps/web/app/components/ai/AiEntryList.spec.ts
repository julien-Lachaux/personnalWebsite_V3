import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiEntryList from './AiEntryList.vue';

describe('AiEntryList', () => {
  it('rend « titre » en gras puis le texte, séparés d’une espace, et passe les attributs à la liste', async () => {
    const wrapper = await mountSuspended(AiEntryList, {
      props: {
        entries: [
          { title: 'Titre :', text: 'texte.' },
          { title: 'Autre', text: 'suite' },
        ],
      },
      attrs: { 'aria-labelledby': 'x' },
    });

    const list = wrapper.get('ul');
    expect(list.attributes('aria-labelledby')).toBe('x');
    const items = list.findAll('li');
    expect(items.map((item) => item.element.textContent?.trim())).toEqual([
      'Titre : texte.',
      'Autre suite',
    ]);
    expect(items[0]!.get('strong').text()).toBe('Titre :');
  });
});
