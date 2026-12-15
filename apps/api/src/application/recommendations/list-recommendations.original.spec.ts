import { RecommendationSchema } from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { type Recommendation } from '../../domain/recommendations/recommendation.js';
import { ListRecommendationsUseCase } from './list-recommendations.use-case.js';

const recommendation = (over: Partial<Recommendation>): Recommendation => ({
  slug: 'a',
  authorName: 'Auteur',
  authorRole: 'Rôle',
  relationship: 'Relation',
  recommendedOn: '2025-12-08',
  paragraphs: ['Served.'],
  locale: 'en',
  originalLocale: 'fr',
  originalParagraphs: ['Un.', 'Deux.'],
  ...over,
});

async function originalOf(source: Recommendation) {
  const [result] = await new ListRecommendationsUseCase({
    findAllPublished: () => Promise.resolve([source]),
  }).execute('en');
  return RecommendationSchema.parse(result).original;
}

describe('ListRecommendationsUseCase : version originale (BF-26)', () => {
  it('sert la citation d’origine, en copie, quand la ligne servie est une traduction', async () => {
    const source = recommendation({});

    const original = await originalOf(source);

    expect(original).toStrictEqual({ locale: 'fr', paragraphs: ['Un.', 'Deux.'] });
    expect(original?.paragraphs).not.toBe(source.originalParagraphs);
  });

  it('sert une origine anglaise quand la ligne servie est française', async () => {
    const source = recommendation({
      locale: 'fr',
      originalLocale: 'en',
      originalParagraphs: ['One.'],
    });

    await expect(originalOf(source)).resolves.toStrictEqual({
      locale: 'en',
      paragraphs: ['One.'],
    });
  });

  it.each(['fr', 'en'] as const)(
    'ne sert rien quand la ligne servie est dans la langue d’origine (%s)',
    async (locale) => {
      await expect(
        originalOf(recommendation({ locale, originalLocale: locale })),
      ).resolves.toBeNull();
    },
  );

  it('ne sert rien quand la ligne de la langue d’origine manque', async () => {
    const source = recommendation({
      locale: 'fr',
      originalLocale: 'en',
      originalParagraphs: null,
    });

    await expect(originalOf(source)).resolves.toBeNull();
  });
});
