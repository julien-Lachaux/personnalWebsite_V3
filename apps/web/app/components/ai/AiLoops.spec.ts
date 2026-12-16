/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import AiLoops from './AiLoops.vue';

const loops = aiOverviewPageV8FrExample.loops;

describe('AiLoops (03 · deux boucles, v8)', () => {
  it('montre la boucle de développement : titre, rythme, schéma décoratif, explication', async () => {
    const wrapper = await mountSuspended(AiLoops, { props: { loops } });

    const card = wrapper.get('.ai-loops__card--development');
    expect(card.get('.ai-loops__title').text()).toBe('La boucle de développement');
    expect(card.get('.ai-loops__frequency').text()).toBe('à chaque tâche');
    const stages = card.get('.ai-loops__stages');
    expect(stages.attributes('aria-hidden')).toBe('true');
    expect(stages.findAll('.ai-loops__stage').map((stage) => stage.text())).toEqual([
      'brief + tests',
      'code',
      'tests',
    ]);
    expect(stages.findAll('.ai-loops__arrow')).toHaveLength(2);
    expect([...stages.element.children].map((child) => child.textContent)).toEqual([
      'brief + tests',
      '',
      'code',
      '',
      'tests',
      ' on recommence',
    ]);
    expect(stages.element.textContent).not.toMatch(/[→↺]/);
    expect(card.get('.ai-loops__text').text()).toBe(loops.development.text);
  });

  it('montre la boucle d’amélioration : titre, rythme, liste des actions dans l’ordre', async () => {
    const wrapper = await mountSuspended(AiLoops, { props: { loops } });

    const card = wrapper.get('.ai-loops__card--improvement');
    expect(card.get('.ai-loops__title').text()).toBe('La boucle d’amélioration');
    expect(card.get('.ai-loops__frequency').text()).toBe('chaque semaine');
    expect(card.findAll('ul.ai-loops__items > li').map((item) => item.text())).toEqual(
      loops.improvement.items,
    );
  });

  it('un seul temps : aucune flèche, la reprise suit', async () => {
    const wrapper = await mountSuspended(AiLoops, {
      props: { loops: { ...loops, development: { ...loops.development, stages: ['code'] } } },
    });

    expect(wrapper.findAll('.ai-loops__arrow')).toHaveLength(0);
    expect(
      [...wrapper.get('.ai-loops__stages').element.children].map((child) => child.textContent),
    ).toEqual(['code', ' on recommence']);
  });

  // Le DOM de test ne rend pas les pseudo-éléments : les styles livrés sont lus.
  it('flèche et symbole de reprise en contenu généré, avec un contenu alternatif vide', () => {
    const source = readFileSync(join(import.meta.dirname, 'AiLoops.vue'), 'utf8');
    const style = /<style scoped>([\s\S]*?)<\/style>/.exec(source)?.[1] ?? '';
    const contents: Record<string, string[]> = {};
    postcss.parse(style).walkDecls('content', (declaration) => {
      const { selector } = declaration.parent as postcss.Rule;
      (contents[selector] ??= []).push(declaration.value);
    });

    // Repli sans contenu alternatif d'abord, puis la forme avec alternative vide, retenue si comprise.
    expect(contents).toEqual({
      '.ai-loops__arrow::before': ["'→'", "'→' / ''"],
      '.ai-loops__repeat-sign::before': ["'↺'", "'↺' / ''"],
    });
  });

  it('icônes décoratives, aucun titre sous le h3 de la partie', async () => {
    const wrapper = await mountSuspended(AiLoops, { props: { loops } });

    for (const icon of wrapper.findAll('svg')) {
      expect(icon.attributes('aria-hidden')).toBe('true');
    }
    expect(wrapper.find('h4').exists()).toBe(false);
  });
});
