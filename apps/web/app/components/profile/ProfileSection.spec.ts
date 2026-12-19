import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type LinksView, type ProfileView } from '../../data/cv-view.js';
import ProfileSection from './ProfileSection.vue';

const profile: ProfileView = {
  title: 'Développeur full-stack',
  titleLines: ['Développeur', 'full-stack'],
  badge: 'senior',
  taglines: ['NestJS, Vue.js : données et analytics', 'Développement assisté par IA'],
  intro: 'Depuis 2017, je conçois des API et des flux de données fiables.',
  mission: 'Je souhaite servir des structures utiles.',
  cvPath: '/cv/CV-Nom-FR.pdf',
};

const links: LinksView = {
  linkedin: { url: 'https://www.linkedin.com/in/example', label: 'LinkedIn' },
  github: { url: 'https://github.com/example', label: 'GitHub' },
  linkedinRecommendations: null,
};

describe('ProfileSection', () => {
  it('affiche titre, accroches, mission, intro et réseaux dans cet ordre, sans autre bloc', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links } });

    const order = [
      '.profile-title',
      '.profile__taglines',
      '.profile__mission',
      '.profile__intro',
      '.social-links',
    ].map((selector) => wrapper.get(selector).element);
    const children = [...wrapper.get('.profile').element.children];
    expect(order.map((element) => children.indexOf(element))).toEqual([0, 1, 2, 3, 4]);
    expect(children).toHaveLength(5);
  });

  it('sans statut, aucun encadré « ce que je cherche / en ce moment » (V8-1 : il suit `status`)', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links } });

    expect(wrapper.find('.situation').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('en ce moment');
    expect(wrapper.text()).not.toContain('ce que je cherche');
  });

  it('avec statut, pastille en tête et encadré Statut à h2 masqué et h3 (V8-1, D72)', async () => {
    const status = {
      availability: 'immédiatement',
      formatShort: 'court',
      format: 'Temps partiel',
      location: 'Paris',
      currently: 'Bénévole',
    };
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links, status } });

    const children = [...wrapper.get('.profile').element.children];
    expect(children[0]).toBe(wrapper.get('.status-pill').element);
    const box = wrapper.get('.situation');
    expect(box.attributes('role')).toBe('group');
    expect(box.get('h2').text()).toBe('Statut');
    expect(box.findAll('h3').map((title) => title.text())).toEqual([
      'ce que je cherche',
      'en ce moment',
    ]);
    expect(box.text()).toContain(profile.mission);
    expect(wrapper.find('.profile__mission').exists()).toBe(false);
  });

  it('affiche les textes du profil', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links } });

    expect(wrapper.get('.profile-title').text()).toContain('Développeur');
    expect(wrapper.get('.profile-title').text()).toContain('full-stack');
    expect(wrapper.get('.profile-title .senior-badge').text()).toBe('senior');
    expect(wrapper.findAll('.profile__tagline').map((p) => p.text())).toEqual(profile.taglines);
    expect(wrapper.get('.profile__mission').text()).toBe(profile.mission);
    expect(wrapper.get('.profile__intro').text()).toBe(profile.intro);
  });

  it('ne pose aucun h2 (celui de la section est dans la coquille) et aucun h1 par défaut', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links } });

    expect(wrapper.find('h1').exists()).toBe(false);
    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.findAll('h3')).toHaveLength(0);
  });

  it('porte le h1 de la page quand titleTag vaut h1', async () => {
    const wrapper = await mountSuspended(ProfileSection, {
      props: { profile, links, titleTag: 'h1' },
    });

    const heading = wrapper.get('h1');
    expect(heading.classes()).toContain('profile-title');
    expect(heading.text()).toContain('full-stack');
  });

  it('masque GitHub quand le lien manque, sans toucher au reste', async () => {
    const wrapper = await mountSuspended(ProfileSection, {
      props: { profile, links: { ...links, github: null } },
    });

    const hrefs = wrapper.findAll('.social-links a').map((link) => link.attributes('href'));
    expect(hrefs).toEqual([links.linkedin!.url]);
    expect(wrapper.get('.profile__intro').text()).toBe(profile.intro);
  });

  it('ne fait aucune hypothèse de hauteur : aucun style de hauteur ni de défilement en ligne', async () => {
    const wrapper = await mountSuspended(ProfileSection, { props: { profile, links } });

    expect(wrapper.findAll('[style]')).toHaveLength(0);
    expect(wrapper.attributes('style')).toBeUndefined();
    expect(wrapper.attributes('tabindex')).toBeUndefined();
  });

  it('suit le contenu reçu en anglais', async () => {
    const wrapper = await mountSuspended(ProfileSection, {
      route: '/en',
      props: {
        profile: {
          ...profile,
          titleLines: ['Full-stack', 'developer'],
          taglines: ['NestJS, Vue.js: data and analytics'],
        },
        links,
      },
    });

    expect(wrapper.get('.profile-title').text()).toContain('Full-stack');
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Social links');
  });
});
