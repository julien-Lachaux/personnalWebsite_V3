import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type AiLevelView } from '../../composables/ai/ai-view.js';
import AiPartLevel from './AiPartLevel.vue';

const level: AiLevelView = aiOverviewPageFrExample.level;

describe('AiPartLevel', () => {
  it('est une échelle ordonnée nommée, niveaux dans l’ordre, rangs décoratifs', async () => {
    const wrapper = await mountSuspended(AiPartLevel, { props: { level } });

    const scale = wrapper.get('ol');
    expect(scale.attributes('aria-label')).toBe('Cinq niveaux d’usage de l’IA en développement');
    const items = scale.findAll('li');
    expect(items.map((item) => item.get('strong').text())).toEqual(
      level.levels.map((entry) => entry.title),
    );
    expect(items[0]!.get('.ai-level__text').text()).toBe(level.levels[0]!.text);
    const ranks = scale.findAll('.ai-level__rank');
    expect(ranks.map((rank) => rank.text())).toEqual(['1', '2', '3', '4', '5']);
    expect(ranks.every((rank) => rank.attributes('aria-hidden') === 'true')).toBe(true);
  });

  it('marque le niveau courant sans la couleur seule : aria-current et marque écrite', async () => {
    const wrapper = await mountSuspended(AiPartLevel, { props: { level } });

    const items = wrapper.findAll('ol > li');
    expect(items.map((item) => item.attributes('aria-current'))).toEqual([
      undefined,
      undefined,
      undefined,
      'step',
      undefined,
    ]);
    expect(items[3]!.classes()).toContain('ai-level__item--current');
    expect(items[3]!.get('.ai-level__mark--current').text()).toBe('j’en suis là');
  });

  it('marque le niveau suivant « la suite », et lui seul', async () => {
    const wrapper = await mountSuspended(AiPartLevel, { props: { level } });

    const items = wrapper.findAll('ol > li');
    expect(items[4]!.classes()).toContain('ai-level__item--next');
    expect(items[4]!.get('.ai-level__mark--next').text()).toBe('la suite');
    expect(wrapper.findAll('.ai-level__mark')).toHaveLength(2);
    expect(items.slice(0, 3).every((item) => item.find('.ai-level__mark').exists())).toBe(false);
    expect(items[0]!.classes()).toEqual(['ai-level__item']);
  });

  it('pas de « suite » quand le niveau marqué est le dernier', async () => {
    const wrapper = await mountSuspended(AiPartLevel, {
      props: { level: { ...level, currentLevel: 5 } },
    });

    expect(wrapper.findAll('.ai-level__mark').map((mark) => mark.text())).toEqual(['j’en suis là']);
    expect(wrapper.findAll('ol > li')[4]!.attributes('aria-current')).toBe('step');
    expect(wrapper.find('.ai-level__item--next').exists()).toBe(false);
  });

  it('premier niveau marqué : le deuxième est « la suite »', async () => {
    const wrapper = await mountSuspended(AiPartLevel, {
      props: { level: { ...level, currentLevel: 1 } },
    });

    const items = wrapper.findAll('ol > li');
    expect(items[0]!.attributes('aria-current')).toBe('step');
    expect(items[1]!.get('.ai-level__mark').text()).toBe('la suite');
  });

  it('la suite prévue : titre h4 qui nomme sa liste, puis la note', async () => {
    const wrapper = await mountSuspended(AiPartLevel, { props: { level } });

    const heading = wrapper.get('h4');
    expect(heading.text()).toBe('ce que je mets en place ensuite');
    const list = wrapper.get(`ul[aria-labelledby="${heading.attributes('id')!}"]`);
    expect(list.findAll('strong').map((title) => title.text())).toEqual(
      level.nextSteps.map((step) => step.title),
    );
    expect(wrapper.get('.ai-level__note').text()).toBe(level.note);
  });
});
