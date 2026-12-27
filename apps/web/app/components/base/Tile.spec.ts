import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import Tile from './Tile.vue';

// D93 : plus de `collapseLabel` — la tuile ouverte n'a plus de bouton (il n'y a plus rien à réduire).
const baseProps = {
  title: 'profil.cv',
  label: 'Profil',
  expandLabel: 'Agrandir Profil',
};

describe('Tile', () => {
  it('rend une région nommée, une barre de titre `>_ fichier` et un corps en slot', async () => {
    const wrapper = await mountSuspended(Tile, {
      props: baseProps,
      slots: { default: () => h('p', { class: 'content' }, 'Développeur full-stack') },
    });

    const section = wrapper.get('section');
    expect(section.attributes('aria-label')).toBe('Profil');
    expect(wrapper.get('.tile__prompt').text()).toBe('>_');
    expect(wrapper.get('.tile__prompt').attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('.tile__title').text()).toBe('profil.cv');
    expect(wrapper.get('.tile__body').get('.content').text()).toBe('Développeur full-stack');
  });

  it('actif par défaut : ni inert ni aria-hidden', async () => {
    const wrapper = await mountSuspended(Tile, { props: baseProps });

    const section = wrapper.get('section');
    expect(section.attributes('inert')).toBeUndefined();
    expect(section.attributes('aria-hidden')).toBeUndefined();
  });

  it('sortie de la zone (pushedOut) : inert et aria-hidden, rien n’est atteignable', async () => {
    const wrapper = await mountSuspended(Tile, {
      props: { ...baseProps, pushedOut: true },
      slots: { default: () => h('a', { href: '#x' }, 'Lien') },
    });

    const section = wrapper.get('section');
    expect(section.attributes('inert')).toBeDefined();
    expect(section.attributes('aria-hidden')).toBe('true');
  });

  it('corps ni inerte ni masqué', async () => {
    const wrapper = await mountSuspended(Tile, { props: baseProps });

    expect(wrapper.get('.tile__body').attributes('inert')).toBeUndefined();
    expect(wrapper.get('.tile__body').attributes('aria-hidden')).toBeUndefined();
  });

  it('bouton agrandir : vrai <button> nommé « Agrandir … », icône masquée, 44 × 44 px par la classe', async () => {
    const wrapper = await mountSuspended(Tile, { props: baseProps });

    const toggle = wrapper.get('button.tile__toggle');
    expect(toggle.attributes('type')).toBe('button');
    expect(toggle.attributes('aria-label')).toBe('Agrandir Profil');
    expect(toggle.get('svg').attributes('aria-hidden')).toBe('true');
    expect(toggle.findAll('svg')).toHaveLength(1);
  });

  it('agrandie : plus de bouton (D93 : il n’y a plus rien à réduire)', async () => {
    const expanded = await mountSuspended(Tile, { props: { ...baseProps, expanded: true } });

    expect(expanded.find('button').exists()).toBe(false);
    expect(expanded.findAll('svg')).toHaveLength(0);
  });

  it.each([
    ['fr', 'Agrandir Expérience'],
    ['en', 'Expand Experience'],
  ])('nom du bouton en %s : celui qui est fourni', async (_language, expand) => {
    const closed = await mountSuspended(Tile, {
      props: { ...baseProps, expandLabel: expand },
    });

    expect(closed.get('button').attributes('aria-label')).toBe(expand);
  });

  it('le clic sur le bouton émet expand (la tuile ne garde aucun état)', async () => {
    const wrapper = await mountSuspended(Tile, { props: baseProps });

    await wrapper.get('button').trigger('click');
    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('expand')).toHaveLength(2);
    expect(wrapper.emitted('toggle')).toBeUndefined();
    expect(wrapper.get('button').attributes('aria-label')).toBe('Agrandir Profil');
  });

  it('corps qui défile : groupe nommé par le titre, atteignable au clavier (tabindex 0)', async () => {
    const wrapper = await mountSuspended(Tile, { props: baseProps });

    const body = wrapper.get('.tile__body');
    expect(body.attributes('tabindex')).toBe('0');
    expect(body.attributes('role')).toBe('group');
    expect(body.attributes('aria-labelledby')).toBe(wrapper.get('.tile__title').attributes('id'));
    expect(body.classes()).toContain('tile__body--scroll');
  });

  it('corps qui ne défile pas : ni tabindex ni classe de défilement', async () => {
    const wrapper = await mountSuspended(Tile, { props: { ...baseProps, scrollable: false } });

    const body = wrapper.get('.tile__body');
    expect(body.attributes('tabindex')).toBeUndefined();
    expect(body.classes()).not.toContain('tile__body--scroll');
  });

  it('transmet style et classe du placement à la racine', async () => {
    const wrapper = await mountSuspended(Tile, {
      props: baseProps,
      attrs: { class: 'placed', style: 'left: 12px; width: 420px' },
    });

    const section = wrapper.get('section');
    expect(section.classes()).toContain('placed');
    expect(section.attributes('style')).toContain('width: 420px');
  });
});
