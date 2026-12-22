import { describe, expect, it } from 'vitest';

import { TILE_ORDER } from '../../domain/layout.js';
import { SECTION_FILES, SECTION_IDS, SITE_HANDLE, sectionFile } from './sections.js';

describe('sections', () => {
  it('suivent l’ordre des tuiles : Profil, XP, Projets, IA, Recos (SPEC v8 § V8-2, D73 ; D74, carte 155)', () => {
    expect(SECTION_IDS).toEqual(['profile', 'experience', 'projects', 'ai', 'recommendations']);
    expect(SECTION_IDS).toEqual(TILE_ORDER);
  });

  it('affichent le fichier de la spécification, dans les deux langues (§ 2, SPEC v8 § V8-2)', () => {
    expect(SECTION_FILES).toEqual({
      profile: { fr: 'profil.cv', en: 'profile.cv' },
      experience: { fr: 'experience.log', en: 'experience.log' },
      projects: { fr: 'projets.md', en: 'projects.md' },
      ai: { fr: 'ia.md', en: 'ai.md' },
      recommendations: { fr: 'recommandations.md', en: 'recommendations.md' },
    });
    expect(Object.keys(SECTION_FILES)).toEqual([...SECTION_IDS]);
  });

  it('nomme le site dans les barres du haut', () => {
    expect(SITE_HANDLE).toBe('julien-lachaux');
  });

  it('donnent le fichier de la section dans la langue courante', () => {
    expect(sectionFile('projects', 'fr')).toBe('projets.md');
    expect(sectionFile('projects', 'en')).toBe('projects.md');
    expect(sectionFile('profile', 'en')).toBe('profile.cv');
    expect(sectionFile('experience', 'fr')).toBe('experience.log');
    // SPEC v8 § V8-2 : le fichier anglais de Recommandations est `recommendations.md`.
    expect(sectionFile('recommendations', 'fr')).toBe('recommandations.md');
    expect(sectionFile('recommendations', 'en')).toBe('recommendations.md');
  });
});
