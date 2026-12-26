import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { clearNuxtData, useRuntimeConfig } from '#imports';

import { cvEn } from '../../data/fixtures/cv.en.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { RECOMMENDATION_PREVIEW } from '../../data/recommendation-preview.js';
import { experiencePreview, previewQuote } from '../../domain/previews.js';
import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import HomePage from './HomePage.vue';

// Aperçus limités branchés (lot 136, D76, D93) : la page fournit à la mosaïque l'aperçu de Profil, XP,
// IA et Recos, tirés des fixtures (postes récents, nombre d'expériences, citation désignée par
// `RECOMMENDATION_PREVIEW`, nombre de recommandations) ; au chargement le Profil est la section ouverte,
// donc les quatre autres sont déjà des aperçus ; le bouton de l'aperçu IA ouvre la section IA.
// Largeur simulée par `matchMedia`, zone de 1280 × 788 px.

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

async function expand(wrapper: VueWrapper, id: string): Promise<void> {
  await wrapper.get(`[data-tile="${id}"] .tile__toggle`).trigger('click');
  await nextTick();
  await nextTick();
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('page d’accueil : aperçus de la colonne latérale (D76)', () => {
  it.each([
    ['/', cvFr],
    ['/en', cvEn],
  ] as const)(
    '%s : aperçus XP et Recos tirés des données (Profil ouvert au chargement, D93)',
    async (route, cv) => {
      width(true);
      const wrapper = await mountPage(route);
      // D93 : au chargement le Profil est ouvert, XP et Recos sont déjà en colonne latérale.

      const xp = experiencePreview(cv.experiences);
      const experience = wrapper.get('[data-tile="experience"] [data-preview]');
      expect(experience.findAll('.experience-preview__title').map((card) => card.text())).toEqual(
        xp.recent.map((position) => position.title),
      );
      expect(experience.get('.experience-preview__summary').text()).toContain(String(xp.count));
      expect(experience.get('.experience-preview__summary').text()).toContain(String(xp.since));

      const quote = previewQuote(cv.recommendations, RECOMMENDATION_PREVIEW)!;
      const recos = wrapper.get('[data-tile="recommendations"] [data-preview]');
      expect(recos.get('blockquote').text()).toBe(quote.text);
      expect(recos.get('blockquote').attributes('lang')).toBe(quote.recommendation.locale);
      expect(recos.get('.recos-preview__count').text()).toContain(
        String(cv.recommendations.length),
      );
    },
  );

  it('aperçus Profil et IA ; le bouton de l’aperçu IA ouvre la section IA', async () => {
    width(true);
    const wrapper = await mountPage('/');
    await expand(wrapper, 'experience');

    expect(wrapper.find('[data-tile="profile"] [data-preview] .profile-preview').exists()).toBe(
      true,
    );
    await wrapper.get('[data-tile="ai"] [data-preview] .ai-preview__button').trigger('click');
    await nextTick();
    await nextTick();

    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--expanded');
    expect(document.activeElement).toBe(wrapper.get('#section-ai').element);
  });
});
