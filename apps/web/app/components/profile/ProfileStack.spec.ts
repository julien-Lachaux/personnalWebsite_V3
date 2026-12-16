import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import ProfileStack from './ProfileStack.vue';

const items = [
  { label: 'Techno-A', deepening: false },
  { label: 'Techno-B', deepening: true },
];

describe('ProfileStack', () => {
  it.each([
    ['/', 'stack technique', 'Techno-B · en cours d’approfondissement'],
    ['/en', 'tech stack', 'Techno-B · deepening my skills'],
  ])('%s : liste nommée par son h2, précision dans le texte', async (route, title, deepening) => {
    const wrapper = await mountSuspended(ProfileStack, { route, props: { items } });

    const heading = wrapper.get('h2');
    expect(heading.text()).toBe(title);
    expect(wrapper.get('ul').attributes('aria-labelledby')).toBe(heading.attributes('id'));
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual(['Techno-A', deepening]);
  });

  it('seule la techno en cours d’approfondissement est en pointillé, aucune n’est un contrôle', async () => {
    const wrapper = await mountSuspended(ProfileStack, { props: { items } });

    expect(
      wrapper
        .findAll('li')
        .map((item) => item.classes().includes('profile-stack__item--deepening')),
    ).toEqual([false, true]);
    expect(wrapper.find('button, a').exists()).toBe(false);
  });

  it('sans techno, ni titre ni liste', async () => {
    const wrapper = await mountSuspended(ProfileStack, { props: { items: [] } });

    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.find('ul').exists()).toBe(false);
  });
});
