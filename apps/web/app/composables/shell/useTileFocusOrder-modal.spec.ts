import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';

import type { MosaicLayout, TileId } from '../../domain/layout-types.js';
import { useTileFocusOrder } from './useTileFocusOrder.js';

// Une fenêtre modale est hors de la mosaïque : un Tab fait dedans n'est pas une entrée. Sinon, fermée
// avant le `setTimeout` suivant, le focus qu'elle rend à la mosaïque serait détourné.

let wrapper: VueWrapper;
let elements: HTMLElement[] = [];

// Le DOM de test ne calcule pas la visibilité.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'checkVisibility', {
    configurable: true,
    value: () => true,
  });
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
});

afterEach(() => {
  wrapper.unmount();
  for (const element of elements.splice(0)) element.remove();
});

/** IA ouverte à gauche, XP à droite, un bouton chacune ; un bouton hors mosaïque, dans `attributes`. */
async function setup(attributes: Record<string, string>) {
  const tile = (x: number, visible: boolean) => ({
    visible,
    rect: { x, y: 0, width: 90, height: 90 },
  });
  const layout = {
    tiles: {
      profile: tile(0, false),
      experience: tile(100, true),
      projects: tile(0, false),
      ai: tile(0, true),
      recommendations: tile(0, false),
    },
  } as unknown as MosaicLayout;

  const grid = document.createElement('div');
  const [first, second] = (['ai', 'experience'] as const satisfies readonly TileId[]).map((id) => {
    const container = document.createElement('div');
    container.dataset['tile'] = id;
    const button = document.createElement('button');
    container.append(button);
    grid.append(container);
    return button;
  }) as [HTMLButtonElement, HTMLButtonElement];

  const around = document.createElement('div');
  for (const [name, value] of Object.entries(attributes)) around.setAttribute(name, value);
  const outside = document.createElement('button');
  around.append(outside);
  document.body.append(grid, around);
  elements = [grid, around];

  wrapper = await mountSuspended(
    defineComponent({
      setup: () => {
        useTileFocusOrder(shallowRef(grid), shallowRef(layout));
        return () => h('div');
      },
    }),
  );

  /** Tab depuis le bouton hors mosaïque, puis focus posé sur le second arrêt (XP). */
  return () => {
    outside.focus();
    outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    second.focus();
    return { active: document.activeElement, first, second };
  };
}

describe('useTileFocusOrder et fenêtre modale', () => {
  it('Tab dans une fenêtre modale : le focus rendu à la mosaïque n’est pas détourné', async () => {
    const { active, second } = (await setup({ 'aria-modal': 'true' }))();
    expect(active).toBe(second);
  });

  it('témoin : Tab hors mosaïque et hors fenêtre redirige toujours l’entrée', async () => {
    const { active, first } = (await setup({}))();
    expect(active).toBe(first);
  });
});
