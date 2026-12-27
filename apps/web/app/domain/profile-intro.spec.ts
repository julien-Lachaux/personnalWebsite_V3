import { describe, expect, it } from 'vitest';

import { introParagraphs } from './profile.js';

describe('introParagraphs (D88)', () => {
  it('sépare les paragraphes à la ligne vide et garde le retour simple', () => {
    expect(introParagraphs('A.\n\nB.\nC.')).toEqual(['A.', 'B.\nC.']);
  });

  it('lit les fins de ligne CRLF et CR', () => {
    expect(introParagraphs('A.\r\n\r\nB.\r\nC.\rD.\r\rE.')).toEqual(['A.', 'B.\nC.\nD.', 'E.']);
  });

  it('confond plusieurs lignes vides, même avec des espaces', () => {
    expect(introParagraphs('A.\n\n\n\nB.\n \t \nC.')).toEqual(['A.', 'B.', 'C.']);
  });

  it('retire les espaces de bord de ligne et les lignes vides de début et de fin', () => {
    expect(introParagraphs('\n\n  A  a.  \n  B. \n\n')).toEqual(['A  a.\nB.']);
  });

  it.each(['', '   ', '\n\r\n \n'])(
    'ne rend aucun paragraphe pour un texte à blanc (%j)',
    (text) => {
      expect(introParagraphs(text)).toEqual([]);
    },
  );
});
