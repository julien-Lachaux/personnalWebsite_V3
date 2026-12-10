// Vues de la section IA (L104-01) : forme reçue par la tuile (`AiTile`) et la page (`AiPage`), calquée
// sur `AiOverviewTile` et `AiOverviewPage` du contrat (BF-19), en lecture seule. Les composants ne
// reçoivent que des vues, jamais le contrat (docs/04, D37) : `data/cv-view.ts` (fichier partagé) pourra
// reprendre ces types tels quels à l'étape de branchement ; `ai-view.spec.ts` vérifie que le contrat
// leur reste assignable. Aucune valeur ici, des types seulement.

/** Texte dont une partie est mise en relief : `lead + emphasis + tail`, concaténés tels quels. */
export interface AiHighlightedTextView {
  readonly lead: string;
  readonly emphasis: string;
  /** Peut être vide. */
  readonly tail: string;
}

/** Élément titré, rendu « titre » (gras) puis « texte ». */
export interface AiEntryView {
  readonly title: string;
  readonly text: string;
}

/** Tuile de la mosaïque (SPEC v7 § 6.1). */
export interface AiTileView {
  /** Lignes de l'étiquette, dans l'ordre. */
  readonly tags: readonly string[];
  readonly hook: AiHighlightedTextView;
  readonly text: string;
  /** Libellé du bouton, sans la flèche (décorative, rendue par la tuile). */
  readonly button: string;
}

/** En-tête commun aux sept parties : pastille du sommaire, étiquette (sans numéro), titre. */
export interface AiPartHeaderView {
  readonly navLabel: string;
  readonly label: string;
  readonly title: string;
}

export interface AiMethodView extends AiPartHeaderView {
  readonly steps: readonly AiEntryView[];
  readonly note: string;
}

export interface AiTeamView extends AiPartHeaderView {
  /** Nom accessible du schéma de l'organisation. */
  readonly diagramLabel: string;
  readonly lead: AiEntryView;
  readonly coordinator: AiEntryView;
  readonly agents: {
    readonly title: string;
    readonly families: readonly { readonly name: string; readonly roles: readonly string[] }[];
  };
  readonly checks: {
    readonly title: string;
    readonly items: readonly string[];
    readonly conclusion: AiHighlightedTextView;
  };
  readonly principles: readonly AiEntryView[];
}

export interface AiGuardrailsView extends AiPartHeaderView {
  readonly items: readonly AiEntryView[];
  readonly note: string;
}

export interface AiToolsView extends AiPartHeaderView {
  readonly groups: readonly { readonly name: string; readonly tools: readonly AiEntryView[] }[];
}

export interface AiExampleView extends AiPartHeaderView {
  readonly figures: readonly { readonly value: string; readonly text: string }[];
  readonly highlights: readonly AiEntryView[];
  readonly source: { readonly note: string; readonly linkLabel: string; readonly url: string };
}

export interface AiLevelView extends AiPartHeaderView {
  /** Nom accessible de l'échelle. */
  readonly scaleLabel: string;
  /** Niveaux, du premier au dernier (au moins deux). */
  readonly levels: readonly AiEntryView[];
  /** Rang (à partir de 1) du niveau marqué, au plus le nombre de niveaux. */
  readonly currentLevel: number;
  readonly currentLabel: string;
  /** Marque du niveau suivant, absente du rendu quand le niveau marqué est le dernier. */
  readonly nextLabel: string;
  readonly nextTitle: string;
  readonly nextSteps: readonly AiEntryView[];
  readonly note: string;
}

export interface AiProductView extends AiPartHeaderView {
  readonly items: readonly {
    readonly meta: string;
    readonly title: string;
    readonly text: string;
  }[];
  readonly note: string;
}

/** Page IA : bloc agrandi au bureau, onglet IA sur mobile et tablette (SPEC v7 § 6.2). */
export interface AiPageView {
  readonly title: AiHighlightedTextView;
  readonly intro: string;
  readonly method: AiMethodView;
  readonly team: AiTeamView;
  readonly guardrails: AiGuardrailsView;
  readonly tools: AiToolsView;
  readonly example: AiExampleView;
  readonly level: AiLevelView;
  readonly product: AiProductView;
  /** Appel final, avant le bouton « Lancer l'entretien » (libellé et lien du front). */
  readonly closingQuestion: string;
}
