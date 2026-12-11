import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import { computeLayout } from '../../domain/layout.js';
import type { TileId, Zone } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Contenus qui changent avec l'agrandissement (L107-01, RC106-1) : la page IA remplace la tuile IA, le
// Statut complet remplace le court. Ce changement de hauteur n'est pas une nouvelle mesure (il couperait
// l'animation) ; chaque forme n'est mesurée que rendue, et ce qui manque se mesure au changement de
// tuile agrandie, dans la même image, sans couper les transitions. Le DOM de test ne calcule aucune mise
// en page : zone, hauteurs des clones et images simulées.

const TILES = ['profile', 'status', 'experience', 'ai', 'recommendations'] as const;
const ZONE: Zone = { width: 1280, height: 788 };
/** Hauteurs des contenus : forme courte et forme agrandie de l'IA et du Statut ; autres. */
const HEIGHTS = {
  ai: { short: 260, full: 2400 },
  status: { short: 150, full: 300 },
} as const;
const OTHERS = 200;

type Variant = keyof typeof HEIGHTS;

/** Clones mesurés : tuile et forme. */
let measured: string[] = [];
/** Images d'animation déclenchées à la main. */
let frames: FrameRequestCallback[] = [];

function nextFrame(): void {
  const pending = frames;
  frames = [];
  for (const callback of pending) callback(0);
}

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
  fire(target: Element, width: number, height: number): void {
    this.callback(
      [{ target, contentRect: { width, height } } as unknown as ResizeObserverEntry],
      this,
    );
  }
}

class FakeMutationObserver {
  static last: FakeMutationObserver | null = null;
  readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeMutationObserver.last = this;
  }
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();
}

const mounted: VueWrapper[] = [];

beforeEach(() => {
  measured = [];
  frames = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('MutationObserver', FakeMutationObserver);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames[id - 1] = () => undefined;
  });
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: new Promise<void>(() => undefined) },
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? ZONE.width : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? ZONE.height : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const tile = TILES.find((id) => this.classList.contains(`tile-grid__content--${id}`));
    if (tile === undefined || this.style.left !== '-99999px') return { height: 0 } as DOMRect;
    if (tile !== 'ai' && tile !== 'status') return { height: OTHERS } as DOMRect;
    const form = this.querySelector('.full') === null ? 'short' : 'full';
    measured.push(`${tile}:${form}`);
    return { height: HEIGHTS[tile][form] } as DOMRect;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Comme la page d'accueil : forme agrandie de l'IA et du Statut quand ils sont agrandis. */
async function mountGrid(): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded: null },
    attachTo: document.body,
    slots: Object.fromEntries(
      TILES.map((id) => [
        id,
        (props: { expanded: boolean }) =>
          h('div', { class: props.expanded && id in HEIGHTS ? 'full' : 'short' }, `contenu ${id}`),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  // Premier placement passé : les transitions sont rendues.
  nextFrame();
  nextFrame();
  await nextTick();
  return wrapper;
}

function gridClasses(wrapper: VueWrapper): string[] {
  return wrapper.get('.tile-grid').classes();
}

function content(wrapper: VueWrapper, id: TileId): Element {
  return wrapper.get(`.tile-grid__content--${id}`).element;
}

/** Place attendue de `id` dans l'état `expanded`, chaque contenu dans la forme de cet état. */
function expectedStyle(id: TileId, expanded: TileId | null): string {
  const layout = computeLayout({
    zone: ZONE,
    expanded,
    contentHeight: (tile) => {
      const forms = (HEIGHTS as Partial<Record<TileId, { short: number; full: number }>>)[tile];
      const height = forms === undefined ? OTHERS : forms[expanded === tile ? 'full' : 'short'];
      return Math.ceil(height + 0.5);
    },
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  const { x, y, width, height } = layout.tiles[id].rect;
  return `left: ${x}px; top: ${y}px; width: ${width}px; height: ${height}px;`;
}

function style(wrapper: VueWrapper, id: TileId): string | undefined {
  return wrapper.get(`[data-tile="${id}"]`).attributes('style');
}

describe('TileGrid : contenu agrandi d’une autre forme (L107-01, RC106-1)', () => {
  for (const id of ['ai', 'status'] as const satisfies readonly Variant[]) {
    const { short, full } = HEIGHTS[id];

    it(`agrandir ${id} : le contenu qui change de hauteur ne coupe pas l’animation ; géométrie finale`, async () => {
      const wrapper = await mountGrid();
      const observer = FakeResizeObserver.last!;
      observer.fire(content(wrapper, id), 300, short);
      expect(gridClasses(wrapper)).not.toContain('tile-grid--instant');

      await wrapper.setProps({ expanded: id });
      // Première observation après l'agrandissement : même largeur (l'animation part), autre hauteur.
      observer.fire(content(wrapper, id), 300, full);
      await nextTick();

      expect(gridClasses(wrapper)).not.toContain('tile-grid--instant');
      expect(style(wrapper, id)).toBe(expectedStyle(id, id));
    });

    it(`réduire ${id} : le retour de la forme courte ne coupe pas l’animation ; vue d’ensemble exacte`, async () => {
      const wrapper = await mountGrid();
      const observer = FakeResizeObserver.last!;
      await wrapper.setProps({ expanded: id });
      observer.fire(content(wrapper, id), 800, full);
      measured = [];

      await wrapper.setProps({ expanded: null });
      observer.fire(content(wrapper, id), 800, short);
      await nextTick();

      expect(gridClasses(wrapper)).not.toContain('tile-grid--instant');
      expect(measured).toEqual([]);
      expect(style(wrapper, id)).toBe(expectedStyle(id, null));
    });

    it(`nouvelle mesure pendant que ${id} est agrandi : sa forme courte n’est pas mesurée ; elle l’est au retour, sans couper l’animation`, async () => {
      const wrapper = await mountGrid();
      await wrapper.setProps({ expanded: id });
      measured = [];

      // Réglage du texte changé sur <html> : tout est remesuré, chaque contenu dans sa forme rendue.
      FakeMutationObserver.last!.callback();
      nextFrame();
      nextFrame();
      await nextTick();
      expect(measured.filter((entry) => entry.startsWith(`${id}:`))).not.toContain(`${id}:short`);

      measured = [];
      await wrapper.setProps({ expanded: null });

      expect(new Set(measured)).toEqual(new Set([`${id}:short`]));
      expect(gridClasses(wrapper)).not.toContain('tile-grid--instant');
      expect(style(wrapper, id)).toBe(expectedStyle(id, null));
    });
  }

  it('vue d’ensemble : la forme agrandie n’est jamais mesurée sur le contenu court', async () => {
    await mountGrid();

    // Statut court dans sa colonne et sous le Profil agrandi ; IA dans sa colonne.
    expect(measured.toSorted()).toEqual(['ai:short', 'status:short', 'status:short']);
  });

  it('du Statut agrandi à l’IA agrandie : chaque forme mesurée une fois rendue, sans couper l’animation', async () => {
    const wrapper = await mountGrid();
    await wrapper.setProps({ expanded: 'status' });
    expect(measured).toContain('status:full');
    measured = [];

    await wrapper.setProps({ expanded: 'ai' });
    await nextTick();

    expect(measured).toEqual([]);
    expect(gridClasses(wrapper)).not.toContain('tile-grid--instant');
    expect(style(wrapper, 'ai')).toBe(expectedStyle('ai', 'ai'));
    expect(style(wrapper, 'status')).toBe(expectedStyle('status', 'ai'));
  });
});
