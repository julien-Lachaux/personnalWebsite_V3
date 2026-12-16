import { aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiCardList from './AiCardList.vue';

const items = aiOverviewPageV8FrExample.product.items;

describe('AiCardList (05 · exemples, 06 · dans le produit, v8)', () => {
  it('liste une carte par élément, titre en gras puis texte, dans l’ordre', async () => {
    const wrapper = await mountSuspended(AiCardList, { props: { items } });

    const cards = wrapper.findAll('ul.ai-cards > li.ai-cards__card');
    expect(cards.map((card) => card.get('strong').text())).toEqual([
      'Lecture automatique de documents',
      'Déclarations fiscales pré-remplies',
      'Agent de recommandation fiscale',
    ]);
    expect(cards.map((card) => card.get('.ai-cards__text').text())).toEqual(
      items.map((item) => item.text),
    );
  });

  it('sans ligne de contexte ni note (v7)', async () => {
    const wrapper = await mountSuspended(AiCardList, { props: { items } });

    expect(wrapper.find('.ai-product__meta').exists()).toBe(false);
    expect(wrapper.findAll('p')).toHaveLength(0);
  });
});
