import { describe, expect, it } from 'vitest';

import {
  CV_LANGUAGES,
  cvFileName,
  cvVersions,
  legacyCvRedirects,
  resolveCvFile,
} from './cv-link.js';

describe('cvFileName', () => {
  it('déduit le fichier d’une langue de l’adresse reçue : même radical, suffixe de langue', () => {
    expect(cvFileName('/cv/CV-Nom-Prenom-FR.pdf', 'en')).toBe('CV-Nom-Prenom-EN.pdf');
    expect(cvFileName('/cv/CV-Nom-Prenom-EN.pdf', 'fr')).toBe('CV-Nom-Prenom-FR.pdf');
    expect(cvFileName('https://example.org/docs/Mon-CV-fr.pdf', 'en')).toBe('Mon-CV-EN.pdf');
    expect(cvFileName('CV-FR.pdf', 'fr')).toBe('CV-FR.pdf');
  });

  it('accepte une adresse sans suffixe de langue', () => {
    expect(cvFileName('/cv/cv.pdf', 'en')).toBe('cv-EN.pdf');
    expect(cvFileName('/cv/cv', 'en')).toBe('cv-EN.pdf');
  });

  it('ne retire que le suffixe final, jamais un .pdf du radical', () => {
    expect(cvFileName('/cv/v1.pdf-FR.pdf', 'en')).toBe('v1.pdf-EN.pdf');
  });
});

describe('resolveCvFile (D82)', () => {
  it('prend le fichier dont le nom finit par -<langue>.pdf, sans tenir compte de la casse', () => {
    const files = ['Mon-CV-fr.pdf', 'Mon-CV-EN.PDF', 'notes.txt'];

    expect(resolveCvFile(files, 'fr')).toBe('Mon-CV-fr.pdf');
    expect(resolveCvFile(files, 'en')).toBe('Mon-CV-EN.PDF');
    expect(resolveCvFile(['X-FR.pdf'], 'fr')).toBe('X-FR.pdf');
  });

  it('ne trouve rien sans fichier de la langue', () => {
    expect(resolveCvFile([], 'fr')).toBeUndefined();
    expect(resolveCvFile(['X-FR.pdf'], 'en')).toBeUndefined();
    expect(
      resolveCvFile(['X-EN.pdf.txt', 'X-EN-FR.pdf', 'EN.pdf', 'XEN.pdf'], 'en'),
    ).toBeUndefined();
  });
});

describe('cvVersions : résolution par suffixe (D82)', () => {
  it('trouve le fichier de la langue même si l’adresse reçue porte un autre radical', () => {
    expect(cvVersions('/cv/cv-fr.pdf', ['Vrai-Nom-EN.pdf', 'Vrai-Nom-FR.pdf'])).toEqual([
      { language: 'fr', href: '/cv/Vrai-Nom-FR.pdf', available: true },
      { language: 'en', href: '/cv/Vrai-Nom-EN.pdf', available: true },
    ]);
  });

  it('retombe sur l’adresse déduite de cvPath, inactive, quand le fichier manque', () => {
    expect(cvVersions('/cv/cv-fr.pdf', ['Vrai-Nom-FR.pdf'])).toEqual([
      { language: 'fr', href: '/cv/Vrai-Nom-FR.pdf', available: true },
      { language: 'en', href: '/cv/cv-EN.pdf', available: false },
    ]);
  });
});

describe('legacyCvRedirects', () => {
  it('mène chaque ancienne adresse cv-<langue>.pdf au fichier de cette langue', () => {
    expect(legacyCvRedirects(['CV-Nom-EN.pdf', 'CV-Nom-FR.pdf', 'notes.txt'])).toEqual({
      '/cv/cv-en.pdf': '/cv/CV-Nom-EN.pdf',
      '/cv/cv-fr.pdf': '/cv/CV-Nom-FR.pdf',
    });
  });

  it('ne redirige rien vers un fichier absent, ni un fichier vers lui-même', () => {
    expect(legacyCvRedirects([])).toEqual({});
    expect(legacyCvRedirects(['CV-Nom-FR.pdf'])).toEqual({ '/cv/cv-fr.pdf': '/cv/CV-Nom-FR.pdf' });
    expect(legacyCvRedirects(['cv-fr.pdf', 'cv-en.pdf'])).toEqual({});
  });
});

describe('cvVersions (D44)', () => {
  it('propose toujours le français puis l’anglais', () => {
    expect(CV_LANGUAGES).toEqual(['fr', 'en']);
    expect(cvVersions('/cv/CV-Nom-FR.pdf', []).map((version) => version.language)).toEqual([
      'fr',
      'en',
    ]);
  });

  it('mène chaque version à son fichier, dans le dossier de l’adresse reçue', () => {
    expect(cvVersions('/cv/CV-Nom-EN.pdf', ['CV-Nom-FR.pdf', 'CV-Nom-EN.pdf'])).toEqual([
      { language: 'fr', href: '/cv/CV-Nom-FR.pdf', available: true },
      { language: 'en', href: '/cv/CV-Nom-EN.pdf', available: true },
    ]);
    expect(cvVersions('https://example.org/docs/CV-Nom-FR.pdf', ['CV-Nom-FR.pdf'])).toEqual([
      { language: 'fr', href: 'https://example.org/docs/CV-Nom-FR.pdf', available: true },
      { language: 'en', href: 'https://example.org/docs/CV-Nom-EN.pdf', available: false },
    ]);
    expect(cvVersions('CV-Nom-FR.pdf', ['CV-Nom-EN.pdf'])).toEqual([
      { language: 'fr', href: 'CV-Nom-FR.pdf', available: false },
      { language: 'en', href: 'CV-Nom-EN.pdf', available: true },
    ]);
  });

  it('marque indisponible la version dont le fichier manque : elle reste proposée', () => {
    expect(cvVersions('/cv/CV-Nom-FR.pdf', ['CV-Nom-FR.pdf'])).toEqual([
      { language: 'fr', href: '/cv/CV-Nom-FR.pdf', available: true },
      { language: 'en', href: '/cv/CV-Nom-EN.pdf', available: false },
    ]);
    expect(cvVersions('/cv/CV-Nom-FR.pdf', ['CV-Nom-EN.pdf'])).toEqual([
      { language: 'fr', href: '/cv/CV-Nom-FR.pdf', available: false },
      { language: 'en', href: '/cv/CV-Nom-EN.pdf', available: true },
    ]);
  });

  it('devient disponible dès que le fichier est déposé, sans changement de code', () => {
    expect(cvVersions('/cv/CV-Nom-FR.pdf', ['CV-Nom-FR.pdf', 'CV-Nom-DE.pdf'])[1]?.available).toBe(
      false,
    );
    expect(cvVersions('/cv/CV-Nom-FR.pdf', ['CV-Nom-FR.pdf', 'CV-Nom-EN.pdf'])[1]?.available).toBe(
      true,
    );
  });
});
