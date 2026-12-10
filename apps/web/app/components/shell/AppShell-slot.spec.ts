import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { useRuntimeConfig } from '#imports';

import { type SectionSlotProps } from '../../composables/shell/sections.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// Slot de chaque section (L105-01) : la coquille dit à la section si elle est agrandie (tuile agrandie
// ou onglet : version complète) ou dans la colonne latérale, et lui donne `open`, qui agrandit sa tuile
// (bureau, focus sur son contenu) ou active son onglet (mobile, tablette). Titres visibles des onglets
// Statut et IA (SPEC v7 § 3.1). Largeur simulée par `matchMedia`.

const PLACEHOLDER = 'contact@example.org';
const SECTIONS = ['profile', 'status', 'experience', 'ai', 'recommendations'] as const;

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
          h(
            'button',
            { type: 'button', class: `ouvrir-${id}`, onClick: props.open },
            `${String(props.expanded)}|${String(props.side)}`,
          ),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function state(wrapper: VueWrapper, id: string): string {
  return wrapper.get(`.ouvrir-${id}`).text();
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
  it('mosaïque : versions courtes ; `open` agrandit la tuile et met le focus sur son contenu', async () => {
    width(true);
    const wrapper = await mountShell();
    for (const id of SECTIONS) expect(state(wrapper, id)).toBe('false|false');

    await wrapper.get('.ouvrir-ai').trigger('click');
    await nextTick();
    await nextTick();

    expect(state(wrapper, 'ai')).toBe('true|false');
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
  it('onglet : version complète ; `open` active l’onglet de la section', async () => {
    width(false);
    const wrapper = await mountShell();
    for (const id of SECTIONS) expect(state(wrapper, id)).toBe('true|false');

    await wrapper.get('.ouvrir-ai').trigger('click');

    expect(wrapper.get('#section-ai').attributes('hidden')).toBeUndefined();
    expect(wrapper.get('#section-profile').attributes('hidden')).toBe('');
    expect(wrapper.get('.bottom-nav [aria-current="true"]').text()).toContain('IA');
  });

  it('titres visibles pour Statut et IA seulement (SPEC v7 § 3.1)', async () => {
    width(false);
    const wrapper = await mountShell();

    const visible = SECTIONS.filter((id) =>
      wrapper.get(`#titre-${id}`).classes().includes('app-shell__section-heading--visible'),
    );
    expect(visible).toEqual(['status', 'ai']);
  });
});
