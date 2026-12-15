import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';

import { type DrizzleDatabaseClient } from '../drizzle-database-client.js';
import * as schema from '../schema/index.js';
import { DrizzleRecommendationsRepository } from './drizzle-recommendations.repository.js';

describe('DrizzleRecommendationsRepository : version originale (BF-26)', () => {
  it('joint dans la même requête la ligne de la langue d’origine, en left join', async () => {
    const queries: string[] = [];
    const db = drizzle(
      (query) => {
        queries.push(query);
        return Promise.resolve({
          rows: [['a', 'Auteur', 'CTO', 'Manager', '2025-12-08', ['Text.'], 'en', 'fr', null]],
        });
      },
      { schema },
    );

    const [result] = await new DrizzleRecommendationsRepository({
      db,
    } as unknown as DrizzleDatabaseClient).findAllPublished('en');

    expect(queries).toHaveLength(1);
    expect(queries[0]).toContain(
      'left join "recommendations_translations" "recommendations_translations_original" on ("recommendations_translations_original"."recommendation_id" = "recommendations"."id" and "recommendations_translations_original"."locale" = "recommendations"."original_locale")',
    );
    expect(result).toMatchObject({ originalLocale: 'fr', originalParagraphs: null });
  });
});
