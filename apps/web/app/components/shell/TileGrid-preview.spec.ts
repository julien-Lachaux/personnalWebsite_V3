import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Aperçus limités de la colonne latérale (lot 136, D76, SPEC v8 § V8-5) : une tuile latérale dont le
// slot `<tuile>-preview` est fourni montre ce bloc (`data-preview`) ; son contenu reste monté (masqué en
// CSS). Sans ce slot, hors colonne latérale ou en mosaïque, rien ne change. Zone simulée de
// 1280 × 788 px (le DOM de test ne calcule aucune mise en page).

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
/** Tuiles qui fournissent un aperçu, sauf dans le test qui en prive une. */
const PREVIEWED: readonly TileId[] = TILES;

class FakeResizeObserver {
  readonly observe = vi.fn();
  readonly unobserve = vi.fn();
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

async function mountGrid(
  expanded: TileId | null,
  previewed: readonly TileId[] = PREVIEWED,
): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded },
    attachTo: document.body,
    slots: {
      ...Object.fromEntries(TILES.map((id) => [id, () => h('p', { class: `corps-${id}` }, id)])),
      ...Object.fromEntries(
        previewed.map((id) => [`${id}-preview`, () => h('p', { class: `apercu-${id}` }, id)]),
      ),
    },
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function sideTiles(wrapper: VueWrapper): TileId[] {
  return TILES.filter((id) =>
    wrapper.get(`[data-tile="${id}"]`).classes().includes('tile-grid__tile--side'),
  );
}

describe('TileGrid : aperçus limités de la colonne latérale (D76)', () => {
  it('mosaïque : aucun aperçu, chaque tuile montre son contenu', async () => {
    const wrapper = await mountGrid(null);

    expect(wrapper.findAll('[data-preview]')).toHaveLength(0);
    expect(wrapper.findAll('.tile-grid__tile--preview')).toHaveLength(0);
    for (const id of TILES) expect(wrapper.find(`.corps-${id}`).exists()).toBe(true);
  });

  it.each(TILES)(
    '%s agrandie : aperçu des seules tuiles latérales qui en fournissent un',
    async (expanded) => {
      // Une tuile latérale est privée de slot d'aperçu, une autre à chaque cas.
      const bare = TILES[(TILES.indexOf(expanded) + 1) % TILES.length]!;
      const previewed = PREVIEWED.filter((id) => id !== bare);
      const wrapper = await mountGrid(expanded, previewed);

      const side = sideTiles(wrapper);
      expect(side).not.toContain(expanded);
      expect(side).toContain(bare);
      expect(side.length).toBeGreaterThan(0);
      for (const id of TILES) {
        const tile = wrapper.get(`[data-tile="${id}"]`);
        const shown = side.includes(id) && previewed.includes(id);
        expect(tile.classes().includes('tile-grid__tile--preview')).toBe(shown);
        expect(tile.find(`[data-preview] .apercu-${id}`).exists()).toBe(shown);
        // Le contenu reste monté (état gardé, mesure de la mosaïque) ; la CSS le masque.
        expect(tile.find(`.tile-grid__content .corps-${id}`).exists()).toBe(true);
      }
    },
  );

  it('le bloc d’aperçu suit le contenu dans la tuile, hors du conteneur du contenu', async () => {
    const wrapper = await mountGrid('profile');

    const preview = wrapper.get('[data-tile="experience"] [data-preview]');
    expect(preview.classes()).toEqual(['tile-grid__preview']);
    expect(preview.element.closest('.tile-grid__content')).toBeNull();
    expect(preview.element.previousElementSibling?.classList.contains('tile-grid__content')).toBe(
      true,
    );
  });

  it('l’aperçu disparaît quand la tuile revient en mosaïque', async () => {
    const wrapper = await mountGrid('profile');
    expect(wrapper.findAll('[data-preview]').length).toBeGreaterThan(0);

    await wrapper.setProps({ expanded: null });
    await nextTick();

    expect(wrapper.findAll('[data-preview]')).toHaveLength(0);
  });
});
