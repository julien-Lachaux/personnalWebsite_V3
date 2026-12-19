import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import ProfileTitle from './ProfileTitle.vue';

describe('ProfileTitle sur une ligne (V8-4, D75)', () => {
  it.each([
    ['last' as const, ['Ingénieur', 'en IA'], 'Ingénieur', 'en IA'],
    ['first' as const, ['AI', 'Engineer'], 'Engineer', 'AI'],
  ])('accent %s : gras et accent du bon côté', async (accent, lines, bold, emphasised) => {
    const wrapper = await mountSuspended(ProfileTitle, {
      props: { lines, badge: 'senior', accent },
    });

    expect(wrapper.get('.profile-title__bold').text()).toBe(bold);
    expect(wrapper.get('.profile-title__accent').text()).toBe(emphasised);
    expect(wrapper.get('.profile-title__text').text()).toBe(lines.join(' '));
    expect(wrapper.find('.profile-title__second').exists()).toBe(false);
  });

  it('place la pastille après le texte, sur la même ligne', async () => {
    const wrapper = await mountSuspended(ProfileTitle, {
      props: { lines: ['Ingénieur', 'en IA'], badge: 'senior', accent: 'last' },
    });

    const root = wrapper.get('.profile-title--inline').element;
    expect([...root.children]).toEqual([
      wrapper.get('.profile-title__text').element,
      wrapper.get('.senior-badge').element,
    ]);
  });

  it('sans texte de pastille, aucune pastille ; le niveau de titre reste choisi', async () => {
    const wrapper = await mountSuspended(ProfileTitle, {
      props: { lines: ['Ingénieur', 'en IA'], badge: '', accent: 'last', tag: 'h1' },
    });

    expect(wrapper.get('h1').classes()).toContain('profile-title--inline');
    expect(wrapper.find('.senior-badge').exists()).toBe(false);
  });
});
