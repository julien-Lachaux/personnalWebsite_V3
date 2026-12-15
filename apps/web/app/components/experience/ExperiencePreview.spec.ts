import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { cvEn } from '../../data/fixtures/cv.en.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { experiencePreview, positionYears, type ExperiencePreview } from '../../domain/previews.js';
import ExperiencePreviewComponent from './ExperiencePreview.vue';

// Aperçu XP de la colonne latérale (lot 136, D76) : trois postes récents et « N expériences depuis
// AAAA », tirés des fixtures par `experiencePreview` (rien de recopié) ; aucun élément focalisable.

const FOCUSABLE = 'a, button, input, select, textarea, [tabindex]';

describe('ExperiencePreview', () => {
  it.each([
    ['/', cvFr, 'aujourd’hui', 'Postes récents', 'expériences depuis'],
    ['/en', cvEn, 'present', 'Recent positions', 'experiences since'],
  ] as const)(
    '%s : postes récents des données, puis le résumé',
    async (route, cv, present, heading, words) => {
      const preview = experiencePreview(cv.experiences);
      const wrapper = await mountSuspended(ExperiencePreviewComponent, {
        route,
        props: { preview },
      });

      const list = wrapper.get('ul');
      expect(list.attributes('aria-label')).toBe(heading);
      const cards = list.findAll('li');
      expect(cards).toHaveLength(preview.recent.length);
      expect(preview.recent.length).toBeGreaterThan(0);
      cards.forEach((card, index) => {
        const position = preview.recent[index]!;
        expect(card.get('.experience-preview__years').text()).toBe(
          positionYears(position, present),
        );
        expect(card.get('.experience-preview__title').text()).toBe(position.title);
        expect(card.get('.experience-preview__organisation').text()).toBe(
          `@ ${position.organisation!}`,
        );
      });
      expect(wrapper.get('.experience-preview__summary').text()).toBe(
        `${preview.count} ${words} ${preview.since!}`,
      );
    },
  );

  it('n’a aucun élément focalisable (la tuile s’agrandit par sa barre de titre)', async () => {
    const preview = experiencePreview(cvFr.experiences);
    const wrapper = await mountSuspended(ExperiencePreviewComponent, { props: { preview } });

    expect(wrapper.findAll(FOCUSABLE)).toHaveLength(0);
  });

  it('poste sans employeur : pas de ligne « @ » ; une seule expérience : singulier', async () => {
    const preview: ExperiencePreview = {
      recent: [{ title: 'Intitulé', organisation: null, startYear: 2020, endYear: null }],
      count: 1,
      since: 2020,
    };
    const wrapper = await mountSuspended(ExperiencePreviewComponent, { props: { preview } });

    expect(wrapper.find('.experience-preview__organisation').exists()).toBe(false);
    expect(wrapper.get('.experience-preview__summary').text()).toBe('1 expérience depuis 2020');
  });

  it('sans expérience : ni carte ni résumé', async () => {
    const wrapper = await mountSuspended(ExperiencePreviewComponent, {
      props: { preview: experiencePreview([]) },
    });

    expect(wrapper.findAll('li')).toHaveLength(0);
    expect(wrapper.find('.experience-preview__summary').exists()).toBe(false);
  });
});
