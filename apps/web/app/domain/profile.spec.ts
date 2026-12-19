import { describe, expect, it } from 'vitest';

import { formatSegments, situationFields, titleParts, visibleTaglines } from './profile.js';

describe('visibleTaglines', () => {
  it('garde les éléments renseignés, dans l’ordre, sans espaces autour', () => {
    expect(
      visibleTaglines(['  Spécialité systèmes agentiques ', 'Numérique d’intérêt général']),
    ).toEqual(['Spécialité systèmes agentiques', 'Numérique d’intérêt général']);
  });

  it('écarte les éléments vides ou blancs : pas de point médian sans texte', () => {
    expect(visibleTaglines(['', 'A', '   ', 'B', '\n'])).toEqual(['A', 'B']);
    expect(visibleTaglines([])).toEqual([]);
  });
});

describe('titleParts', () => {
  it('met l’accent sur la seconde ligne en français (« Ingénieur » en gras, « en IA » en accent)', () => {
    expect(titleParts(['Ingénieur', 'en IA'], 'last')).toEqual([
      { text: 'Ingénieur', emphasis: 'bold' },
      { text: 'en IA', emphasis: 'accent' },
    ]);
  });

  it('met l’accent sur la première ligne en anglais (« AI » en accent, « Engineer » en gras)', () => {
    expect(titleParts(['AI', 'Engineer'], 'first')).toEqual([
      { text: 'AI', emphasis: 'accent' },
      { text: 'Engineer', emphasis: 'bold' },
    ]);
  });

  it('garde un titre d’un mot en gras, quel que soit le côté', () => {
    expect(titleParts(['Ingénieur'], 'last')).toEqual([{ text: 'Ingénieur', emphasis: 'bold' }]);
    expect(titleParts(['Engineer'], 'first')).toEqual([{ text: 'Engineer', emphasis: 'bold' }]);
  });

  it('ignore une ligne blanche et rogne les espaces', () => {
    expect(titleParts([' Ingénieur ', '  '], 'last')).toEqual([
      { text: 'Ingénieur', emphasis: 'bold' },
    ]);
    expect(titleParts([], 'last')).toEqual([]);
  });
});

describe('situationFields', () => {
  const full = {
    availability: 'immédiatement',
    format: 'F',
    location: 'L',
    currently: 'C',
    sentence: 'S',
  };

  it('signale tout renseigné', () => {
    expect(situationFields(full)).toEqual({
      availability: true,
      format: true,
      location: true,
      sentence: true,
      seeking: true,
      currently: true,
      box: true,
    });
  });

  it('le groupe « recherche » existe avec le format, le lieu ou la phrase seuls', () => {
    const none = { ...full, format: '', location: ' ', sentence: '' };
    expect(situationFields({ ...none, format: 'F' }).seeking).toBe(true);
    expect(situationFields({ ...none, location: 'L' }).seeking).toBe(true);
    expect(situationFields({ ...none, sentence: 'S' }).seeking).toBe(true);
    expect(situationFields(none).seeking).toBe(false);
  });

  it('l’encadré existe dès qu’un groupe existe, la pastille est indépendante', () => {
    const onlyNow = situationFields({ ...full, format: '', location: '', sentence: '' });
    expect(onlyNow.box).toBe(true);
    expect(onlyNow.currently).toBe(true);
    const onlySeeking = situationFields({ ...full, currently: ' ' });
    expect(onlySeeking.box).toBe(true);
    expect(onlySeeking.currently).toBe(false);
    const blank = { availability: '', format: '', location: '', currently: '', sentence: '' };
    const none = situationFields(blank);
    expect(none.box).toBe(false);
    expect(none.availability).toBe(false);
    expect(situationFields({ ...blank, availability: 'x' })).toEqual({
      ...none,
      availability: true,
    });
  });
});

describe('formatSegments', () => {
  it('met la précision entre parenthèses en retrait', () => {
    expect(formatSegments('Temps partiel (3 jours par semaine) ou missions courtes')).toEqual([
      { text: 'Temps partiel ', muted: false },
      { text: '(3 jours par semaine)', muted: true },
      { text: ' ou missions courtes', muted: false },
    ]);
  });

  it('rend un format sans parenthèses en un segment, un format vide en aucun', () => {
    expect(formatSegments('Missions courtes')).toEqual([
      { text: 'Missions courtes', muted: false },
    ]);
    expect(formatSegments('')).toEqual([]);
  });

  it('ne retient en retrait qu’un groupe fermé', () => {
    expect(formatSegments('A (B')).toEqual([{ text: 'A (B', muted: false }]);
    expect(formatSegments('(B)')).toEqual([{ text: '(B)', muted: true }]);
  });
});
