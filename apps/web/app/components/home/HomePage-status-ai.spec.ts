import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { clearNuxtData, useRuntimeConfig } from '#imports';

import { cvFr } from '../../data/fixtures/cv.fr.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import HomePage from './HomePage.vue';

// IA branchée (L105-01) : version courte dans la tuile de la mosaïque, version complète dans la tuile
// agrandie et dans l'onglet ; « Explorer » de la tuile IA ouvre la section. Le Statut n'est plus une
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
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  useRuntimeConfig().public.contactEmail = savedEmail;
  clearNuxtData();
  vi.restoreAllMocks();
});

describe('page d’accueil, mosaïque : IA', () => {
  it('tuile en version courte : tuile IA, pas de page IA', async () => {
    width(true);
    const wrapper = await mountPage('/');

    const ai = wrapper.get('#section-ai');
    expect(ai.findAll('.ai-tile')).toHaveLength(1);
    expect(ai.find('.ai-page').exists()).toBe(false);
    expect(ai.find('.ai-placeholder').exists()).toBe(false);
  });

  it('« Explorer » agrandit la tuile IA, qui montre la page complète', async () => {
    width(true);
    const wrapper = await mountPage('/');

    await wrapper.get('#section-ai .ai-tile__button').trigger('click');
    await nextTick();

    const ai = wrapper.get('#section-ai');
    expect(ai.find('.ai-tile').exists()).toBe(false);
    expect(ai.get('.ai-page__title').text()).toContain(cvFr.aiOverview!.page.title.lead);
    expect(wrapper.get('.top-bar__nav [aria-current="true"]').text()).toBe('IA');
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
