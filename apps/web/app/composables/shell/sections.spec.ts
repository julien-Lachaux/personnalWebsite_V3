import { describe, expect, it } from 'vitest';

import { TILE_ORDER } from '../../domain/layout.js';
import { SECTION_FILES, SECTION_IDS, SITE_HANDLE } from './sections.js';

describe('sections', () => {
  it('suivent l’ordre des tuiles : Profil, Statut, XP, IA, Recos (SPEC v7 § 2.1, D53)', () => {
    expect(SECTION_IDS).toEqual(['profile', 'status', 'experience', 'ai', 'recommendations']);
    expect(SECTION_IDS).toEqual(TILE_ORDER);
  });

  it('affichent le fichier de la spécification (§ 2)', () => {
    expect(SECTION_FILES).toEqual({
      profile: 'profil.cv',
      status: 'statut.md',
      experience: 'experience.log',
      ai: 'ia.md',
      recommendations: 'recommandations.md',
    });
    expect(Object.keys(SECTION_FILES)).toEqual([...SECTION_IDS]);
  });

  it('nomme le site dans les barres du haut', () => {
    expect(SITE_HANDLE).toBe('julien-lachaux');
  });
});
