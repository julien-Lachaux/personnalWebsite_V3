import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef, type PropType, type ShallowRef } from 'vue';

import type { MosaicLayout, TileId, TileLayout } from '../../domain/layout-types.js';
import { tabStops, useTileFocusOrder } from './useTileFocusOrder.js';

// RA-2 (WCAG 2.4.3, décision de Julien du 11 déc. 2026) : une tuile agrandie, Tab et Maj+Tab suivent
// l'ordre visuel des tuiles aux frontières de tuile, l'ordre du document ailleurs. jsdom ne calcule pas la
// visibilité : `checkVisibility` est remplacé par l'attribut `data-hidden`.

const TILES: readonly TileId[] = ['profile', 'status', 'experience', 'ai', 'recommendations'];

const mounted: VueWrapper[] = [];
const elements: HTMLElement[] = [];

const Probe = defineComponent({
  props: { run: { type: Function as PropType<() => void>, required: true } },
  setup: (props) => {
    props.run();
    return () => h('div');
  },
});

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'checkVisibility', {
    configurable: true,
    value(this: HTMLElement) {
      return this.closest('[data-hidden]') === null;
    },
  });
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const element of elements.splice(0)) element.remove();
});

/** Mise en page : tuile agrandie et tuiles visibles, une colonne chacune dans l'ordre de `columns`. */
function layoutOf(expanded: TileId | null, columns: readonly TileId[]): MosaicLayout {
  const tiles = Object.fromEntries(
    TILES.map((id): [TileId, TileLayout] => {
      const index = columns.indexOf(id);
      return [
        id,
        {
          id,
          rect: { x: index * 100, y: 0, width: 90, height: 90 },
          visible: index >= 0,
          placement: 'mosaic',
          push: null,
        },
      ];
    }),
  ) as Record<TileId, TileLayout>;
  return {
    mode: 'mosaic',
    columns: 3,
    area: { x: 0, y: 0, width: 1000, height: 800 },
    expanded,
    tiles,
  };
}

interface Page {
  before: HTMLButtonElement;
  after: HTMLButtonElement;
  /** Boutons de chaque tuile, dans l'ordre du document. */
  stops: Record<TileId, HTMLButtonElement[]>;
  layout: ShallowRef<MosaicLayout | null>;
}

/** Page : un bouton avant la mosaïque, la mosaïque (deux boutons par tuile), un bouton après. */
async function setup(layout: MosaicLayout | null): Promise<Page> {
  const before = document.createElement('button');
  const after = document.createElement('button');
  const grid = document.createElement('div');
  const stops = {} as Record<TileId, HTMLButtonElement[]>;
  for (const id of TILES) {
    const tile = document.createElement('div');
    tile.dataset['tile'] = id;
    stops[id] = [document.createElement('button'), document.createElement('button')];
    tile.append(...stops[id]);
    grid.append(tile);
  }
  document.body.append(before, grid, after);
  elements.push(before, grid, after);
  const current = shallowRef(layout);
  mounted.push(
    await mountSuspended(Probe, {
      props: { run: () => useTileFocusOrder(shallowRef(grid), current) },
    }),
  );
  return { before, after, stops, layout: current };
}

/** Appui sur Tab (Maj+Tab) depuis l'élément actif ; vrai si l'action par défaut est empêchée. */
function press(shift = false, key = 'Tab'): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    shiftKey: shift,
    bubbles: true,
    cancelable: true,
  });
  document.activeElement!.dispatchEvent(event);
  return event.defaultPrevented;
}

/** Ordre visuel avec colonne latérale (D42) : IA agrandie, XP, Profil, Statut, Recos. */
const SIDE: readonly TileId[] = ['ai', 'experience', 'profile', 'status', 'recommendations'];

describe('tabStops', () => {
  it('garde les arrêts affichés, hors zone inerte, dans l’ordre du document', () => {
    const container = document.createElement('div');
    container.innerHTML = [
      '<a href="#a" id="lien"></a>',
      '<a id="ancre-sans-href"></a>',
      '<button id="bouton"></button>',
      '<button id="inactif" disabled></button>',
      '<button id="hors-tab" tabindex="-1"></button>',
      '<div inert><button id="inerte"></button></div>',
      '<div data-hidden><button id="masque"></button></div>',
      '<input id="champ" />',
      '<input id="champ-inactif" disabled />',
      '<select id="liste"></select>',
      '<select id="liste-inactive" disabled></select>',
      '<textarea id="texte"></textarea>',
      '<textarea id="texte-inactif" disabled></textarea>',
      '<div tabindex="0" id="zone"></div>',
    ].join('');
    document.body.append(container);
    elements.push(container);
    expect(tabStops(container).map((element) => element.id)).toEqual([
      'lien',
      'bouton',
      'champ',
      'liste',
      'texte',
      'zone',
    ]);
  });
});

describe('useTileFocusOrder', () => {
  it('vue d’ensemble : rien n’est intercepté', async () => {
    const { stops } = await setup(layoutOf(null, TILES));
    stops.status[1]!.focus();
    expect(press()).toBe(false);
    expect(document.activeElement).toBe(stops.status[1]);
  });

  it('avant le premier placement (aucune mise en page) : rien n’est intercepté', async () => {
    const { stops } = await setup(null);
    stops.ai[1]!.focus();
    expect(press()).toBe(false);
    expect(document.activeElement).toBe(stops.ai[1]);
  });

  it('autre touche que Tab : rien', async () => {
    const { stops } = await setup(layoutOf('ai', SIDE));
    stops.ai[1]!.focus();
    expect(press(false, 'Enter')).toBe(false);
    expect(document.activeElement).toBe(stops.ai[1]);
  });

  it('vers un autre arrêt de la même tuile : le navigateur garde la main', async () => {
    const { stops } = await setup(layoutOf('ai', SIDE));
    stops.ai[0]!.focus();
    expect(press()).toBe(false);
    stops.ai[1]!.focus();
    expect(press(true)).toBe(false);
    expect(document.activeElement).toBe(stops.ai[1]);
  });

  it('Tab au dernier arrêt d’une tuile : premier arrêt de la tuile suivante dans l’ordre visuel', async () => {
    const { stops } = await setup(layoutOf('ai', SIDE));
    stops.ai[1]!.focus();
    expect(press()).toBe(true);
    expect(document.activeElement).toBe(stops.experience[0]);
    stops.experience[1]!.focus();
    expect(press()).toBe(true);
    expect(document.activeElement).toBe(stops.profile[0]);
    stops.status[1]!.focus();
    expect(press()).toBe(true);
    expect(document.activeElement).toBe(stops.recommendations[0]);
  });

  it('Maj+Tab au premier arrêt d’une tuile : dernier arrêt de la tuile précédente', async () => {
    const { stops } = await setup(layoutOf('ai', SIDE));
    stops.experience[0]!.focus();
    expect(press(true)).toBe(true);
    expect(document.activeElement).toBe(stops.ai[1]);
    stops.profile[0]!.focus();
    expect(press(true)).toBe(true);
    expect(document.activeElement).toBe(stops.experience[1]);
  });

  it('passe une tuile sans arrêt atteignable', async () => {
    const { stops } = await setup(layoutOf('ai', SIDE));
    for (const stop of stops.experience) stop.disabled = true;
    stops.ai[1]!.focus();
    expect(press()).toBe(true);
    expect(document.activeElement).toBe(stops.profile[0]);
  });

  it('au bout de l’ordre visuel : départ du dernier arrêt de la mosaïque, sans empêcher Tab', async () => {
    const { stops } = await setup(layoutOf('status', ['status', 'profile']));
    stops.profile[1]!.focus();
    expect(press()).toBe(false);
    // Dernier arrêt de la mosaïque dans l'ordre du document (Recos, présente et non inerte ici).
    expect(document.activeElement).toBe(stops.recommendations[1]);
  });

  it('au début de l’ordre visuel, Maj+Tab : départ du premier arrêt de la mosaïque', async () => {
    const { stops } = await setup(layoutOf('ai', SIDE));
    stops.ai[0]!.focus();
    expect(press(true)).toBe(false);
    expect(document.activeElement).toBe(stops.profile[0]);
  });

  it('entrée par Tab depuis l’extérieur : premier arrêt dans l’ordre visuel', async () => {
    const { before, stops } = await setup(layoutOf('ai', SIDE));
    before.focus();
    expect(press()).toBe(false);
    stops.profile[0]!.focus();
    expect(document.activeElement).toBe(stops.ai[0]);
  });

  it('entrée par Maj+Tab depuis l’extérieur : dernier arrêt dans l’ordre visuel', async () => {
    const { after, stops } = await setup(layoutOf('recommendations', ['recommendations', 'ai']));
    after.focus();
    expect(press(true)).toBe(false);
    stops.recommendations[1]!.focus();
    expect(document.activeElement).toBe(stops.ai[1]);
  });

  it('entrée déjà sur le bon arrêt : il garde le focus, et l’entrée est consommée', async () => {
    const { before, stops } = await setup(layoutOf('profile', TILES));
    before.focus();
    press();
    stops.profile[0]!.focus();
    expect(document.activeElement).toBe(stops.profile[0]);
    stops.status[0]!.focus();
    expect(document.activeElement).toBe(stops.status[0]);
  });

  it('entrée sans Tab (clic, onglet de la barre du haut) : focus inchangé', async () => {
    const { before, stops } = await setup(layoutOf('ai', SIDE));
    before.focus();
    stops.profile[0]!.focus();
    expect(document.activeElement).toBe(stops.profile[0]);
  });

  it('Tab appliqué hors de la mosaïque : une entrée plus tard n’est pas redirigée', async () => {
    const { before, stops } = await setup(layoutOf('ai', SIDE));
    before.focus();
    press();
    await new Promise((resolve) => setTimeout(resolve, 0));
    stops.profile[0]!.focus();
    expect(document.activeElement).toBe(stops.profile[0]);
  });

  it('suit la mise en page courante', async () => {
    const { stops, layout } = await setup(layoutOf(null, TILES));
    layout.value = layoutOf('ai', SIDE);
    stops.ai[1]!.focus();
    expect(press()).toBe(true);
    expect(document.activeElement).toBe(stops.experience[0]);
  });

  it('démonté : plus rien n’est intercepté', async () => {
    const { before, stops } = await setup(layoutOf('ai', SIDE));
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    stops.ai[1]!.focus();
    expect(press()).toBe(false);
    expect(document.activeElement).toBe(stops.ai[1]);
    before.focus();
    press();
    stops.profile[0]!.focus();
    expect(document.activeElement).toBe(stops.profile[0]);
  });
});
