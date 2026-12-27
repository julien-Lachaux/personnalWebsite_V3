import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type CvLabels, type ProjectView } from '../../data/cv-view.js';
import { cvEn } from '../../data/fixtures/cv.en.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { mapProjects } from '../../data/map-cv.js';
import ProjectsPreview from './ProjectsPreview.vue';

// Aperçu limité de la colonne latérale (D76, SPEC v8 § V8-5, carte 155) : la liste « Projets en
// cours », les cartes « en cours » (étiquette, nom, ligne courte) ; aucune interaction.

const FOCUSABLE = 'a, button, input, select, textarea, [tabindex]';

const labels: CvLabels = {
  present: 'aujourd’hui',
  breakOrganisation: 'Projet personnel',
  workMode: (value) => value,
  contractType: (value) => value,
};

describe('ProjectsPreview', () => {
  it.each([
    ['/', cvFr, 'Projets en cours', 'en cours', 'Rustrello'],
    ['/en', cvEn, 'Projects in progress', 'in progress', 'Rustrello'],
  ] as const)(
    '%s : les projets en cours, liste nommée',
    async (route, cv, heading, status, first) => {
      const wrapper = await mountSuspended(ProjectsPreview, {
        route,
        props: { projects: mapProjects(cv.projects, route === '/' ? 'fr' : 'en', labels) },
      });

      const list = wrapper.get('ul');
      expect(list.attributes('aria-label')).toBe(heading);
      const cards = list.findAll('li');
      expect(cards).toHaveLength(3);
      expect(cards[0]!.get('.projects-preview__status').text()).toBe(status);
      expect(cards[0]!.get('.projects-preview__name').text()).toBe(first);
      expect(cards[0]!.get('.projects-preview__short').text()).toBeTruthy();
    },
  );

  it('ne contient aucun élément focalisable (la tuile s’agrandit par sa barre de titre)', async () => {
    const wrapper = await mountSuspended(ProjectsPreview, {
      route: '/',
      props: { projects: mapProjects(cvFr.projects, 'fr', labels) },
    });

    expect(wrapper.findAll(FOCUSABLE)).toHaveLength(0);
  });

  it('projet sans ligne courte : la carte ne la rend pas ; les terminés sont exclus', async () => {
    const projects: ProjectView[] = [
      {
        slug: 'sans-court',
        title: 'Sans court',
        status: 'in_progress',
        period: 'déc. 2026 – aujourd’hui',
        aiShare: null,
        description: 'Présentation.',
        short: null,
        how: null,
        note: null,
        points: [],
        stackLabels: [],
        repoUrl: null,
      },
      {
        slug: 'terminé',
        title: 'Terminé',
        status: 'done',
        period: 'janv. 2017',
        aiShare: null,
        description: 'Présentation.',
        short: 'Ancienne.',
        how: null,
        note: null,
        points: [],
        stackLabels: [],
        repoUrl: null,
      },
    ];
    const wrapper = await mountSuspended(ProjectsPreview, { route: '/', props: { projects } });

    const cards = wrapper.findAll('.projects-preview__card');
    expect(cards).toHaveLength(1);
    expect(cards[0]!.get('.projects-preview__name').text()).toBe('Sans court');
    expect(cards[0]!.find('.projects-preview__short').exists()).toBe(false);
  });

  it('sans projet en cours : liste vide', async () => {
    const wrapper = await mountSuspended(ProjectsPreview, { route: '/', props: { projects: [] } });

    expect(wrapper.findAll('li')).toHaveLength(0);
  });
});
