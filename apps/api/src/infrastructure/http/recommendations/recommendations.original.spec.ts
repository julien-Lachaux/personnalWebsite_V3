import { describe, expect, it, vi } from 'vitest';

import { type ListRecommendationsUseCase } from '../../../application/recommendations/list-recommendations.use-case.js';
import { RecommendationsController } from './recommendations.controller.js';

const translated = {
  slug: 'prenom-nom',
  authorName: 'Prénom Nom',
  authorRole: 'CTO',
  relationship: 'Direct manager',
  recommendedOn: '2025-12-08',
  paragraphs: ['Paragraph.'],
  locale: 'en',
  original: { locale: 'fr', paragraphs: ['Paragraphe.'] },
};

const controllerWith = (result: unknown) =>
  new RecommendationsController({
    execute: vi.fn().mockResolvedValue(result),
  } as unknown as ListRecommendationsUseCase);

describe('RecommendationsController : version originale (BF-26)', () => {
  it('renvoie la version originale d’une citation traduite', async () => {
    await expect(controllerWith([translated]).list({ lang: 'en' })).resolves.toEqual([translated]);
  });

  it('refuse une version originale dans la langue de la ligne servie', async () => {
    const invalid = { ...translated, original: { locale: 'en', paragraphs: ['Paragraph.'] } };

    await expect(controllerWith([invalid]).list({ lang: 'en' })).rejects.toMatchObject({
      issues: [{ path: [0, 'original', 'locale'] }],
    });
  });
});
