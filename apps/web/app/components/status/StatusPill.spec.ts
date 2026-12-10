import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import StatusPill from './StatusPill.vue';

describe('StatusPill', () => {
  it('affiche « disponible · » suivi de la disponibilité servie', async () => {
    const wrapper = await mountSuspended(StatusPill, { props: { availability: 'immédiatement' } });

    expect(wrapper.findAll('p.status-pill')).toHaveLength(1);
    expect(wrapper.get('.status-pill__text').text()).toBe('disponible · immédiatement');
    expect(wrapper.text()).toBe('disponible · immédiatement');
  });

  it('affiche le libellé anglais sur la page anglaise', async () => {
    const wrapper = await mountSuspended(StatusPill, {
      props: { availability: 'immediately' },
      route: '/en',
    });

    expect(wrapper.get('.status-pill__text').text()).toBe('available · immediately');
  });

  it('cache le point qui pulse, décoratif, aux lecteurs d’écran', async () => {
    const wrapper = await mountSuspended(StatusPill, { props: { availability: 'immédiatement' } });

    const hidden = wrapper.findAll('[aria-hidden="true"]');
    expect(hidden.map((element) => element.classes())).toEqual([['status-pill__dot']]);
    expect(wrapper.get('.status-pill__dot').text()).toBe('');
  });

  it('n’est pas interactif et n’a ni rôle ni nom accessible à lui', async () => {
    const wrapper = await mountSuspended(StatusPill, { props: { availability: 'immédiatement' } });

    expect(wrapper.findAll('button, a, input, [tabindex], h1, h2, h3, h4')).toHaveLength(0);
    expect(wrapper.find('[role], [aria-label]').exists()).toBe(false);
  });
});
