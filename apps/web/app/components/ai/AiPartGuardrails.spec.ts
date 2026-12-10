import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiPartGuardrails from './AiPartGuardrails.vue';

const guardrails = aiOverviewPageFrExample.guardrails;

describe('AiPartGuardrails', () => {
  it('liste les garde-fous, titre puis texte, picto décoratif', async () => {
    const wrapper = await mountSuspended(AiPartGuardrails, { props: { guardrails } });

    const items = wrapper.findAll('ul > li');
    expect(items.map((item) => item.get('strong').text())).toEqual(
      guardrails.items.map((item) => item.title),
    );
    expect(items[0]!.get('.ai-guardrails__text').text()).toBe(guardrails.items[0]!.text);
    expect(items.every((item) => item.get('svg').attributes('aria-hidden') === 'true')).toBe(true);
  });

  it('finit par la note', async () => {
    const wrapper = await mountSuspended(AiPartGuardrails, { props: { guardrails } });

    expect(wrapper.get('.ai-guardrails__note').text()).toBe(guardrails.note);
  });
});
