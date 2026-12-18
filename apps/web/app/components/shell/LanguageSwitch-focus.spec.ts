import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearNuxtState } from '#imports';

import {
  LOCALE_SWITCH_STATE_KEY,
  useLocaleSwitch,
} from '../../composables/shell/useLocaleSwitch.js';
import LanguageSwitch from './LanguageSwitch.vue';

// Changement de langue (WCAG 2.4.3, 3.2.2) : la page de l'autre langue est montée à neuf ; son sélecteur
// reprend le focus, sur le lien vers la langue quittée, au lieu de le laisser sur `<body>`. Avant le choix
// des en-têtes, deux sélecteurs sont montés et un seul est affiché : seul celui-là reprend le focus. Le DOM
// de test ne calcule aucune mise en page : l'affichage est simulé (`getClientRects`).

const mounted: VueWrapper[] = [];

/** Simule l'affichage des liens : visibles, ou masqués par la CSS (aucune boîte). */
function displayed(visible: boolean): void {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
    () => (visible ? [new DOMRect(0, 0, 44, 44)] : []) as unknown as DOMRectList,
  );
}

async function mountSwitch(route: string): Promise<VueWrapper> {
  const wrapper = await mountSuspended(LanguageSwitch, { route, attachTo: document.body });
  mounted.push(wrapper);
  return wrapper;
}

beforeEach(() => {
  clearNuxtState(LOCALE_SWITCH_STATE_KEY);
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.restoreAllMocks();
});

describe('LanguageSwitch : focus gardé au changement de langue', () => {
  it('activer le lien marque le changement de langue : le sélecteur de la nouvelle page prend le focus', async () => {
    displayed(true);
    const french = await mountSwitch('/');
    const english = french.get('a');
    english.element.addEventListener('click', (event) => event.preventDefault());
    await english.trigger('click');

    const page = await mountSwitch('/en');

    expect(document.activeElement).toBe(page.get('a').element);
    expect(page.get('a').text()).toBe('FR');
  });

  it('depuis la page anglaise, activer « FR » marque aussi le changement de langue', async () => {
    displayed(true);
    const english = await mountSwitch('/en');
    const french = english.get('a');
    french.element.addEventListener('click', (event) => event.preventDefault());
    await french.trigger('click');

    const page = await mountSwitch('/');

    expect(document.activeElement).toBe(page.get('a').element);
    expect(page.get('a').text()).toBe('EN');
  });

  it('un sélecteur monté sans changement de langue ne prend pas le focus', async () => {
    displayed(true);
    const before = document.activeElement;

    const wrapper = await mountSwitch('/');

    expect(document.activeElement).not.toBe(wrapper.get('a').element);
    expect(document.activeElement).toBe(before);
  });

  it('un sélecteur masqué ne prend pas le focus et le laisse au sélecteur affiché', async () => {
    useLocaleSwitch().start();
    displayed(false);
    const hidden = await mountSwitch('/en');
    expect(document.activeElement).not.toBe(hidden.get('a').element);

    displayed(true);
    const shown = await mountSwitch('/en');
    expect(document.activeElement).toBe(shown.get('a').element);
  });

  it('le focus n’est repris qu’une fois : un sélecteur monté ensuite ne le prend pas', async () => {
    useLocaleSwitch().start();
    displayed(true);
    const first = await mountSwitch('/');
    expect(document.activeElement).toBe(first.get('a').element);

    const second = await mountSwitch('/');
    expect(document.activeElement).toBe(first.get('a').element);
    expect(document.activeElement).not.toBe(second.get('a').element);
  });
});
