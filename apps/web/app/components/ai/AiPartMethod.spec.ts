import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiPartMethod from './AiPartMethod.vue';

const method = aiOverviewPageFrExample.method;

describe('AiPartMethod', () => {
  it('liste les étapes dans l’ordre, titre puis texte, numéros décoratifs', async () => {
    const wrapper = await mountSuspended(AiPartMethod, { props: { method } });

    const steps = wrapper.findAll('ol > li');
    expect(steps.map((step) => step.get('strong').text())).toEqual([
      'Cadrer',
      'Spécifier',
      'Déléguer',
      'Vérifier',
      'Décider',
    ]);
    expect(steps[0]!.get('.ai-method__text').text()).toBe(method.steps[0]!.text);
    const dots = wrapper.findAll('.ai-method__dot');
    expect(dots.map((dot) => dot.text())).toEqual(['1', '2', '3', '4', '5']);
    expect(dots.every((dot) => dot.attributes('aria-hidden') === 'true')).toBe(true);
    expect(wrapper.get('.ai-method__line').attributes('aria-hidden')).toBe('true');
  });

  it('marque la dernière étape (la décision), elle seule', async () => {
    const wrapper = await mountSuspended(AiPartMethod, { props: { method } });

    const last = wrapper.findAll('.ai-method__dot--last');
    expect(last).toHaveLength(1);
    expect(last[0]!.text()).toBe('5');
  });

  it('finit par la note', async () => {
    const wrapper = await mountSuspended(AiPartMethod, { props: { method } });

    expect(wrapper.get('.ai-method__note').text()).toBe(method.note);
  });
});
