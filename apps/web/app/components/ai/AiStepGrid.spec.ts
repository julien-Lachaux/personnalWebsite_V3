import { aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiStepGrid from './AiStepGrid.vue';

const method = aiOverviewPageV8FrExample.method;

describe('AiStepGrid (02 · ma méthode, v8)', () => {
  it('liste les quatre étapes dans l’ordre, titre puis phrase, numéros décoratifs', async () => {
    const wrapper = await mountSuspended(AiStepGrid, { props: { method } });

    const steps = wrapper.get('ol.ai-steps').findAll('li');
    expect(steps.map((step) => step.get('strong').text())).toEqual([
      'Cadrer',
      'Déléguer',
      'Vérifier',
      'Décider',
    ]);
    expect(steps[0]!.get('.ai-steps__text').text()).toBe(method.steps[0]!.text);
    expect(steps.map((step) => step.get('.ai-steps__dot').text())).toEqual(['1', '2', '3', '4']);
    for (const step of steps) {
      expect(step.get('.ai-steps__dot').attributes('aria-hidden')).toBe('true');
    }
  });

  it('n’a pas de note (retirée en v8)', async () => {
    const wrapper = await mountSuspended(AiStepGrid, { props: { method } });

    expect(wrapper.findAll('p')).toHaveLength(0);
  });
});
