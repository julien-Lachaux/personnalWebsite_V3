import { aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type AiLevelPartView } from '../../composables/ai/ai-view.js';
import AiLevelScale from './AiLevelScale.vue';

const level: AiLevelPartView = aiOverviewPageV8FrExample.level;

describe('AiLevelScale (01 · où j’en suis, v8)', () => {
  it('est une échelle ordonnée nommée, un libellé par niveau, rangs décoratifs', async () => {
    const wrapper = await mountSuspended(AiLevelScale, { props: { level } });

    const scale = wrapper.get('ol.ai-scale');
    expect(scale.attributes('aria-label')).toBe('Cinq niveaux d’usage de l’IA en développement');
    const items = scale.findAll('li');
    expect(items.map((item) => item.get('.ai-scale__label').text())).toEqual(level.levels);
    expect(items.map((item) => item.get('.ai-scale__rank').text())).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    for (const item of items) {
      expect(item.get('.ai-scale__rank').attributes('aria-hidden')).toBe('true');
    }
  });

  it('marque le niveau 4 « j’en suis là » (aria-current) et le 5 « la suite », eux seuls', async () => {
    const wrapper = await mountSuspended(AiLevelScale, { props: { level } });

    const items = wrapper.findAll('li');
    expect(items.map((item) => item.attributes('aria-current'))).toEqual([
      undefined,
      undefined,
      undefined,
      'step',
      undefined,
    ]);
    expect(items[3]!.classes()).toContain('ai-scale__item--current');
    expect(items[3]!.get('.ai-scale__mark--current').text()).toBe('j’en suis là');
    expect(items[4]!.classes()).toContain('ai-scale__item--next');
    expect(items[4]!.get('.ai-scale__mark--next').text()).toBe('la suite');
    expect(wrapper.findAll('.ai-scale__mark')).toHaveLength(2);
    expect(items[0]!.classes()).toEqual(['ai-scale__item']);
  });

  it('pas de « suite » quand le niveau marqué est le dernier', async () => {
    const wrapper = await mountSuspended(AiLevelScale, {
      props: { level: { ...level, currentLevel: 5 } },
    });

    expect(wrapper.findAll('.ai-scale__mark--next')).toHaveLength(0);
    expect(wrapper.findAll('li')[4]!.get('.ai-scale__mark--current').text()).toBe('j’en suis là');
  });

  it('finit par la note, sans liste « la suite prévue » (v7)', async () => {
    const wrapper = await mountSuspended(AiLevelScale, { props: { level } });

    expect(wrapper.get('.ai-scale__note').text()).toBe(level.note);
    expect(level.note).toMatch(/^La suite, je la construis/);
    expect(wrapper.find('h4').exists()).toBe(false);
    expect(wrapper.findAll('ul')).toHaveLength(0);
  });
});
