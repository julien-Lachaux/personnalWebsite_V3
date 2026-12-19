import { describe, expect, it } from 'vitest';

import { cvFr } from './fixtures/cv.fr.js';
import { mapRecommendations } from './map-cv.js';

// Version originale d'une citation servie traduite (L134-03, BF-24) : le modèle de vue la porte, avec
// la langue d'origine en attribut `lang`, pour la bascule « Translation / Original version ».

const [source] = cvFr.recommendations;
if (source === undefined) throw new Error('fixture sans recommandation');

describe('mapRecommendations, version originale', () => {
  it('reprend la langue et les paragraphes de l’original d’une citation traduite', () => {
    const translated = {
      ...source,
      locale: 'en' as const,
      paragraphs: ['First translated paragraph.'],
      original: { locale: 'fr' as const, paragraphs: ['Premier paragraphe.', 'Second.'] },
    };

    const [view] = mapRecommendations([translated]);

    expect(view?.original).toEqual({ lang: 'fr', paragraphs: ['Premier paragraphe.', 'Second.'] });
    expect(view?.paragraphs).toEqual(['First translated paragraph.']);
    expect(view?.lang).toBe('en');
  });

  it('pose original à null pour une citation servie dans sa langue d’origine', () => {
    const [view] = mapRecommendations([{ ...source, original: null }]);

    expect(view).toHaveProperty('original', null);
  });
});
