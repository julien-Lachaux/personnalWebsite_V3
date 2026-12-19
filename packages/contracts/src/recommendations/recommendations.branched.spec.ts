import { describe, expect, it } from 'vitest';

import { SkillSchema } from '../skills/skills.js';
import { RecommendationSchema } from './recommendations.js';

const valid = {
  slug: 'prenom-nom',
  authorName: 'Prénom Nom',
  authorRole: 'CTO',
  relationship: 'Direct manager',
  recommendedOn: '2025-12-08',
  paragraphs: ['Paragraph.'],
  locale: 'en',
  original: { locale: 'fr', paragraphs: ['Paragraphe.'] },
};

describe('champs branchés (BF-26)', () => {
  it('Recommendation accepte une version originale et exige la clé', () => {
    expect(RecommendationSchema.parse(valid)).toEqual(valid);
    const { original: _original, ...without } = valid;
    expect(RecommendationSchema.safeParse(without).success).toBe(false);
  });

  it('Recommendation refuse une version originale dans la langue servie, et le dit', () => {
    const result = RecommendationSchema.safeParse({ ...valid, locale: 'fr' });

    expect(result.error?.issues).toMatchObject([
      {
        path: ['original', 'locale'],
        message: 'La version originale est dans une autre langue que la ligne servie.',
      },
    ]);
  });

  it('Skill exige mainStackNote', () => {
    const skill = {
      slug: 'rust',
      name: 'Rust',
      level: 2,
      icon: 'rust',
      iconPath: null,
      groupSlug: 'langages',
      mainStackOrder: 10,
    };

    expect(SkillSchema.safeParse(skill).success).toBe(false);
    expect(SkillSchema.safeParse({ ...skill, mainStackNote: 'en cours' }).success).toBe(true);
  });
});
