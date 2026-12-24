import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type LinksView, type ProfileView } from '../../data/cv-view.js';
import ProfileSection from './ProfileSection.vue';

const profile: ProfileView = {
  title: 'Ingénieur en IA',
  titleLines: ['Ingénieur', 'en IA'],
  badge: 'senior',
  taglines: ['Accroche'],
  intro: 'Un.\r\n\r\n\r\nDeux.\nTrois <b>brut</b>.',
  mission: 'Mission',
  cvPath: '/cv/cv-fr.pdf',
};
const links: LinksView = { linkedin: null, github: null, linkedinRecommendations: null };

describe('ProfileSection, paragraphes de l’intro (D88)', () => {
  it.each([
    ['tuile', { expanded: false }],
    ['agrandi et onglet', { expanded: true }],
    ['avant montage', { expanded: false, premount: true }],
  ])('%s : un <p> par paragraphe, retour simple gardé, texte non interprété', async (_, props) => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links, ...props } });

    const paragraphs = wrapper.findAll('.profile__intro > p');
    expect(paragraphs.map((p) => p.element.textContent?.trim())).toEqual([
      'Un.',
      'Deux.\nTrois <b>brut</b>.',
    ]);
    expect(wrapper.find('.profile__intro br').exists()).toBe(false);
    expect(wrapper.find('.profile__intro b').exists()).toBe(false);
  });

  it('ne pose aucun bloc pour une intro à blanc', async () => {
    const wrapper = await mountSuspended(ProfileSection, {
      props: { profile: { ...profile, intro: ' \n ' }, links },
    });

    expect(wrapper.find('.profile__intro').exists()).toBe(false);
  });
});
