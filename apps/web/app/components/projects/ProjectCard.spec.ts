import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type CvLabels, type ProjectView } from '../../data/cv-view.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { mapProjects } from '../../data/map-cv.js';
import ProjectCard from './ProjectCard.vue';

// Carte d'un projet (SPEC v8 § V8-3, carte 155) : nom et période, présentation, détail dépliable
// quand il y a des points (`aria-expanded` / `aria-controls`, nom qui change avec l'état), part de
// l'IA, pastilles de technologie non cliquables, lien du dépôt annoncé, note.

const labels: CvLabels = {
  present: 'aujourd’hui',
  breakOrganisation: 'Projet personnel',
  workMode: (value) => value,
  contractType: (value) => value,
};

const views = mapProjects(cvFr.projects, 'fr', labels);

/** Vue de départ pour les cas limites ; chaque test ne change que ce qui l'intéresse. */
function project(overrides: Partial<ProjectView> = {}): ProjectView {
  return {
    slug: 'projet',
    title: 'Projet',
    status: 'in_progress',
    period: 'déc. 2026 – aujourd’hui',
    aiShare: 'agents',
    description: 'Présentation du projet.',
    short: null,
    how: 'Développé avec des agents IA.',
    note: null,
    points: [],
    stackLabels: ['Rust', 'Bats'],
    repoUrl: null,
    ...overrides,
  };
}

async function mount(overrides: Partial<ProjectView> = {}) {
  return mountSuspended(ProjectCard, { route: '/', props: { project: project(overrides) } });
}

describe('ProjectCard', () => {
  it('affiche le nom, la période et la présentation', async () => {
    const wrapper = await mount();

    expect(wrapper.get('article').attributes('aria-labelledby')).toBe(
      wrapper.get('h4').attributes('id'),
    );
    expect(wrapper.get('h4').text()).toBe('Projet');
    expect(wrapper.get('.project-card__period').text()).toBe('déc. 2026 – aujourd’hui');
    expect(wrapper.get('.project-card__description').text()).toBe('Présentation du projet.');
  });

  it('sans points : pas de bouton dépliable, le contenu suit la présentation', async () => {
    const wrapper = await mount();

    expect(wrapper.find('.accordion__toggle').exists()).toBe(false);
    expect(wrapper.find('.project-card__points').exists()).toBe(false);
    expect(wrapper.find('.project-card__plain').exists()).toBe(true);
  });

  it('avec des points : accordéon replié, nom « Voir le détail de … »', async () => {
    const wrapper = await mount({
      points: ['Aujourd’hui : une chose', 'En construction : une autre'],
    });

    const toggle = wrapper.get('.accordion__toggle');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(toggle.attributes('aria-label')).toBe('Voir le détail de Projet');
    expect(toggle.attributes('aria-controls')).toBe(
      wrapper.get('.accordion__panel').attributes('id'),
    );
    expect(wrapper.get('.accordion__panel').attributes('inert')).toBeDefined();
  });

  it('avec des points : déplié, le nom passe à « Masquer le détail de … » et la liste apparaît', async () => {
    const wrapper = await mount({ points: ['Un point', 'Un autre point'] });

    await wrapper.get('.accordion__toggle').trigger('click');

    const toggle = wrapper.get('.accordion__toggle');
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(toggle.attributes('aria-label')).toBe('Masquer le détail de Projet');
    const points = wrapper.get('.project-card__points');
    expect(points.findAll('li')).toHaveLength(2);
    expect(points.findAll('li')[0]!.text()).toContain('Un point');
    expect(points.get('.project-card__dash').attributes('aria-hidden')).toBe('true');
  });

  it.each([
    ['agents', 'agents IA', 'project-card__share-label--agents'],
    ['hand', 'écrit à la main', 'project-card__share-label--hand'],
  ] as const)('part de l’IA %s : étiquette « %s » puis la phrase', async (aiShare, label, css) => {
    const wrapper = await mount({ aiShare });

    expect(wrapper.get('.project-card__share-label').text()).toBe(label);
    expect(wrapper.get('.project-card__share-label').classes()).toContain(css);
    expect(wrapper.get('.project-card__share').text()).toContain('Développé avec des agents IA.');
  });

  it('part de l’IA nulle (sites V1 et V2) : ni étiquette ni phrase', async () => {
    const wrapper = await mount({ aiShare: null, how: null });

    expect(wrapper.find('.project-card__share').exists()).toBe(false);
  });

  it('phrase de la part de l’IA sans étiquette (contrat : les deux champs sont indépendants)', async () => {
    const wrapper = await mount({ aiShare: null, how: 'Développé avec des agents IA.' });

    expect(wrapper.find('.project-card__share-label').exists()).toBe(false);
    expect(wrapper.get('.project-card__share').text()).toContain('Développé avec des agents IA.');
  });

  it('technologie : liste nommée, pastilles non cliquables (ni bouton, ni lien, ni focus)', async () => {
    const wrapper = await mount();

    const list = wrapper.get('.project-card__techs');
    expect(list.attributes('aria-label')).toBe('Technologies');
    expect(list.findAll('li').map((item) => item.text())).toEqual(['Rust', 'Bats']);
    expect(list.find('button, a, [tabindex], [role="button"]').exists()).toBe(false);
  });

  it('dépôt public : lien « Code public sur GitHub », externe et annoncé', async () => {
    const wrapper = await mount({ repoUrl: 'https://github.com/example/projet' });

    const link = wrapper.get('a.project-card__repo');
    expect(link.attributes('href')).toBe('https://github.com/example/projet');
    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toBe('noopener noreferrer');
    expect(link.text()).toContain('Code public sur GitHub');
    expect(link.text()).toContain("(s'ouvre dans un nouvel onglet)");
  });

  it('sans dépôt ni note : ni lien ni note', async () => {
    const wrapper = await mount();

    expect(wrapper.find('a').exists()).toBe(false);
    expect(wrapper.find('.project-card__note').exists()).toBe(false);
  });

  it('note : affichée en fin de carte', async () => {
    const wrapper = await mount({ note: 'Le code sera rendu public ultérieurement.' });

    expect(wrapper.get('.project-card__note').text()).toBe(
      'Le code sera rendu public ultérieurement.',
    );
  });

  it('note et points : la note suit le dépliable (pied de l’accordéon)', async () => {
    const wrapper = await mount({ points: ['Un point'], note: 'Une note.' });

    expect(wrapper.find('.accordion__toggle').exists()).toBe(true);
    expect(wrapper.get('.project-card__note').text()).toBe('Une note.');
  });

  it('les données des fixtures : Spillway (points, lien) et Rustrello (note, part « hand »)', async () => {
    const spillway = views.find((view) => view.slug === 'spillway')!;
    const wrapper = await mountSuspended(ProjectCard, {
      route: '/',
      props: { project: spillway },
    });

    expect(wrapper.get('h4').text()).toBe('Spillway');
    expect(wrapper.get('.accordion__toggle').attributes('aria-label')).toBe(
      'Voir le détail de Spillway',
    );
    expect(wrapper.get('.project-card__points').findAll('li')).toHaveLength(5);
    expect(wrapper.get('a.project-card__repo').text()).toContain('Code public sur GitHub');

    const rustrello = views.find((view) => view.slug === 'rustrello')!;
    const hand = await mountSuspended(ProjectCard, { route: '/', props: { project: rustrello } });
    expect(hand.get('.project-card__share-label').text()).toBe('écrit à la main');
    expect(hand.find('.accordion__toggle').exists()).toBe(false);
    expect(hand.get('.project-card__note').text()).toBe(
      'Le code sera rendu public ultérieurement.',
    );
  });
});
