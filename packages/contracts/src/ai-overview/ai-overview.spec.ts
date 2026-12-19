import { describe, expect, it } from 'vitest';

import { aiOverviewTileFrExample } from './ai-overview.fixtures.js';
import { AiOverviewSchema } from './ai-overview.js';
import { aiOverviewPageFrExample } from './ai-overview.page.fixtures.js';

const valid = {
  tile: aiOverviewTileFrExample,
  page: aiOverviewPageFrExample,
};

type Key = keyof typeof valid;

function without(key: Key): Partial<typeof valid> {
  const copy: Partial<typeof valid> = { ...valid };
  delete copy[key];
  return copy;
}

describe('AiOverviewSchema (BF-5, BF-33)', () => {
  it('accepte une section complète : tuile et page, rien d’autre', () => {
    expect(AiOverviewSchema.parse(valid)).toEqual(valid);
    expect(Object.keys(AiOverviewSchema.shape)).toEqual(['tile', 'page']);
  });

  it.each<Key>(['tile', 'page'])('exige %s', (key) => {
    expect(AiOverviewSchema.safeParse(without(key)).success).toBe(false);
  });

  it('valide en profondeur la tuile et la page (BF-19)', () => {
    expect(
      AiOverviewSchema.safeParse({ ...valid, tile: { ...valid.tile, button: '' } }).success,
    ).toBe(false);
    expect(
      AiOverviewSchema.safeParse({ ...valid, page: { ...valid.page, closingQuestion: '' } })
        .success,
    ).toBe(false);
    expect(
      AiOverviewSchema.safeParse({ ...valid, page: { ...valid.page, extra: 'x' } }).success,
    ).toBe(false);
  });

  it.each([
    'title',
    'inProductLabel',
    'inProductItems',
    'dailyLabel',
    'dailyText',
    'skills',
    'id',
    'todo',
  ])('refuse la clé %s (objet strict, champs v6 retirés)', (key) => {
    expect(AiOverviewSchema.safeParse({ ...valid, [key]: 'x' }).success).toBe(false);
  });
});
