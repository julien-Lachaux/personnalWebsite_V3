import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type RecommendationView } from '../../data/cv-view.js';
import { previewQuote } from '../../domain/previews.js';
import RecommendationsPreview from './RecommendationsPreview.vue';

// Aperçu Recos de la colonne latérale (lot 136, D76) : citation choisie (texte, auteur, fonction) dans
// sa langue d'origine, puis le nombre de recommandations publiées ; rien de focalisable.

const recommendations: RecommendationView[] = [
  {
    slug: 'premiere',
    author: 'Auteur Un',
    role: 'CTO',
    context: 'Responsable direct · 8 décembre 2025',
    paragraphs: ['Premier paragraphe.', 'Second paragraphe.'],
    lang: 'fr',
    original: null,
  },
  {
    slug: 'seconde',
    author: 'Auteur Deux',
    role: 'Consultant',
    context: 'Collègue · 25 septembre 2020',
    paragraphs: ['Unique paragraphe.'],
    lang: 'fr',
    original: null,
  },
];

const quote = previewQuote(recommendations, { slug: 'premiere', paragraph: 1 });

describe('RecommendationsPreview', () => {
  it('citation, légende et nombre, en français', async () => {
    const wrapper = await mountSuspended(RecommendationsPreview, {
      props: { quote, count: recommendations.length },
    });

    expect(wrapper.get('blockquote').text()).toBe(quote!.text);
    expect(wrapper.get('figcaption').text()).toBe(
      `${quote!.recommendation.author} · ${quote!.recommendation.role}`,
    );
    expect(wrapper.get('.recos-preview__author').text()).toBe(quote!.recommendation.author);
    expect(wrapper.get('.recos-preview__count').text()).toBe(
      `${recommendations.length} recommandations publiées sur LinkedIn`,
    );
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true');
    expect(wrapper.findAll('a, button, [tabindex]')).toHaveLength(0);
  });

  it('en anglais : la citation garde sa langue d’origine, le nombre est traduit', async () => {
    const wrapper = await mountSuspended(RecommendationsPreview, {
      route: '/en',
      props: { quote, count: 1 },
    });

    expect(wrapper.get('blockquote').attributes('lang')).toBe('fr');
    expect(wrapper.get('figcaption').attributes('lang')).toBe('fr');
    expect(wrapper.get('.recos-preview__count').text()).toBe(
      '1 recommendation published on LinkedIn',
    );
  });

  it('sans recommandation : ni citation ni nombre, le message de la section vide', async () => {
    const wrapper = await mountSuspended(RecommendationsPreview, {
      props: { quote: previewQuote([], { slug: 'premiere', paragraph: 0 }), count: 0 },
    });

    expect(wrapper.find('figure').exists()).toBe(false);
    expect(wrapper.find('.recos-preview__count').exists()).toBe(false);
    expect(wrapper.get('.recos-preview__empty').text()).not.toBe('');
  });
});
