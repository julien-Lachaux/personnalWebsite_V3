import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import StatusPlaceholder from './StatusPlaceholder.vue';

describe('StatusPlaceholder', () => {
  it('affiche la ligne provisoire du fichier de langue français', async () => {
    const wrapper = await mountSuspended(StatusPlaceholder);

    expect(wrapper.get('.status-placeholder__line').text()).toBe('statut : contenu à venir');
  });

  it('affiche la ligne anglaise sur la page anglaise', async () => {
    const wrapper = await mountSuspended(StatusPlaceholder, { route: '/en' });

    expect(wrapper.get('.status-placeholder__line').text()).toBe('status: content coming soon');
  });

  it('cache le point de statut, décoratif, aux lecteurs d’écran', async () => {
    const wrapper = await mountSuspended(StatusPlaceholder);

    const hidden = wrapper.findAll('[aria-hidden="true"]');
    expect(hidden.map((element) => element.classes())).toEqual([['status-placeholder__dot']]);
    expect(wrapper.get('.status-placeholder__dot').text()).toBe('');
  });

  it('n’est pas interactif et n’a ni titre ni nom accessible à lui', async () => {
    const wrapper = await mountSuspended(StatusPlaceholder);

    expect(wrapper.findAll('button, a, input, [tabindex], h1, h2, h3, h4')).toHaveLength(0);
    expect(wrapper.find('[role], [aria-label]').exists()).toBe(false);
  });
});
