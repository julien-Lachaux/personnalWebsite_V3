import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiPartExample from './AiPartExample.vue';

const example = aiOverviewPageFrExample.example;

describe('AiPartExample', () => {
  it('affiche les chiffres tels que servis, avec leur texte daté', async () => {
    const wrapper = await mountSuspended(AiPartExample, { props: { example } });

    const figures = wrapper.findAll('.ai-example__figure');
    expect(figures.map((figure) => figure.get('strong').text())).toEqual(
      example.figures.map((figure) => figure.value),
    );
    expect(figures[0]!.get('.ai-example__text').text()).toBe(example.figures[0]!.text);
  });

  it('liste les points saillants', async () => {
    const wrapper = await mountSuspended(AiPartExample, { props: { example } });

    const highlights = wrapper.findAll('.ai-entry-list > li');
    expect(highlights.map((item) => item.get('strong').text())).toEqual(
      example.highlights.map((item) => item.title),
    );
  });

  it('cite la source, lien externe vers le dépôt (nouvel onglet annoncé, noopener noreferrer)', async () => {
    const wrapper = await mountSuspended(AiPartExample, { props: { example } });

    const source = wrapper.get('.ai-example__source');
    expect(source.text()).toBe(
      "relevé du 30 nov. 2026 sur le dépôt public · voir le dépôt sur GitHub (s'ouvre dans un nouvel onglet)",
    );
    const link = source.get('a');
    expect(link.attributes('href')).toBe(example.source.url);
    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toBe('noopener noreferrer');
    expect(link.get('.visually-hidden').text()).toBe("(s'ouvre dans un nouvel onglet)");
  });

  it('annonce le nouvel onglet en anglais sur la page anglaise', async () => {
    const wrapper = await mountSuspended(AiPartExample, { route: '/en', props: { example } });

    expect(wrapper.get('.ai-example__link .visually-hidden').text()).toBe('(opens in a new tab)');
  });
});
