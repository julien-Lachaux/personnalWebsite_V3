import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { useRuntimeConfig } from '#imports';

import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// Coquille au bureau (lot F6, D93) : les sections dans les tuiles de la mosaïque, toujours une section
// ouverte (le Profil au chargement), ouverte par le bouton d'une tuile latérale, un onglet de la barre du
// haut ou `openSection`, avec le focus sur son contenu. La largeur est simulée par `matchMedia`.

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
      SECTIONS.map((id) => [id, () => h('a', { href: `#${id}` }, `contenu ${id}`)]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function topTabs(wrapper: VueWrapper) {
  return wrapper.findAll('.top-bar__nav button');
}

beforeEach(() => {
  original = useRuntimeConfig().public.contactEmail;
  useRuntimeConfig().public.contactEmail = PLACEHOLDER;
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
  width(true);
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  useRuntimeConfig().public.contactEmail = original;
  vi.restoreAllMocks();
});

describe('AppShell : mosaïque', () => {
  it('chaque section dans sa tuile : contenu focalisable, h2 masqué visuellement, slot', async () => {
    const wrapper = await mountShell();

    expect(wrapper.find('.tile-grid').exists()).toBe(true);
    expect(wrapper.find('.app-shell__sections').exists()).toBe(false);
    for (const id of SECTIONS) {
      const content = wrapper.get(`[data-tile="${id}"] #section-${id}`);
      expect(content.attributes('tabindex')).toBe('-1');
      expect(content.get('h2').classes()).toContain('visually-hidden');
      expect(content.get('h2').attributes('id')).toBe(`titre-${id}`);
      expect(content.text()).toContain(`contenu ${id}`);
    }
  });

  it('au chargement, le Profil est la section ouverte (D93) : onglet courant et tuile ouverte', async () => {
    const wrapper = await mountShell();

    expect(topTabs(wrapper)[0]!.attributes('aria-current')).toBe('true');
    expect(
      topTabs(wrapper)
        .slice(1)
        .every((tab) => tab.attributes('aria-current') === undefined),
    ).toBe(true);
    expect(wrapper.get('[data-tile="profile"]').classes()).toContain('tile-grid__tile--expanded');
    // La tuile ouverte n'a plus de bouton (rien à réduire) ; les quatre autres en ont un.
    expect(wrapper.find('[data-tile="profile"] .tile__toggle').exists()).toBe(false);
    for (const id of SECTIONS.slice(1)) {
      expect(wrapper.find(`[data-tile="${id}"] .tile__toggle`).exists()).toBe(true);
    }
  });

  it('le bouton d’une tuile latérale l’ouvre (onglet courant de la barre du haut), focus sur son contenu', async () => {
    const wrapper = await mountShell();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const button = wrapper.get('[data-tile="ai"] .tile__toggle');

    await button.trigger('click');
    await nextTick();

    // L'IA est l'onglet d'indice 3 (Profil, XP, Projets, IA, Recos).
    expect(topTabs(wrapper)[3]!.attributes('aria-current')).toBe('true');
    expect(topTabs(wrapper)[0]!.attributes('aria-current')).toBeUndefined();
    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--expanded');
    // Le bouton activé a disparu : la tuile ouverte n'en a plus (D93).
    expect(wrapper.find('[data-tile="ai"] .tile__toggle').exists()).toBe(false);
    // Le focus va sur le contenu de la section ouverte, sans défilement.
    expect(document.activeElement).toBe(wrapper.get('#section-ai').element);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('ouvrir une autre section remplace la section ouverte', async () => {
    const wrapper = await mountShell();

    await wrapper.get('[data-tile="ai"] .tile__toggle').trigger('click');
    await wrapper.get('[data-tile="projects"] .tile__toggle').trigger('click');

    expect(
      wrapper.findAll('.tile-grid__tile--expanded').map((tile) => tile.attributes('data-tile')),
    ).toEqual(['projects']);
  });

  it('onglet de la barre du haut : ouvre la section, focus sur son contenu sans défilement', async () => {
    const wrapper = await mountShell();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');

    await topTabs(wrapper)[4]!.trigger('click');
    await nextTick();

    const content = wrapper.get('#section-recommendations');
    expect(document.activeElement).toBe(content.element);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(wrapper.get('[data-tile="recommendations"]').classes()).toContain(
      'tile-grid__tile--expanded',
    );

    // Onglet Profil : la section ouverte redevient le Profil (jamais de vue d'ensemble, D93).
    await topTabs(wrapper)[0]!.trigger('click');
    await nextTick();
    expect(wrapper.get('[data-tile="profile"]').classes()).toContain('tile-grid__tile--expanded');
    expect(wrapper.findAll('.tile-grid__tile--expanded')).toHaveLength(1);
  });

  it('retour sous 1024 px : les sections reprennent leur place d’onglet', async () => {
    let listener: () => void = () => undefined;
    let matches = true;
    vi.spyOn(window, 'matchMedia').mockImplementation(
      () =>
        ({
          get matches() {
            return matches;
          },
          addEventListener: (_type: string, callback: () => void) => {
            listener = callback;
          },
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    const wrapper = await mountShell();
    expect(wrapper.find('.tile-grid').exists()).toBe(true);

    matches = false;
    listener();
    await nextTick();

    expect(wrapper.find('.tile-grid').exists()).toBe(false);
    expect(wrapper.get('section#section-profile').attributes('aria-labelledby')).toBe(
      'titre-profile',
    );
  });
});
