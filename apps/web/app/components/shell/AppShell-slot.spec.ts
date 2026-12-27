import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { useRuntimeConfig } from '#imports';

import { type SectionSlotProps } from '../../composables/shell/sections.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// Slot de chaque section (D93) : toujours le contenu complet, sans `expanded`, `side` ni `premount` ; la
// coquille donne seulement `open`, qui ouvre la section (bureau : section ouverte et focus sur son
// contenu ; mobile, tablette : onglet activé). Titre visible de l'onglet IA (SPEC v7 § 3.1). Largeur
// simulée par `matchMedia`.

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
    slots: Object.fromEntries(
      SECTIONS.map((id) => [
        id,
        (props: SectionSlotProps) =>
          h('button', { type: 'button', class: `ouvrir-${id}`, onClick: props.open }, id),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

beforeEach(() => {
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

describe('AppShell : slot des sections au bureau', () => {
  it('D93 : au chargement le Profil est la section ouverte ; `open` ouvre une section et met le focus sur son contenu', async () => {
    width(true);
    const wrapper = await mountShell();
    expect(wrapper.get('[data-tile="profile"]').classes()).toContain('tile-grid__tile--expanded');

    await wrapper.get('.ouvrir-ai').trigger('click');
    await nextTick();
    await nextTick();

    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--expanded');
    expect(wrapper.get('.top-bar__nav [aria-current="true"]').text()).toBe('IA');
    expect(document.activeElement).toBe(wrapper.get('#section-ai').element);
  });

  it('les titres des tuiles restent masqués visuellement', async () => {
    width(true);
    const wrapper = await mountShell();

    for (const id of SECTIONS) {
      expect(wrapper.get(`#titre-${id}`).classes()).toEqual(['visually-hidden']);
    }
  });
});

describe('AppShell : slot des sections en onglets', () => {
  it('`open` active l’onglet de la section', async () => {
    width(false);
    const wrapper = await mountShell();

    await wrapper.get('.ouvrir-ai').trigger('click');

    expect(wrapper.get('#section-ai').attributes('hidden')).toBeUndefined();
    expect(wrapper.get('#section-profile').attributes('hidden')).toBe('');
    expect(wrapper.get('.bottom-nav [aria-current="true"]').text()).toContain('IA');
  });

  it('titre visible pour l’IA et Projets (SPEC v7 § 3.1, SPEC v8 § V8-3)', async () => {
    width(false);
    const wrapper = await mountShell();

    const visible = SECTIONS.filter((id) =>
      wrapper.get(`#titre-${id}`).classes().includes('app-shell__section-heading--visible'),
    );
    expect(visible).toEqual(['projects', 'ai']);
  });
});
