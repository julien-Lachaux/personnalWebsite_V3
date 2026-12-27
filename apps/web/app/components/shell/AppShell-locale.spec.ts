import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { clearNuxtState, useRuntimeConfig } from '#imports';

import {
  LOCALE_SWITCH_STATE_KEY,
  useLocaleSwitch,
} from '../../composables/shell/useLocaleSwitch.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// Changement de langue (WCAG 3.2.2) : la page de l'autre langue est une autre route, montée à neuf. La
// coquille garde sa vue (section ouverte au bureau, onglet sous 1024 px) et la nouvelle coquille la reprend
// après un changement de langue seulement ; sinon elle part du Profil ouvert (D93 : toujours une section
// ouverte) et de l'onglet Profil.

const PLACEHOLDER = 'contact@example.org';
const SECTIONS = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

let original = '';
const mounted: VueWrapper[] = [];

function width(mosaic: boolean): void {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query === MOSAIC_QUERY ? mosaic : false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

async function mountShell(): Promise<VueWrapper> {
  const wrapper = await mountSuspended(AppShell, {
    attachTo: document.body,
    props: {
      heading: 'Développeur full-stack',
      cvPath: '/cv/exemple.pdf',
      declarationUrl: '/a11y',
    },
    slots: Object.fromEntries(SECTIONS.map((id) => [id, () => h('p', `contenu ${id}`)])),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

beforeEach(() => {
  clearNuxtState(LOCALE_SWITCH_STATE_KEY);
  original = useRuntimeConfig().public.contactEmail;
  useRuntimeConfig().public.contactEmail = PLACEHOLDER;
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  useRuntimeConfig().public.contactEmail = original;
  vi.restoreAllMocks();
});

describe('AppShell : vue gardée au changement de langue', () => {
  it('bureau : la tuile agrandie avant le changement de langue l’est encore sur la nouvelle page', async () => {
    width(true);
    const before = await mountShell();
    await before.get('[data-tile="ai"] .tile__toggle').trigger('click');
    useLocaleSwitch().start();

    const after = await mountShell();

    expect(after.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--expanded');
  });

  it('mobile : l’onglet ouvert avant le changement de langue l’est encore sur la nouvelle page', async () => {
    width(false);
    const before = await mountShell();
    await before.findAll('.bottom-nav button')[3]!.trigger('click');
    useLocaleSwitch().start();

    const after = await mountShell();

    expect(after.findAll('.bottom-nav button')[3]!.attributes('aria-current')).toBe('true');
    expect(after.get('#section-ai').classes()).toContain('app-shell__section--current');
  });

  it('sans changement de langue, une nouvelle coquille part du Profil ouvert (D93)', async () => {
    width(true);
    const before = await mountShell();
    await before.get('[data-tile="ai"] .tile__toggle').trigger('click');

    const after = await mountShell();

    expect(after.get('[data-tile="profile"]').classes()).toContain('tile-grid__tile--expanded');
    expect(after.find('.tile-grid--overview').exists()).toBe(false);
  });

  it('la vue reprise est la dernière section ouverte (D93 : plus de retour à la vue d’ensemble)', async () => {
    width(true);
    const before = await mountShell();
    await before.get('[data-tile="ai"] .tile__toggle').trigger('click');
    await before.get('[data-tile="projects"] .tile__toggle').trigger('click');
    useLocaleSwitch().start();

    expect(useLocaleSwitch().takeView()).toEqual({ active: 'projects', tab: 'profile' });
  });
});
