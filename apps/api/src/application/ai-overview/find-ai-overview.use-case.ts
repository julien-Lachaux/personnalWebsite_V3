import { type AiOverview as AiOverviewResponse, type Locale } from '@siteperso/contracts';

import { type AiOverviewRepository } from './ports/ai-overview-repository.port.js';

/**
 * Cas d'usage : section IA, ou `null` quand elle est absente. Utilisé tel quel par `/cv` (clé
 * `aiOverview` à `null`) et par `GetAiOverviewUseCase` (404). Classe pure, sans décorateur.
 */
export class FindAiOverviewUseCase {
  constructor(private readonly aiOverview: AiOverviewRepository) {}

  async execute(locale: Locale): Promise<AiOverviewResponse | null> {
    const overview = await this.aiOverview.findAiOverview(locale);
    if (overview === null) {
      return null;
    }
    return {
      tile: {
        tags: [...overview.tile.tags],
        hook: { ...overview.tile.hook },
        text: overview.tile.text,
        button: overview.tile.button,
      },
      // La page, validée par le dépôt, est servie sans transformation (copie profonde).
      page: structuredClone(overview.page),
    };
  }
}
