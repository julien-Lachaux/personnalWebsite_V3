import { describe, expect, it } from 'vitest';

import * as contracts from '../index.js';
import { SkillMainStackNoteSchema } from './skills.js';

describe('SkillMainStackNoteSchema (BF-24)', () => {
  it('est exporté par le paquet', () => {
    expect(contracts.SkillMainStackNoteSchema).toBe(SkillMainStackNoteSchema);
  });

  it.each(['en cours d’approfondissement', 'deepening my skills', null])('accepte %j', (note) => {
    expect(SkillMainStackNoteSchema.parse(note)).toBe(note);
  });

  it.each(['', 1, true, ['note'], undefined])('refuse %j (texte non vide ou null)', (note) => {
    expect(SkillMainStackNoteSchema.safeParse(note).success).toBe(false);
  });

  it('se décrit en français, avec un exemple', () => {
    expect(SkillMainStackNoteSchema.meta()).toEqual({
      description:
        'Précision affichée après le nom dans la stack principale, traduite selon `lang` ; `null` sans précision.',
      examples: ['en cours d’approfondissement'],
    });
  });
});
