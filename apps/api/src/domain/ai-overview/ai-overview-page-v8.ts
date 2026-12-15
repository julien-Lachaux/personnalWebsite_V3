/**
 * Page « IA » v8 (BF-32), déjà traduite, servie à côté de la page v7. Texte brut partout. La structure
 * entière, validée par le contrat à la lecture, est copiée telle quelle (`structuredClone`) par le
 * cas d'usage : les tableaux ne sont donc pas `readonly`.
 */
import { type AiEntry, type AiHighlightedText } from './ai-overview-page.js';

/** En-tête commun aux six parties. */
interface AiPagePartV8Header {
  readonly label: string;
  readonly title: string;
}

/** Titre et rythme d'une des deux boucles. */
interface AiLoopHeader {
  readonly title: string;
  readonly frequency: string;
}

export interface AiOverviewPageV8 {
  readonly title: AiHighlightedText;
  readonly intro: string;
  readonly level: AiPagePartV8Header & {
    readonly scaleLabel: string;
    readonly levels: string[];
    /** Rang (à partir de 1) du niveau marqué. */
    readonly currentLevel: number;
    readonly currentLabel: string;
    readonly nextLabel: string;
    readonly note: string;
  };
  readonly method: AiPagePartV8Header & { readonly steps: AiEntry[] };
  readonly loops: AiPagePartV8Header & {
    readonly development: AiLoopHeader & {
      readonly stages: string[];
      readonly repeatLabel: string;
      readonly text: string;
    };
    readonly improvement: AiLoopHeader & { readonly items: string[] };
  };
  readonly team: AiPagePartV8Header & {
    readonly diagramLabel: string;
    readonly lead: AiEntry;
    readonly coordinator: AiEntry;
    readonly agents: { readonly title: string; readonly text: string; readonly tags: string[] };
    readonly principles: AiEntry[];
  };
  readonly examples: AiPagePartV8Header & {
    readonly items: AiEntry[];
    readonly projectsLinkLabel: string;
  };
  readonly product: AiPagePartV8Header & { readonly items: AiEntry[] };
  readonly closingQuestion: string;
}
