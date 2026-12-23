import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Component } from 'vue';
import { clearNuxtState } from '#imports';

import { useContactDialog } from '../../composables/shell/useContactDialog.js';
import ContactButton from './ContactButton.vue';

// Réseau coupé ou fichier disparu après un déploiement : le chargement de la fiche échoue.
vi.mock('./ContactDialog.vue', () => {
  throw new Error('chargement impossible');
});

const Page = defineComponent({
  // La fiche, montée par la page une fois chargée.
  setup: () => {
    const { dialog } = useContactDialog();
    return () => [h(ContactButton), dialog.value ? h(dialog.value as Component) : null];
  },
});

const mounted: { unmount(): void }[] = [];
let assign: ReturnType<typeof vi.fn<(url: string | URL) => void>>;

const trigger = (): HTMLAnchorElement =>
  document.body.querySelector<HTMLAnchorElement>('[data-contact-trigger]')!;

async function settle(): Promise<void> {
  for (let turn = 0; turn < 4; turn += 1) {
    await flushPromises();
    await nextTick();
  }
}

/** Clic relevé après le composant, puis annulé : happy-dom suivrait le `mailto:`. */
function click(): boolean {
  let prevented = false;
  const record = (event: Event): void => {
    prevented = event.defaultPrevented;
    event.preventDefault();
  };
  document.body.addEventListener('click', record);
  trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  document.body.removeEventListener('click', record);
  return prevented;
}

beforeEach(async () => {
  clearNuxtState(['contact-opener', 'contact-dialog']);
  assign = vi.fn<(url: string | URL) => void>();
  vi.spyOn(window.location, 'assign').mockImplementation(assign);
  mounted.push(await mountSuspended(Page, { attachTo: document.body }));
});

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  vi.restoreAllMocks();
});

describe('échec du chargement de la fiche', () => {
  it('suit le lien mailto: du clic qui attendait, une seule fois, puis laisse le lien', async () => {
    expect(click()).toBe(true);
    expect(click()).toBe(true);
    await vi.waitFor(() => expect(assign).toHaveBeenCalled());
    await settle();

    expect(assign).toHaveBeenCalledExactlyOnceWith(trigger().href);
    expect(trigger().href).toMatch(/^mailto:contact@example\.org\?/);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(click()).toBe(false);
  });

  it('au préchargement : rien ne se passe, le clic suivant est celui d’un lien', async () => {
    trigger().dispatchEvent(new Event('pointerenter'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle();

    expect(assign).not.toHaveBeenCalled();
    expect(click()).toBe(false);
  });
});
