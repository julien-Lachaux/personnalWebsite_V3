import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Pied de la tuile IA (L105-05, WCAG 1.4.4) : la bande sous le corps suit la hauteur réelle du bouton
// « Explorer » (deux lignes aux grandes tailles de texte), observée en boîte de bordure et passée à la
// CSS par `--ai-footer` sur la racine ; aucun attribut `style` avant la première mesure. Le bouton est
// cherché de nouveau quand la tuile agrandie change (la page IA remplace AiTile, puis AiTile revient).
// Le DOM de test ne calcule aucune mise en page : zone et observateur simulés.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** `ResizeObserver` de remplacement : éléments observés (et options), déclenchement manuel. */
class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  observed: { target: Element; options?: ResizeObserverOptions }[] = [];
  readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }
  observe(target: Element, options?: ResizeObserverOptions): void {
    this.observed.push(options === undefined ? { target } : { target, options });
  }
  unobserve(target: Element): void {
    this.observed = this.observed.filter((entry) => entry.target !== target);
  }
  disconnect(): void {
    this.observed = [];
  }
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
    return this.classList.contains('tile-grid') ? 1024 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 700 : 0;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Tuile IA comme la page d'accueil : AiTile (avec son bouton) sauf agrandie (page IA, sans bouton). */
async function mountGrid(expanded: TileId | null): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded },
    attachTo: document.body,
    slots: Object.fromEntries(
      TILES.map((id) => [
        id,
        (props: { expanded: boolean }) =>
          id === 'ai' && !props.expanded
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

describe('TileGrid : pied de la tuile IA à la hauteur du bouton (L105-05)', () => {
  it('observe le bouton « Explorer » en boîte de bordure ; aucun style avant la première mesure', async () => {
    const wrapper = await mountGrid(null);
    const observer = FakeResizeObserver.last!;

    expect(observer.observed).toContainEqual({
      target: button(wrapper),
      options: { box: 'border-box' },
    });
    expect(rootStyle(wrapper)).toBeUndefined();
  });

  it('hauteur du bouton (deux lignes) passée à la CSS par --ai-footer sur la racine', async () => {
    const wrapper = await mountGrid(null);
    const observer = FakeResizeObserver.last!;

    observer.fireBorder(button(wrapper), 70.7);
    await nextTick();
    expect(rootStyle(wrapper)).toBe('--ai-footer: 70.7px;');

    observer.fireBorder(button(wrapper), 46);
    await nextTick();
    expect(rootStyle(wrapper)).toBe('--ai-footer: 46px;');
  });

  it('la mesure du bouton ne relance pas la mise en page (ni la zone, ni les contenus)', async () => {
    const wrapper = await mountGrid(null);
    const observer = FakeResizeObserver.last!;
    const before = wrapper.get('[data-tile="ai"]').attributes('style');

    observer.fireBorder(button(wrapper), 70.7);
    await nextTick();
    expect(wrapper.get('[data-tile="ai"]').attributes('style')).toBe(before);
  });

  it('IA agrandie (page IA, sans bouton) : bouton oublié, style retiré ; repliée de nouveau : nouveau bouton suivi', async () => {
    const wrapper = await mountGrid(null);
    const observer = FakeResizeObserver.last!;
    const first = button(wrapper);
    observer.fireBorder(first, 70.7);
    await nextTick();

    await wrapper.setProps({ expanded: 'ai' });
    await nextTick();
    expect(wrapper.find('.ai-tile__button').exists()).toBe(false);
    expect(observer.observed.map((entry) => entry.target)).not.toContain(first);
    expect(rootStyle(wrapper)).toBeUndefined();

    await wrapper.setProps({ expanded: null });
    await nextTick();
    const second = button(wrapper);
    expect(second).not.toBe(first);
    expect(observer.observed).toContainEqual({ target: second, options: { box: 'border-box' } });
    observer.fireBorder(second, 46);
    await nextTick();
    expect(rootStyle(wrapper)).toBe('--ai-footer: 46px;');
  });

  it('autre tuile agrandie : le même bouton reste suivi, observé une seule fois', async () => {
    const wrapper = await mountGrid(null);
    const observer = FakeResizeObserver.last!;
    const first = button(wrapper);

    await wrapper.setProps({ expanded: 'experience' });
    await nextTick();
    expect(button(wrapper)).toBe(first);
    expect(observer.observed.filter((entry) => entry.target === first)).toHaveLength(1);
  });

  it('tuile IA sans bouton (contenu de repli) : rien d’observé pour le pied, aucun style', async () => {
    const wrapper = await mountGrid('ai');
    const observer = FakeResizeObserver.last!;

    expect(observer.observed.every((entry) => entry.options === undefined)).toBe(true);
    expect(rootStyle(wrapper)).toBeUndefined();
  });
});
