import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';

import { type DrizzleDatabaseClient } from '../drizzle-database-client.js';
import * as schema from '../schema/index.js';
import { DrizzleAiOverviewRepository } from './drizzle-ai-overview.repository.js';

/**
 * Doublure sans base (driver « proxy ») : mémorise les requêtes. Les lignes sont des tableaux, dans
 * l'ordre des colonnes du `select`. `withOverview` à `false` simule une section absente.
 */
function clientDouble(withOverview: boolean) {
  const queries: string[] = [];
  const db = drizzle(
    (query) => {
      queries.push(query);
      return Promise.resolve({
        rows: withOverview
          ? [
              [
                ['Étiquette'],
                'Accroche, ',
                'mise en relief',
                '',
                'Appui',
                'Bouton',
                aiOverviewPageFrExample,
              ],
            ]
          : [],
      });
    },
    { schema },
  );
  return { queries, client: { db } as unknown as DrizzleDatabaseClient };
}

describe('DrizzleAiOverviewRepository (BF-5)', () => {
  it('assemble la tuile et la page de la ligne traduite, en une requête', async () => {
    const { queries, client } = clientDouble(true);

    const overview = await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    expect(queries).toHaveLength(1);
    expect(overview).toStrictEqual({
      tile: {
        tags: ['Étiquette'],
        hook: { lead: 'Accroche, ', emphasis: 'mise en relief', tail: '' },
        text: 'Appui',
        button: 'Bouton',
      },
      page: aiOverviewPageFrExample,
    });
  });

  it('renvoie null sans ligne de section', async () => {
    const { client } = clientDouble(false);

    await expect(new DrizzleAiOverviewRepository(client).findAiOverview('fr')).resolves.toBeNull();
  });

  it('filtre la ligne unique non supprimée', async () => {
    const { queries, client } = clientDouble(true);

    await new DrizzleAiOverviewRepository(client).findAiOverview('fr');

    expect(queries[0]).toContain('from "ai_overview"');
    expect(queries[0]).toContain('"ai_overview"."deleted_at" is null');
  });
});
