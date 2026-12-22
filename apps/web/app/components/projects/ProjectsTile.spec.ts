import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type CvLabels, type ProjectView } from '../../data/cv-view.js';
import { cvEn } from '../../data/fixtures/cv.en.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { mapProjects } from '../../data/map-cv.js';
import ProjectsTile from './ProjectsTile.vue';

// Tuile Projets en mosaïque (SPEC v8 § V8-3, D74, carte 155) : les projets en cours en cartes, la
// ligne des projets terminés (calculée depuis les données, D86) et le bouton qui agrandit la tuile.

const labels: CvLabels = {
  present: 'aujourd’hui',
  breakOrganisation: 'Projet personnel',
  workMode: (value) => value,
  contractType: (value) => value,
};

function project(overrides: Partial<ProjectView> = {}): ProjectView {
  return {
    slug: 'projet',
    title: 'Projet',
    status: 'in_progress',
    period: 'déc. 2026 – aujourd’hui',
    aiShare: null,
    description: 'Présentation.',
    short: 'Accroche courte.',
    how: null,
    note: null,
    points: [],
    stackLabels: [],
    repoUrl: null,
    ...overrides,
  };
}

describe('ProjectsTile', () => {
  it.each([
    [
      '/',
      cvFr,
      'en cours',
      'Et 3 projets terminés : Site personnel V3, Site personnel V2 et Site personnel V1.',
      'Voir les 6 projets',
    ],
    [
      '/en',
      cvEn,
      'in progress',
      'And 3 completed projects: Personal website V3, Personal website V2 and Personal website V1.',
      'See all 6 projects',
    ],
  ] as const)(
    '%s : cartes des projets en cours, ligne des terminés, bouton du total',
    async (route, cv, status, completedLine, viewAll) => {
      const wrapper = await mountSuspended(ProjectsTile, {
        route,
        props: { projects: mapProjects(cv.projects, route === '/' ? 'fr' : 'en', labels) },
      });

      const cards = wrapper.findAll('.projects-tile__card');
      expect(cards).toHaveLength(3);
      cards.forEach((card) => {
        expect(card.get('.projects-tile__status').text()).toBe(status);
        expect(card.get('.projects-tile__name').text()).toBeTruthy();
        expect(card.get('.projects-tile__short').text()).toBeTruthy();
      });
      expect(wrapper.get('.projects-tile__completed').text()).toBe(completedLine);
      expect(wrapper.get('.projects-tile__button').text()).toBe(viewAll);
    },
  );

  it('le bouton émet open (la coquille agrandit la tuile)', async () => {
    const wrapper = await mountSuspended(ProjectsTile, {
      route: '/',
      props: { projects: [project()] },
    });

    await wrapper.get('.projects-tile__button').trigger('click');

    expect(wrapper.emitted('open')).toHaveLength(1);
  });

  it('projet sans ligne courte : la carte ne la rend pas', async () => {
    const wrapper = await mountSuspended(ProjectsTile, {
      route: '/',
      props: { projects: [project({ short: null })] },
    });

    expect(wrapper.find('.projects-tile__short').exists()).toBe(false);
  });

  it('aucun projet terminé : pas de ligne « Et N projets terminés », le bouton reste', async () => {
    const wrapper = await mountSuspended(ProjectsTile, {
      route: '/',
      props: { projects: [project({ title: 'Seul' })] },
    });

    expect(wrapper.find('.projects-tile__completed').exists()).toBe(false);
    expect(wrapper.get('.projects-tile__button').text()).toBe('Voir le projet');
  });

  it('un seul projet terminé : singulier, noms énumérés', async () => {
    const wrapper = await mountSuspended(ProjectsTile, {
      route: '/',
      props: {
        projects: [
          project({ title: 'En cours' }),
          project({ slug: 'fini', status: 'done', title: 'Fini' }),
        ],
      },
    });

    expect(wrapper.get('.projects-tile__completed').text()).toBe('Et 1 projet terminé : Fini.');
  });

  it('sans projet : ni carte, ni ligne, bouton « Voir le projet »', async () => {
    const wrapper = await mountSuspended(ProjectsTile, { route: '/', props: { projects: [] } });

    expect(wrapper.findAll('.projects-tile__card')).toHaveLength(0);
    expect(wrapper.find('.projects-tile__completed').exists()).toBe(false);
    expect(wrapper.get('.projects-tile__button').text()).toBe('Voir le projet');
  });
});
