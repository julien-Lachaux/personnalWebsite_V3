import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { type Locale } from '@siteperso/contracts';
import { afterEach, describe, expect, it } from 'vitest';

import { type LinkView, type RecommendationView } from '../../data/cv-view.js';
import RecommendationsSection from './RecommendationsSection.vue';

// Recommandations traduites (L134-01, D80, handoff v8 § V8-9) : sur la page anglaise, traduction par
// défaut, bascule « Translation / Version originale » en `aria-pressed`, note annoncée ; rien ne
// change sur la page française.

const source: LinkView = {
  url: 'https://www.linkedin.com/in/example/details/recommendations/',
  label: 'Recommendations published on LinkedIn',
};

type Item = RecommendationView & {
  original?: { lang: Locale; paragraphs: readonly string[] } | null;
};

const translated: Item = {
  slug: 'traduite',
  author: 'Auteur Un',
  role: 'CTO',
  context: 'Julien’s direct manager · 8 December 2025',
  paragraphs: ['First translated paragraph.', 'Second translated paragraph.'],
  lang: 'en',
  original: { lang: 'fr', paragraphs: ['Premier paragraphe.', 'Second paragraphe.'] },
};

const untranslated: RecommendationView = {
  slug: 'non-traduite',
  author: 'Auteur Deux',
  role: 'Consulting technique',
  context: 'Responsable direct de Julien · 25 septembre 2020',
  paragraphs: ['Texte resté en français.'],
  lang: 'fr',
  original: null,
};

const recommendations: Item[] = [translated, untranslated];

const mounted: VueWrapper[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

async function mountOn(route: string, items: Item[] = recommendations): Promise<VueWrapper> {
  const wrapper = await mountSuspended(RecommendationsSection, {
    route,
    props: { recommendations: items, source },
    attachTo: document.body,
  });
  mounted.push(wrapper);
  return wrapper;
}

function quoteOf(
  wrapper: VueWrapper,
  index: number,
): { lang: string | undefined; paragraphs: string[] } {
  const quote = wrapper.findAll('blockquote')[index]!;
  return { lang: quote.attributes('lang'), paragraphs: quote.findAll('p').map((p) => p.text()) };
}

describe('RecommendationsSection, version traduite ou originale (page anglaise)', () => {
  it('montre la traduction par défaut, bascule nommée et note sous le lien source', async () => {
    const wrapper = await mountOn('/en');

    const group = wrapper.get('[role="group"]');
    expect(group.attributes('aria-label')).toBe('Language of the recommendations');
    const buttons = group.findAll('button');
    expect(buttons.map((button) => button.text())).toEqual(['Translation', 'See original']);
    expect(buttons.map((button) => button.attributes('type'))).toEqual(['button', 'button']);
    expect(buttons.map((button) => button.attributes('aria-pressed'))).toEqual(['true', 'false']);
    // Libellés dans la langue de la page (décision de Julien du 15 déc.) : aucun `lang` propre.
    expect(buttons[0]!.find('[lang]').exists()).toBe(false);
    expect(buttons[1]!.find('[lang]').exists()).toBe(false);

    const note = wrapper.get('.recos__note');
    expect(note.text()).toBe('Translated from French. The original texts are on LinkedIn.');
    expect(note.attributes('aria-live')).toBe('polite');

    expect(quoteOf(wrapper, 0)).toEqual({
      lang: 'en',
      paragraphs: ['First translated paragraph.', 'Second translated paragraph.'],
    });
    expect(quoteOf(wrapper, 1)).toEqual({ lang: 'fr', paragraphs: ['Texte resté en français.'] });

    const children = [...wrapper.get('.recos').element.children];
    expect(children.indexOf(group.element)).toBe(
      children.indexOf(wrapper.get('a.recos__source').element) + 1,
    );
    expect(children.indexOf(note.element)).toBe(children.indexOf(group.element) + 1);
    expect(children.indexOf(wrapper.get('.recos__list').element)).toBe(
      children.indexOf(note.element) + 1,
    );
  });

  it('affiche le texte d’origine en français, annonce le changement et garde le focus', async () => {
    const wrapper = await mountOn('/en');
    const original = wrapper.findAll('[role="group"] button')[1]!;

    (original.element as HTMLButtonElement).focus();
    await original.trigger('click');

    expect(
      wrapper.findAll('[role="group"] button').map((button) => button.attributes('aria-pressed')),
    ).toEqual(['false', 'true']);
    expect(quoteOf(wrapper, 0)).toEqual({
      lang: 'fr',
      paragraphs: ['Premier paragraphe.', 'Second paragraphe.'],
    });
    expect(quoteOf(wrapper, 1)).toEqual({ lang: 'fr', paragraphs: ['Texte resté en français.'] });
    expect(wrapper.get('.recos__note').text()).toBe(
      'Original text, in French, as published on LinkedIn.',
    );
    expect(document.activeElement).toBe(original.element);
    // La légende (rôle, contexte) reste celle de la ligne servie.
    expect(wrapper.findAll('figcaption')[0]!.attributes('lang')).toBe('en');
    expect(wrapper.findAll('.reco__role')[0]!.text()).toBe('CTO');
  });

  it('revient à la traduction', async () => {
    const wrapper = await mountOn('/en');
    const [translation, original] = wrapper.findAll('[role="group"] button');

    await original!.trigger('click');
    await translation!.trigger('click');

    expect(translation!.attributes('aria-pressed')).toBe('true');
    expect(original!.attributes('aria-pressed')).toBe('false');
    expect(quoteOf(wrapper, 0).lang).toBe('en');
    expect(quoteOf(wrapper, 0).paragraphs[0]).toBe('First translated paragraph.');
    expect(wrapper.get('.recos__note').text()).toBe(
      'Translated from French. The original texts are on LinkedIn.',
    );
  });

  it('ne propose pas de bascule quand aucune citation n’est servie traduite', async () => {
    const wrapper = await mountOn('/en', [untranslated, { ...translated, original: null }]);

    expect(wrapper.find('[role="group"]').exists()).toBe(false);
    expect(wrapper.find('.recos__note').exists()).toBe(false);
    expect(quoteOf(wrapper, 1).paragraphs[0]).toBe('First translated paragraph.');
  });
});

describe('RecommendationsSection, page française', () => {
  it('ne change rien : pas de bascule ni de note, texte servi', async () => {
    const wrapper = await mountOn('/');

    expect(wrapper.find('[role="group"]').exists()).toBe(false);
    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.find('.recos__note').exists()).toBe(false);
    expect(quoteOf(wrapper, 0)).toEqual({
      lang: 'en',
      paragraphs: ['First translated paragraph.', 'Second translated paragraph.'],
    });
  });
});
