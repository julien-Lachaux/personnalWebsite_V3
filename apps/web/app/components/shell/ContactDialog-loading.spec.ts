import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Component } from 'vue';
import { clearNuxtState } from '#imports';

import { useContactDialog } from '../../composables/shell/useContactDialog.js';
import ContactButton from './ContactButton.vue';

/** Chargement de la fiche retenu jusqu'à `release` : le réseau lent. */
const chunk = vi.hoisted(() => {
  let release = (): void => undefined;
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { arrived, release: (): void => release() };
});

vi.mock('./ContactDialog.vue', async (importOriginal) => {
  await chunk.arrived;
  return importOriginal<object>();
});

const Page = defineComponent({
  // La fiche, montée par la page une fois chargée.
  setup: () => {
    const { dialog } = useContactDialog();
    return () => [h(ContactButton), dialog.value ? h(dialog.value as Component) : null];
  },
});

const mounted: { unmount(): void }[] = [];

async function mountPage(): Promise<void> {
  clearNuxtState(['contact-opener', 'contact-dialog']);
  mounted.push(await mountSuspended(Page, { attachTo: document.body }));
}

const trigger = (): HTMLAnchorElement =>
  document.body.querySelector<HTMLAnchorElement>('[data-contact-trigger]')!;
const dialogs = (): NodeListOf<Element> => document.body.querySelectorAll('[role="dialog"]');

async function settle(): Promise<void> {
  for (let turn = 0; turn < 4; turn += 1) {
    await flushPromises();
    await nextTick();
  }
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  delete document.documentElement.dataset['motion'];
  vi.restoreAllMocks();
});

/** Fondu terminé sitôt posé : l'annulation d'une animation de happy-dom laisse une promesse rejetée. */
function finishFadesAtOnce(): void {
  vi.spyOn(Element.prototype, 'animate').mockImplementation(
    () =>
      ({
        reverse: () => undefined,
        cancel: () => undefined,
        set onfinish(done: () => void) {
          queueMicrotask(done);
        },
      }) as unknown as Animation,
  );
}

describe('fiche chargée à la demande', () => {
  it('clics pendant un chargement lent : une seule fiche, ouverte dès son arrivée', async () => {
    document.documentElement.dataset['motion'] = 'reduit';
    finishFadesAtOnce();
    await mountPage();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    trigger().focus();
    trigger().dispatchEvent(click);
    trigger().click();
    await settle();

    expect(click.defaultPrevented).toBe(true);
    expect(dialogs()).toHaveLength(0);

    chunk.release();
    await vi.waitFor(() => expect(dialogs()).toHaveLength(1));
    await settle();

    expect(dialogs()).toHaveLength(1);
    expect(document.activeElement?.classList.contains('contact__title')).toBe(true);

    document.body.querySelector<HTMLButtonElement>('.window__close')!.click();
    await settle();
    expect(document.activeElement).toBe(trigger());
  });

  it('fermeture en fondu dont `finish` ne vient jamais : la fiche se ferme quand même', async () => {
    document.documentElement.dataset['motion'] = 'reduit';
    chunk.release();
    vi.spyOn(Element.prototype, 'animate').mockImplementation(
      () =>
        ({
          reverse: () => undefined,
          cancel: () => undefined,
          onfinish: null,
        }) as unknown as Animation,
    );
    await mountPage();
    trigger().click();
    await vi.waitFor(() => expect(dialogs()).toHaveLength(1));
    await settle();

    document.body.querySelector<HTMLButtonElement>('.window__close')!.click();
    await settle();
    expect(dialogs()).toHaveLength(1);

    await vi.waitFor(() => expect(dialogs()).toHaveLength(0));
  });

  it.each(['pointerenter', 'focus'])('se précharge sans s’ouvrir (%s)', async (name) => {
    chunk.release();
    await mountPage();
    const { dialog } = useContactDialog();
    expect(dialog.value).toBeNull();

    trigger().dispatchEvent(new Event(name));
    await vi.waitFor(() => expect(dialog.value).not.toBeNull());
    await settle();

    expect(dialogs()).toHaveLength(0);
  });
});
