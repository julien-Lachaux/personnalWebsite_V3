import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AiOverviewPagePartsSchema, AiOverviewPageSchema } from './ai-overview.page.js';
import {
  AiEntrySchema,
  AiHighlightedTextSchema,
  AiOverviewTileSchema,
} from './ai-overview.tile.js';

interface Meta {
  id?: string;
  description?: string;
  examples?: unknown[];
}

/** Chaque nœud d'un schéma, avec son chemin. */
function walk(schema: z.ZodType, path = '(racine)'): { path: string; schema: z.ZodType }[] {
  const children =
    schema instanceof z.ZodObject
      ? Object.entries(schema.shape as Record<string, z.ZodType>).flatMap(([key, child]) =>
          walk(child, `${path}.${key}`),
        )
      : schema instanceof z.ZodArray
        ? walk(schema.element as z.ZodType, `${path}[]`)
        : [];
  return [{ path, schema }, ...children];
}

const meta = (schema: z.ZodType) => (schema.meta() ?? {}) as Meta;

describe('métadonnées OpenAPI de la section IA (BF-19)', () => {
  it('nomme les schémas réutilisés, et eux seuls', () => {
    expect(meta(AiHighlightedTextSchema).id).toBe('AiHighlightedText');
    expect(meta(AiEntrySchema).id).toBe('AiEntry');
    expect(meta(AiOverviewTileSchema).id).toBe('AiOverviewTile');
    expect(meta(AiOverviewPageSchema).id).toBe('AiOverviewPage');
    expect(meta(AiOverviewPagePartsSchema).id).toBeUndefined();
  });

  it.each([
    ['AiOverviewTile', AiOverviewTileSchema],
    ['AiOverviewPage', AiOverviewPageSchema],
    ['AiOverviewPageParts', AiOverviewPagePartsSchema],
  ] as const)('décrit chaque nœud de %s, exemples valides sur chaque feuille', (_, root) => {
    for (const { path, schema } of walk(root)) {
      const { description, examples } = meta(schema);
      expect(description, path).toMatch(/\S/);
      if (schema instanceof z.ZodObject || schema instanceof z.ZodArray) continue;
      expect(examples?.length, path).toBe(1);
      for (const example of examples ?? []) {
        expect(schema.safeParse(example).success, `${path} : ${String(example)}`).toBe(true);
      }
    }
  });

  it('donne un exemple vide à tail, le seul morceau facultatif', () => {
    expect(meta(AiHighlightedTextSchema.shape.tail).examples).toEqual(['']);
    expect(AiHighlightedTextSchema.shape.lead.safeParse('').success).toBe(false);
  });
});
