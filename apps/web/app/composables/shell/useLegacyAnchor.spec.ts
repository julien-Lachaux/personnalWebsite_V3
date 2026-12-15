import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { useRoute } from '#imports';

import { useLegacyAnchor } from './useLegacyAnchor.js';

// L133-02 (D72) : au montage, une ancienne ancre du Statut est remplacée par celle du Profil, sans
// nouvelle entrée d'historique ; les autres paramètres de l'adresse restent.

const mounted: VueWrapper[] = [];

async function mountProbe(route: string): Promise<void> {
  const Probe = defineComponent({
    setup() {
      useLegacyAnchor();
      return () => h('p', 'sonde');
    },
  });
  mounted.push(await mountSuspended(Probe, { route }));
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('useLegacyAnchor', () => {
  it.each(['/#section-status', '/en#titre-status'])(
    '%s : l’ancre devient #section-profile',
    async (route) => {
      await mountProbe(route);

      await vi.waitFor(() => expect(useRoute().hash).toBe('#section-profile'));
      expect(useRoute().path).toBe(route.split('#')[0]);
    },
  );

  it('garde les paramètres de l’adresse et remplace l’entrée d’historique', async () => {
    const before = window.history.length;
    await mountProbe('/?tech=kafka#section-status');

    await vi.waitFor(() => expect(useRoute().hash).toBe('#section-profile'));
    expect(useRoute().query).toEqual({ tech: 'kafka' });
    expect(window.history.length).toBe(before);
  });

  it('ancre actuelle : rien ne change', async () => {
    await mountProbe('/#section-ai');

    expect(useRoute().hash).toBe('#section-ai');
  });
});
