import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { useRuntimeConfig } from '#imports';

import { MOSAIC_QUERY } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// Recette du lot 97 (L97-01, WCAG 2.4.11) : tant que la bande de la flèche « faire défiler » est affichée,
// la zone qui défile porte `data-scroll-hint` ; sa CSS (`scroll-padding-bottom` de la hauteur de la
// bande) fait remonter au-dessus de la bande l'élément qui prend le focus. L'attribut suit la zone lue
// (`<main>` ou la zone propre de l'onglet) et part avec la bande.

const PLACEHOLDER = 'contact@example.org';
const SECTIONS = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
const ATTRIBUTE = 'data-scroll-hint';

let original = '';
const mounted: VueWrapper[] = [];
const zones: HTMLElement[] = [];

function width(mosaic: boolean): void {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query === MOSAIC_QUERY ? mosaic : false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

async function mountShell(experience?: HTMLElement): Promise<VueWrapper> {
  const wrapper = await mountSuspended(AppShell, {
    route: '/',
    attachTo: document.body,
    props: {
      heading: 'Développeur full-stack',
      cvPath: '/cv/exemple.pdf',
      declarationUrl: '/a11y',
      ...(experience === undefined ? {} : { scrollers: { experience } }),
    },
    slots: Object.fromEntries(SECTIONS.map((id) => [id, () => h('p', `contenu ${id}`)])),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

/** Donne à `element` 2000 px de contenu pour 500 px visibles. */
function tall(element: HTMLElement): HTMLElement {
  Object.defineProperty(element, 'scrollHeight', { configurable: true, value: 2000 });
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: 500 });
  return element;
}

function zone(): HTMLElement {
  const element = tall(document.createElement('div'));
  document.body.append(element);
  zones.push(element);
  return element;
}

async function scroll(element: Element, top: number): Promise<void> {
  element.scrollTop = top;
  element.dispatchEvent(new Event('scroll'));
  await nextTick();
  await nextTick();
}

beforeEach(() => {
  original = useRuntimeConfig().public.contactEmail;
  useRuntimeConfig().public.contactEmail = PLACEHOLDER;
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const element of zones.splice(0)) element.remove();
  useRuntimeConfig().public.contactEmail = original;
  vi.restoreAllMocks();
});

describe('AppShell : marge de défilement sous la bande de la flèche', () => {
  it('marque <main> tant que la bande est affichée, puis retire la marque en fin de défilement', async () => {
    width(false);
    const wrapper = await mountShell();
    const main = tall(wrapper.get('main').element);
    expect(main.hasAttribute(ATTRIBUTE)).toBe(false);

    await scroll(main, 0);
    expect(wrapper.find('.scroll-hint-band').exists()).toBe(true);
    expect(main.hasAttribute(ATTRIBUTE)).toBe(true);

    await scroll(main, 1500);
    expect(wrapper.find('.scroll-hint-band').exists()).toBe(false);
    expect(main.hasAttribute(ATTRIBUTE)).toBe(false);
  });

  it('passe de <main> à la zone propre de l’onglet XP, et revient', async () => {
    width(false);
    const list = zone();
    const wrapper = await mountShell(list);
    const main = tall(wrapper.get('main').element);
    await scroll(main, 0);
    expect(main.hasAttribute(ATTRIBUTE)).toBe(true);

    await wrapper.findAll('.bottom-nav button')[1]!.trigger('click');
    await scroll(list, 0);
    expect(main.hasAttribute(ATTRIBUTE)).toBe(false);
    expect(list.hasAttribute(ATTRIBUTE)).toBe(true);

    await wrapper.findAll('.bottom-nav button')[0]!.trigger('click');
    await scroll(main, 0);
    expect(list.hasAttribute(ATTRIBUTE)).toBe(false);
    expect(main.hasAttribute(ATTRIBUTE)).toBe(true);
  });

  it('bureau : aucune zone lue, aucune marque', async () => {
    width(true);
    const list = zone();
    const wrapper = await mountShell(list);
    const main = tall(wrapper.get('main').element);

    await scroll(main, 0);
    await scroll(list, 0);

    expect(main.hasAttribute(ATTRIBUTE)).toBe(false);
    expect(list.hasAttribute(ATTRIBUTE)).toBe(false);
  });

  it('démontée : la zone propre perd sa marque', async () => {
    width(false);
    const list = zone();
    const wrapper = await mountShell(list);
    await wrapper.findAll('.bottom-nav button')[1]!.trigger('click');
    await scroll(list, 0);
    expect(list.hasAttribute(ATTRIBUTE)).toBe(true);

    wrapper.unmount();
    mounted.splice(mounted.indexOf(wrapper), 1);

    expect(list.hasAttribute(ATTRIBUTE)).toBe(false);
  });
});
