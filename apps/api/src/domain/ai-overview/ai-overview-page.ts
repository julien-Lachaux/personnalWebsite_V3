/**
 * Page « IA » (bloc agrandi, v8 : BF-32, BF-33) et tuile de la mosaïque, déjà traduites. Texte brut
 * partout. La page entière, validée par le contrat à la lecture, est copiée telle quelle
 * (`structuredClone`) par le cas d'usage : ses tableaux ne sont donc pas `readonly`.
 */

/** Texte dont `emphasis` est mis en relief : `lead + emphasis + tail`, concaténés tels quels. */
export interface AiHighlightedText {
  readonly lead: string;
  readonly emphasis: string;
  /** Peut être vide. */
  readonly tail: string;
}

/** Élément titré, rendu « titre » puis « texte ». */
export interface AiEntry {
  readonly title: string;
  readonly text: string;
}

/** Tuile de la section dans la mosaïque. */
export interface AiOverviewTile {
  /** Lignes de l'étiquette, au moins une. */
  readonly tags: readonly string[];
  readonly hook: AiHighlightedText;
  readonly text: string;
  readonly button: string;
}

/** En-tête commun aux six parties. */
interface AiPagePartHeader {
  readonly label: string;
  readonly title: string;
}

/** Titre et rythme d'une des deux boucles. */
interface AiLoopHeader {
  readonly title: string;
  readonly frequency: string;
}

/** Page « IA » : titre, chapeau, six parties et appel final. */
export interface AiOverviewPage {
  readonly title: AiHighlightedText;
  readonly intro: string;
  readonly level: AiPagePartHeader & {
    readonly scaleLabel: string;
    readonly levels: string[];
    /** Rang (à partir de 1) du niveau marqué. */
    readonly currentLevel: number;
    readonly currentLabel: string;
    readonly nextLabel: string;
    readonly note: string;
  };
  readonly method: AiPagePartHeader & { readonly steps: AiEntry[] };
  readonly loops: AiPagePartHeader & {
    readonly development: AiLoopHeader & {
      readonly stages: string[];
      readonly repeatLabel: string;
      readonly text: string;
    };
    readonly improvement: AiLoopHeader & { readonly items: string[] };
  };
  readonly team: AiPagePartHeader & {
    readonly diagramLabel: string;
    readonly lead: AiEntry;
    readonly coordinator: AiEntry;
    readonly agents: { readonly title: string; readonly text: string; readonly tags: string[] };
    readonly principles: AiEntry[];
  };
  readonly examples: AiPagePartHeader & {
    readonly items: AiEntry[];
    readonly projectsLinkLabel: string;
  };
  readonly product: AiPagePartHeader & { readonly items: AiEntry[] };
  readonly closingQuestion: string;
}
