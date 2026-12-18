import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';

import { type LinksView, type ProfileView, type StatusView } from '../../data/cv-view.js';
import ProfileSection from './ProfileSection.vue';

// Profil avant le montage (page générée, D49) : la largeur est inconnue, le HTML porte les deux formes
// (parcours et stack de l'onglet ; la mosaïque n'a pas de bouton à leur place, D85) et la CSS choisit au seuil de 1024 px
// (test/profile-premount.e2e.ts). Une fois la coquille montée, une seule forme est rendue.

const view = {
  profile: {
    title: 'Ingénieur en IA',
    titleLines: ['Ingénieur', 'en IA'],
    badge: 'senior',
    taglines: ['Accroche-A'],
    intro: 'Intro-test',
    mission: 'Mission-test',
    cvPath: '/cv/exemple.pdf',
  } satisfies ProfileView,
  status: {
    availability: 'dispo-test',
    formatShort: 'court-test',
    format: 'Format-test',
    location: 'Lieu-test',
    currently: 'Activité-test',
  } satisfies StatusView,
  links: {
    linkedin: { url: 'https://www.linkedin.com/in/example', label: 'LinkedIn' },
    github: { url: 'https://github.com/example', label: 'GitHub' },
    linkedinRecommendations: null,
  } satisfies LinksView,
  stack: [
    { label: 'Techno-A', deepening: false },
    { label: 'Techno-B', deepening: true },
  ],
};
const mounted: VueWrapper[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

async function mountProfile(expanded: boolean, premount?: boolean): Promise<VueWrapper> {
  const wrapper = await mountSuspended(ProfileSection, {
    props: {
      profile: view.profile,
      links: view.links,
      status: view.status,
      stack: view.stack,
      background: ['Premier paragraphe.'],
      expanded,
      ...(premount === undefined ? {} : { premount }),
    },
  });
  mounted.push(wrapper);
  return wrapper;
}

describe('ProfileSection avant le montage (D49)', () => {
  it('rend parcours et stack, marqués de la forme complète, sans bouton (D85)', async () => {
    const wrapper = await mountProfile(false, true);

    expect(wrapper.get('.profile__background').classes()).toContain('profile__premount-full');
    expect(wrapper.get('.profile-stack').classes()).toContain('profile__premount-full');
    expect(wrapper.findAll('.profile-stack__item')).toHaveLength(view.stack.length);
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('mosaïque montée : ni parcours, ni stack, ni bouton (D85)', async () => {
    const wrapper = await mountProfile(false);

    expect(wrapper.find('.profile-stack').exists()).toBe(false);
    expect(wrapper.find('.profile__background').exists()).toBe(false);
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it.each([false, true])(
    'forme complète demandée (avant le montage : %s) : ni bouton ni marque',
    async (premount) => {
      const wrapper = await mountProfile(true, premount);

      expect(wrapper.findAll('button')).toHaveLength(0);
      expect(wrapper.get('.profile__background').classes()).toEqual(['profile__background']);
      expect(wrapper.get('.profile-stack').classes()).not.toContain('profile__premount-full');
    },
  );
});
