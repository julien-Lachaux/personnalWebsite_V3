import { describe, expect, it } from 'vitest';

import { legacyAnchorTarget } from './legacy-anchors.js';

// L133-02 (D72) : le Statut n'est plus une section ; un ancien lien partagé vers son ancre mène au
// Profil, qui porte désormais son contenu.

describe('legacyAnchorTarget', () => {
  it.each(['#section-status', '#titre-status'])('%s mène au Profil', (hash) => {
    expect(legacyAnchorTarget(hash)).toBe('#section-profile');
  });

  it.each([
    '',
    '#',
    '#contenu',
    '#section-profile',
    '#section-ai',
    '#section-statuses',
    'section-status',
  ])('%j : ancre actuelle ou inconnue, rien à changer', (hash) => {
    expect(legacyAnchorTarget(hash)).toBeNull();
  });
});
