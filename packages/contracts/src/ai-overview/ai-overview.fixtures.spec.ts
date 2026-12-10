import { describe, expect, it } from 'vitest';

import * as contracts from '../index.js';
import { aiOverviewPageFrExample, aiOverviewTileFrExample } from './ai-overview.fixtures.js';
import { AiOverviewPagePartsSchema, AiOverviewPageSchema } from './ai-overview.page.js';
import {
  AiEntrySchema,
  AiHighlightedTextSchema,
  AiOverviewTileSchema,
} from './ai-overview.tile.js';

const join = ({ lead, emphasis, tail }: { lead: string; emphasis: string; tail: string }) =>
  lead + emphasis + tail;

describe('contenu FR de la section IA (BF-19)', () => {
  it('la tuile et la page passent leurs schémas', () => {
    expect(AiOverviewTileSchema.parse(aiOverviewTileFrExample)).toEqual(aiOverviewTileFrExample);
    expect(AiOverviewPageSchema.parse(aiOverviewPageFrExample)).toEqual(aiOverviewPageFrExample);
    const { title: _t, intro: _i, closingQuestion: _c, ...parts } = aiOverviewPageFrExample;
    expect(AiOverviewPagePartsSchema.safeParse(parts).success).toBe(true);
  });

  it('reprend les textes à relief du brief, espaces compris', () => {
    expect(join(aiOverviewTileFrExample.hook)).toBe(
      'J’intègre l’IA dans les produits, et je code avec une équipe d’agents.',
    );
    expect(join(aiOverviewPageFrExample.title)).toBe('L’IA, dans le produit et au quotidien');
    expect(join(aiOverviewPageFrExample.team.checks.conclusion)).toBe(
      'Puis la fusion. La mise en production attend mon accord.',
    );
  });

  it('garde les espaces insécables des planches et aucun espace simple devant : ; ? %', () => {
    const text = JSON.stringify([aiOverviewTileFrExample, aiOverviewPageFrExample]);
    expect(text.split('\u00a0')).toHaveLength(31);
    for (const bad of [' :', ' ;', ' ?', ' %', ' »', '« ']) expect(text).not.toContain(bad);
    expect(aiOverviewPageFrExample.closingQuestion).toBe(
      'Un projet où l’IA peut aider, sans perdre la main ?',
    );
  });

  it('respecte les nombres d’éléments et les données datées du brief', () => {
    const { level, example, team, product } = aiOverviewPageFrExample;
    expect(level.levels).toHaveLength(5);
    expect(level.currentLevel).toBe(4);
    expect(example.figures.map((f) => f.value)).toEqual(['13', '941', '43', '100 %']);
    expect(example.source.url).toBe('https://github.com/julien-Lachaux/personnalWebsite_V3');
    expect(team.agents.families.flatMap((f) => f.roles)).toHaveLength(15);
    expect(product.items).toHaveLength(3);
    expect(JSON.stringify(product)).not.toMatch(/COMPLÉTER/);
  });
});

describe('exports du paquet pour la section IA (BF-19)', () => {
  it('expose les schémas et le contenu FR', () => {
    expect(contracts.AiHighlightedTextSchema).toBe(AiHighlightedTextSchema);
    expect(contracts.AiEntrySchema).toBe(AiEntrySchema);
    expect(contracts.AiOverviewTileSchema).toBe(AiOverviewTileSchema);
    expect(contracts.AiOverviewPageSchema).toBe(AiOverviewPageSchema);
    expect(contracts.AiOverviewPagePartsSchema).toBe(AiOverviewPagePartsSchema);
    expect(contracts.aiOverviewTileFrExample).toBe(aiOverviewTileFrExample);
    expect(contracts.aiOverviewPageFrExample).toBe(aiOverviewPageFrExample);
  });

  it('n’expose pas les aides internes', () => {
    expect(contracts).not.toHaveProperty('aiText');
    expect(contracts).not.toHaveProperty('aiList');
  });
});
