import { describe, expect, it } from 'vitest';

import { groupProjects } from './projects.js';

// D93 : `joinNames` n'existe plus (servait la ligne « Et N projets terminés » de `ProjectsTile`).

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
