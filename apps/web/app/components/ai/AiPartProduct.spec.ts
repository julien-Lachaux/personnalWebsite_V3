import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiPartProduct from './AiPartProduct.vue';

const product = aiOverviewPageFrExample.product;

describe('AiPartProduct', () => {
  it('liste les réalisations : contexte, titre, description', async () => {
    const wrapper = await mountSuspended(AiPartProduct, { props: { product } });

    const items = wrapper.findAll('ul > li');
    expect(items.map((item) => item.get('strong').text())).toEqual([
      'Lecture automatique des tickets et factures',
      'Déclarations fiscales pré-remplies',
      'Agent de recommandation fiscale',
    ]);
    expect(items[0]!.get('.ai-product__meta').text()).toBe('Nopillo · 2026');
    expect(items[0]!.get('.ai-product__text').text()).toBe(product.items[0]!.text);
  });

  it('finit par la note, sans phrase de résultat', async () => {
    const wrapper = await mountSuspended(AiPartProduct, { props: { product } });

    expect(wrapper.get('.ai-product__note').text()).toBe(product.note);
    expect(wrapper.findAll('p')).toHaveLength(1);
  });
});
