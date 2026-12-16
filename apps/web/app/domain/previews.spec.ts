import { describe, expect, it } from 'vitest';

import {
  experiencePreview,
  positionYears,
  previewQuote,
  RECENT_POSITIONS,
  type PreviewExperienceSource,
} from './previews.js';

// Aperçus limités (D76, SPEC v8 § V8-5) : contenu tiré des données, jamais écrit en dur.

function experience(
  jobTitle: string,
  dateStart: string,
  dateEnd: string | null,
  overrides: Partial<PreviewExperienceSource> = {},
): PreviewExperienceSource {
  return {
    kind: 'employment',
    jobTitle,
    company: `Société ${jobTitle}`,
    dateStart,
    dateEnd,
    ...overrides,
  };
}

describe('experiencePreview', () => {
  it('garde trois postes par défaut', () => {
    expect(RECENT_POSITIONS).toBe(3);
  });

  it('prend les postes commencés le plus récemment, pause exclue, avec leurs années', () => {
    const preview = experiencePreview([
      experience('C', '2019-03-01', '2020-07-01'),
      experience('A', '2026-01-01', null, { company: null }),
      experience('Pause', '2024-04-01', '2025-12-01', { kind: 'break' }),
      experience('B', '2021-03-01', '2024-03-01', { kind: 'freelance' }),
      experience('D', '2015-05-01', '2015-11-01', { kind: 'mentoring' }),
    ]);

    expect(preview.recent).toEqual([
      { title: 'A', organisation: null, startYear: 2026, endYear: null },
      { title: 'B', organisation: 'Société B', startYear: 2021, endYear: 2024 },
      { title: 'C', organisation: 'Société C', startYear: 2019, endYear: 2020 },
    ]);
    expect(preview.count).toBe(5);
    expect(preview.since).toBe(2015);
  });

  it('compte la pause dans l’effectif et dans l’année de départ', () => {
    const preview = experiencePreview([
      experience('A', '2020-01-01', '2021-01-01'),
      experience('Pause', '2012-01-01', '2013-01-01', { kind: 'break' }),
    ]);

    expect(preview.recent.map((position) => position.title)).toEqual(['A']);
    expect(preview.count).toBe(2);
    expect(preview.since).toBe(2012);
  });

  it('trie par date de début décroissante, mois compris, et garde l’ordre des données à date égale', () => {
    const preview = experiencePreview(
      [
        experience('mars', '2020-03-01', null),
        experience('premier', '2020-07-01', null),
        experience('second', '2020-07-01', null),
        experience('janvier', '2020-01-01', null),
      ],
      4,
    );

    expect(preview.recent.map((position) => position.title)).toEqual([
      'premier',
      'second',
      'mars',
      'janvier',
    ]);
  });

  it('respecte la limite demandée', () => {
    const experiences = [
      experience('A', '2024-01-01', null),
      experience('B', '2023-01-01', null),
      experience('C', '2022-01-01', null),
      experience('D', '2021-01-01', null),
    ];

    expect(experiencePreview(experiences).recent).toHaveLength(3);
    expect(experiencePreview(experiences, 1).recent.map((position) => position.title)).toEqual([
      'A',
    ]);
  });

  it('sans expérience : aucun poste, effectif nul, pas d’année', () => {
    expect(experiencePreview([])).toEqual({ recent: [], count: 0, since: null });
  });
});

describe('positionYears', () => {
  const base = { title: 'Poste', organisation: null };

  it('une seule année quand le poste commence et finit la même année', () => {
    expect(positionYears({ ...base, startYear: 2026, endYear: 2026 }, 'aujourd’hui')).toBe('2026');
  });

  it('début et fin séparés par un tiret demi-cadratin', () => {
    expect(positionYears({ ...base, startYear: 2021, endYear: 2024 }, 'aujourd’hui')).toBe(
      '2021 – 2024',
    );
  });

  it('en cours : le libellé injecté tient lieu de fin', () => {
    expect(positionYears({ ...base, startYear: 2024, endYear: null }, 'present')).toBe(
      '2024 – present',
    );
  });
});

describe('previewQuote', () => {
  const recommendations = [
    { slug: 'premiere', paragraphs: ['Un.', 'Deux.'] },
    { slug: 'seconde', paragraphs: ['Trois.', 'Quatre.', 'Cinq.'] },
  ];

  it('rend le paragraphe désigné de la recommandation désignée', () => {
    expect(previewQuote(recommendations, { slug: 'seconde', paragraph: 2 })).toEqual({
      recommendation: recommendations[1],
      text: 'Cinq.',
    });
  });

  it('recommandation absente : premier paragraphe de la première', () => {
    expect(previewQuote(recommendations, { slug: 'absente', paragraph: 0 })).toEqual({
      recommendation: recommendations[0],
      text: 'Un.',
    });
  });

  it('paragraphe absent : premier paragraphe de la première', () => {
    expect(previewQuote(recommendations, { slug: 'seconde', paragraph: 3 })).toEqual({
      recommendation: recommendations[0],
      text: 'Un.',
    });
  });

  it('sans recommandation : aucune citation', () => {
    expect(previewQuote([], { slug: 'premiere', paragraph: 0 })).toBeNull();
  });
});
