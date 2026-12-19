import { describe, expect, it } from 'vitest';

import { levelMark, partNumber } from './ai-parts.js';

describe('partNumber', () => {
  it.each([
    [0, '01'],
    [1, '02'],
    [6, '07'],
    [8, '09'],
    [9, '10'],
    [11, '12'],
  ])('position %i → « %s »', (index, expected) => {
    expect(partNumber(index)).toBe(expected);
  });
});

describe('levelMark', () => {
  it('marque le niveau courant et celui qui le suit, rien d’autre', () => {
    expect([1, 2, 3, 4, 5].map((rank) => levelMark(rank, 4))).toEqual([
      null,
      null,
      null,
      'current',
      'next',
    ]);
  });

  it('premier niveau marqué : le deuxième est « la suite »', () => {
    expect([1, 2, 3].map((rank) => levelMark(rank, 1))).toEqual(['current', 'next', null]);
  });

  it('dernier niveau marqué : aucune « suite »', () => {
    expect([1, 2, 3].map((rank) => levelMark(rank, 3))).toEqual([null, null, 'current']);
  });

  it('ne marque pas le niveau qui précède le niveau courant', () => {
    expect(levelMark(2, 3)).toBeNull();
  });
});
