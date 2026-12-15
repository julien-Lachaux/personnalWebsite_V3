import { describe, expect, it } from 'vitest';
import { type z } from 'zod';

import { IsoDateSchema } from '../common/date.js';
import { ProjectDetailsSchema as exported } from '../index.js';
import { ProjectDetailsSchema } from './projects.js';

const valid = {
  status: 'done',
  startedOn: '2026-11-01',
  endedOn: '2026-12-01',
  aiShare: 'agents',
  stackLabels: ['Rust', 'Git worktrees'],
  short: 'Accroche.',
  how: 'Avec des agents IA.',
  note: 'Code publié plus tard.',
  points: ['Premier point.'],
};

const accepts = (value: unknown) => ProjectDetailsSchema.safeParse(value).success;

describe('ProjectDetailsSchema (BF-27)', () => {
  it('accepte un projet terminé complet', () => {
    expect(ProjectDetailsSchema.parse(valid)).toEqual(valid);
  });

  it('accepte un projet en cours sans fin, sans texte ni libellé', () => {
    expect(
      accepts({
        ...valid,
        status: 'in_progress',
        endedOn: null,
        aiShare: null,
        short: null,
        how: null,
        note: null,
        stackLabels: [],
        points: [],
      }),
    ).toBe(true);
  });

  it('accepte le code écrit à la main', () => {
    expect(accepts({ ...valid, aiShare: 'hand' })).toBe(true);
  });

  it.each(Object.keys(valid))('exige la présence de %s', (key) => {
    const partial = Object.fromEntries(Object.entries(valid).filter(([name]) => name !== key));

    expect(accepts(partial)).toBe(false);
  });

  it.each(['status', 'startedOn', 'stackLabels', 'points'])('refuse %s à null', (key) => {
    expect(accepts({ ...valid, [key]: null })).toBe(false);
  });

  it.each(['short', 'how', 'note'])('refuse %s vide', (key) => {
    expect(accepts({ ...valid, [key]: '' })).toBe(false);
  });

  it.each(['stackLabels', 'points'])('refuse un élément vide dans %s', (key) => {
    expect(accepts({ ...valid, [key]: [''] })).toBe(false);
  });

  it.each([
    ['status', 'en cours'],
    ['aiShare', 'ia'],
    ['aiShare', 'main'],
    ['startedOn', '2026-11'],
    ['endedOn', '2026-02-30'],
    ['endedOn', "aujourd'hui"],
  ])('refuse %s = %s', (key, value) => {
    expect(accepts({ ...valid, [key]: value })).toBe(false);
  });

  it('refuse un champ inconnu (texte de période mis en forme par le front)', () => {
    expect(accepts({ ...valid, period: 'nov. – déc. 2026' })).toBe(false);
  });

  it('est exporté par le paquet', () => {
    expect(exported).toBe(ProjectDetailsSchema);
  });

  it('se décrit sans créer de composant OpenAPI nommé', () => {
    expect(ProjectDetailsSchema.meta()?.description).toMatch(/\S/);
    expect(ProjectDetailsSchema.meta()?.id).toBeUndefined();
  });

  it('donne à startedOn sa propre description, pas celle héritée de IsoDate', () => {
    expect(ProjectDetailsSchema.shape.startedOn.meta()?.description).not.toBe(
      IsoDateSchema.meta()?.description,
    );
  });

  it.each(Object.entries(ProjectDetailsSchema.shape as Record<string, z.ZodType>))(
    'décrit %s, avec des exemples valides et non vides',
    (_, field) => {
      const { description, examples } = field.meta() as {
        description: string;
        examples: unknown[];
      };

      expect(description).toMatch(/\S/);
      expect(examples.length).toBeGreaterThan(0);
      for (const example of examples) {
        expect(field.safeParse(example).success).toBe(true);
        expect(example).not.toEqual([]);
      }
    },
  );
});
