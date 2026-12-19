import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import ProfileSituation from './ProfileSituation.vue';
import { type StatusView } from './profile-view.js';

const status: StatusView = {
  availability: 'dispo-test',
  formatShort: 'court-test',
  format: 'Format-test (précision-test) ou autre-test',
  location: 'Lieu-test',
  currently: 'Activité-test',
};
const sentence = 'Phrase-test';
const empty: StatusView = { ...status, format: ' ', location: '', currently: '  ' };

describe('ProfileSituation', () => {
  it.each([
    ['/', 'Statut', 'ce que je cherche', 'en ce moment'],
    ['/en', 'Status', 'what I’m looking for', 'right now'],
  ])('%s : groupe nommé par un h2 masqué, deux sous-groupes à h3', async (route, name, a, b) => {
    const wrapper = await mountSuspended(ProfileSituation, {
      route,
      props: { status, sentence },
    });

    const box = wrapper.get('.situation');
    expect(box.attributes('role')).toBe('group');
    const heading = box.get('h2');
    expect(heading.text()).toBe(name);
    expect(heading.classes()).toContain('visually-hidden');
    expect(box.attributes('aria-labelledby')).toBe(heading.attributes('id'));
    const titles = box.findAll('h3');
    expect(titles.map((title) => title.text())).toEqual([a, b]);
    expect(
      box.findAll('[role="group"]').map((group) => group.attributes('aria-labelledby')),
    ).toEqual(titles.map((title) => title.attributes('id')));
  });

  it('affiche format, précision en retrait, lieu, phrase et activité', async () => {
    const wrapper = await mountSuspended(ProfileSituation, { props: { status, sentence } });

    expect(wrapper.get('.situation__format').text()).toBe(status.format);
    expect(wrapper.findAll('.situation__muted').map((part) => part.text())).toEqual([
      '(précision-test)',
    ]);
    expect(wrapper.get('.situation__location').text()).toBe(status.location);
    expect(wrapper.get('.situation__sentence').text()).toBe(sentence);
    expect(wrapper.get('.situation__now').text()).toBe(status.currently);
  });

  it('ne rend rien quand tous les champs sont à blanc', async () => {
    const wrapper = await mountSuspended(ProfileSituation, {
      props: { status: empty, sentence: ' ' },
    });

    expect(wrapper.find('.situation').exists()).toBe(false);
  });

  it('phrase seule : ni format, ni lieu, ni groupe « en ce moment »', async () => {
    const wrapper = await mountSuspended(ProfileSituation, { props: { status: empty, sentence } });

    expect(wrapper.findAll('h3')).toHaveLength(1);
    expect(wrapper.find('.situation__format').exists()).toBe(false);
    expect(wrapper.find('.situation__location').exists()).toBe(false);
    expect(wrapper.find('.situation__now').exists()).toBe(false);
  });

  it('activité seule : pas de groupe « recherche »', async () => {
    const wrapper = await mountSuspended(ProfileSituation, {
      props: { status: { ...empty, currently: status.currently }, sentence: '' },
    });

    expect(wrapper.findAll('h3').map((title) => title.text())).toEqual(['en ce moment']);
    expect(wrapper.find('.situation__sentence').exists()).toBe(false);
  });
});
