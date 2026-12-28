import { mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearNuxtState } from '#imports';

import {
  LOCALE_SWITCH_STATE_KEY,
  useLocaleSwitch,
} from '../../composables/shell/useLocaleSwitch.js';
import LanguageSwitch from './LanguageSwitch.vue';

// Un clic modifié (Ctrl, Cmd, Maj, Alt) ou un autre bouton ouvre l'autre langue ailleurs : la page
// courante ne doit rien marquer, sinon la prochaine page montée ici reprend la vue ou le focus.

const VIEW = { active: 'ai', tab: 'ai' } as const;

/** Clique le lien du sélecteur, puis rend ce qui a été marqué pour la page suivante. */
async function marked(route: string, init: MouseEventInit) {
  clearNuxtState(LOCALE_SWITCH_STATE_KEY);
  useLocaleSwitch().keepView(VIEW);
  const link = (await mountSuspended(LanguageSwitch, { route })).get('a');
  link.element.addEventListener('click', (event) => event.preventDefault());
  await link.trigger('click', init);
  return { view: useLocaleSwitch().takeView(), focus: useLocaleSwitch().takeFocus() };
}

describe.each(['/', '/en'])('LanguageSwitch sur %s : clic et changement de langue', (route) => {
  beforeEach(() => {
    clearNuxtState(LOCALE_SWITCH_STATE_KEY);
  });

  it('un clic simple (ou Entrée, qui émet le même clic) marque le changement', async () => {
    expect(await marked(route, { button: 0 })).toEqual({ view: VIEW, focus: true });
  });

  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('un clic que la page ne suit pas ne marque rien : %o', async (init) => {
    expect(await marked(route, init)).toEqual({ view: null, focus: false });
  });
});
