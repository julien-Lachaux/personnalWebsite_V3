import { aiOverviewPageFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';
import { useRuntimeConfig } from '#imports';

import { type AiPageView } from '../../composables/ai/ai-view.js';
import AiPage from './AiPage.vue';

// Adresse de test : un placeholder, jamais une vraie adresse (SPEC § 11).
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

const NAV_LABELS = [
  page.method.navLabel,
  page.team.navLabel,
  page.guardrails.navLabel,
  page.tools.navLabel,
  page.example.navLabel,
  page.level.navLabel,
  page.product.navLabel,
];

describe('AiPage', () => {
  it('affiche le titre en h3, lead + emphasis + tail concaténés tels quels, puis le chapeau', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const title = wrapper.get('.ai-page__title');
    expect(title.element.tagName).toBe('H3');
    expect(title.element.textContent).toBe('L’IA, dans le produit et au quotidien');
    expect(title.get('.ai-page__emphasis').text()).toBe('dans le produit');
    expect(wrapper.get('.ai-page__intro').text()).toBe(page.intro);
  });

  it('montre le nom du fichier et le schéma, décoratifs', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const file = wrapper.get('.ai-page__file');
    expect(file.text()).toBe('ia.md');
    expect(file.attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('svg.ai-page__diagram').attributes('aria-hidden')).toBe('true');
  });

  it('a un sommaire nommé de sept liens numérotés, dans l’ordre des parties', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const nav = wrapper.get('nav');
    expect(nav.attributes('aria-label')).toBe('Sommaire de la page IA');
    const links = nav.findAll('a');
    expect(links.map((link) => link.text())).toEqual(
      NAV_LABELS.map((label, index) => `0${index + 1} ${label}`),
    );
  });

  it('chaque lien du sommaire mène à la partie de même rang, une région nommée par son h3', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const links = wrapper.get('nav').findAll('a');
    const sections = wrapper.findAll('section');
    expect(sections).toHaveLength(7);
    links.forEach((link, index) => {
      const section = sections[index]!;
      expect(link.attributes('href')).toBe(`#${section.attributes('id')!}`);
      const heading = section.get('h3');
      expect(section.attributes('aria-labelledby')).toBe(heading.attributes('id'));
    });
  });

  it('numérote les parties de 01 à 07, étiquette et titre du contenu servi', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const sections = wrapper.findAll('section');
    expect(sections.map((section) => section.get('.ai-part__label').text())).toEqual([
      '01 · ma méthode',
      '02 · mon équipe d’agents',
      '03 · garde-fous',
      '04 · outils',
      '05 · exemple concret',
      '06 · où j’en suis',
      '07 · dans le produit',
    ]);
    expect(sections.map((section) => section.get('h3').text())).toEqual([
      page.method.title,
      page.team.title,
      page.guardrails.title,
      page.tools.title,
      page.example.title,
      page.level.title,
      page.product.title,
    ]);
  });

  it('rend le contenu de chaque partie dans sa région', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const sections = wrapper.findAll('section');
    expect(sections[0]!.find('.ai-method__steps').exists()).toBe(true);
    expect(sections[1]!.find('.ai-team').exists()).toBe(true);
    expect(sections[2]!.find('.ai-guardrails').exists()).toBe(true);
    expect(sections[3]!.find('.ai-tools').exists()).toBe(true);
    expect(sections[4]!.find('.ai-example__figures').exists()).toBe(true);
    expect(sections[5]!.find('.ai-level').exists()).toBe(true);
    expect(sections[6]!.find('.ai-product').exists()).toBe(true);
  });

  it('a une hiérarchie de titres sans h1 ni h2 (ceux de la coquille) : h3 puis h4', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    expect(wrapper.find('h1').exists()).toBe(false);
    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.findAll('h3')).toHaveLength(8);
    const h4 = wrapper.findAll('h4').map((heading) => heading.text());
    expect(h4).toEqual([...page.tools.groups.map((group) => group.name), page.level.nextTitle]);
  });

  it('finit par l’appel et le lien « Lancer l’entretien » vers l’adresse configurée', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    const closing = wrapper.get('.ai-page__closing');
    expect(closing.get('p').text()).toBe(page.closingQuestion);
    const contact = closing.get('a');
    expect(contact.text()).toBe('Lancer l’entretien');
    expect(contact.attributes('href')).toBe(
      `mailto:${PLACEHOLDER}?subject=${encodeURIComponent('Prise de contact depuis votre site')}`,
    );
    expect(contact.attributes('target')).toBeUndefined();
    expect(contact.classes()).toEqual(
      expect.arrayContaining(['ai-page__contact', 'base-button--solid']),
    );
  });

  it('ne rend pas de lien de contact vide quand l’adresse n’est pas valide', async () => {
    useRuntimeConfig().public.contactEmail = '';
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    expect(wrapper.get('.ai-page__closing').find('a').exists()).toBe(false);
    expect(wrapper.get('.ai-page__question').text()).toBe(page.closingQuestion);
  });

  it('n’a pas de pastille « à relire » ni de phrase « À COMPLÉTER » (SPEC v7 § 13.5)', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    expect(wrapper.text()).not.toMatch(/à relire|À COMPLÉTER/i);
  });

  it('parle anglais sur la page anglaise : sommaire et bouton suivent la langue', async () => {
    const wrapper = await mountSuspended(AiPage, { route: '/en', props: { page } });

    expect(wrapper.get('nav').attributes('aria-label')).toBe('Contents of the AI page');
    const contact = wrapper.get('.ai-page__closing a');
    expect(contact.text()).toBe('Start the interview');
    expect(contact.attributes('href')).toContain(
      `subject=${encodeURIComponent('Getting in touch from your website')}`,
    );
  });

  it('donne des identifiants distincts à deux pages rendues ensemble', async () => {
    const wrapper = await mountSuspended({
      render: (): VNode => h('div', [h(AiPage, { page }), h(AiPage, { page })]),
    });

    const ids = wrapper.findAll('[id]').map((element) => element.attributes('id'));
    expect(ids.length).toBeGreaterThan(14);
    expect(new Set(ids).size).toBe(ids.length);
    for (const link of wrapper.findAll('nav a')) {
      expect(wrapper.find(link.attributes('href')!).exists()).toBe(true);
    }
  });

  it('n’a aucun attribut style en ligne (CSP stricte)', async () => {
    const wrapper = await mountSuspended(AiPage, { props: { page } });

    expect(wrapper.findAll('[style]')).toHaveLength(0);
  });
});
