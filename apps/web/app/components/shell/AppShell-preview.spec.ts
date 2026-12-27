import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { useRuntimeConfig } from '#imports';

import { type SectionSlotProps } from '../../composables/shell/sections.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// Aperçus limités (lot 136, D76, D93) : la coquille remet à la mosaïque le slot `<section>-preview` que la
// page fournit, avec `open` (ouvre la section, focus sur son contenu) ; une section sans ce slot n'en a
// pas, une tuile poussée hors zone non plus (pas de colonne latérale), et les onglets (mobile, tablette)
// ne l'affichent jamais. Au chargement le Profil est la section ouverte (D93), donc les quatre autres sont
// des aperçus. Largeur simulée par `matchMedia`, zone de 1280 × 788 px (le DOM de test ne calcule aucune
// mise en page).

const PLACEHOLDER = 'contact@example.org';
const SECTIONS = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
/** Sections qui fournissent un aperçu, sauf dans le test qui en prive une. */
const PREVIEWED = SECTIONS;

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

async function mountShell(
  previewed: readonly (typeof SECTIONS)[number][] = PREVIEWED,
): Promise<VueWrapper> {
  const wrapper = await mountSuspended(AppShell, {
    attachTo: document.body,
    props: {
      heading: 'Développeur full-stack',
      cvPath: '/cv/exemple.pdf',
      declarationUrl: '/a11y',
    },
    slots: {
      ...Object.fromEntries(
        SECTIONS.map((id) => [
          id,
          (props: SectionSlotProps) =>
            h('button', { type: 'button', class: `ouvrir-${id}`, onClick: props.open }, id),
        ]),
      ),
      ...Object.fromEntries(
        previewed.map((id) => [
          `${id}-preview`,
          (props: Pick<SectionSlotProps, 'open'>) =>
            h('button', { type: 'button', class: `apercu-${id}`, onClick: props.open }, id),
        ]),
      ),
    },
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

beforeEach(() => {
  original = useRuntimeConfig().public.contactEmail;
  useRuntimeConfig().public.contactEmail = PLACEHOLDER;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly observe = vi.fn();
      readonly unobserve = vi.fn();
      readonly disconnect = vi.fn();
    },
  );
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 1280 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 788 : 0;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  useRuntimeConfig().public.contactEmail = original;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  await nextTick();
  await nextTick();
}

describe('AppShell : aperçus de la colonne latérale (D76)', () => {
  it('au chargement (Profil ouvert, D93) : aperçus des sections latérales qui en fournissent, pas des autres', async () => {
    width(true);
    const wrapper = await mountShell(PREVIEWED.filter((id) => id !== 'experience'));

    // Profil ouvert : les quatre autres sont en colonne latérale.
    const side = SECTIONS.filter((id) =>
      wrapper.get(`[data-tile="${id}"]`).classes().includes('tile-grid__tile--side'),
    );
    expect(side).toEqual(['experience', 'projects', 'ai', 'recommendations']);
    for (const id of side) {
      expect(wrapper.find(`[data-tile="${id}"] [data-preview] .apercu-${id}`).exists()).toBe(
        id !== 'experience',
      );
    }
    // La section ouverte n'a pas d'aperçu.
    expect(wrapper.find('[data-tile="profile"] [data-preview]').exists()).toBe(false);
  });

  it('pas de colonne latérale (1024 px) : aucune tuile latérale, aucun aperçu', async () => {
    width(true);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('tile-grid') ? 1024 : 0;
    });
    const wrapper = await mountShell();

    expect(wrapper.findAll('.tile-grid__tile--side')).toHaveLength(0);
    expect(wrapper.findAll('[data-preview]')).toHaveLength(0);
  });

  it('`open` de l’aperçu ouvre la section et met le focus sur son contenu (D93)', async () => {
    width(true);
    const wrapper = await mountShell();
    await wrapper.get('.ouvrir-experience').trigger('click');
    await settle();

    await wrapper.get('.apercu-ai').trigger('click');
    await settle();
    await nextTick();

    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--expanded');
    expect(wrapper.get('.top-bar__nav [aria-current="true"]').text()).toBe('IA');
    expect(document.activeElement).toBe(wrapper.get('#section-ai').element);
  });

  it('onglets : aucun aperçu', async () => {
    width(false);
    const wrapper = await mountShell();

    expect(wrapper.findAll('[data-preview]')).toHaveLength(0);
    for (const id of PREVIEWED) expect(wrapper.find(`.apercu-${id}`).exists()).toBe(false);
  });
});
