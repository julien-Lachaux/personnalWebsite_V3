import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { clearNuxtData, clearNuxtState } from '#imports';

import WorkInProgressPage from '../../pages/travaux.vue';
import HomePage from '../home/HomePage.vue';

const mounted: { unmount(): void }[] = [];

// `document.fonts` (lu par la coquille) n'existe pas dans le DOM de test.
beforeEach(() => {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
});

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  clearNuxtData();
  clearNuxtState(['contact-opener', 'contact-dialog']);
  delete document.documentElement.dataset['motion'];
  vi.restoreAllMocks();
});

// La fiche est chargée à la demande : chaque page qui porte le bouton la monte à son arrivée.
describe('fiche ouverte depuis les pages', () => {
  it.each([
    ['l’accueil', HomePage, '/'],
    ['la page « travaux en cours »', WorkInProgressPage, '/travaux'],
  ])('%s', async (_name, page, route) => {
    // Mouvement coupé : happy-dom laisse une promesse rejetée quand une animation est annulée.
    document.documentElement.dataset['motion'] = 'reduit';
    vi.spyOn(Element.prototype, 'animate').mockReturnValue({
      reverse: () => undefined,
      cancel: () => undefined,
    } as unknown as Animation);
    mounted.push(await mountSuspended(page, { route, attachTo: document.body }));
    expect(document.body.querySelector('.contact__title')).toBeNull();

    document.body.querySelector<HTMLAnchorElement>('[data-contact-trigger]')!.click();

    await vi.waitFor(async () => {
      await flushPromises();
      await nextTick();
      expect(document.body.querySelector('.contact__title')).not.toBeNull();
    });
  });
});
