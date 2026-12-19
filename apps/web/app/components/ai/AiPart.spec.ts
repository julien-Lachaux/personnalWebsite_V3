import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import AiPart from './AiPart.vue';

describe('AiPart', () => {
  it('est une région nommée par son h3, précédé de l’étiquette numérotée, puis le contenu', async () => {
    const wrapper = await mountSuspended(AiPart, {
      props: { id: 'partie', number: '03', label: 'garde-fous', title: 'Ce que l’IA ne fait pas' },
      slots: { default: () => h('p', { class: 'contenu' }, 'contenu') },
    });

    const section = wrapper.get('section');
    expect(section.attributes('id')).toBe('partie');
    expect(section.attributes('aria-labelledby')).toBe('partie-title');
    expect(section.get('h3').attributes('id')).toBe('partie-title');
    expect(section.get('h3').text()).toBe('Ce que l’IA ne fait pas');
    expect(section.get('.ai-part__label').text()).toBe('03 · garde-fous');
    expect(section.element.lastElementChild?.className).toBe('contenu');
  });
});
