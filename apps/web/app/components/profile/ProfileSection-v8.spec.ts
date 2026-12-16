import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type LinksView, type ProfileView, type StatusView } from '../../data/cv-view.js';
import ProfileSection from './ProfileSection.vue';

const profile: ProfileView = {
  title: 'Ingénieur en IA',
  titleLines: ['Ingénieur', 'en IA'],
  badge: 'senior',
  taglines: ['Accroche-A', '  ', 'Accroche-B'],
  intro: 'Intro-test',
  mission: 'Mission-test',
  cvPath: '/cv/cv-fr.pdf',
};
const status: StatusView = {
  availability: 'dispo-test',
  formatShort: 'court-test',
  format: 'Format-test',
  location: 'Lieu-test',
  currently: 'Activité-test',
};
const links: LinksView = {
  linkedin: { url: 'https://www.linkedin.com/in/example', label: 'LinkedIn' },
  github: { url: 'https://github.com/example', label: 'GitHub' },
  linkedinRecommendations: null,
};
const props = {
  profile,
  links,
  status,
  background: ['Parcours-A', 'Parcours-B'],
  stack: [{ label: 'Techno-A', deepening: false }],
};

describe('ProfileSection v8 (V8-1, V8-4)', () => {
  it('agrandi : pastille, titre, sous-titre, intro, encadré, parcours, stack, réseaux', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props });

    const expected = [
      '.status-pill',
      '.profile-title',
      '.profile__taglines',
      '.profile__intro',
      '.situation',
      '.profile__background:nth-of-type(3)',
      '.profile-stack',
      '.social-links',
    ];
    const children = [...wrapper.get('.profile').element.children];
    for (const selector of expected.filter((s) => !s.includes(':'))) {
      expect(children, selector).toContain(wrapper.get(selector).element);
    }
    expect(children.map((element) => element.classList[0])).toEqual([
      'status-pill',
      'profile-title',
      'profile__taglines',
      'profile__intro',
      'situation',
      'profile__background',
      'profile__background',
      'profile-stack',
      'social-links',
    ]);
    expect(wrapper.findAll('.profile__background').map((p) => p.text())).toEqual(props.background);
    expect(wrapper.find('.profile__more').exists()).toBe(false);
  });

  it('la mission est la phrase de l’encadré, sans paragraphe en double', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props });

    expect(wrapper.get('.situation__sentence').text()).toBe(profile.mission);
    expect(wrapper.find('.profile__mission').exists()).toBe(false);
  });

  it('en mosaïque : intro et encadré, puis un vrai bouton à la place du parcours et de la stack', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { ...props, expanded: false } });

    expect(wrapper.find('.situation').exists()).toBe(true);
    expect(wrapper.find('.profile__background').exists()).toBe(false);
    expect(wrapper.find('.profile-stack').exists()).toBe(false);
    const button = wrapper.get('button.profile__more');
    expect(button.attributes('type')).toBe('button');
    await button.trigger('click');
    expect(wrapper.emitted('open')).toHaveLength(1);
  });

  it.each([
    ['/', 'Lire mon parcours et ma stack'],
    ['/en', 'Read my background and stack'],
  ])('%s : libellé du bouton', async (route, label) => {
    const wrapper = await mountSuspended(ProfileSection, {
      route,
      props: { ...props, expanded: false },
    });

    expect(wrapper.get('.profile__more').text()).toBe(label);
  });

  it.each([
    ['/', ['Ingénieur', 'en IA'], 'Ingénieur', 'en IA'],
    ['/en', ['AI', 'Engineer'], 'Engineer', 'AI'],
  ])('%s : accent du titre selon la langue', async (route, titleLines, bold, accent) => {
    const wrapper = await mountSuspended(ProfileSection, {
      route,
      props: { ...props, profile: { ...profile, titleLines } },
    });

    expect(wrapper.get('.profile-title__bold').text()).toBe(bold);
    expect(wrapper.get('.profile-title__accent').text()).toBe(accent);
  });

  it('un point décoratif par élément de sous-titre, aucun pour un élément à blanc', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props });

    expect(wrapper.findAll('.profile__tagline').map((p) => p.text())).toEqual([
      'Accroche-A',
      'Accroche-B',
    ]);
    expect(wrapper.findAll('.profile__dot').map((dot) => dot.attributes('aria-hidden'))).toEqual([
      'true',
      'true',
    ]);
    expect(wrapper.text()).not.toContain('·  ');
  });

  it('sous-titre entièrement à blanc : aucun conteneur, aucun point', async () => {
    const wrapper = await mountSuspended(ProfileSection, {
      props: { ...props, profile: { ...profile, taglines: [' '] } },
    });

    expect(wrapper.find('.profile__taglines').exists()).toBe(false);
    expect(wrapper.find('.profile__dot').exists()).toBe(false);
  });

  it('disponibilité à blanc : pas de pastille, l’encadré reste', async () => {
    const wrapper = await mountSuspended(ProfileSection, {
      props: { ...props, status: { ...status, availability: ' ' } },
    });

    expect(wrapper.find('.status-pill').exists()).toBe(false);
    expect(wrapper.find('.situation').exists()).toBe(true);
  });

  it('sans statut : ni pastille ni encadré, la mission reste un paragraphe', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links } });

    expect(wrapper.find('.status-pill').exists()).toBe(false);
    expect(wrapper.find('.situation').exists()).toBe(false);
    expect(wrapper.get('.profile__mission').text()).toBe(profile.mission);
  });

  it('ne pose aucun h1 quand la coquille le porte', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props });

    expect(wrapper.find('h1').exists()).toBe(false);
  });
});
