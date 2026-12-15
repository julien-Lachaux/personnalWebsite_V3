import { type Skill } from '../skills/skill.js';
import { type AiOverviewPageV8 } from './ai-overview-page-v8.js';
import { type AiOverviewPage, type AiOverviewTile } from './ai-overview-page.js';

/** Section « IA » du site (une seule ligne, `id = 1`), déjà traduite dans la langue demandée. */
export interface AiOverview {
  readonly title: string;
  readonly inProductLabel: string;
  /** Usages de l'IA dans le produit, un par élément. */
  readonly inProductItems: readonly string[];
  readonly dailyLabel: string;
  readonly dailyText: string;
  /** Compétences publiées liées, dans l'ordre de `ai_overview_skills.sort_order`. */
  readonly skills: readonly Skill[];
  /** Tuile de la mosaïque (handoff v7), de la même ligne de traduction. */
  readonly tile: AiOverviewTile;
  /** Page « IA » (handoff v7), de la même ligne de traduction. */
  readonly page: AiOverviewPage;
  /** Page « IA » v8 (BF-32), servie à côté de la v7, de la même ligne de traduction. */
  readonly pageV8: AiOverviewPageV8;
}
