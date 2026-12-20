import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import { CHROME_EXTRA } from '../../composables/shell/useMosaic.js';
import TileGrid from './TileGrid.vue';

// L113-01 : à 3 colonnes, la tuile IA compte la hauteur réelle du bouton « Explorer » (deux lignes avec
// l'espacement augmenté), mesurée sur le clone hors écran du contenu à la largeur de la colonne de droite,
// dès le premier placement ; sans bouton rendu (page IA), une ligne. Le DOM de test ne calcule aucune mise
// en page : zone, observateur et mesures simulés.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
const CONTENT = 200;

/** Hauteur du bouton dans le clone mesuré ; mesures relevées (largeur du clone, clone hors écran). */
let buttonHeight = 0;
let buttonMeasures: { width: number; offscreen: boolean; inClone: boolean }[] = [];

class FakeResizeObserver {
  readonly observe = vi.fn();
  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();
}

const mounted: VueWrapper[] = [];

beforeEach(() => {
  buttonHeight = 0;
  buttonMeasures = [];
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
    value: { ready: new Promise(() => undefined) },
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
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList.contains('ai-tile__button')) {
      const clone = this.closest<HTMLElement>('.tile-grid__content');
      buttonMeasures.push({
        width: Number.parseFloat(clone?.style.width ?? ''),
        offscreen: clone?.style.left === '-99999px',
        inClone: clone?.isConnected === true && !clone.hasAttribute('id'),
      });
      return { height: buttonHeight } as DOMRect;
    }
    return { height: this.style.left === '-99999px' ? CONTENT : 0 } as DOMRect;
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

function aiTileHeight(wrapper: VueWrapper): string | undefined {
  return (wrapper.get('[data-tile="ai"]').element as HTMLElement).style.height;
}

/** Contenu, décor, bouton et 26 px, arrondi au pixel supérieur. */
const expected = (button: number): string =>
  `${Math.ceil(Math.ceil(CONTENT + CHROME_EXTRA) + 48 + button + 26)}px`;

describe('TileGrid : tuile IA à la hauteur réelle de son bouton à 3 colonnes (L113-01)', () => {
  it('bouton sur deux lignes : mesuré sur le clone hors écran, compté dès le premier placement', async () => {
    buttonHeight = 73.6;
    const wrapper = await mountGrid(null);

    expect(aiTileHeight(wrapper)).toBe(expected(73.6));
    expect(buttonMeasures).toEqual([{ width: 377, offscreen: true, inClone: true }]);
    expect(wrapper.findAll('.ai-tile__button')).toHaveLength(1);
  });

  it('bouton sur une ligne : la bande de 72 px', async () => {
    buttonHeight = 46;
    const wrapper = await mountGrid(null);
    expect(aiTileHeight(wrapper)).toBe(expected(46));
  });

  it('IA agrandie (page IA, sans bouton) : aucun bouton mesuré', async () => {
    buttonHeight = 80;
    await mountGrid('ai');
    expect(buttonMeasures).toEqual([]);
  });
});
