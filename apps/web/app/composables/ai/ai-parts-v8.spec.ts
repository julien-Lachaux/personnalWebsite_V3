import { aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { AI_OVERVIEW_PART_KEYS, partNumber } from './ai-parts.js';

describe('parties de la page IA v8 (SPEC V8-8)', () => {
  it('six parties dans l’ordre d’affichage, Nopillo (« dans le produit ») en dernier', () => {
    expect(AI_OVERVIEW_PART_KEYS).toEqual([
      'level',
      'method',
      'loops',
      'team',
      'examples',
      'product',
    ]);
    expect(AI_OVERVIEW_PART_KEYS.map((_, index) => partNumber(index))).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
    ]);
  });

  it('désignent chacune une partie titrée du contenu servi', () => {
    for (const key of AI_OVERVIEW_PART_KEYS) {
      expect(aiOverviewPageV8FrExample[key].label).not.toBe('');
      expect(aiOverviewPageV8FrExample[key].title).not.toBe('');
    }
  });
});
