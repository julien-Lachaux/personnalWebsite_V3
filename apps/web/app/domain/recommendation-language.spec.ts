import { describe, expect, it } from 'vitest';

import {
  DEFAULT_QUOTE_VERSION,
  displayedQuote,
  hasQuoteVersionToggle,
  ORIGINAL_VERSION_LABEL,
  QUOTE_VERSIONS,
  type QuoteSource,
  TOGGLE_PAGE_LOCALE,
} from './recommendation-language.js';

const translated: QuoteSource = {
  lang: 'en',
  paragraphs: ['First translated paragraph.', 'Second translated paragraph.'],
  original: { lang: 'fr', paragraphs: ['Premier paragraphe.', 'Second paragraphe.'] },
};
const untranslated: QuoteSource = {
  lang: 'fr',
  paragraphs: ['Texte non traduit.'],
  original: null,
};
const withoutField: QuoteSource = { lang: 'fr', paragraphs: ['Sans champ original.'] };

describe('constantes de la bascule', () => {
  it('propose la traduction puis l’original, traduction par défaut, sur la page anglaise', () => {
    expect(QUOTE_VERSIONS).toEqual(['translation', 'original']);
    expect(DEFAULT_QUOTE_VERSION).toBe('translation');
    expect(TOGGLE_PAGE_LOCALE).toBe('en');
  });

  it('écrit le libellé de l’original en français (V8-9)', () => {
    expect(ORIGINAL_VERSION_LABEL).toEqual({ lang: 'fr', text: 'Version originale' });
  });
});

describe('hasQuoteVersionToggle', () => {
  it('affiche la bascule sur la page anglaise dès qu’une citation est traduite', () => {
    expect(hasQuoteVersionToggle('en', [untranslated, translated])).toBe(true);
    expect(hasQuoteVersionToggle('en', [translated])).toBe(true);
  });

  it('ne l’affiche pas sur la page française, même avec une citation traduite', () => {
    expect(hasQuoteVersionToggle('fr', [translated])).toBe(false);
  });

  it('ne l’affiche pas quand aucune citation n’est traduite, ni sans citation', () => {
    expect(hasQuoteVersionToggle('en', [untranslated, withoutField])).toBe(false);
    expect(hasQuoteVersionToggle('en', [])).toBe(false);
  });
});

describe('displayedQuote', () => {
  it('montre la traduction en anglais par défaut', () => {
    expect(displayedQuote(translated, 'translation')).toEqual({
      lang: 'en',
      paragraphs: ['First translated paragraph.', 'Second translated paragraph.'],
    });
  });

  it('montre le texte d’origine en français sur la position « original »', () => {
    expect(displayedQuote(translated, 'original')).toEqual({
      lang: 'fr',
      paragraphs: ['Premier paragraphe.', 'Second paragraphe.'],
    });
  });

  it('garde le texte servi d’une citation non traduite, quelle que soit la position', () => {
    for (const quote of [untranslated, withoutField]) {
      for (const version of QUOTE_VERSIONS) {
        expect(displayedQuote(quote, version)).toEqual({
          lang: 'fr',
          paragraphs: quote.paragraphs,
        });
      }
    }
  });
});
