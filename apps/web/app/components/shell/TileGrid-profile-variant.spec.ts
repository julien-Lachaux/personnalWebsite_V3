import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import { computeLayout } from '../../domain/layout.js';
import type { TileId, Zone } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Profil agrandi (D85) : parcours et stack n'existent que dans la forme agrandie, la tuile de la
// mosaïque n'en a rien. Sa hauteur agrandie se mesure donc sur la forme agrandie, jamais reprise de la
// mesure de la tuile : sinon la tuile agrandie, trop basse pour son contenu, défilait alors qu'il restait
// de la hauteur disponible (recette du 18 déc. 2026). Le DOM de test ne calcule aucune mise en page :
// zone, hauteurs des clones et images simulées.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
const ZONE: Zone = { width: 1280, height: 788 };
/** Profil : forme de la mosaïque et forme agrandie, plus haute mais sous la hauteur de la zone. */
const PROFILE = { short: 300, full: 600 } as const;
const OTHERS = 200;

/** Clones du Profil mesurés, par forme. */
let measured: string[] = [];
/** Images d'animation déclenchées à la main. */
let frames: FrameRequestCallback[] = [];

function nextFrame(): void {
  const pending = frames;
  frames = [];
  for (const callback of pending) callback(0);
}

class FakeResizeObserver {
  readonly observe = vi.fn();
  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();
}

class FakeMutationObserver {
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
    if (tile !== 'profile') return { height: OTHERS } as DOMRect;
    const form = this.querySelector('.full') === null ? 'short' : 'full';
    measured.push(form);
    return { height: PROFILE[form] } as DOMRect;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Comme la page d'accueil : forme agrandie du Profil (parcours et stack) quand il est agrandi. */
async function mountGrid(): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded: null },
    attachTo: document.body,
    slots: Object.fromEntries(
      TILES.map((id) => [
        id,
        (props: { expanded: boolean }) =>
          h(
            'div',
            { class: props.expanded && id === 'profile' ? 'full' : 'short' },
            `contenu ${id}`,
          ),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  nextFrame();
  nextFrame();
  await nextTick();
  return wrapper;
}

/** Place attendue de `id` dans l'état `expanded`, le Profil dans la forme de cet état. */
function expectedStyle(id: TileId, expanded: TileId | null): string {
  const layout = computeLayout({
    zone: ZONE,
    expanded,
    contentHeight: (tile) => {
      const height =
        tile === 'profile' ? PROFILE[expanded === 'profile' ? 'full' : 'short'] : OTHERS;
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

describe('TileGrid : Profil agrandi mesuré dans sa forme agrandie (D85)', () => {
  it('vue d’ensemble : seule la forme de la mosaïque est mesurée', async () => {
    const wrapper = await mountGrid();

    expect(measured).toEqual(['short']);
    expect(style(wrapper, 'profile')).toBe(expectedStyle('profile', null));
  });

  it('agrandir le Profil : forme agrandie mesurée, tuile à la hauteur de ce contenu', async () => {
    const wrapper = await mountGrid();
    measured = [];

    await wrapper.setProps({ expanded: 'profile' });
    await nextTick();

    expect(measured).toEqual(['full']);
    expect(style(wrapper, 'profile')).toBe(expectedStyle('profile', 'profile'));
  });

  it('réduire puis agrandir de nouveau : les deux formes restent en cache, rien à remesurer', async () => {
    const wrapper = await mountGrid();
    await wrapper.setProps({ expanded: 'profile' });
    await nextTick();
    await wrapper.setProps({ expanded: null });
    await nextTick();
    measured = [];

    await wrapper.setProps({ expanded: 'profile' });
    await nextTick();

    expect(measured).toEqual([]);
    expect(style(wrapper, 'profile')).toBe(expectedStyle('profile', 'profile'));
  });
});
