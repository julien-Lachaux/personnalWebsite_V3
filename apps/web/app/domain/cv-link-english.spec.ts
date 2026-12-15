import { describe, expect, it } from 'vitest';

import { hasEnglishCv } from './cv-link.js';

// D47 : la déclaration d'accessibilité ne parle d'un CV anglais que s'il est présent au build.
describe('hasEnglishCv (D47)', () => {
  it('vaut vrai seulement quand un fichier de suffixe -EN.pdf est dans la liste des CV présents', () => {
    expect(hasEnglishCv([])).toBe(false);
    expect(hasEnglishCv(['CV-Nom-FR.pdf'])).toBe(false);
    expect(hasEnglishCv(['CV-Nom-EN.pdf'])).toBe(true);
    expect(hasEnglishCv(['CV-Nom-FR.pdf', 'CV-Nom-EN.pdf'])).toBe(true);
  });

  it('ne prend pas un autre fichier pour le CV anglais', () => {
    expect(hasEnglishCv(['CV-Nom-EN.pdf.txt', 'CV-Nom-EN-FR.pdf', 'EN.pdf'])).toBe(false);
  });
});
