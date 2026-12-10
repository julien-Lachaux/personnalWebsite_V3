/**
 * Page « IA » (bloc agrandi) et tuile de la mosaïque, handoff v7 (BF-21), déjà traduites. Texte brut
 * partout. Les tableaux des parties ne sont pas `readonly` : la structure entière, validée par le
 * contrat à la lecture, est copiée telle quelle (`structuredClone`) par le cas d'usage.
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

/** En-tête commun aux sept parties. */
interface AiPagePartHeader {
  readonly navLabel: string;
  readonly label: string;
  readonly title: string;
}

/** Les sept parties de la page, dans l'ordre du sommaire (colonne `page_parts`). */
export interface AiOverviewPageParts {
  readonly method: AiPagePartHeader & { readonly steps: AiEntry[]; readonly note: string };
  readonly team: AiPagePartHeader & {
    readonly diagramLabel: string;
    readonly lead: AiEntry;
    readonly coordinator: AiEntry;
    readonly agents: {
      readonly title: string;
      readonly families: { readonly name: string; readonly roles: string[] }[];
    };
    readonly checks: {
      readonly title: string;
      readonly items: string[];
      readonly conclusion: AiHighlightedText;
    };
    readonly principles: AiEntry[];
  };
  readonly guardrails: AiPagePartHeader & { readonly items: AiEntry[]; readonly note: string };
  readonly tools: AiPagePartHeader & {
    readonly groups: { readonly name: string; readonly tools: AiEntry[] }[];
  };
  readonly example: AiPagePartHeader & {
    readonly figures: { readonly value: string; readonly text: string }[];
    readonly highlights: AiEntry[];
    readonly source: { readonly note: string; readonly linkLabel: string; readonly url: string };
  };
  readonly level: AiPagePartHeader & {
    readonly scaleLabel: string;
    readonly levels: AiEntry[];
    /** Rang (à partir de 1) du niveau marqué. */
    readonly currentLevel: number;
    readonly currentLabel: string;
    readonly nextLabel: string;
    readonly nextTitle: string;
    readonly nextSteps: AiEntry[];
    readonly note: string;
  };
  readonly product: AiPagePartHeader & {
    readonly items: { readonly meta: string; readonly title: string; readonly text: string }[];
    readonly note: string;
  };
}

/** Page « IA » : titre, chapeau, sept parties et appel final. */
export interface AiOverviewPage {
  readonly title: AiHighlightedText;
  readonly intro: string;
  readonly parts: AiOverviewPageParts;
  readonly closingQuestion: string;
}
