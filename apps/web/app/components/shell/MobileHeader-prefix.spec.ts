import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import MobileHeader from './MobileHeader.vue';

// Correction 4 de la review du 9 déc. 2026 (L97-01, planches C-mobile-390-*) : l'en-tête n'affiche que
// `>_ <fichier>` ; le préfixe `julien-lachaux/` reste lu par les lecteurs d'écran (nom complet).
describe('MobileHeader : en-tête sans préfixe visible', () => {
  it.each([
    ['profile', 'profil.cv'],
    ['recommendations', 'recommandations.md'],
  ] as const)(
    '%s : le préfixe est masqué à l’écran, le fichier reste seul visible',
    async (id, file) => {
      const wrapper = await mountSuspended(MobileHeader, {
        route: '/',
        props: { active: id, declarationUrl: '/accessibilite' },
      });

      const title = wrapper.get('.mobile-header__title');
      const handle = title.get('.mobile-header__handle');
      expect(handle.classes()).toContain('visually-hidden');
      expect(handle.attributes('aria-hidden')).toBeUndefined();
      const visible = title
        .findAll(':scope > span')
        .filter((span) => !span.classes().includes('visually-hidden'))
        .map((span) => span.text());
      expect(visible).toEqual(['>_', file]);
    },
  );

  it('garde le nom complet `julien-lachaux/<fichier>` pour les lecteurs d’écran', async () => {
    const wrapper = await mountSuspended(MobileHeader, {
      route: '/en',
      props: { active: 'ai', declarationUrl: '/en/accessibilite' },
    });

    const title = wrapper.get('.mobile-header__title');
    const spoken = title
      .findAll(':scope > span')
      .filter((span) => span.attributes('aria-hidden') !== 'true')
      .map((span) => span.text())
      .join('');
    // Le fichier anglais de la section IA (SPEC v8 § V8-2, carte 155).
    expect(spoken).toBe('julien-lachaux/ai.md');
  });
});
