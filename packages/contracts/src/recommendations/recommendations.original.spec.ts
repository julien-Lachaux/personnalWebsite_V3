import { describe, expect, it } from 'vitest';

import * as contracts from '../index.js';
import { isOriginalInAnotherLocale, RecommendationOriginalSchema } from './recommendations.js';

/** Version originale fictive (BF-24). */
const original = { locale: 'fr' as const, paragraphs: ['Premier paragraphe.'] };

describe('RecommendationOriginalSchema (BF-24)', () => {
  it('est exporté par le paquet, avec sa règle de langue', () => {
    expect(contracts.RecommendationOriginalSchema).toBe(RecommendationOriginalSchema);
    expect(contracts.isOriginalInAnotherLocale).toBe(isOriginalInAnotherLocale);
  });

  it.each([original, { ...original, locale: 'en' }, null])('accepte %j', (value) => {
    expect(RecommendationOriginalSchema.parse(value)).toEqual(value);
  });

  it.each([
    undefined,
    'Premier paragraphe.',
    { paragraphs: original.paragraphs },
    { locale: 'fr' },
    { ...original, locale: 'de' },
    { ...original, paragraphs: [] },
    { ...original, paragraphs: [''] },
    { ...original, relationship: 'Responsable' },
  ])('refuse %j', (value) => {
    expect(RecommendationOriginalSchema.safeParse(value).success).toBe(false);
  });

  it('se décrit en français, avec un exemple valide', () => {
    const meta = RecommendationOriginalSchema.meta();
    expect(meta).toEqual({
      description:
        "Version originale de la citation quand la langue servie (`locale`) n'est pas sa langue d'origine ; `null` sinon.",
      examples: [{ locale: 'fr', paragraphs: ['Premier paragraphe de la citation.'] }],
    });
    expect(RecommendationOriginalSchema.unwrap().shape.paragraphs.description).toBe(
      "Citation dans sa langue d'origine, un paragraphe par entrée (texte brut, au moins un).",
    );
  });
});

describe('isOriginalInAnotherLocale (BF-24)', () => {
  it('admet une citation sans version originale', () => {
    expect(isOriginalInAnotherLocale({ locale: 'fr', original: null })).toBe(true);
  });

  it('admet une version originale dans une autre langue', () => {
    expect(isOriginalInAnotherLocale({ locale: 'en', original })).toBe(true);
  });

  it('refuse une version originale dans la langue servie', () => {
    expect(isOriginalInAnotherLocale({ locale: 'fr', original })).toBe(false);
  });
});
