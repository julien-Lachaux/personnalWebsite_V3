import { expect, test } from '@playwright/test';

import {
  countWithAll,
  escapeRegExp,
  formatMessage,
  lookupMessage,
  messages,
} from './support/content.js';

// Témoin de `support/content.ts` (lot 132, P122-1) : sa logique (choix de la forme, paramètres, clés,
// comptage des expériences) est exercée sur des données de témoin, pas sur le contenu du site, pour
// qu'un parcours qui en dérive ses valeurs attendues repose sur un assistant vérifié.

test('formatMessage : forme selon le nombre, zéro au singulier en français seulement', () => {
  const template = 'une {n} | plusieurs {n}';

  expect([0, 1, 2, 7].map((n) => formatMessage('fr', template, {}, n))).toEqual([
    'une 0',
    'une 1',
    'plusieurs 2',
    'plusieurs 7',
  ]);
  expect([0, 1, 2, 7].map((n) => formatMessage('en', template, {}, n))).toEqual([
    'plusieurs 0',
    'une 1',
    'plusieurs 2',
    'plusieurs 7',
  ]);
  // Trois formes : zéro, un, plusieurs (règle par défaut de vue-i18n, dans les deux langues).
  expect([0, 1, 5].map((n) => formatMessage('fr', 'zéro | un | {n}', {}, n))).toEqual([
    'zéro',
    'un',
    '5',
  ]);
});

test('formatMessage : paramètres remplacés, `{n}` explicite prioritaire, paramètre manquant refusé', () => {
  expect(formatMessage('fr', 'Avec {tech} · {n}', { tech: 'X', n: 3 })).toBe('Avec X · 3');
  expect(formatMessage('fr', 'un | {n} de {name}', { name: 'Y' }, 4)).toBe('4 de Y');
  expect(formatMessage('en', 'a | b', {})).toBe('a | b');
  expect(() => formatMessage('fr', 'Filtrer par {name}')).toThrow(/« name »/);
});

test('lookupMessage : clé pointée, clé absente ou non textuelle refusée', () => {
  const tree = { a: { b: 'texte', list: ['x'] } };

  expect(lookupMessage(tree, 'a.b')).toBe('texte');
  expect(() => lookupMessage(tree, 'a.c')).toThrow(/« a\.c »/);
  expect(() => lookupMessage(tree, 'a.b.c')).toThrow(/« a\.b\.c »/);
  expect(() => lookupMessage(tree, 'a')).toThrow(/un texte est attendu/);
  expect(() => lookupMessage(tree, 'a.list')).toThrow(/un texte est attendu/);
});

test('messages : les fichiers de la langue sont fusionnés, mêmes clés en fr et en', () => {
  const keys = (tree: object): string[] => Object.keys(tree).sort();

  expect(keys(messages('fr'))).toEqual(keys(messages('en')));
  expect(keys(messages('fr')).length).toBeGreaterThan(1);
});

test('countWithAll : expériences qui ont toutes les technos, affichées ou non', () => {
  const skill = (slug: string) => ({ slug }) as never;
  const experiences = [
    { skills: [skill('a'), skill('b')] },
    { skills: [skill('a')] },
    { skills: [] },
  ];

  expect(countWithAll(experiences, [])).toBe(3);
  expect(countWithAll(experiences, ['a'])).toBe(2);
  expect(countWithAll(experiences, ['a', 'b'])).toBe(1);
  expect(countWithAll(experiences, ['b', 'c'])).toBe(0);
});

test('escapeRegExp : le texte est cherché tel quel', () => {
  expect(new RegExp(`^${escapeRegExp('Node.js (2+3)')}$`).test('Node.js (2+3)')).toBe(true);
  expect(new RegExp(`^${escapeRegExp('Node.js')}$`).test('Nodexjs')).toBe(false);
});
