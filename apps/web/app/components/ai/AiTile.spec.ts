import { aiOverviewTileFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type AiTileView } from '../../composables/ai/ai-view.js';
import AiTile from './AiTile.vue';

const tile: AiTileView = aiOverviewTileFrExample;

describe('AiTile', () => {
  it('affiche l’étiquette ligne par ligne, dans l’ordre', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile } });

    const tags = wrapper.get('.ai-tile__tags');
    expect(tags.findAll('br')).toHaveLength(tile.tags.length - 1);
    expect(tags.text()).toBe(tile.tags.join(''));
    const nodes = [...tags.element.childNodes]
      .filter(
        (node) =>
          node.nodeName === 'BR' || (node.nodeType === Node.TEXT_NODE && node.textContent !== ''),
      )
      .map((node) => (node.nodeName === 'BR' ? 'BR' : node.textContent));
    expect(nodes).toEqual([tile.tags[0], 'BR', tile.tags[1]]);
  });

  it('affiche l’accroche en h3, lead + emphasis + tail concaténés tels quels', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile } });

    const hook = wrapper.get('h3');
    expect(hook.element.textContent).toBe(
      'J’intègre l’IA dans les produits, et je code avec une équipe d’agents.',
    );
    expect(hook.get('.ai-tile__emphasis').text()).toBe(tile.hook.emphasis);
    expect(wrapper.find('h1').exists()).toBe(false);
    expect(wrapper.find('h2').exists()).toBe(false);
  });

  it('garde la fin de l’accroche quand elle n’est pas vide, sans espace ajoutée', async () => {
    const wrapper = await mountSuspended(AiTile, {
      props: { tile: { ...tile, hook: { lead: 'Avant ', emphasis: 'milieu', tail: ', après.' } } },
    });

    expect(wrapper.get('h3').element.textContent).toBe('Avant milieu, après.');
  });

  it('affiche la phrase d’appui', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile } });

    expect(wrapper.get('.ai-tile__text').text()).toBe(tile.text);
  });

  it('a un vrai bouton nommé par son libellé, flèche décorative', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile } });

    const button = wrapper.get('button');
    expect(button.attributes('type')).toBe('button');
    expect(button.text()).toBe('Explorer ma méthode IA →');
    const arrow = button.get('.ai-tile__arrow');
    expect(arrow.attributes('aria-hidden')).toBe('true');
    expect(arrow.text()).toBe('→');
  });

  it('demande l’ouverture de la page IA au clic du bouton', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile } });

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('explore')).toEqual([[]]);
  });

  it('montre le schéma décoratif dans la mosaïque', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile } });

    const diagram = wrapper.get('svg.ai-tile__diagram');
    expect(diagram.attributes('aria-hidden')).toBe('true');
  });

  it('garde le schéma dans la colonne latérale (décision de Julien du 11 déc. 2026)', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile, side: true } });

    const diagram = wrapper.get('svg.ai-tile__diagram');
    expect(diagram.attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('button').text()).toBe('Explorer ma méthode IA →');
  });

  it('affiche le contenu tel que reçu sur la page anglaise', async () => {
    const english: AiTileView = {
      tags: ['method · tools'],
      hook: { lead: 'I build AI into products, ', emphasis: 'and I code with agents.', tail: '' },
      text: 'My method and a concrete example.',
      button: 'Explore my AI method',
    };
    const wrapper = await mountSuspended(AiTile, { route: '/en', props: { tile: english } });

    expect(wrapper.get('.ai-tile__tags').text()).toBe('method · tools');
    expect(wrapper.find('.ai-tile__tags br').exists()).toBe(false);
    expect(wrapper.get('h3').element.textContent).toBe(
      'I build AI into products, and I code with agents.',
    );
    expect(wrapper.get('button').text()).toBe('Explore my AI method →');
  });
});
