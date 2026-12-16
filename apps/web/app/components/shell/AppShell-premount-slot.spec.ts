import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import { useRuntimeConfig } from '#imports';

import { type SectionSlotProps } from '../../composables/shell/sections.js';
import { type ShellMode } from '../../composables/shell/useShellMode.js';
import AppShell from './AppShell.vue';

// `premount` du slot de section (D49) : vrai tant que la coquille n'a pas de mode (page générée), faux
// en mosaïque et en onglets. Le mode est simulé.

const shell = vi.hoisted(() => ({ mode: null as string | null }));

vi.mock('../../composables/shell/useShellMode.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useShellMode: () => ref(shell.mode),
}));

let original = '';
const mounted: VueWrapper[] = [];

beforeEach(() => {
  original = useRuntimeConfig().public.contactEmail;
  useRuntimeConfig().public.contactEmail = 'contact@example.org';
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly observe = vi.fn();
      readonly unobserve = vi.fn();
      readonly disconnect = vi.fn();
    },
  );
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  useRuntimeConfig().public.contactEmail = original;
  vi.unstubAllGlobals();
});

describe('AppShell : `premount` du slot de section (D49)', () => {
  it.each<[ShellMode | null, boolean]>([
    [null, true],
    ['mosaic', false],
    ['tabs', false],
  ])('mode %s : premount %s', async (mode, expected) => {
    shell.mode = mode;
    const wrapper = await mountSuspended(AppShell, {
      attachTo: document.body,
      props: { heading: 'Titre', cvPath: '/cv/exemple.pdf', declarationUrl: '/a11y' },
      slots: {
        profile: (props: SectionSlotProps & { premount?: boolean }) =>
          h('p', { class: 'temoin' }, String(props.premount)),
      },
    });
    mounted.push(wrapper);

    expect(wrapper.get('.temoin').text()).toBe(String(expected));
  });
});
