import { describe, expect, it } from 'vitest';

import { groupProjects, joinNames } from './projects.js';

describe('joinNames', () => {
  it('énumère les noms en français (« A, B et C »)', () => {
    expect(joinNames(['A', 'B', 'C'], 'fr')).toBe('A, B et C');
    expect(joinNames(['A', 'B'], 'fr')).toBe('A et B');
  });

  it('énumère les noms en anglais (« A, B and C »)', () => {
    expect(joinNames(['A', 'B', 'C'], 'en')).toBe('A, B and C');
    expect(joinNames(['A', 'B'], 'en')).toBe('A and B');
  });

  it('rend le nom seul, ou la chaîne vide', () => {
    expect(joinNames(['A'], 'fr')).toBe('A');
    expect(joinNames(['A'], 'en')).toBe('A');
    expect(joinNames([], 'fr')).toBe('');
    expect(joinNames([], 'en')).toBe('');
  });
});

describe('groupProjects', () => {
  const projects = [
    { slug: 'a', status: 'in_progress' as const },
    { slug: 'b', status: 'done' as const },
    { slug: 'c', status: 'in_progress' as const },
    { slug: 'd', status: 'done' as const },
  ];

  it('répartit en cours et terminés, en gardant l’ordre des données', () => {
    const groups = groupProjects(projects);
    expect(groups.inProgress.map((p) => p.slug)).toEqual(['a', 'c']);
    expect(groups.done.map((p) => p.slug)).toEqual(['b', 'd']);
  });

  it('laisse un groupe vide sans erreur', () => {
    const groups = groupProjects([{ slug: 'a', status: 'done' as const }]);
    expect(groups.inProgress).toEqual([]);
    expect(groups.done.map((p) => p.slug)).toEqual(['a']);
  });

  it('accepte une liste vide', () => {
    expect(groupProjects([])).toEqual({ inProgress: [], done: [] });
  });
});
