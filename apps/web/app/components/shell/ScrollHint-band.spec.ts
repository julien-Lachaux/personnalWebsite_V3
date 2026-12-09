import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import ScrollHint from './ScrollHint.vue';

// Correction 3 de la review du 9 déc. 2026 (L97-01, planche C-mobile-390-recos) : la flèche est posée
// dans une bande en dégradé vers le fond, qui ne capte pas le pointeur et part avec elle.
describe('ScrollHint : bande dégradée', () => {
  it('pose la flèche dans une bande qui enveloppe le bouton', async () => {
    const wrapper = await mountSuspended(ScrollHint, { route: '/', props: { visible: true } });

    const band = wrapper.get('.scroll-hint-band');
    expect(band.element.tagName).toBe('DIV');
    expect(band.get('button.scroll-hint').attributes('aria-label')).toBe(
      'Faire défiler vers le bas',
    );
    expect(band.text()).toBe('');
  });

  it('reçoit les classes du parent sur la bande (racine unique)', async () => {
    const wrapper = await mountSuspended(ScrollHint, {
      route: '/',
      props: { visible: true },
      attrs: { class: 'app-shell__mobile' },
    });

    expect(wrapper.get('.scroll-hint-band').classes()).toContain('app-shell__mobile');
    expect(wrapper.get('button').classes()).not.toContain('app-shell__mobile');
  });

  it('disparaît avec la flèche quand tout le contenu est visible', async () => {
    const wrapper = await mountSuspended(ScrollHint, { route: '/', props: { visible: true } });

    await wrapper.setProps({ visible: false });

    expect(wrapper.find('.scroll-hint-band').exists()).toBe(false);
  });
});
