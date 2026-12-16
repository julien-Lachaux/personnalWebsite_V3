import { type SkillGroup } from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { type CvLabels } from './cv-view.js';
import { cvEn } from './fixtures/cv.en.js';
import { cvFr } from './fixtures/cv.fr.js';
import { mapCv, mapProfileStack } from './map-cv.js';

const labels: CvLabels = {
  present: 'PRESENT',
  breakOrganisation: 'ORG-PAUSE',
  workMode: (value) => `WM[${value}]`,
  contractType: (value) => `CT[${value}]`,
};

type Skill = SkillGroup['skills'][number];

const skill = (
  name: string,
  mainStackOrder: number | null,
  mainStackNote: string | null,
): Skill => ({
  slug: name.toLowerCase(),
  name,
  level: 3,
  icon: name.toLowerCase(),
  iconPath: null,
  groupSlug: 'groupe',
  mainStackOrder,
  mainStackNote,
});

const group = (slug: string, skills: Skill[]): SkillGroup =>
  ({ slug, name: slug, skills }) as unknown as SkillGroup;

describe('mapProfileStack (SPEC v8 V8-4)', () => {
  it('garde les compétences classées, tous groupes confondus, triées par rang', () => {
    const groups = [
      group('langages', [
        skill('Rust', 3, null),
        skill('Cobol', null, null),
        skill('TypeScript', 1, null),
      ]),
      group('outils', [skill('Docker', 2, null)]),
    ];

    expect(mapProfileStack(groups).map((item) => item.label)).toEqual([
      'TypeScript',
      'Docker',
      'Rust',
    ]);
  });

  it('marque en approfondissement la compétence qui a une précision, et elle seule', () => {
    const groups = [
      group('langages', [
        skill('TypeScript', 1, null),
        skill('Rust', 2, 'en cours d’approfondissement'),
      ]),
    ];

    expect(mapProfileStack(groups)).toEqual([
      { label: 'TypeScript', deepening: false },
      { label: 'Rust', deepening: true },
    ]);
  });

  it('rend une stack vide sans compétence classée', () => {
    expect(mapProfileStack([group('langages', [skill('Cobol', null, 'x')])])).toEqual([]);
    expect(mapProfileStack([])).toEqual([]);
  });

  it('suit la stack principale du filtre dans le CV servi, dans les deux langues', () => {
    for (const cv of [cvFr, cvEn]) {
      const view = mapCv(cv, labels);
      expect(view.stack).toEqual(mapProfileStack(cv.skillGroups));
      expect(view.stack.map((item) => item.label)).toEqual(
        view.techs.mainStack.map((tech) => tech.name),
      );
      expect(view.stack.length).toBeGreaterThan(0);
    }
  });
});
