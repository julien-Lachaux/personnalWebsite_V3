import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';

import StatusSection from './StatusSection.vue';
import { type StatusView } from './status-view.js';

// Textes des planches v7 (C-desktop-statut, C-mobile-390-statut-clair).
const status: StatusView = {
  availability: 'immédiatement',
  formatShort: 'Temps partiel ou freelance court',
  format: 'Temps partiel (3 jours par semaine) ou missions freelance courtes',
  location: 'Paris, Île-de-France · hybride ou à distance',
  currently:
    'Bénévole 2 jours par semaine : je développe un outil d’aide au parcours de soins en milieu psychiatrique.',
};

const english: StatusView = {
  availability: 'immediately',
  formatShort: 'Part-time or short freelance',
  format: 'Part-time (3 days a week) or short freelance missions',
  location: 'Paris, Île-de-France · hybrid or remote',
  currently: 'Volunteer 2 days a week: building a care-pathway tool for psychiatric patients.',
};

describe('StatusSection, tuile courte (§ 5.1, § 13.2)', () => {
  it('montre la pastille et une seule ligne « format court · lieu », rien d’autre', async () => {
    const wrapper = await mountSuspended(StatusSection, { props: { status, variant: 'short' } });

    expect(wrapper.classes()).toEqual(['status-section', 'status-section--short']);
    expect(wrapper.get('.status-pill__text').text()).toBe('disponible · immédiatement');
    const lines = wrapper.findAll('.status-section__line');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.text()).toBe(
      'Temps partiel ou freelance court · Paris, Île-de-France · hybride ou à distance',
    );
    expect(wrapper.get('strong').text()).toBe('Temps partiel ou freelance court');
    expect(wrapper.get('.status-section__place').text()).toBe(
      '· Paris, Île-de-France · hybride ou à distance',
    );
    expect(wrapper.findAll('p')).toHaveLength(2);
    expect(wrapper.find('[role="group"], dl, h3').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('3 jours');
    expect(wrapper.text()).not.toContain('Bénévole');
  });

  it('sépare le format court du lieu par une espace avant le « · »', async () => {
    const wrapper = await mountSuspended(StatusSection, { props: { status, variant: 'short' } });

    expect(wrapper.get('.status-section__place').element.textContent).toBe(
      ' · Paris, Île-de-France · hybride ou à distance',
    );
  });

  it('sans format court, montre le lieu seul, sans séparateur en tête', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, formatShort: '  ' }, variant: 'short' },
    });

    expect(wrapper.find('strong').exists()).toBe(false);
    expect(wrapper.get('.status-section__place').element.textContent).toBe(
      'Paris, Île-de-France · hybride ou à distance',
    );
  });

  it('sans lieu, montre le format court seul', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, location: '' }, variant: 'short' },
    });

    expect(wrapper.get('.status-section__line').text()).toBe('Temps partiel ou freelance court');
    expect(wrapper.find('.status-section__place').exists()).toBe(false);
  });

  it('sans format court ni lieu, n’affiche pas de ligne vide', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, formatShort: '', location: ' ' }, variant: 'short' },
    });

    expect(wrapper.find('.status-section__line').exists()).toBe(false);
    expect(wrapper.find('.status-pill').exists()).toBe(true);
  });

  it('sans disponibilité, ne montre pas de pastille vide', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, availability: ' ' }, variant: 'short' },
    });

    expect(wrapper.find('.status-pill').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('disponible');
    expect(wrapper.find('.status-section__line').exists()).toBe(true);
  });

  it('affiche la ligne servie en anglais sur la page anglaise', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: english, variant: 'short' },
      route: '/en',
    });

    expect(wrapper.get('.status-pill__text').text()).toBe('available · immediately');
    expect(wrapper.get('.status-section__line').text()).toBe(
      'Part-time or short freelance · Paris, Île-de-France · hybrid or remote',
    );
  });
});

describe('StatusSection, bloc agrandi et onglet (§ 5.2)', () => {
  it('est la vue complète par défaut', async () => {
    const wrapper = await mountSuspended(StatusSection, { props: { status } });

    expect(wrapper.classes()).toEqual(['status-section', 'status-section--full']);
    expect(wrapper.find('.status-section__line').exists()).toBe(false);
  });

  it('montre, dans l’ordre, la pastille, « ce que je recherche » puis « en ce moment »', async () => {
    const wrapper = await mountSuspended(StatusSection, { props: { status, variant: 'full' } });

    const children = wrapper
      .findAll('.status-section > *')
      .map((element) => element.classes().join(' '));
    expect(children).toEqual([
      'status-pill',
      'status-section__group',
      'status-section__group status-section__group--now',
    ]);
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual([
      'ce que je recherche',
      'en ce moment',
    ]);
  });

  it('nomme chaque groupe par son titre h3', async () => {
    const wrapper = await mountSuspended(StatusSection, { props: { status } });

    const groups = wrapper.findAll('[role="group"]');
    expect(groups).toHaveLength(2);
    for (const group of groups) {
      const heading = group.get('h3');
      expect(heading.attributes('id')).toBeTruthy();
      expect(group.attributes('aria-labelledby')).toBe(heading.attributes('id'));
    }
    expect(groups[0]?.attributes('aria-labelledby')).not.toBe(
      groups[1]?.attributes('aria-labelledby'),
    );
  });

  it('donne des identifiants distincts à deux sections d’une même page', async () => {
    const Page = {
      render: (): VNode => h('div', [h(StatusSection, { status }), h(StatusSection, { status })]),
    };
    const wrapper = await mountSuspended(Page);

    const ids = wrapper.findAll('h3').map((heading) => heading.attributes('id'));
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it('liste format et lieu en définitions, format servi entier', async () => {
    const wrapper = await mountSuspended(StatusSection, { props: { status } });

    expect(wrapper.findAll('dt').map((term) => term.text())).toEqual(['format', 'lieu']);
    expect(wrapper.get('.status-section__format').text()).toBe(
      'Temps partiel (3 jours par semaine) ou missions freelance courtes',
    );
    expect(wrapper.get('.status-section__format').element.children).toHaveLength(0);
    expect(wrapper.get('.status-section__location').text()).toBe(
      'Paris, Île-de-France · hybride ou à distance',
    );
    expect(wrapper.get('.status-section__now').text()).toBe(status.currently);
    expect(wrapper.text()).not.toContain('freelance court ');
  });

  it('traduit les libellés sur la page anglaise', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: english },
      route: '/en',
    });

    expect(wrapper.get('.status-pill__text').text()).toBe('available · immediately');
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual([
      'what I’m looking for',
      'right now',
    ]);
    expect(wrapper.findAll('dt').map((term) => term.text())).toEqual(['format', 'location']);
  });

  it('sans activité en cours, n’affiche pas le groupe « en ce moment »', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, currently: '   ' } },
    });

    expect(wrapper.findAll('[role="group"]')).toHaveLength(1);
    expect(wrapper.find('.status-section__group--now').exists()).toBe(false);
  });

  it('sans format, garde le lieu seul ; sans lieu, le format seul', async () => {
    const withoutFormat = await mountSuspended(StatusSection, {
      props: { status: { ...status, format: '' } },
    });
    const withoutLocation = await mountSuspended(StatusSection, {
      props: { status: { ...status, location: '' } },
    });

    expect(withoutFormat.findAll('dt').map((term) => term.text())).toEqual(['lieu']);
    expect(withoutLocation.findAll('dt').map((term) => term.text())).toEqual(['format']);
  });

  it('sans format ni lieu, n’affiche pas le groupe « ce que je recherche »', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, format: ' ', location: '' } },
    });

    expect(wrapper.find('dl').exists()).toBe(false);
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual(['en ce moment']);
  });

  it('sans disponibilité, ne montre pas de pastille vide', async () => {
    const wrapper = await mountSuspended(StatusSection, {
      props: { status: { ...status, availability: '' } },
    });

    expect(wrapper.find('.status-pill').exists()).toBe(false);
    expect(wrapper.findAll('[role="group"]')).toHaveLength(2);
  });

  it('n’a aucun contrôle ni titre de niveau 1 ou 2 (posés par la coquille)', async () => {
    for (const variant of ['short', 'full'] as const) {
      const wrapper = await mountSuspended(StatusSection, { props: { status, variant } });

      expect(wrapper.findAll('button, a, input, [tabindex], h1, h2')).toHaveLength(0);
    }
  });
});
