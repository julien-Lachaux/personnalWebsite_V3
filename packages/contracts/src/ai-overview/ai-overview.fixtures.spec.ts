import { describe, expect, it } from 'vitest';

import * as contracts from '../index.js';
import { aiOverviewTileFrExample } from './ai-overview.fixtures.js';
import { aiOverviewPageEnExample, aiOverviewPageFrExample } from './ai-overview.page.fixtures.js';
import { AiOverviewPageSchema } from './ai-overview.page.js';
import {
  AiEntrySchema,
  AiHighlightedTextSchema,
  AiOverviewTileSchema,
} from './ai-overview.tile.js';

const join = ({ lead, emphasis, tail }: { lead: string; emphasis: string; tail: string }) =>
  lead + emphasis + tail;

describe('contenu FR de la tuile IA (BF-19)', () => {
  it('la tuile passe son schéma', () => {
    expect(AiOverviewTileSchema.parse(aiOverviewTileFrExample)).toEqual(aiOverviewTileFrExample);
  });

  it('reprend le texte à relief du brief, espaces compris', () => {
    expect(join(aiOverviewTileFrExample.hook)).toBe(
      'J’intègre l’IA dans les produits, et je code avec une équipe d’agents.',
    );
  });

  it('garde l’insécable devant « : » et aucun espace simple devant : ; ? %', () => {
    const text = JSON.stringify(aiOverviewTileFrExample);
    expect(aiOverviewTileFrExample.text).toContain('concret\u00a0: ce site');
    expect(text.split('\u00a0')).toHaveLength(2);
    for (const bad of [' :', ' ;', ' ?', ' %', ' »', '« ']) expect(text).not.toContain(bad);
  });
});

describe('exports du paquet pour la section IA (BF-19, BF-33)', () => {
  it('expose les schémas et le contenu FR et EN', () => {
    expect(contracts.AiHighlightedTextSchema).toBe(AiHighlightedTextSchema);
    expect(contracts.AiEntrySchema).toBe(AiEntrySchema);
    expect(contracts.AiOverviewTileSchema).toBe(AiOverviewTileSchema);
    expect(contracts.AiOverviewPageSchema).toBe(AiOverviewPageSchema);
    expect(contracts.aiOverviewTileFrExample).toBe(aiOverviewTileFrExample);
    expect(contracts.aiOverviewPageFrExample).toBe(aiOverviewPageFrExample);
    expect(contracts.aiOverviewPageEnExample).toBe(aiOverviewPageEnExample);
  });

  it('n’expose ni les aides internes ni les parties de la page v7', () => {
    expect(contracts).not.toHaveProperty('aiText');
    expect(contracts).not.toHaveProperty('aiList');
    expect(Object.keys(contracts).filter((name) => name.includes('Parts'))).toEqual([]);
  });
});
