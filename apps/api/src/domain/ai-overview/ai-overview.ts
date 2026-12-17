import { type AiOverviewPage, type AiOverviewTile } from './ai-overview-page.js';

/** Section « IA » du site (une seule ligne, `id = 1`), déjà traduite dans la langue demandée. */
export interface AiOverview {
  /** Tuile de la mosaïque, de la même ligne de traduction que la page. */
  readonly tile: AiOverviewTile;
  /** Page « IA » v8, seule page servie (BF-33). */
  readonly page: AiOverviewPage;
}
