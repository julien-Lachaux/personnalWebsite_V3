import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type CvLabels, type ProjectView } from '../../data/cv-view.js';
import { cvEn } from '../../data/fixtures/cv.en.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { mapProjects } from '../../data/map-cv.js';
import ProjectsSection from './ProjectsSection.vue';

// Section Projets complète (SPEC v8 § V8-3, carte 155) : chapeau, deux groupes titrés avec leur
// effectif, chaque projet en carte. Le titre `h2` de la section vient de la coquille.

const labels: CvLabels = {
  present: 'aujourd’hui',
  breakOrganisation: 'Projet personnel',
  workMode: (value) => value,
  contractType: (value) => value,
};

function project(slug: string, status: ProjectView['status']): ProjectView {
  return {
    slug,
    title: `Projet ${slug}`,
    status,
    period: 'déc. 2026 – aujourd’hui',
    aiShare: null,
    description: 'Présentation.',
    short: null,
    how: null,
    note: null,
    points: [],
    stackLabels: [],
    repoUrl: null,
  };
}

describe('ProjectsSection', () => {
  it.each([
    [
      '/',
      cvFr,
      'Ce que je construis en dehors de mes missions. L’étiquette indique la part des agents IA dans chaque projet.',
      'en cours (3)',
      'terminés (3)',
    ],
    [
      '/en',
      cvEn,
      'What I build outside my jobs. The label shows the share of AI agents in each project.',
      'in progress (3)',
      'completed (3)',
    ],
  ] as const)(
    '%s : chapeau, puis les deux groupes avec leur effectif',
    async (route, cv, intro, inProgress, done) => {
      const wrapper = await mountSuspended(ProjectsSection, {
        route,
        props: { projects: mapProjects(cv.projects, route === '/' ? 'fr' : 'en', labels) },
      });

      expect(wrapper.get('.projects-section__intro').text()).toBe(intro);
      const titles = wrapper.findAll('.projects-section__group-title').map((title) => title.text());
      expect(titles).toEqual([inProgress, done]);
      // Chaque groupe est une région nommée par son titre.
      const groups = wrapper.findAll('section');
      expect(groups).toHaveLength(2);
      groups.forEach((group, index) => {
        expect(group.attributes('aria-labelledby')).toBe(
          wrapper.findAll('.projects-section__group-title')[index]!.attributes('id'),
        );
      });
      expect(wrapper.findAll('.project-card')).toHaveLength(6);
    },
  );

  it('omet un groupe sans projet', async () => {
    const wrapper = await mountSuspended(ProjectsSection, {
      route: '/',
      props: { projects: [project('a', 'in_progress')] },
    });

    const titles = wrapper.findAll('.projects-section__group-title').map((title) => title.text());
    expect(titles).toEqual(['en cours (1)']);
    expect(wrapper.findAll('.project-card')).toHaveLength(1);
  });

  it('sans projet : chapeau seul, aucun groupe', async () => {
    const wrapper = await mountSuspended(ProjectsSection, { route: '/', props: { projects: [] } });

    expect(wrapper.find('.projects-section__intro').exists()).toBe(true);
    expect(wrapper.findAll('section')).toHaveLength(0);
    expect(wrapper.find('.project-card').exists()).toBe(false);
  });
});
