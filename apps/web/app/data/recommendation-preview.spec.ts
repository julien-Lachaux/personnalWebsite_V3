import { describe, expect, it } from 'vitest';

import { previewQuote } from '../domain/previews.js';
import { cvEn } from './fixtures/cv.en.js';
import { cvFr } from './fixtures/cv.fr.js';
import { RECOMMENDATION_PREVIEW } from './recommendation-preview.js';

// Citation de l'aperçu Recos (D76) : la désignation trouve son paragraphe dans les données servies, dans
// les deux langues, sans tomber dans le repli de `previewQuote`.

describe('RECOMMENDATION_PREVIEW', () => {
  for (const cv of [cvFr, cvEn]) {
    it(`désigne un paragraphe servi (${cv.locale})`, () => {
      const chosen = cv.recommendations.find(
        (recommendation) => recommendation.slug === RECOMMENDATION_PREVIEW.slug,
      );

      expect(chosen).toBeDefined();
      expect(previewQuote(cv.recommendations, RECOMMENDATION_PREVIEW)).toEqual({
        recommendation: chosen,
        text: chosen!.paragraphs[RECOMMENDATION_PREVIEW.paragraph],
      });
      // Pas le repli (premier paragraphe de la première recommandation).
      expect(RECOMMENDATION_PREVIEW.paragraph).toBeGreaterThan(0);
    });
  }
});
