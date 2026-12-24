// Aperçus limités de la colonne latérale (D76, handoff v8 SPEC § V8-5) : ce que les aperçus XP et Recos
// tirent des données, sans aucun nombre ni texte écrit en dur. Logique pure, sans Vue ni Nuxt : la page
// d'accueil (`HomePage`, seul lecteur du CV) l'appelle sur les données du contrat et passe le résultat
// aux composants d'aperçu.
import { type ExperienceKind } from '@siteperso/contracts';

/** Nombre de postes de l'aperçu XP (« Postes récents », planches v8 : trois cartes). */
export const RECENT_POSITIONS = 3;

/** Séparateur des années d'un poste (« 2021 – 2024 »), celui des périodes des cartes. */
const YEAR_SEPARATOR = ' – ';

/** Champs d'une expérience du contrat que l'aperçu XP lit (`Cv.experiences`). */
export interface PreviewExperienceSource {
  readonly kind: ExperienceKind;
  readonly jobTitle: string;
  readonly company: string | null;
  /** Date ISO `AAAA-MM-JJ`. */
  readonly dateStart: string;
  /** Date ISO `AAAA-MM-JJ` ; `null` : en cours. */
  readonly dateEnd: string | null;
}

/** Carte d'un poste récent : années, intitulé, employeur. */
export interface RecentPosition {
  readonly title: string;
  /** Employeur ; `null` quand le contrat n'en donne pas (la carte n'affiche pas de ligne). */
  readonly organisation: string | null;
  readonly startYear: number;
  /** Année de fin ; `null` : poste en cours. */
  readonly endYear: number | null;
}

/** Contenu de l'aperçu XP. */
export interface ExperiencePreview {
  /** Postes les plus récents (date de début décroissante), pauses professionnelles exclues. */
  readonly recent: readonly RecentPosition[];
  /** Nombre d'expériences de la section, pause comprise (« N expériences »). */
  readonly count: number;
  /** Année de début la plus ancienne (« depuis AAAA ») ; `null` sans expérience. */
  readonly since: number | null;
}

/** Année d'une date ISO `AAAA-MM-JJ`. */
function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

/**
 * Aperçu XP : les `limit` postes commencés le plus récemment (une pause professionnelle n'est pas un
 * poste), le nombre d'expériences et l'année de la plus ancienne. Les dates ISO (même format) se comparent
 * comme des chaînes ; à date égale, l'ordre des données est gardé.
 */
export function experiencePreview(
  experiences: readonly PreviewExperienceSource[],
  limit: number = RECENT_POSITIONS,
): ExperiencePreview {
  const recent = experiences
    .filter((experience) => experience.kind !== 'break')
    // `sort` sur le tableau neuf de `filter` : `toSorted` manque à Safari 15 (D91).
    .sort((a, b) => b.dateStart.localeCompare(a.dateStart))
    .slice(0, limit)
    .map((experience) => ({
      title: experience.jobTitle,
      organisation: experience.company,
      startYear: yearOf(experience.dateStart),
      endYear: experience.dateEnd === null ? null : yearOf(experience.dateEnd),
    }));
  const starts = experiences.map((experience) => yearOf(experience.dateStart));
  return {
    recent,
    count: experiences.length,
    since: starts.length === 0 ? null : Math.min(...starts),
  };
}

/**
 * Années d'un poste : « 2026 » quand il commence et finit la même année, « 2021 – 2024 » sinon ;
 * en cours, `presentLabel` (« aujourd'hui », « present ») tient lieu d'année de fin.
 */
export function positionYears(position: RecentPosition, presentLabel: string): string {
  if (position.endYear === null) return `${position.startYear}${YEAR_SEPARATOR}${presentLabel}`;
  if (position.endYear === position.startYear) return String(position.startYear);
  return `${position.startYear}${YEAR_SEPARATOR}${position.endYear}`;
}

/** Recommandation telle que l'aperçu Recos la lit (`RecommendationView`). */
export interface PreviewRecommendationSource {
  readonly slug: string;
  readonly paragraphs: readonly string[];
}

/** Citation de l'aperçu Recos, choisie par une donnée : recommandation (`slug`) et rang du paragraphe. */
export interface QuoteChoice {
  readonly slug: string;
  /** Rang du paragraphe dans la citation, à partir de 0. */
  readonly paragraph: number;
}

/** Citation retenue et la recommandation dont elle vient. */
export interface PreviewQuote<R extends PreviewRecommendationSource> {
  readonly recommendation: R;
  readonly text: string;
}

/**
 * Citation de l'aperçu Recos : le paragraphe désigné par `choice` ; si la recommandation ou le
 * paragraphe n'existe pas (recommandation dépubliée, citation raccourcie), le premier paragraphe de la
 * première recommandation ; `null` sans recommandation publiée.
 */
export function previewQuote<R extends PreviewRecommendationSource>(
  recommendations: readonly R[],
  choice: QuoteChoice,
): PreviewQuote<R> | null {
  const chosen = recommendations.find((recommendation) => recommendation.slug === choice.slug);
  const text = chosen?.paragraphs[choice.paragraph];
  // Un paragraphe trouvé vient forcément d'une recommandation trouvée.
  if (text !== undefined) return { recommendation: chosen!, text };
  const first = recommendations[0];
  return first === undefined ? null : { recommendation: first, text: first.paragraphs[0]! };
}
