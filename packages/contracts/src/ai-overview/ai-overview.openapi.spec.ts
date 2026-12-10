import { describe, expect, it } from 'vitest';

import { createOpenApiDocument } from '../openapi/document.js';

interface Schema {
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties: boolean;
}

/** Composants nommés de la section IA dans le document OpenAPI (BF-22). */
describe('OpenAPI : schémas nommés de la section IA (BF-22)', () => {
  const schemas = (createOpenApiDocument().components?.schemas ?? {}) as Record<string, Schema>;
  const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

  it('AiOverview référence sa tuile et sa page, requises', () => {
    const overview = schemas['AiOverview'];

    expect(overview?.properties['tile']).toEqual(ref('AiOverviewTile'));
    expect(overview?.properties['page']).toEqual(ref('AiOverviewPage'));
    expect(overview?.required).toEqual(expect.arrayContaining(['tile', 'page', 'title']));
  });

  it('la tuile et la page réutilisent AiHighlightedText et AiEntry', () => {
    const page = schemas['AiOverviewPage'];
    const method = page?.properties['method'] as Schema;

    expect(schemas['AiOverviewTile']?.properties['hook']).toEqual(ref('AiHighlightedText'));
    expect(page?.properties['title']).toEqual(ref('AiHighlightedText'));
    expect(method.properties['steps']).toMatchObject({ type: 'array', items: ref('AiEntry') });
  });

  it('publie des objets stricts, tail facultativement vide mais requis', () => {
    for (const name of ['AiHighlightedText', 'AiEntry', 'AiOverviewTile', 'AiOverviewPage']) {
      expect(schemas[name]?.additionalProperties, name).toBe(false);
    }
    expect(schemas['AiHighlightedText']?.required).toEqual(['lead', 'emphasis', 'tail']);
    expect(schemas['AiOverviewPage']?.required).toEqual([
      'title',
      'intro',
      'method',
      'team',
      'guardrails',
      'tools',
      'example',
      'level',
      'product',
      'closingQuestion',
    ]);
  });
});
