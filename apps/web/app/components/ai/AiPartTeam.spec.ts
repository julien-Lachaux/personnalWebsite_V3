import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import AiPartTeam from './AiPartTeam.vue';

const team = aiOverviewPageFrExample.team;

describe('AiPartTeam', () => {
  it('nomme le schéma par diagramLabel (groupe)', async () => {
    const wrapper = await mountSuspended(AiPartTeam, { props: { team } });

    const diagram = wrapper.get('[role="group"]');
    expect(diagram.attributes('aria-label')).toBe(team.diagramLabel);
  });

  it('garde le schéma lisible en texte, dans l’ordre : moi, session, agents, contrôles', async () => {
    const wrapper = await mountSuspended(AiPartTeam, { props: { team } });

    const names = wrapper.findAll('.ai-team__name').map((name) => name.text());
    expect(names).toEqual([
      'moi',
      'session principale',
      '15 agents spécialisés',
      'avant chaque fusion',
    ]);
    expect(wrapper.get('.ai-team__box--lead .ai-team__text').text()).toBe(team.lead.text);
    expect(wrapper.get('.ai-team__box--coordinator .ai-team__text').text()).toBe(
      team.coordinator.text,
    );
  });

  it('regroupe les rôles par famille, en listes', async () => {
    const wrapper = await mountSuspended(AiPartTeam, { props: { team } });

    const families = wrapper.findAll('.ai-team__family');
    expect(families.map((family) => family.get('.ai-team__family-name').text())).toEqual(
      team.agents.families.map((family) => family.name),
    );
    expect(families[1]!.findAll('li').map((role) => role.text())).toEqual([
      'base de données',
      'contrats d’API',
      'API',
      'interface',
      'exploitation',
    ]);
  });

  it('liste les contrôles avant fusion et la conclusion, partie mise en relief', async () => {
    const wrapper = await mountSuspended(AiPartTeam, { props: { team } });

    const checks = wrapper.get('.ai-team__box--checks');
    expect(checks.findAll('li').map((item) => item.text())).toEqual(team.checks.items);
    const conclusion = checks.get('.ai-team__conclusion');
    expect(conclusion.element.textContent).toBe(
      'Puis la fusion. La mise en production attend mon accord.',
    );
    expect(conclusion.get('strong').text()).toBe('mon accord');
  });

  it('a des flèches décoratives', async () => {
    const wrapper = await mountSuspended(AiPartTeam, { props: { team } });

    const arrows = wrapper.findAll('svg');
    expect(arrows).toHaveLength(3);
    expect(arrows.every((arrow) => arrow.attributes('aria-hidden') === 'true')).toBe(true);
  });

  it('finit par les principes, « titre » en gras puis le texte', async () => {
    const wrapper = await mountSuspended(AiPartTeam, { props: { team } });

    const principles = wrapper.findAll('.ai-entry-list > li');
    expect(principles).toHaveLength(4);
    expect(principles[0]!.get('strong').text()).toBe(team.principles[0]!.title);
    expect(principles[0]!.text()).toBe(`${team.principles[0]!.title} ${team.principles[0]!.text}`);
  });
});
