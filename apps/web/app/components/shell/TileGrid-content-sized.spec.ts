import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Statut agrandi à la hauteur de son contenu (L110-01, SPEC v7 § 4.4) : la tuile porte la classe
// `tile-grid__tile--fit` (hauteur `auto` plafonnée, en CSS) quand elle est agrandie, et seulement
// alors ; sa hauteur calculée reste dans l'attribut `style` (départ et arrivée de l'animation). Le DOM
// de test ne calcule aucune mise en page : zone et contenus simulés ; la CSS est vérifiée par
// `test/status-expanded-height.e2e.ts`.

const TILES = ['profile', 'status', 'experience', 'ai', 'recommendations'] as const;

/** Observateurs de remplacement : le DOM de test ne calcule aucune taille, rien ne se déclenche. */
class FakeResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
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
    value: { ready: new Promise<void>(() => undefined) },
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 1280 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? 844 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ height: 200 }) as DOMRect,
  );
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
    slots: Object.fromEntries(TILES.map((id) => [id, () => h('p', `contenu ${id}`)])),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function fitted(wrapper: VueWrapper): string[] {
  return wrapper.findAll('.tile-grid__tile--fit').map((tile) => tile.attributes('data-tile') ?? '');
}

describe('TileGrid : Statut agrandi à la hauteur de son contenu (L110-01)', () => {
  it('Statut agrandi : seule sa tuile suit son contenu, sa hauteur calculée reste en style', async () => {
    const wrapper = await mountGrid('status');

    expect(fitted(wrapper)).toEqual(['status']);
    const status = wrapper.get('[data-tile="status"]');
    expect(status.classes()).toContain('tile-grid__tile--expanded');
    expect(status.attributes('style')).toMatch(/height: \d+(\.\d+)?px;/);
  });

  it('vue d’ensemble, puis Statut agrandi, puis réduit : la classe suit l’agrandissement', async () => {
    const wrapper = await mountGrid(null);
    expect(fitted(wrapper)).toEqual([]);

    await wrapper.setProps({ expanded: 'status' });
    expect(fitted(wrapper)).toEqual(['status']);

    await wrapper.setProps({ expanded: 'experience' });
    expect(fitted(wrapper)).toEqual([]);

    await wrapper.setProps({ expanded: null });
    expect(fitted(wrapper)).toEqual([]);
  });

  it('repli : avant le nouveau rendu, la hauteur affichée est figée en px et la classe retirée', async () => {
    const wrapper = await mountGrid('status');
    const status = wrapper.get<HTMLElement>('[data-tile="status"]').element;
    // État de la tuile quand le style est recalculé (lecture de `offsetHeight`), avant le rendu du repli.
    const flushed: {
      tile: string | undefined;
      height: string;
      fit: boolean;
      transition: string;
    }[] = [];
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      flushed.push({
        tile: this.dataset['tile'],
        height: this.style.height,
        fit: this.classList.contains('tile-grid__tile--fit'),
        transition: this.style.transition,
      });
      return 0;
    });

    await wrapper.setProps({ expanded: null });

    // 200 px : hauteur affichée simulée (`getBoundingClientRect`), pas celle du rectangle calculé.
    // Recalcul sans transition (sinon la transition `auto` → px serait le départ de la suivante), puis
    // transitions rendues à la feuille de style.
    expect(flushed).toEqual([{ tile: 'status', height: '200px', fit: false, transition: 'none' }]);
    expect(status.style.transition).toBe('');
    expect(status.style.height).not.toBe('200px');
    expect(fitted(wrapper)).toEqual([]);
  });

  it('changement de tuile agrandie sans tuile à hauteur de contenu : rien n’est figé', async () => {
    const wrapper = await mountGrid('profile');
    const reads = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get');

    await wrapper.setProps({ expanded: 'experience' });
    await wrapper.setProps({ expanded: 'status' });

    expect(reads).not.toHaveBeenCalled();
    expect(fitted(wrapper)).toEqual(['status']);
  });

  it('une autre tuile agrandie : aucune tuile ne suit son contenu', async () => {
    for (const expanded of ['profile', 'ai', 'recommendations'] as const) {
      const wrapper = await mountGrid(expanded);

      expect(fitted(wrapper), expanded).toEqual([]);
    }
  });
});
