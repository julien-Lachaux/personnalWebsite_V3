import { z } from 'zod';

import { AiOverviewPageSchema } from './ai-overview.page.js';
import { AiOverviewTileSchema } from './ai-overview.tile.js';

/**
 * Réponse de `GET /ai-overview` : la section « IA » du site, une seule ligne (`ai_overview`, `id = 1`)
 * traduite selon `lang` (repli par ligne : tuile et page viennent de la même ligne de traduction).
 * `page` est la page v8, seule page servie (BF-33).
 */
export const AiOverviewSchema = z
  .strictObject({
    tile: AiOverviewTileSchema,
    page: AiOverviewPageSchema,
  })
  .meta({
    id: 'AiOverview',
    description: 'Section « IA » du site, traduite selon `lang` : tuile de la mosaïque et page.',
  });

export type AiOverview = z.infer<typeof AiOverviewSchema>;
