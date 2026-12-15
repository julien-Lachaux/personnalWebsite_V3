import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { SECTION_IDS } from '../../composables/shell/sections.js';
import MobileHeader from './MobileHeader.vue';

// Bandeau ton sur ton (lot 136, SPEC v8 § V8-6) : mandarine pour l'IA seule, violet ailleurs. Les
// couleurs et leurs contrastes : assets/css/mobile-header-tone.spec.ts.

describe('MobileHeader, ton de la section', () => {
  it.each(SECTION_IDS)('%s : mandarine pour l’IA seulement', async (id) => {
    const wrapper = await mountSuspended(MobileHeader, {
      route: '/',
      props: { active: id, declarationUrl: '/accessibilite' },
    });

    expect(wrapper.get('header').classes('mobile-header--ia')).toBe(id === 'ai');
  });

  it('change de ton avec la section', async () => {
    const wrapper = await mountSuspended(MobileHeader, {
      route: '/',
      props: { active: 'profile', declarationUrl: '/accessibilite' },
    });

    await wrapper.setProps({ active: 'ai' });
    expect(wrapper.get('header').classes()).toContain('mobile-header--ia');
    await wrapper.setProps({ active: 'recommendations' });
    expect(wrapper.get('header').classes()).not.toContain('mobile-header--ia');
  });
});
