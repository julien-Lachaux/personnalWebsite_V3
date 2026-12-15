// Modèles de vue du CV (docs/04) : ce que les sections affichent, déjà prêt à l'emploi. Le mapping
// depuis le contrat de l'API vit dans `map-cv.ts`. Aucun type de Vue, de Nuxt ni de Zod ici : les
// composants et leurs tests s'en servent sans rien connaître de l'API.
import { type ExperienceKind, type Locale } from '@siteperso/contracts';

import { type FilterExperience, type FilterTech } from '../domain/filter.js';

/** Lien externe affiché (bouton LinkedIn, GitHub, recommandations). */
export interface LinkView {
  readonly url: string;
  /** Libellé servi par l'API, dans la langue demandée. */
  readonly label: string;
}

/** Section « profil » : titre, accroches, textes (l'encadré « en ce moment » est passé au Statut, D56). */
export interface ProfileView {
  /** Titre complet (« Développeur full-stack »). */
  readonly title: string;
  /** Titre coupé en deux lignes de présentation (premier mot, puis le reste) ; une ligne si un mot. */
  readonly titleLines: readonly string[];
  /** Pastille accolée au titre (« senior »). */
  readonly badge: string;
  readonly taglines: readonly string[];
  readonly intro: string;
  readonly mission: string;
  /** Chemin du CV en PDF, propre à la langue (fichier statique du front). */
  readonly cvPath: string;
}

/** Liens du profil ; `null` quand l'API ne le sert pas (le bouton est alors masqué). */
export interface LinksView {
  readonly linkedin: LinkView | null;
  readonly github: LinkView | null;
  /** « Recommandations publiées sur LinkedIn ». */
  readonly linkedinRecommendations: LinkView | null;
}

/** Puce de la pile d'une expérience. */
export interface StackChipView {
  /** Slug de la techno ; `null` pour la puce de l'expérience `break` (ouvre l'easter egg). */
  readonly slug: string | null;
  readonly label: string;
  /** Vrai pour la puce « Huile de coude » de la pause professionnelle. */
  readonly easterEgg: boolean;
}

/** Carte d'expérience ; les champs de `FilterExperience` alimentent le filtre par techno. */
export interface ExperienceView extends FilterExperience {
  readonly kind: ExperienceKind;
  readonly title: string;
  /** Employeur ; libellé injecté pour une pause ; `null` si l'API n'en donne pas. */
  readonly organisation: string | null;
  /** `@` devant l'employeur, `›` devant le libellé d'une pause. */
  readonly prefix: '@' | '›';
  /** « janv. 2026 – mai 2026 » (« aujourd'hui » si en cours). */
  readonly period: string;
  /** « Paris, hybride · CDI » ; vide si rien à afficher (la carte masque la ligne). */
  readonly meta: string;
  readonly summary: string;
  /** Détail de l'accordéon ; vide : pas d'accordéon. */
  readonly achievements: readonly string[];
  readonly stack: readonly StackChipView[];
}

/** Groupe de technos du panneau « Toutes les technos (N) ». */
export interface TechGroupView {
  readonly slug: string;
  readonly name: string;
  readonly techs: readonly FilterTech[];
}

/** Technos du filtre. */
export interface TechsView {
  readonly groups: readonly TechGroupView[];
  /** Toutes les technos, dans l'ordre des groupes (entrée de `domain/filter`). */
  readonly all: readonly FilterTech[];
  /** N de « Toutes les technos (N) ». */
  readonly total: number;
  /** Stack principale, triée par rang. */
  readonly mainStack: readonly FilterTech[];
}

/** Carte de recommandation. */
export interface RecommendationView {
  readonly slug: string;
  readonly author: string;
  readonly role: string;
  /** « Responsable direct de Julien · 8 décembre 2025 » (date dans la langue de la citation). */
  readonly context: string;
  readonly paragraphs: readonly string[];
  /** Langue du texte de la carte (`fr` en repli, même sur la page `en`) : attribut `lang`. */
  readonly lang: Locale;
}

/**
 * Section Statut (SPEC v7 § 5, docs/04 « Statut (BF-18) ») : pastille, ligne courte de la tuile, bloc
 * agrandi et onglet. Les libellés (« disponible · », « ce que je recherche », `format`, `lieu`,
 * « en ce moment ») sont ceux du front (`status.json`).
 */
export interface StatusView {
  /** Disponibilité de la pastille, après « disponible · » (`profile.seekingAvailability`). */
  readonly availability: string;
  /** Format court, en gras dans la ligne de la tuile (`profile.seekingFormatShort`). */
  readonly formatShort: string;
  /** Format complet du bloc agrandi et de l'onglet, servi entier (`profile.seekingFormat`). */
  readonly format: string;
  /** Lieu : fin de la ligne de la tuile et ligne `lieu` du bloc agrandi (`profile.seekingLocation`). */
  readonly location: string;
  /** Activité en cours, groupe « en ce moment » (`profile.currentActivity`). */
  readonly currently: string;
}

// Section IA (SPEC v7 § 6, docs/04 « IA, v7 ») : tuile et page, calquées sur `AiOverviewTile` et
// `AiOverviewPage` du contrat (BF-19), en lecture seule.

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

/** Section IA servie : tuile de la mosaïque et page (bloc agrandi, onglet). */
export interface AiOverviewView {
  readonly tile: AiTileView;
  readonly page: AiPageView;
}

// Page IA v8 (SPEC v8 § V8-8), calquée sur `AiOverviewPageV8` du contrat (BF-30). Elle remplacera
// `AiPageView` (v7) dans `AiOverviewView` quand `AiPage` passera aux six parties (lot 135) ; la
// tuile ne change pas de forme.

/** En-tête commun aux six parties : étiquette (sans numéro, il vient de la position) et titre. */
export interface AiPartTitleView {
  readonly label: string;
  readonly title: string;
}

/** 01 · où j'en suis : échelle des niveaux et niveau marqué. */
export interface AiLevelPartView extends AiPartTitleView {
  /** Nom accessible de l'échelle (`<ol>`). */
  readonly scaleLabel: string;
  /** Niveaux, du premier au dernier (au moins deux). */
  readonly levels: readonly string[];
  /** Rang (à partir de 1) du niveau marqué, au plus le nombre de niveaux. */
  readonly currentLevel: number;
  readonly currentLabel: string;
  /** Marque du niveau suivant, absente du rendu quand le niveau marqué est le dernier. */
  readonly nextLabel: string;
  readonly note: string;
}

/** 02 · ma méthode : étapes, dans l'ordre. */
export interface AiMethodPartView extends AiPartTitleView {
  readonly steps: readonly AiEntryView[];
}

/** 03 · deux boucles : développement (schéma) et amélioration (liste). */
export interface AiLoopsPartView extends AiPartTitleView {
  readonly development: {
    readonly title: string;
    readonly frequency: string;
    /** Temps du schéma, dans l'ordre ; les flèches sont rendues par le front. */
    readonly stages: readonly string[];
    /** Reprise de la boucle, après le dernier temps. */
    readonly repeatLabel: string;
    readonly text: string;
  };
  readonly improvement: {
    readonly title: string;
    readonly frequency: string;
    readonly items: readonly string[];
  };
}

/** Principe de l'équipe : « titre » en gras puis « texte », qui peut être vide. */
export interface AiPrincipleView {
  readonly title: string;
  readonly text: string;
}

/** 04 · mon équipe d'agents : schéma à trois cases (moi, agent principal, agents) et principes. */
export interface AiTeamPartView extends AiPartTitleView {
  /** Nom accessible du schéma (`role="group"`). */
  readonly diagramLabel: string;
  readonly lead: AiEntryView;
  readonly coordinator: AiEntryView;
  readonly agents: {
    readonly title: string;
    readonly text: string;
    readonly tags: readonly string[];
  };
  readonly principles: readonly AiPrincipleView[];
}

/** 05 · exemples : réalisations et lien vers Projets (V8-3). */
export interface AiExamplesPartView extends AiPartTitleView {
  readonly items: readonly AiEntryView[];
  /** Libellé du lien vers Projets, sans la flèche (décorative, rendue par le front). */
  readonly projectsLinkLabel: string;
}

/** 06 · dans le produit : réalisations IA en entreprise. */
export interface AiProductPartView extends AiPartTitleView {
  readonly items: readonly AiEntryView[];
}

/** Page IA v8 : accroche, six parties dans l'ordre d'affichage, appel final. */
export interface AiPageV8View {
  readonly title: AiHighlightedTextView;
  readonly intro: string;
  readonly level: AiLevelPartView;
  readonly method: AiMethodPartView;
  readonly loops: AiLoopsPartView;
  readonly team: AiTeamPartView;
  readonly examples: AiExamplesPartView;
  readonly product: AiProductPartView;
  /** Appel final, avant le bouton « Lancer l'entretien » (libellé et lien du front). */
  readonly closingQuestion: string;
}

/** Tout ce que la page affiche, pour une langue. */
export interface CvView {
  readonly locale: Locale;
  /**
   * Nom affiché du titulaire (« Prénom Nom ») : titre et description de la page d'accueil, jamais
   * écrit dans les sections (docs/04, « Profil »).
   */
  readonly name: string;
  readonly profile: ProfileView;
  readonly links: LinksView;
  readonly experiences: readonly ExperienceView[];
  readonly techs: TechsView;
  /** Vide si aucune recommandation n'est publiée (état vide prévu par la section). */
  readonly recommendations: readonly RecommendationView[];
  readonly status: StatusView;
  /** `null` si la section IA est absente ou supprimée (placeholder D27). */
  readonly ai: AiOverviewView | null;
}

/** Libellés d'interface injectés par l'appelant (i18n) : `data/` n'en porte aucun. */
export interface CvLabels {
  /** Fin de période d'une expérience en cours (« aujourd'hui », « present »). */
  readonly present: string;
  /** Organisation d'une pause professionnelle (« Projet personnel »). */
  readonly breakOrganisation: string;
  /** Libellé d'un mode de travail (`onsite`, `hybrid`, `remote`). */
  workMode(value: string): string;
  /** Libellé d'un type de contrat (`cdi`, `freelance` ; `none` n'est jamais demandé). */
  contractType(value: string): string;
}
