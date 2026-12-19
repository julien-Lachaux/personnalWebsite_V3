import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiDiagram from './AiDiagram.vue';

describe('AiDiagram', () => {
  it('est décoratif : masqué aux lecteurs d’écran, hors de la tabulation', async () => {
    const wrapper = await mountSuspended(AiDiagram);

    const svg = wrapper.get('svg');
    expect(svg.attributes('aria-hidden')).toBe('true');
    expect(svg.attributes('focusable')).toBe('false');
  });

  it('dessine un nœud, quatre agents, six flux et un dernier nœud, sans style en ligne (CSP)', async () => {
    const wrapper = await mountSuspended(AiDiagram);

    expect(wrapper.findAll('.ai-diagram__hub')).toHaveLength(1);
    expect(wrapper.findAll('.ai-diagram__agent')).toHaveLength(4);
    expect(wrapper.findAll('.ai-diagram__flow')).toHaveLength(6);
    expect(wrapper.findAll('.ai-diagram__end')).toHaveLength(1);
    expect(wrapper.findAll('[style]')).toHaveLength(0);
  });
});
