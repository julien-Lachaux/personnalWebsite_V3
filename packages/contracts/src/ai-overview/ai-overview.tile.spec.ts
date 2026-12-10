import { describe, expect, it } from 'vitest';

import { aiOverviewTileFrExample as tile } from './ai-overview.fixtures.js';
import {
  AiEntrySchema,
  AiHighlightedTextSchema,
  AiOverviewTileSchema,
} from './ai-overview.tile.js';

const highlighted = { lead: 'Début, ', emphasis: 'relief', tail: ' fin' };
const entry = { title: 'Titre', text: 'Texte.' };

describe('AiHighlightedTextSchema (BF-19)', () => {
  it('accepte un texte en trois morceaux, tail vide compris', () => {
    expect(AiHighlightedTextSchema.parse(highlighted)).toEqual(highlighted);
    expect(AiHighlightedTextSchema.safeParse({ ...highlighted, tail: '' }).success).toBe(true);
  });

  it.each(['lead', 'emphasis'] as const)('refuse %s vide', (key) => {
    expect(AiHighlightedTextSchema.safeParse({ ...highlighted, [key]: '' }).success).toBe(false);
  });

  it.each(['lead', 'emphasis', 'tail'] as const)('exige %s', (key) => {
    const copy: Partial<typeof highlighted> = { ...highlighted };
    delete copy[key];
    expect(AiHighlightedTextSchema.safeParse(copy).success).toBe(false);
  });

  it('refuse une clé inconnue', () => {
    expect(AiHighlightedTextSchema.safeParse({ ...highlighted, html: '<b>' }).success).toBe(false);
  });
});

describe('AiEntrySchema (BF-19)', () => {
  it('accepte un élément titré', () => {
    expect(AiEntrySchema.parse(entry)).toEqual(entry);
  });

  it.each(['title', 'text'] as const)('refuse %s vide ou absent', (key) => {
    expect(AiEntrySchema.safeParse({ ...entry, [key]: '' }).success).toBe(false);
    const copy: Partial<typeof entry> = { ...entry };
    delete copy[key];
    expect(AiEntrySchema.safeParse(copy).success).toBe(false);
  });

  it('refuse une clé inconnue', () => {
    expect(AiEntrySchema.safeParse({ ...entry, meta: 'x' }).success).toBe(false);
  });
});

describe('AiOverviewTileSchema (BF-19)', () => {
  it('accepte la tuile FR, une seule ligne d’étiquette suffit', () => {
    expect(AiOverviewTileSchema.parse(tile)).toEqual(tile);
    expect(AiOverviewTileSchema.safeParse({ ...tile, tags: ['seule'] }).success).toBe(true);
  });

  it('exige au moins une ligne d’étiquette, aucune vide', () => {
    expect(AiOverviewTileSchema.safeParse({ ...tile, tags: [] }).success).toBe(false);
    expect(AiOverviewTileSchema.safeParse({ ...tile, tags: ['a', ''] }).success).toBe(false);
    expect(AiOverviewTileSchema.safeParse({ ...tile, tags: 'a' }).success).toBe(false);
  });

  it.each(['text', 'button'] as const)('refuse %s vide', (key) => {
    expect(AiOverviewTileSchema.safeParse({ ...tile, [key]: '' }).success).toBe(false);
  });

  it.each(['tags', 'hook', 'text', 'button'] as const)('exige %s', (key) => {
    const copy: Partial<typeof tile> = { ...tile };
    delete copy[key];
    expect(AiOverviewTileSchema.safeParse(copy).success).toBe(false);
  });

  it('valide l’accroche et refuse une clé inconnue', () => {
    expect(
      AiOverviewTileSchema.safeParse({ ...tile, hook: { ...tile.hook, lead: '' } }).success,
    ).toBe(false);
    expect(AiOverviewTileSchema.safeParse({ ...tile, arrow: '→' }).success).toBe(false);
  });
});
