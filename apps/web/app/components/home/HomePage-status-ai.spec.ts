import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { clearNuxtData, useRuntimeConfig } from '#imports';

import { cvFr } from '../../data/fixtures/cv.fr.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import HomePage from './HomePage.vue';

// IA branchée (L105-01, D93) : la section IA rend toujours la page complète (`AiOverviewPage`), dès la
// tuile comme dans l'onglet — plus de version courte `AiTile`. L'aperçu IA de la colonne latérale garde
// son bouton « Explorer », qui ouvre la section et met le focus sur son contenu. Le Statut n'est plus une
// section (D72). Largeur simulée par `matchMedia`, contenu des fixtures.

const PLACEHOLDER = 'contact@example.org';

let savedEmail: string;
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

async function mountPage(route: string): Promise<VueWrapper> {
  const wrapper = await mountSuspended(HomePage, { route, attachTo: document.body });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

beforeEach(() => {
  const config = useRuntimeConfig();
  savedEmail = config.public.contactEmail;
  config.public.contactEmail = PLACEHOLDER;
  clearNuxtData();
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
  // Zone simulée de 1280 × 788 px (colonne latérale présente), comme HomePage-previews.spec.ts.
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
  useRuntimeConfig().public.contactEmail = savedEmail;
  clearNuxtData();
  vi.restoreAllMocks();
});

describe('page d’accueil, mosaïque : IA', () => {
  it('D93 : la section IA montre la page IA complète dès le départ, pas de version courte', async () => {
    width(true);
    const wrapper = await mountPage('/');

    const ai = wrapper.get('#section-ai');
    expect(ai.findAll('.ai-page')).toHaveLength(1);
    expect(ai.find('.ai-tile').exists()).toBe(false);
    expect(ai.find('.ai-placeholder').exists()).toBe(false);
  });

  it('l’aperçu IA de la colonne latérale ouvre la section, focus sur son contenu (D93)', async () => {
    width(true);
    const wrapper = await mountPage('/');
    // Au chargement le Profil est ouvert : la tuile IA est un aperçu avec son bouton « Explorer ».
    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--side');

    await wrapper.get('[data-tile="ai"] [data-preview] .ai-preview__button').trigger('click');
    await nextTick();
    await nextTick();

    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--expanded');
    expect(wrapper.get('.top-bar__nav [aria-current="true"]').text()).toBe('IA');
    expect(wrapper.get('#section-ai .ai-page__title').text()).toContain(
      cvFr.aiOverview!.page.title.lead,
    );
    expect(document.activeElement).toBe(wrapper.get('#section-ai').element);
  });
});

describe('page d’accueil, onglets : IA', () => {
  it('l’onglet IA montre la page complète', async () => {
    width(false);
    const wrapper = await mountPage('/');

    // Onglets : Profil, XP, Projets, IA, Recos (D73 ; Projets, carte 155) : l'IA est le quatrième.
    await wrapper.findAll('.bottom-nav button')[3]!.trigger('click');
    await nextTick();
    const ai = wrapper.get('#section-ai');
    expect(ai.attributes('hidden')).toBeUndefined();
    expect(ai.findAll('.ai-page')).toHaveLength(1);
    expect(ai.find('.ai-tile').exists()).toBe(false);
  });
});
