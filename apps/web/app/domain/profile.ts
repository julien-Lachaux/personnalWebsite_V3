// Logique pure de la section Profil (SPEC v8 V8-1 et V8-4, D72, D75) : ce que le Profil affiche parmi les
// textes reçus. Aucun import de Vue ni de Nuxt ; les composants affichent le résultat.

/** Partie du titre : en gras, ou en accent (graisse normale). */
export interface TitlePart {
  readonly text: string;
  readonly emphasis: 'bold' | 'accent';
}

/** Côté du titre qui porte l'accent : `last` (« Ingénieur » **en IA** → « en IA »), `first` (« AI Engineer »). */
export type TitleAccent = 'first' | 'last';

/** Segment du format recherché : la précision entre parenthèses est en retrait. */
export interface FormatSegment {
  readonly text: string;
  readonly muted: boolean;
}

/** Champs de l'encadré Statut du Profil (les textes sont déjà dans la langue de la page). */
export interface SituationInput {
  readonly availability: string;
  readonly format: string;
  readonly location: string;
  readonly currently: string;
  /** Phrase qui clôt « ce que je recherche » (mission du profil). */
  readonly sentence: string;
}

/** Ce que l'encadré et la pastille affichent : un champ à blanc n'affiche rien. */
export interface SituationFields {
  readonly availability: boolean;
  readonly format: boolean;
  readonly location: boolean;
  readonly sentence: boolean;
  /** Groupe « ce que je recherche » : format, lieu ou phrase renseigné. */
  readonly seeking: boolean;
  readonly currently: boolean;
  /** L'encadré existe : au moins un de ses deux groupes. */
  readonly box: boolean;
}

const isFilled = (text: string): boolean => text.trim() !== '';

/** Éléments du sous-titre à afficher : sans élément vide, donc sans point médian orphelin (V8-4). */
export function visibleTaglines(taglines: readonly string[]): string[] {
  return taglines.map((tagline) => tagline.trim()).filter(isFilled);
}

/**
 * Parties du titre, dans l'ordre de lecture : celle qui porte l'accent d'un côté, le gras de l'autre. Un
 * titre d'un seul mot reste en gras ; une ligne à blanc disparaît.
 */
export function titleParts(lines: readonly string[], accent: TitleAccent): TitlePart[] {
  const texts = lines.map((line) => line.trim()).filter(isFilled);
  if (texts.length < 2) return texts.map((text) => ({ text, emphasis: 'bold' }));
  const [first, second] = texts as [string, string];
  return accent === 'first'
    ? [
        { text: first, emphasis: 'accent' },
        { text: second, emphasis: 'bold' },
      ]
    : [
        { text: first, emphasis: 'bold' },
        { text: second, emphasis: 'accent' },
      ];
}

/** Champs renseignés de l'encadré Statut. */
export function situationFields(situation: SituationInput): SituationFields {
  const availability = isFilled(situation.availability);
  const format = isFilled(situation.format);
  const location = isFilled(situation.location);
  const sentence = isFilled(situation.sentence);
  const currently = isFilled(situation.currently);
  const seeking = format || location || sentence;
  return {
    availability,
    format,
    location,
    sentence,
    seeking,
    currently,
    box: seeking || currently,
  };
}

/**
 * Paragraphes de l'intro (BF-25, D88) : une ou plusieurs lignes vides les séparent, un retour simple reste
 * dans son paragraphe (affiché par `white-space: pre-line`). Fins de ligne et espaces de bord de ligne
 * normalisés ; un texte à blanc ne donne aucun paragraphe.
 */
export function introParagraphs(intro: string): string[] {
  const text = intro
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
  return text === '' ? [] : text.split(/\n{2,}/);
}

/**
 * Format coupé aux parenthèses : « Temps partiel » puis « (3 jours par semaine) » en retrait, etc. Le
 * `split` à groupe capturant place chaque groupe fermé à un indice impair : c'est lui qui est en retrait.
 */
export function formatSegments(format: string): FormatSegment[] {
  return format
    .split(/(\([^)]*\))/)
    .map((part, index) => ({ text: part, muted: index % 2 === 1 }))
    .filter((segment) => segment.text !== '');
}
