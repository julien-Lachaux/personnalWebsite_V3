// Recommandations traduites (D80, handoff v8 § V8-9) : sur la page anglaise, les citations rédigées en
// français sont affichées traduites par défaut, et une bascule à deux positions (« Translation »,
// « Version originale ») affiche le texte d'origine. Sur la page française, rien ne change : textes
// originaux, pas de bascule. Module pur : le composant garde la position choisie et affiche.

/** Position de la bascule : traduction (par défaut) ou texte d'origine. */
export type QuoteVersion = 'translation' | 'original';

/** Positions de la bascule, dans l'ordre des boutons. */
export const QUOTE_VERSIONS: readonly QuoteVersion[] = ['translation', 'original'];

/** Position de la bascule au chargement de la page. */
export const DEFAULT_QUOTE_VERSION: QuoteVersion = 'translation';

/** Page sur laquelle la bascule est proposée (les originaux sont en français). */
export const TOGGLE_PAGE_LOCALE = 'en';

/**
 * Libellé du bouton « Version originale », écrit dans la langue des originaux et non traduit (V8-9 :
 * « ce dernier en `lang="fr"` ») : comme le nom d'une langue dans un sélecteur, il désigne le texte
 * dans sa propre langue, identique quelle que soit la page.
 */
export const ORIGINAL_VERSION_LABEL = { lang: 'fr', text: 'Version originale' } as const;

/** Texte d'une citation : sa langue (attribut `lang`) et ses paragraphes. */
export interface QuoteText {
  readonly lang: string;
  readonly paragraphs: readonly string[];
}

/** Citation servie, avec sa version originale quand elle est servie traduite (`null` sinon). */
export interface QuoteSource extends QuoteText {
  readonly original?: QuoteText | null;
}

/** La bascule s'affiche sur la page anglaise, dès qu'une citation au moins est servie traduite. */
export function hasQuoteVersionToggle(pageLocale: string, quotes: readonly QuoteSource[]): boolean {
  return pageLocale === TOGGLE_PAGE_LOCALE && quotes.some((quote) => isTranslated(quote));
}

/** Texte à afficher pour une citation selon la position de la bascule. */
export function displayedQuote(quote: QuoteSource, version: QuoteVersion): QuoteText {
  if (version === 'original' && isTranslated(quote)) {
    return { lang: quote.original.lang, paragraphs: quote.original.paragraphs };
  }
  return { lang: quote.lang, paragraphs: quote.paragraphs };
}

function isTranslated(quote: QuoteSource): quote is QuoteSource & { original: QuoteText } {
  return quote.original !== undefined && quote.original !== null;
}
