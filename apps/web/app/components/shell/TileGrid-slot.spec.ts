import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// État de la tuile passé au slot de chaque section (L105-01) : `expanded` (tuile agrandie) et `side`
// (colonne latérale), pour que la section choisisse sa version courte ou complète. Zone simulée de
// 1280 × 788 px (le DOM de test ne calcule aucune mise en page).

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

class FakeResizeObserver {
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();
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

async function mountGrid(expanded: TileId | null): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded },
    attachTo: document.body,
    slots: Object.fromEntries(
      TILES.map((id) => [
        id,
        (props: { expanded: boolean; side: boolean }) =>
          h('p', { class: `etat-${id}` }, `${String(props.expanded)}|${String(props.side)}`),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function states(wrapper: VueWrapper): Record<string, string> {
  return Object.fromEntries(TILES.map((id) => [id, wrapper.get(`.etat-${id}`).text()]));
}

describe('TileGrid : état de la tuile passé au slot', () => {
  it('mosaïque : aucune tuile agrandie ni latérale', async () => {
    expect(states(await mountGrid(null))).toEqual({
      profile: 'false|false',
      experience: 'false|false',
      projects: 'false|false',
      ai: 'false|false',
      recommendations: 'false|false',
    });
  });

  it('tuile agrandie : `expanded` pour elle seule, `side` pour la colonne latérale', async () => {
    const wrapper = await mountGrid('recommendations');

    expect(states(wrapper)).toMatchObject({
      recommendations: 'true|false',
      experience: 'false|true',
      ai: 'false|true',
    });
    const side = TILES.filter((id) =>
      wrapper.get(`[data-tile="${id}"]`).classes().includes('tile-grid__tile--side'),
    );
    expect(side.map((id) => states(wrapper)[id])).toEqual(side.map(() => 'false|true'));
  });

  it('l’IA agrandie reçoit `expanded`', async () => {
    expect(states(await mountGrid('ai'))['ai']).toBe('true|false');
  });
});
