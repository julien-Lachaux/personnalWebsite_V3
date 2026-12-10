import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { clearNuxtData, useRuntimeConfig } from '#imports';

import { cvFr } from '../../data/fixtures/cv.fr.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import HomePage from './HomePage.vue';

// Statut et IA branchés (L105-01) : version courte dans la tuile de la mosaïque, version complète dans
// la tuile agrandie et dans l'onglet ; « Explorer » de la tuile IA ouvre la section. Largeur simulée par
// `matchMedia`, contenu des fixtures.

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

describe('page d’accueil, mosaïque : Statut et IA', () => {
  it('tuiles en version courte : ligne du Statut, tuile IA, ni bloc complet ni page IA', async () => {
    width(true);
    const wrapper = await mountPage('/');

    const status = wrapper.get('#section-status');
    expect(status.get('.status-section').classes()).toContain('status-section--short');
    expect(status.get('.status-section__format-short').text()).toBe(
      cvFr.profile.seekingFormatShort,
    );
    expect(status.find('.status-section__format').exists()).toBe(false);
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
    // Le Statut, replié dans la colonne, reste en version courte.
    expect(wrapper.get('#section-status .status-section').classes()).toContain(
      'status-section--short',
    );
  });

  it('la tuile Statut agrandie montre le bloc complet', async () => {
    width(true);
    const wrapper = await mountPage('/');

    const statusButton = wrapper
      .findAll('.top-bar__nav button')
      .find((button) => button.text() === 'Statut');
    await statusButton!.trigger('click');
    await nextTick();

    const status = wrapper.get('#section-status');
    expect(status.get('.status-section').classes()).toContain('status-section--full');
    expect(status.get('.status-section__format').text()).toBe(cvFr.profile.seekingFormat);
  });
});

describe('page d’accueil, onglets : Statut et IA', () => {
  it('l’onglet Statut montre le bloc complet, l’onglet IA la page complète', async () => {
    width(false);
    const wrapper = await mountPage('/');

    await wrapper.findAll('.bottom-nav button')[1]!.trigger('click');
    await nextTick();
    const status = wrapper.get('#section-status');
    expect(status.attributes('hidden')).toBeUndefined();
    expect(status.get('.status-section').classes()).toContain('status-section--full');

    await wrapper.findAll('.bottom-nav button')[3]!.trigger('click');
    await nextTick();
    const ai = wrapper.get('#section-ai');
    expect(ai.attributes('hidden')).toBeUndefined();
    expect(ai.findAll('.ai-page')).toHaveLength(1);
    expect(ai.find('.ai-tile').exists()).toBe(false);
  });
});
