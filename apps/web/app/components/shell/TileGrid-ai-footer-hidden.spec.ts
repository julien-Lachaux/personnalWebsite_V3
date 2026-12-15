import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import TileGrid from './TileGrid.vue';

// Pied de la tuile IA et aperçu limité (lot 136, D76) : dans la colonne latérale, le contenu de la tuile
// IA (et son bouton « Explorer ») est masqué au profit de l'aperçu ; l'observateur rapporte alors une
// hauteur nulle, ignorée : `--ai-footer` garde la dernière hauteur du bouton, retrouvée au retour en
// mosaïque. Le DOM de test ne calcule aucune mise en page : zone et observateur simulés.

const TILES = ['profile', 'status', 'experience', 'ai', 'recommendations'] as const;

/** `ResizeObserver` de remplacement : déclenchement manuel. */
class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }
  readonly observe = vi.fn();
  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();
  /** Taille de bordure `blockSize` de `target`. */
  fireBorder(target: Element, blockSize: number): void {
    this.callback(
      [
        {
          target,
          contentRect: { width: 300, height: blockSize },
          borderBoxSize: [{ blockSize, inlineSize: 300 }],
        } as unknown as ResizeObserverEntry,
      ],
      this,
    );
  }
}

const mounted: VueWrapper[] = [];

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal(
    'MutationObserver',
    class {
      readonly observe = vi.fn();
      readonly disconnect = vi.fn();
    },
  );
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 1280 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 788 : 0;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountGrid(): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded: null },
    attachTo: document.body,
    slots: Object.fromEntries(
      TILES.map((id) => [
        id,
        () =>
          id === 'ai'
            ? h('div', { class: 'ai-tile' }, [
                h('button', { type: 'button', class: 'ai-tile__button' }, 'Explorer'),
              ])
            : h('p', `contenu ${id}`),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function button(wrapper: VueWrapper): Element {
  return wrapper.get('.ai-tile__button').element;
}

function rootStyle(wrapper: VueWrapper): string | undefined {
  return wrapper.get('.tile-grid').attributes('style');
}

describe('TileGrid : pied de la tuile IA, bouton masqué par l’aperçu (D76)', () => {
  it('une hauteur nulle du bouton est ignorée, la dernière hauteur reste', async () => {
    const wrapper = await mountGrid();
    const observer = FakeResizeObserver.last!;
    observer.fireBorder(button(wrapper), 70.7);
    await nextTick();

    observer.fireBorder(button(wrapper), 0);
    await nextTick();
    expect(rootStyle(wrapper)).toBe('--ai-footer: 70.7px;');

    observer.fireBorder(button(wrapper), 46);
    await nextTick();
    expect(rootStyle(wrapper)).toBe('--ai-footer: 46px;');
  });

  it('première mesure nulle : aucun style', async () => {
    const wrapper = await mountGrid();

    FakeResizeObserver.last!.fireBorder(button(wrapper), 0);
    await nextTick();
    expect(rootStyle(wrapper)).toBeUndefined();
  });
});
