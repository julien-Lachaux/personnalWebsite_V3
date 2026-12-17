import { aiOverviewPageEnExample } from '@siteperso/contracts';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { type DrizzleDatabaseClient } from '../drizzle-database-client.js';
import * as schema from '../schema/index.js';
import { DrizzleAiOverviewRepository } from './drizzle-ai-overview.repository.js';

/** Doublure sans base : la page est la dernière colonne de la ligne de section. */
function clientDouble(page: unknown) {
  const queries: string[] = [];
  const db = drizzle(
    (query) => {
      queries.push(query);
      return Promise.resolve({ rows: [[['E'], 'a', 'b', '', 'c', 'd', page]] });
    },
    { schema },
  );
  return { queries, client: { db } as unknown as DrizzleDatabaseClient };
}

describe('DrizzleAiOverviewRepository : tuile et page unique (BF-33)', () => {
  const page = aiOverviewPageEnExample;

  it('lit chaque colonne de la tuile et la page avec le repli par ligne', async () => {
    const { queries, client } = clientDouble(page);

    await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    for (const column of [
      'tile_tags',
      'tile_hook_lead',
      'tile_hook_emphasis',
      'tile_hook_tail',
      'tile_text',
      'tile_button',
      'page_v8',
    ]) {
      expect(queries[0], column).toContain(
        `case when "ai_overview_translations_en"."locale" is null then "ai_overview_translations_fr"."${column}" else "ai_overview_translations_en"."${column}" end`,
      );
    }
  });

  it('ne lit plus les colonnes des anciennes pages ni les compétences liées', async () => {
    const { queries, client } = clientDouble(page);

    await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    expect(queries).toHaveLength(1);
    for (const column of [
      'in_product_label',
      'daily_text',
      'page_parts',
      'page_intro',
      'ai_overview_skills',
    ]) {
      expect(queries[0], column).not.toContain(column);
    }
  });

  it('sert la page lue, validée, sans transformation', async () => {
    const { client } = clientDouble(structuredClone(page));

    const overview = await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    expect(overview?.page).toStrictEqual(page);
  });

  it.each([
    ['nulle', null],
    ['réduite à un tableau', []],
    ['sans une partie', { ...page, team: undefined }],
    ['avec une clé inconnue', { ...page, result: 'À compléter' }],
    ['avec un niveau hors de l’échelle', { ...page, level: { ...page.level, currentLevel: 9 } }],
    ['avec un texte vide', { ...page, intro: '' }],
    ['avec un champ imbriqué manquant', { ...page, loops: { ...page.loops, improvement: {} } }],
  ])('lève une erreur de validation pour une page %s', async (_label, stored) => {
    const { client } = clientDouble(stored);

    await expect(
      new DrizzleAiOverviewRepository(client).findAiOverview('fr'),
    ).rejects.toBeInstanceOf(ZodError);
  });
});
