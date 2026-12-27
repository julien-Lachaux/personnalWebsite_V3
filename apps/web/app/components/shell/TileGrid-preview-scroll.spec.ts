import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import type { TileId } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Aperçu limité qui défile (lot 136, P136-1, décision provisoire de l'orchestrateur, WCAG 2.1.1) : au
// texte agrandi ou espacé, l'aperçu de la colonne latérale défile ; il devient alors une région atteignable
// au clavier (`tabindex="0"`, `role="region"`, nom tiré du titre de la tuile). Quand il ne défile pas
// (contenu rogné sans barre, ou qui tient), il n'a ni arrêt de tabulation, ni rôle, ni nom. Il ne contient
// jamais lui-même de lien ni de bouton. Le DOM de test ne calcule aucune mise en page : défilement et
// styles simulés.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;
/** Tuiles qui fournissent un aperçu, sauf dans le test qui en prive une. */
const PREVIEWED = TILES;
/** Deux tuiles agrandies à tour de rôle : à elles deux, les quatre aperçus passent en colonne. */
const EXPANSIONS = ['recommendations', 'profile'] as const;
/** Titres des tuiles (`shell.headings`, français : langue de test). */
const HEADINGS: Record<(typeof PREVIEWED)[number], string> = {
  profile: 'Profil',
  experience: 'Expérience',
  projects: 'Projets',
  ai: 'IA',
  recommendations: 'Recommandations',
};

/** `ResizeObserver` de remplacement : éléments observés, déclenchement manuel. */
class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  readonly observed: Element[] = [];
  readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }
  observe = (target: Element): void => {
    this.observed.push(target);
  };
  unobserve = vi.fn();
  disconnect = vi.fn();
  /** Rapporte une taille de `target` (sans changement de largeur : aucune remesure). */
  fire(target: Element): void {
    this.callback(
      [
        {
          target,
          contentRect: { width: 300, height: 100 },
          borderBoxSize: [{ blockSize: 100, inlineSize: 300 }],
        } as unknown as ResizeObserverEntry,
      ],
      this,
    );
  }
}

/** `MutationObserver` de remplacement : rappel gardé, déclenchement manuel. */
class FakeMutationObserver {
  static last: FakeMutationObserver | null = null;
  readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeMutationObserver.last = this;
  }
  observe = vi.fn();
  disconnect = vi.fn();
}

/** Ce que le navigateur dirait de l'aperçu : réglage du défilement et hauteurs du contenu et de la boîte. */
const preview = { overflowY: 'auto', scrollHeight: 300, clientHeight: 200 };

const mounted: VueWrapper[] = [];
let fontsReady: () => void;

beforeEach(() => {
  Object.assign(preview, { overflowY: 'auto', scrollHeight: 300, clientHeight: 200 });
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('MutationObserver', FakeMutationObserver);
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
    if (this.classList.contains('tile-grid')) return 788;
    return this.hasAttribute('data-preview') ? preview.clientHeight : 0;
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-preview') ? preview.scrollHeight : 0;
    },
  });
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) =>
    element.hasAttribute('data-preview')
      ? ({ overflowY: preview.overflowY } as CSSStyleDeclaration)
      : real(element, pseudo),
  );
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountGrid(
  expanded: TileId = 'recommendations',
  previewed: readonly TileId[] = PREVIEWED,
): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    props: { expanded },
    attachTo: document.body,
    slots: {
      ...Object.fromEntries(TILES.map((id) => [id, () => h('p', id)])),
      ...Object.fromEntries(previewed.map((id) => [`${id}-preview`, () => h('p', `aperçu ${id}`)])),
    },
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function previewOf(wrapper: VueWrapper, id: TileId): HTMLElement {
  return wrapper.get(`[data-tile="${id}"] [data-preview]`).element as HTMLElement;
}

describe('TileGrid : aperçu qui défile, région atteignable au clavier (P136-1)', () => {
  it.each(PREVIEWED)('%s : un aperçu qui défile est une région nommée de la tuile', async (id) => {
    const wrapper = await mountGrid(id === 'recommendations' ? 'profile' : 'recommendations');

    const element = previewOf(wrapper, id);
    expect(element.getAttribute('tabindex')).toBe('0');
    expect(element.getAttribute('role')).toBe('region');
    expect(element.getAttribute('aria-label')).toBe(HEADINGS[id]);
    // Aucun contrôle dans l'aperçu : la région est le seul arrêt.
    expect(
      element.querySelector('a[href], button, input, select, textarea, [tabindex]'),
    ).toBeNull();
  });

  it('une tuile sans aperçu limité n’a aucune région', async () => {
    const wrapper = await mountGrid(
      'profile',
      PREVIEWED.filter((id) => id !== 'ai'),
    );

    expect(wrapper.get('[data-tile="ai"]').classes()).toContain('tile-grid__tile--side');
    expect(wrapper.findAll('[data-tile="ai"] [data-preview]')).toHaveLength(0);
    expect(wrapper.findAll('[role="region"]')).toHaveLength(3);
  });

  it.each([
    ['rogné sans défilement (réglage « hidden »)', { overflowY: 'hidden' }],
    ['dont le contenu tient dans la boîte', { scrollHeight: 200 }],
  ])('un aperçu %s n’a ni arrêt, ni rôle, ni nom', async (_label, change) => {
    Object.assign(preview, change);

    for (const expanded of EXPANSIONS) {
      const wrapper = await mountGrid(expanded);
      for (const id of PREVIEWED.filter((tile) => tile !== expanded)) {
        const element = previewOf(wrapper, id);
        expect(element.hasAttribute('tabindex'), id).toBe(false);
        expect(element.hasAttribute('role'), id).toBe(false);
        expect(element.hasAttribute('aria-label'), id).toBe(false);
      }
      mounted.splice(mounted.indexOf(wrapper), 1);
      wrapper.unmount();
    }
  });

  it('la région suit le défilement : une taille d’aperçu rapportée par l’observateur la pose et la retire', async () => {
    Object.assign(preview, { scrollHeight: 200 });
    const wrapper = await mountGrid();
    const element = previewOf(wrapper, 'profile');
    expect(element.hasAttribute('tabindex')).toBe(false);

    preview.scrollHeight = 300;
    FakeResizeObserver.last!.fire(element);
    await nextTick();
    expect(element.getAttribute('tabindex')).toBe('0');

    preview.scrollHeight = 200;
    FakeResizeObserver.last!.fire(element);
    await nextTick();
    expect(element.hasAttribute('tabindex')).toBe(false);
  });

  it('chaque aperçu est observé une seule fois', async () => {
    for (const expanded of EXPANSIONS) {
      const wrapper = await mountGrid(expanded);
      const observer = FakeResizeObserver.last!;
      const side = PREVIEWED.filter((id) => id !== expanded);
      for (const id of side) observer.fire(previewOf(wrapper, id));
      await nextTick();

      for (const id of side) {
        expect(
          observer.observed.filter((target) => target === previewOf(wrapper, id)),
        ).toHaveLength(1);
      }
      mounted.splice(mounted.indexOf(wrapper), 1);
      wrapper.unmount();
    }
  });

  it('un réglage d’affichage de <html> (taille du texte, espacement) remet la région à jour', async () => {
    Object.assign(preview, { overflowY: 'hidden' });
    const wrapper = await mountGrid();
    const element = previewOf(wrapper, 'experience');
    expect(element.hasAttribute('tabindex')).toBe(false);

    preview.overflowY = 'auto';
    FakeMutationObserver.last!.callback();
    await nextTick();
    expect(element.getAttribute('tabindex')).toBe('0');

    preview.overflowY = 'hidden';
    FakeMutationObserver.last!.callback();
    await nextTick();
    expect(element.hasAttribute('tabindex')).toBe(false);
  });

  it('les polices chargées remettent la région à jour', async () => {
    const ready = new Promise<void>((resolve) => {
      fontsReady = resolve;
    });
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } });
    Object.assign(preview, { scrollHeight: 200 });
    const wrapper = await mountGrid();
    const element = previewOf(wrapper, 'ai');
    expect(element.hasAttribute('tabindex')).toBe(false);

    preview.scrollHeight = 300;
    fontsReady();
    await ready;
    await nextTick();
    expect(element.getAttribute('tabindex')).toBe('0');
  });

  it('sans colonne latérale (1024 px), plus d’aperçu donc plus de région', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('tile-grid') ? 1024 : 0;
    });
    const wrapper = await mountGrid();
    expect(wrapper.findAll('.tile-grid__tile--side')).toHaveLength(0);
    expect(wrapper.findAll('[data-preview]')).toHaveLength(0);
    expect(wrapper.findAll('[role="region"]')).toHaveLength(0);
  });
});
