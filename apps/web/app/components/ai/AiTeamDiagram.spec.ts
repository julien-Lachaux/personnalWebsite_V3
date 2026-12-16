import { aiOverviewPageV8FrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiTeamDiagram from './AiTeamDiagram.vue';

const team = aiOverviewPageV8FrExample.team;

describe('AiTeamDiagram (04 · mon équipe d’agents, v8)', () => {
  it('est un groupe nommé par diagramLabel', async () => {
    const wrapper = await mountSuspended(AiTeamDiagram, { props: { team } });

    const group = wrapper.get('[role="group"]');
    expect(group.attributes('aria-label')).toBe(team.diagramLabel);
  });

  it('a trois cases lisibles dans l’ordre : moi, agent principal, agents spécialisés', async () => {
    const wrapper = await mountSuspended(AiTeamDiagram, { props: { team } });

    const boxes = wrapper.findAll('.ai-crew__box');
    expect(boxes.map((box) => box.get('.ai-crew__name').text())).toEqual([
      'moi',
      'agent principal',
      'agents spécialisés',
    ]);
    expect(boxes.map((box) => box.get('.ai-crew__text').text())).toEqual([
      'je cadre, je tranche',
      'découpe, lance, relit, intègre',
      'en parallèle, chacun avec le modèle adapté à sa tâche',
    ]);
    expect(boxes[1]!.classes()).toContain('ai-crew__box--coordinator');
  });

  it('liste les activités des agents : développer, tester, relire', async () => {
    const wrapper = await mountSuspended(AiTeamDiagram, { props: { team } });

    const tags = wrapper.get('.ai-crew__box--agents').findAll('ul.ai-crew__tags > li');
    expect(tags.map((tag) => tag.text())).toEqual(['développer', 'tester', 'relire']);
  });

  it('a deux flèches décoratives, sans case de contrôles (v7)', async () => {
    const wrapper = await mountSuspended(AiTeamDiagram, { props: { team } });

    const arrows = wrapper.findAll('svg.ai-crew__arrow');
    expect(arrows).toHaveLength(2);
    for (const arrow of arrows) {
      expect(arrow.attributes('aria-hidden')).toBe('true');
      expect(arrow.attributes('focusable')).toBe('false');
    }
    expect(wrapper.findAll('.ai-crew__box')).toHaveLength(3);
  });

  it('finit par les principes, « titre » en gras puis le texte s’il existe', async () => {
    const wrapper = await mountSuspended(AiTeamDiagram, { props: { team } });

    const items = wrapper.findAll('ul.ai-crew__principles > li');
    expect(items.map((item) => item.get('strong').text())).toEqual(
      team.principles.map((principle) => principle.title),
    );
    expect(items[0]!.text()).toBe('Les rôles changent selon le projet.');
    const [, second] = team.principles;
    expect(items[1]!.element.textContent).toBe(`${second!.title} ${second!.text}`);
    expect(second!.text).toMatch(/^rapide pour les tâches simples/);
  });
});
