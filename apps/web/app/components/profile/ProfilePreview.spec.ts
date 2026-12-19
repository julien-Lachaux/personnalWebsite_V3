import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type ProfileView } from '../../data/cv-view.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { mapProfile, mapStatus } from '../../data/map-cv.js';
import ProfilePreview from './ProfilePreview.vue';

// Aperçu du Profil de la colonne latérale (lot 136, D76) : pastille, titre (premier mot en gras, le
// reste en accent, pastille « senior »), accroches sur une ligne ; contenu tiré des fixtures.

const profile = mapProfile(cvFr.profile);
const { availability } = mapStatus(cvFr.profile);

describe('ProfilePreview', () => {
  it('pastille, titre et accroches des données, dans cet ordre, sans élément focalisable', async () => {
    const wrapper = await mountSuspended(ProfilePreview, { props: { profile, availability } });

    const children = [...wrapper.get('.profile-preview').element.children];
    expect(children.map((element) => element.classList[0])).toEqual([
      'status-pill',
      'profile-preview__title',
      'profile-preview__subtitle',
    ]);
    expect(wrapper.get('.status-pill__text').text()).toContain(availability);
    expect(wrapper.get('.profile-preview__first').text()).toBe(profile.titleLines[0]);
    expect(wrapper.get('.profile-preview__accent').text()).toBe(profile.titleLines[1]);
    expect(wrapper.get('.senior-badge').text()).toBe(profile.badge);
    expect(wrapper.get('.profile-preview__subtitle').text()).toBe(profile.taglines.join(' · '));
    expect(wrapper.findAll('a, button, [tabindex]')).toHaveLength(0);
  });

  it('titre d’une ligne, sans pastille « senior » ni accroche : rien de vide', async () => {
    const bare: ProfileView = {
      ...profile,
      titleLines: ['Développeur'],
      badge: '',
      taglines: [],
    };
    const wrapper = await mountSuspended(ProfilePreview, {
      props: { profile: bare, availability },
    });

    expect(wrapper.get('.profile-preview__title').text()).toBe('Développeur');
    expect(wrapper.find('.profile-preview__accent').exists()).toBe(false);
    expect(wrapper.find('.senior-badge').exists()).toBe(false);
    expect(wrapper.find('.profile-preview__subtitle').exists()).toBe(false);
  });
});
