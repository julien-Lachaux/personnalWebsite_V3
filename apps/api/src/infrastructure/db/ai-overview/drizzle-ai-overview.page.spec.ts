import { aiOverviewPageFrExample, aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { type DrizzleDatabaseClient } from '../drizzle-database-client.js';
import * as schema from '../schema/index.js';
import { DrizzleAiOverviewRepository } from './drizzle-ai-overview.repository.js';

const {
  title: _title,
  intro: _intro,
  closingQuestion: _question,
  ...validParts
} = aiOverviewPageFrExample;

/** Doublure sans base : la ligne de section porte `pageParts` en avant-dernière colonne. */
function clientDouble(pageParts: unknown) {
  const queries: string[] = [];
  const db = drizzle(
    (query) => {
      queries.push(query);
      if (query.includes('from "skills"')) {
        return Promise.resolve({ rows: [] });
      }
      const row = ['T', 'P', ['U'], 'Q', 'X', ['E'], 'a', 'b', '', 'c', 'd', 'e', 'f', '', 'g'];
      return Promise.resolve({ rows: [[...row, pageParts, 'h', aiOverviewPageV8FrExample]] });
    },
    { schema },
  );
  return { queries, client: { db } as unknown as DrizzleDatabaseClient };
}

describe('DrizzleAiOverviewRepository : tuile et page du handoff v7 (BF-21)', () => {
  it('lit chaque colonne de la tuile et de la page avec le repli par ligne', async () => {
    const { queries, client } = clientDouble(validParts);

    await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    const overviewQuery = queries.find((query) => query.includes('from "ai_overview"')) ?? '';
    for (const column of [
      'tile_tags',
      'tile_hook_lead',
      'tile_hook_emphasis',
      'tile_hook_tail',
      'tile_text',
      'tile_button',
      'page_title_lead',
      'page_title_emphasis',
      'page_title_tail',
      'page_intro',
      'page_parts',
      'page_closing_question',
    ]) {
      expect(overviewQuery, column).toContain(
        `case when "ai_overview_translations_en"."locale" is null then "ai_overview_translations_fr"."${column}" else "ai_overview_translations_en"."${column}" end`,
      );
    }
  });

  it('sert les parties lues, validées, sans transformation', async () => {
    const parts = structuredClone(validParts);
    parts.level.currentLevel = 2;
    const { client } = clientDouble(parts);

    const overview = await new DrizzleAiOverviewRepository(client).findAiOverview('fr');

    expect(overview?.page.parts).toStrictEqual(parts);
    expect(overview?.page.parts.level.currentLevel).toBe(2);
  });

  it.each([
    ['nulles', null],
    ['réduites à un tableau', []],
    ['sans une partie', { ...validParts, product: undefined }],
    ['avec une clé inconnue', { ...validParts, result: 'À compléter' }],
    [
      'avec un niveau marqué hors de l’échelle',
      { ...validParts, level: { ...validParts.level, currentLevel: 9 } },
    ],
    ['avec un texte vide', { ...validParts, method: { ...validParts.method, note: '' } }],
  ])('lève une erreur de validation pour des parties %s', async (_label, pageParts) => {
    const { client } = clientDouble(pageParts);

    await expect(
      new DrizzleAiOverviewRepository(client).findAiOverview('fr'),
    ).rejects.toBeInstanceOf(ZodError);
  });
});
