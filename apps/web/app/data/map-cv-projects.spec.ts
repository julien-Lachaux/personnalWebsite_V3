import { type Project } from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { type CvLabels } from './cv-view.js';
import { cvEn } from './fixtures/cv.en.js';
import { cvFr } from './fixtures/cv.fr.js';
import { mapCv, mapProjects } from './map-cv.js';

const labels: CvLabels = {
  present: 'PRESENT',
  breakOrganisation: 'ORG-PAUSE',
  workMode: (value) => `WM[${value}]`,
  contractType: (value) => `CT[${value}]`,
};

const project = (overrides: Partial<Project>): Project => ({
  slug: 'projet',
  url: null,
  repoUrl: null,
  imageDesktop: null,
  imageMobile: null,
  year: 2026,
  title: 'Projet',
  description: 'Présentation.',
  skills: [],
  status: 'in_progress',
  startedOn: '2026-12-01',
  endedOn: null,
  aiShare: 'agents',
  stackLabels: ['Rust'],
  short: 'Accroche.',
  how: 'Développé avec des agents IA.',
  note: null,
  points: [],
  ...overrides,
});

describe('mapProjects (SPEC v8 § V8-3, carte 155)', () => {
  it('garde les projets dans l’ordre de l’API, champ par champ', () => {
    const view = mapProjects([cvFr.projects[0]!], 'fr', labels);
    const source = cvFr.projects[0]!;
    expect(view).toEqual([
      {
        slug: source.slug,
        title: source.title,
        status: source.status,
        period: 'déc. 2026 – PRESENT',
        aiShare: source.aiShare,
        description: source.description,
        short: source.short,
        how: source.how,
        note: source.note,
        points: source.points,
        stackLabels: source.stackLabels,
        repoUrl: source.repoUrl,
      },
    ]);
  });

  it('met la période en forme courte : année commune une fois, même mois, en cours', () => {
    const periods = mapProjects(
      [
        project({ startedOn: '2026-11-01', endedOn: '2026-12-01' }),
        project({ startedOn: '2017-01-01', endedOn: '2017-01-01' }),
        project({ startedOn: '2026-11-01', endedOn: '2027-03-01' }),
        project({ startedOn: '2026-12-01', endedOn: null }),
      ],
      'fr',
      labels,
    ).map((view) => view.period);
    expect(periods).toEqual([
      'nov. – déc. 2026',
      'janv. 2017',
      'nov. 2026 – mars 2027',
      'déc. 2026 – PRESENT',
    ]);
  });

  it('traduit la période en anglais', () => {
    const periods = mapProjects(
      [
        project({ startedOn: '2026-11-01', endedOn: '2026-12-01' }),
        project({ startedOn: '2017-05-01', endedOn: '2017-06-01' }),
        project({ startedOn: '2026-12-01', endedOn: null }),
      ],
      'en',
      labels,
    ).map((view) => view.period);
    expect(periods).toEqual(['Nov – Dec 2026', 'May – Jun 2017', 'Dec 2026 – PRESENT']);
  });

  it('laisse `null` la part de l’IA, la ligne courte, la phrase, la note et le dépôt absents', () => {
    const [view] = mapProjects(
      [project({ aiShare: null, short: null, how: null, note: null, repoUrl: null })],
      'fr',
      labels,
    );
    expect(view).toMatchObject({
      aiShare: null,
      short: null,
      how: null,
      note: null,
      repoUrl: null,
    });
  });

  it('accepte une liste vide', () => {
    expect(mapProjects([], 'fr', labels)).toEqual([]);
  });

  it('passe les projets au reste de la vue, dans la langue servie', () => {
    expect(mapCv(cvFr, labels).projects.map((view) => view.slug)).toEqual(
      cvFr.projects.map((source) => source.slug),
    );
    expect(mapCv(cvEn, labels).projects.map((view) => view.slug)).toEqual(
      cvEn.projects.map((source) => source.slug),
    );
    expect(mapCv(cvEn, labels).projects[0]?.period).toBe('Dec 2026 – PRESENT');
  });
});
