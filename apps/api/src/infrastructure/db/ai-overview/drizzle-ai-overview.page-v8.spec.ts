import { aiOverviewPageFrExample, aiOverviewPageV8EnExample } from '@siteperso/contracts';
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
  ...parts
} = aiOverviewPageFrExample;

/** Doublure sans base : `page_v8` est la dernière colonne de la ligne de section. */
function clientDouble(pageV8: unknown) {
  const queries: string[] = [];
  const db = drizzle(
    (query) => {
      queries.push(query);
      if (query.includes('from "skills"')) {
        return Promise.resolve({ rows: [] });
      }
      const row = ['T', 'P', ['U'], 'Q', 'X', ['E'], 'a', 'b', '', 'c', 'd', 'e', 'f', '', 'g'];
      return Promise.resolve({ rows: [[...row, parts, 'h', pageV8]] });
    },
    { schema },
  );
  return { queries, client: { db } as unknown as DrizzleDatabaseClient };
}

describe('DrizzleAiOverviewRepository : page IA v8 (BF-32)', () => {
  const page = aiOverviewPageV8EnExample;

  it('lit page_v8 avec le repli par ligne', async () => {
    const { queries, client } = clientDouble(page);

    await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    const overviewQuery = queries.find((query) => query.includes('from "ai_overview"')) ?? '';
    expect(overviewQuery).toContain(
      'case when "ai_overview_translations_en"."locale" is null then "ai_overview_translations_fr"."page_v8" else "ai_overview_translations_en"."page_v8" end',
    );
  });

  it('sert la page lue, validée, sans transformation', async () => {
    const { client } = clientDouble(structuredClone(page));

    const overview = await new DrizzleAiOverviewRepository(client).findAiOverview('en');

    expect(overview?.pageV8).toStrictEqual(page);
  });

  it.each([
    ['nulle', null],
    ['réduite à un tableau', []],
    ['sans une partie', { ...page, team: undefined }],
    ['avec une clé inconnue', { ...page, result: 'À compléter' }],
    ['avec un niveau hors de l’échelle', { ...page, level: { ...page.level, currentLevel: 9 } }],
    ['avec un texte vide', { ...page, intro: '' }],
    ['avec un champ imbriqué manquant', { ...page, loops: { ...page.loops, improvement: {} } }],
  ])('lève une erreur de validation pour une page %s', async (_label, pageV8) => {
    const { client } = clientDouble(pageV8);

    await expect(
      new DrizzleAiOverviewRepository(client).findAiOverview('fr'),
    ).rejects.toBeInstanceOf(ZodError);
  });
});
