import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Animation entre deux sections ouvertes (recette du 17 déc. 2026, D93) : pendant l'animation, l'aperçu d'une
// tuile de la colonne latérale change de hauteur à largeur égale (la tuile s'anime, la colonne garde sa
// largeur). Ce n'est pas un contenu mesuré : il ne relance aucune mesure, qui couperait l'animation en
// cours (`tile-grid--instant`). Un contenu mesuré qui change de hauteur à largeur égale en relance une. Le
// DOM de test ne calcule aucune mise en page : tailles rapportées par un `ResizeObserver` de remplacement,
// mesures comptées par les clones hors écran du contenu.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** `ResizeObserver` de remplacement : déclenchement manuel, taille choisie. */
class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  fire(target: Element, width: number, height: number): void {
    this.callback(
      [
        {
          target,
          contentRect: { width, height },
          borderBoxSize: [{ blockSize: height, inlineSize: width }],
        } as unknown as ResizeObserverEntry,
      ],
      this,
    );
  }
}

class FakeMutationObserver {
  observe = vi.fn();
  disconnect = vi.fn();
}

const mounted: VueWrapper[] = [];

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('MutationObserver', FakeMutationObserver);
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: new Promise(() => undefined) },
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 1440 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 836 : 0;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountGrid(expanded: TileId): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded },
    attachTo: document.body,
    slots: {
      ...Object.fromEntries(TILES.map((id) => [id, () => h('p', id)])),
      ...Object.fromEntries(TILES.map((id) => [`${id}-preview`, () => h('p', `aperçu ${id}`)])),
    },
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

/** Nombre de mesures (clones hors écran d'un contenu de tuile) faites pendant `action`. */
function measurements(action: () => void): number {
  const clone = vi.spyOn(Node.prototype, 'cloneNode');
  action();
  const count = clone.mock.calls.length;
  clone.mockRestore();
  return count;
}

describe('TileGrid : un aperçu qui change de hauteur ne relance aucune mesure', () => {
  it('aperçu de la colonne latérale, même largeur, hauteur qui change : aucune mesure', async () => {
    const wrapper = await mountGrid('recommendations');
    const preview = wrapper.get('[data-tile="experience"] [data-preview]').element;
    const observer = FakeResizeObserver.last!;

    const count = measurements(() => {
      observer.fire(preview, 494, 194.98);
      observer.fire(preview, 494, 194.97);
      observer.fire(preview, 494, 195);
    });

    expect(count).toBe(0);
  });

  it('témoin : un contenu mesuré qui change de hauteur à largeur égale relance les mesures', async () => {
    const wrapper = await mountGrid('recommendations');
    const content = wrapper.get('.tile-grid__content--profile').element;
    const observer = FakeResizeObserver.last!;
    observer.fire(content, 370, 900);

    const count = measurements(() => observer.fire(content, 370, 950));

    expect(count).toBeGreaterThan(0);
  });
});
