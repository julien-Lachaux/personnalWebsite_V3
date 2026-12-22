import { aiOverviewPageEnExample, aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';
import { useRuntimeConfig } from '#imports';

import { type AiPageView } from '../../composables/ai/ai-view.js';
import AiOverviewPage from './AiOverviewPage.vue';

// Adresse de test : un placeholder, jamais une vraie adresse.
const PLACEHOLDER = 'contact@example.org';
const page: AiPageView = aiOverviewPageFrExample;

let original = '';

beforeEach(() => {
  original = useRuntimeConfig().public.contactEmail;
  useRuntimeConfig().public.contactEmail = PLACEHOLDER;
});

afterEach(() => {
  useRuntimeConfig().public.contactEmail = original;
});

describe('AiOverviewPage (page IA v8, SPEC V8-8)', () => {
  it('ouvre sur l’accroche : titre h2 lead + emphasis + tail, schéma décoratif, chapeau', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    const title = wrapper.get('.ai-page__title');
    expect(title.element.tagName).toBe('H2');
    expect(title.element.textContent).toBe('L’IA, dans le produit et au quotidien');
    expect(title.get('.ai-page__emphasis').text()).toBe('dans le produit');
    expect(wrapper.get('svg.ai-page__diagram').attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('.ai-page__file').attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('.ai-page__intro').text()).toBe(page.intro);
  });

  it('n’a pas de sommaire', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    expect(wrapper.find('nav').exists()).toBe(false);
    expect(wrapper.find('a[href^="#"]').exists()).toBe(false);
  });

  it('a six parties numérotées de 01 à 06, régions nommées par leur h3, dans l’ordre de la SPEC', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    const sections = wrapper.findAll('section.ai-part');
    expect(sections.map((section) => section.get('.ai-part__label').text())).toEqual([
      '01 · où j’en suis',
      '02 · ma méthode',
      '03 · deux boucles',
      '04 · mon équipe d’agents',
      '05 · exemples',
      '06 · dans le produit',
    ]);
    expect(sections.map((section) => section.get('h3').text())).toEqual([
      page.level.title,
      page.method.title,
      page.loops.title,
      page.team.title,
      page.examples.title,
      page.product.title,
    ]);
    for (const section of sections) {
      expect(section.attributes('aria-labelledby')).toBe(section.get('h3').attributes('id'));
    }
  });

  it('rend le contenu de chaque partie dans sa région', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    const sections = wrapper.findAll('section.ai-part');
    expect(sections[0]!.find('ol.ai-scale').exists()).toBe(true);
    expect(sections[1]!.find('ol.ai-steps').exists()).toBe(true);
    expect(sections[2]!.find('.ai-loops').exists()).toBe(true);
    expect(sections[3]!.find('[role="group"].ai-crew').exists()).toBe(true);
    expect(
      sections[4]!
        .get('.ai-cards')
        .findAll('strong')
        .map((item) => item.text()),
    ).toEqual(['Ce site', 'Jarvis', 'Spillway']);
    expect(
      sections[5]!
        .get('.ai-cards')
        .findAll('strong')
        .map((item) => item.text()),
    ).toEqual(page.product.items.map((item) => item.title));
  });

  it('n’a ni garde-fous, ni outils, ni exemple chiffré de la v7', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    expect(wrapper.find('.ai-guardrails').exists()).toBe(false);
    expect(wrapper.find('.ai-tools').exists()).toBe(false);
    expect(wrapper.find('.ai-example__figures').exists()).toBe(false);
    expect(wrapper.text()).not.toMatch(/garde-fous|30 nov/i);
  });

  it('hiérarchie de titres : un h2 (accroche), puis les six h3 des parties, ni h1 ni h4', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    expect(wrapper.find('h1').exists()).toBe(false);
    expect(wrapper.findAll('h2')).toHaveLength(1);
    expect(wrapper.findAll('h3')).toHaveLength(6);
    expect(wrapper.find('h4').exists()).toBe(false);
  });

  it('sans section Projets à ouvrir, aucun bouton « Voir tous les projets »', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    expect(wrapper.find('.ai-overview__projects').exists()).toBe(false);
    expect(wrapper.text()).not.toContain(page.examples.projectsLinkLabel);
  });

  it('avec une section Projets, le bouton sous les exemples l’ouvre (open-projects)', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, {
      props: { page, projectsAvailable: true },
    });

    const examples = wrapper.findAll('section.ai-part')[4]!;
    const button = examples.get('button.ai-overview__projects');
    expect(button.attributes('type')).toBe('button');
    expect(button.text()).toBe('Voir tous les projets');
    // La flèche est une icône SVG décorative, pas un texte d'un seul caractère : axe classe « → »
    // comme emoji (`nonBmp`) et ne mesure pas son contraste ; l'icône hérite de la couleur du
    // bouton (`currentColor`), dont le texte est mesuré.
    const icon = button.get('.base-button__icon');
    expect(icon.attributes('aria-hidden')).toBe('true');
    expect(icon.find('svg').exists()).toBe(true);
    expect(icon.text()).toBe('');
    expect(button.element.parentElement).toBe(examples.element);
    expect(wrapper.emitted('open-projects')).toBeUndefined();

    await button.trigger('click');

    expect(wrapper.emitted('open-projects')).toEqual([[]]);
  });

  it('finit par l’appel et le lien « Lancer l’entretien » vers l’adresse configurée', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    const closing = wrapper.get('.ai-page__closing');
    expect(closing.get('p').text()).toBe(page.closingQuestion);
    const contact = closing.get('a');
    expect(contact.text()).toBe('Lancer l’entretien');
    expect(contact.attributes('href')).toBe(
      `mailto:${PLACEHOLDER}?subject=${encodeURIComponent('Prise de contact depuis votre site')}`,
    );
    expect(contact.classes()).toEqual(
      expect.arrayContaining(['ai-page__contact', 'base-button--solid']),
    );
    expect(wrapper.get('.ai-overview').element.lastElementChild).toBe(closing.element);
  });

  it('ne rend pas de lien de contact vide quand l’adresse n’est pas valide', async () => {
    useRuntimeConfig().public.contactEmail = '';
    const wrapper = await mountSuspended(AiOverviewPage, { props: { page } });

    expect(wrapper.get('.ai-page__closing').find('a').exists()).toBe(false);
    expect(wrapper.get('.ai-page__question').text()).toBe(page.closingQuestion);
  });

  it('parle anglais sur la page anglaise : contenu servi et bouton de contact', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, {
      route: '/en',
      props: { page: aiOverviewPageEnExample, projectsAvailable: true },
    });

    expect(wrapper.get('h2').text()).toBe('AI, in the product and in my daily work');
    expect(wrapper.get('.ai-part__label').text()).toBe('01 · where I stand');
    expect(wrapper.get('.ai-overview__projects').text()).toBe('See all projects');
    const contact = wrapper.get('.ai-page__closing a');
    expect(contact.text()).toBe('Start the interview');
    expect(contact.attributes('href')).toContain(
      `subject=${encodeURIComponent('Getting in touch from your website')}`,
    );
  });

  it('donne des identifiants distincts à deux pages rendues ensemble', async () => {
    const wrapper = await mountSuspended({
      render: (): VNode => h('div', [h(AiOverviewPage, { page }), h(AiOverviewPage, { page })]),
    });

    const ids = wrapper.findAll('[id]').map((element) => element.attributes('id'));
    expect(ids).toHaveLength(24);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('n’a aucun attribut style en ligne (CSP stricte)', async () => {
    const wrapper = await mountSuspended(AiOverviewPage, {
      props: { page, projectsAvailable: true },
    });

    expect(wrapper.findAll('[style]')).toHaveLength(0);
  });
});
