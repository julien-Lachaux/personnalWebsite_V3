import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import { computeLayout } from '../../domain/layout.js';
import type { TileId, Zone } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Mosaïque (lot F6, D93) : toujours une section ouverte (`expanded` n'est jamais nul, le Profil au
// départ), tuiles placées par computeLayout, mesures sur clone hors écran, tuiles poussées hors zone
// inertes, nouvelles mesures (ResizeObserver, réglages de <html>, polices). La tuile ouverte n'a plus de
// bouton ; les autres émettent `select`. Le DOM de test ne calcule aucune mise en page : tailles de la
// zone et des clones simulées.

const TILES = ['profile', 'experience', 'projects', 'ai', 'recommendations'] as const;

/** Taille de la zone (racine de la mosaïque). */
let zone: Zone = { width: 1280, height: 788 };
/** Surface du texte du Profil (hauteur = surface / largeur) ; autres contenus de hauteur fixe. */
let profileArea = 200_000;
const OTHERS = 300;
/** Largeurs mesurées sur un clone, par tuile. */
let measured: string[] = [];
/** Clones mesurés : identifiants restants, parent, styles posés. */
let clones: { ids: number; parent: string; visibility: string; transform: string }[] = [];

function contentHeight(tile: TileId, width: number): number {
  return tile === 'profile' ? profileArea / width : OTHERS;
}

/** `ResizeObserver` de remplacement : éléments observés, déclenchement manuel. */
class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  observed: Element[] = [];
  disconnected = false;
  readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.last = this;
  }
  observe(element: Element): void {
    this.observed.push(element);
  }
  disconnect(): void {
    this.disconnected = true;
  }
  fire(entries: { target: Element; width: number; height: number }[]): void {
    this.callback(
      entries.map(
        ({ target, width, height }) =>
          ({ target, contentRect: { width, height } }) as unknown as ResizeObserverEntry,
      ),
      this as unknown as ResizeObserver,
    );
  }
}

/** `MutationObserver` de remplacement. */
class FakeMutationObserver {
  static last: FakeMutationObserver | null = null;
  target: Node | null = null;
  options: MutationObserverInit | null = null;
  disconnected = false;
  readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeMutationObserver.last = this;
  }
  observe(target: Node, options: MutationObserverInit): void {
    this.target = target;
    this.options = options;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

let fontsLoaded: () => void = () => undefined;
const mounted: VueWrapper[] = [];

beforeEach(() => {
  zone = { width: 1280, height: 788 };
  profileArea = 200_000;
  measured = [];
  clones = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('MutationObserver', FakeMutationObserver);
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      ready: new Promise<void>((resolve) => {
        fontsLoaded = resolve;
      }),
    },
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? zone.width : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('tile-grid') ? zone.height : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const tile = TILES.find((id) => this.classList.contains(`tile-grid__content--${id}`));
    const width = Number.parseFloat(this.style.width);
    if (tile !== undefined && this.style.left === '-99999px') {
      measured.push(`${tile}@${width}`);
      clones.push({
        ids: this.querySelectorAll('[id]').length + (this.id === '' ? 0 : 1),
        parent: this.parentElement?.className ?? '',
        visibility: this.style.visibility,
        transform: this.style.transform,
      });
      return { height: contentHeight(tile, width) } as DOMRect;
    }
    return { height: 0 } as DOMRect;
  });
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountGrid(expanded: TileId = 'profile', route = '/'): Promise<VueWrapper> {
  const wrapper = await mountSuspended(TileGrid, {
    route,
    props: { expanded },
    attachTo: document.body,
    slots: Object.fromEntries(
      TILES.map((id) => [
        id,
        () => h('div', { id: `contenu-${id}` }, [h('a', { href: `#${id}` }, `contenu ${id}`)]),
      ]),
    ),
  });
  mounted.push(wrapper);
  await nextTick();
  return wrapper;
}

function tile(wrapper: VueWrapper, id: TileId) {
  return wrapper.get(`[data-tile="${id}"]`);
}

function expectedRect(id: TileId, expanded: TileId) {
  const layout = computeLayout({
    zone,
    expanded,
    contentHeight: (tileId, innerWidth) =>
      Math.ceil(contentHeight(tileId, Math.min(innerWidth, 820)) + 0.5),
  });
  if (layout.mode !== 'mosaic') throw new Error('mosaïque attendue');
  const { x, y, width, height } = layout.tiles[id].rect;
  return `left: ${x}px; top: ${y}px; width: ${width}px; height: ${height}px;`;
}

describe('TileGrid : tuiles', () => {
  it('rend les cinq sections dans des tuiles nommées, fichier en titre, contenu en slot', async () => {
    const wrapper = await mountGrid();

    expect(
      wrapper.findAll('section.tile').map((section) => section.attributes('aria-label')),
    ).toEqual(['Profil', 'Expérience', 'Projets', 'IA', 'Recommandations']);
    expect(wrapper.findAll('.tile__title').map((title) => title.text())).toEqual([
      'profil.cv',
      'experience.log',
      'projets.md',
      'ia.md',
      'recommandations.md',
    ]);
    // D93 : la section ouverte (Profil) n'a pas de bouton ; les quatre autres ont « Agrandir … ».
    expect(
      wrapper.findAll('.tile__toggle').map((button) => button.attributes('aria-label')),
    ).toEqual([
      'Agrandir Expérience',
      'Agrandir Projets',
      'Agrandir IA',
      'Agrandir Recommandations',
    ]);
    for (const id of TILES) expect(tile(wrapper, id).text()).toContain(`contenu ${id}`);
  });

  it('barre de titre dans la langue de la page : les fichiers anglais (SPEC v8 § V8-2)', async () => {
    const wrapper = await mountGrid('profile', '/en');

    expect(wrapper.findAll('.tile__title').map((title) => title.text())).toEqual([
      'profile.cv',
      'experience.log',
      'projects.md',
      'ai.md',
      'recommendations.md',
    ]);
  });

  it('le bouton d’une tuile demande l’ouverture de sa section (événement `select`, D93)', async () => {
    const wrapper = await mountGrid();

    await tile(wrapper, 'recommendations').get('.tile__toggle').trigger('click');

    expect(wrapper.emitted('select')).toEqual([['recommendations']]);
    expect(wrapper.emitted('toggle')).toBeUndefined();
  });

  it('place chaque tuile selon computeLayout (desktop 1280, Profil ouvert au départ)', async () => {
    const wrapper = await mountGrid();

    for (const id of TILES) {
      expect(tile(wrapper, id).attributes('style')).toBe(expectedRect(id, 'profile'));
    }
  });

  it('section ouverte : plus de bouton sur sa tuile, classe de la tuile ouverte ; les autres en colonne latérale (aperçus)', async () => {
    const wrapper = await mountGrid('experience');

    const experience = tile(wrapper, 'experience');
    expect(experience.classes()).toContain('tile-grid__tile--expanded');
    // D93 : plus de bouton « Réduire » sur la tuile ouverte.
    expect(experience.find('.tile__toggle').exists()).toBe(false);
    for (const id of TILES) {
      expect(tile(wrapper, id).attributes('style')).toBe(expectedRect(id, 'experience'));
      expect(tile(wrapper, id).attributes('inert')).toBeUndefined();
    }
  });

  it('pas de place à côté (1024) : les autres tuiles sortent, inertes et masquées', async () => {
    zone = { width: 1024, height: 700 };
    const wrapper = await mountGrid('experience');

    expect(TILES.map((id) => tile(wrapper, id).classes().includes('tile-grid__tile--out'))).toEqual(
      [true, false, true, true, true],
    );
    for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
      expect(tile(wrapper, id).attributes('inert')).toBeDefined();
      expect(tile(wrapper, id).attributes('aria-hidden')).toBe('true');
    }
  });

  it('seule la section ouverte a un corps atteignable au clavier (tabindex 0) ; les aperçus non (D68) ; XP ne défile pas', async () => {
    const wrapper = await mountGrid();
    const others = TILES.filter((id) => id !== 'profile');

    // Au chargement, le Profil est la section ouverte.
    expect(tile(wrapper, 'profile').get('.tile__body').attributes('tabindex')).toBe('0');
    for (const id of others) {
      expect(
        tile(wrapper, id).get('.tile__body').attributes('tabindex'),
        `${id} aperçu`,
      ).toBeUndefined();
    }

    // Ouvre Projets, puis IA, puis Recos : chacune ouverte a le seul corps atteignable.
    for (const opened of ['projects', 'ai', 'recommendations'] as const) {
      await wrapper.setProps({ expanded: opened });
      await nextTick();
      expect(
        tile(wrapper, opened).get('.tile__body').attributes('tabindex'),
        `${opened} ouverte`,
      ).toBe('0');
      for (const id of TILES.filter((other) => other !== opened)) {
        expect(
          tile(wrapper, id).get('.tile__body').attributes('tabindex'),
          `${id} aperçu quand ${opened} ouverte`,
        ).toBeUndefined();
      }
    }

    // XP ne défile jamais (sa liste défile seule) ; les tuiles qui défilent ont la fade.
    expect(tile(wrapper, 'experience').find('.tile-grid__fade').exists()).toBe(false);
    expect(tile(wrapper, 'ai').find('.tile-grid__fade').exists()).toBe(true);
  });
});

describe('TileGrid : Profil', () => {
  it('contenu qui tient : taille normale, ni largeur imposée ni mise à l’échelle (D41)', async () => {
    const wrapper = await mountGrid();

    const content = tile(wrapper, 'profile').get('.tile-grid__content--profile');
    expect(content.attributes('style')).toBeUndefined();
    expect(tile(wrapper, 'profile').get('.tile__body').attributes('tabindex')).toBe('0');
  });

  it('contenu trop haut : aucune réduction, le Profil défile comme les autres tuiles', async () => {
    profileArea = 2_000_000;
    const wrapper = await mountGrid();

    expect(
      tile(wrapper, 'profile').get('.tile-grid__content--profile').attributes('style'),
    ).toBeUndefined();
    expect(tile(wrapper, 'profile').get('.tile__body').attributes('tabindex')).toBe('0');
    expect(tile(wrapper, 'profile').find('.tile-grid__fade').exists()).toBe(true);
  });
});

describe('TileGrid : aperçus de la colonne latérale (D68)', () => {
  it('XP ouverte : Profil, Projets, IA et Recos en aperçus (corps lu, non inerte, sans arrêt de tabulation)', async () => {
    const wrapper = await mountGrid('experience');

    for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
      const body = tile(wrapper, id).get('.tile__body');
      expect(body.attributes('inert'), id).toBeUndefined();
      expect(body.attributes('aria-hidden'), id).toBeUndefined();
      expect(body.attributes('tabindex'), id).toBeUndefined();
      expect(body.classes(), id).not.toContain('tile__body--scroll');
      expect(tile(wrapper, id).get('.tile__toggle').attributes('disabled'), id).toBeUndefined();
    }
    const body = tile(wrapper, 'experience').get('.tile__body');
    expect(body.attributes('inert')).toBeUndefined();
    expect(body.attributes('aria-hidden')).toBeUndefined();
  });

  it('Recos ouverte : Profil, XP, Projets et IA en aperçus, aucun corps inerte', async () => {
    const wrapper = await mountGrid('recommendations');

    expect(tile(wrapper, 'experience').get('.tile__body').attributes('inert')).toBeUndefined();
    expect(tile(wrapper, 'profile').get('.tile__body').attributes('inert')).toBeUndefined();
    expect(tile(wrapper, 'projects').get('.tile__body').attributes('inert')).toBeUndefined();
    expect(tile(wrapper, 'ai').get('.tile__body').attributes('inert')).toBeUndefined();
    expect(tile(wrapper, 'recommendations').get('.tile__body').attributes('inert')).toBeUndefined();
    // La tuile ouverte défile toujours au clavier.
    expect(tile(wrapper, 'recommendations').get('.tile__body').attributes('tabindex')).toBe('0');
  });

  it('colonne latérale : les quatre autres tuiles portent la marque (XP sans filtre, SPEC v7 § 13.6)', async () => {
    const side = (wrapper: VueWrapper) =>
      TILES.filter((id) => tile(wrapper, id).classes().includes('tile-grid__tile--side'));

    expect(side(await mountGrid())).toEqual(['experience', 'projects', 'ai', 'recommendations']);
    expect(side(await mountGrid('recommendations'))).toEqual([
      'profile',
      'experience',
      'projects',
      'ai',
    ]);
    expect(side(await mountGrid('experience'))).toEqual([
      'profile',
      'projects',
      'ai',
      'recommendations',
    ]);
  });

  it('le bouton de chaque aperçu demande l’ouverture de sa section', async () => {
    const wrapper = await mountGrid('experience');

    for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
      await tile(wrapper, id).get('.tile__toggle').trigger('click');
    }

    expect(wrapper.emitted('select')).toEqual([
      ['profile'],
      ['projects'],
      ['ai'],
      ['recommendations'],
    ]);
  });

  it('le bouton d’une tuile de la colonne latérale demande l’ouverture de sa section', async () => {
    const wrapper = await mountGrid('experience');

    await tile(wrapper, 'recommendations').get('.tile__toggle').trigger('click');

    expect(wrapper.emitted('select')).toEqual([['recommendations']]);
  });

  it('avec colonne latérale (1280) : aucun corps inerte, aucune tuile poussée', async () => {
    const wrapper = await mountGrid();

    for (const id of TILES) {
      expect(tile(wrapper, id).get('.tile__body').attributes('inert')).toBeUndefined();
      expect(tile(wrapper, id).classes().includes('tile-grid__tile--out')).toBe(false);
    }
  });
});

describe('TileGrid : mesures', () => {
  it('mesure sur un clone hors écran sans identifiant, retiré aussitôt', async () => {
    const wrapper = await mountGrid();

    expect(clones.length).toBeGreaterThan(0);
    for (const clone of clones) {
      expect(clone).toEqual({
        ids: 0,
        parent: expect.stringContaining('tile-grid') as string,
        visibility: 'hidden',
        transform: 'none',
      });
    }
    // D93 : plus de groupes de colonnes ; les cinq tuiles sont directement dans la grille, dans
    // l'ordre des sections (TILE_ORDER), et aucun clone n'est resté.
    expect(wrapper.get('.tile-grid').element.children).toHaveLength(5);
    expect(wrapper.find('#contenu-profile').exists()).toBe(true);
  });

  it('observe la zone et les contenus mesurés (Profil et Recos), puis s’en détache au démontage', async () => {
    const wrapper = await mountGrid();
    const observer = FakeResizeObserver.last!;
    const attributes = FakeMutationObserver.last!;

    expect(observer.observed).toEqual([
      wrapper.get('.tile-grid').element,
      wrapper.get('.tile-grid__content--profile').element,
      wrapper.get('.tile-grid__content--recommendations').element,
    ]);
    expect(attributes.target).toBe(document.documentElement);
    expect(attributes.options).toEqual({
      attributes: true,
      attributeFilter: ['data-text-size', 'data-font', 'data-spacing'],
    });

    wrapper.unmount();
    mounted.splice(0);
    expect(observer.disconnected).toBe(true);
    expect(attributes.disconnected).toBe(true);
  });

  it('zone redimensionnée : nouvelle mise en page', async () => {
    const wrapper = await mountGrid();

    zone = { width: 1920, height: 1000 };
    FakeResizeObserver.last!.fire([
      { target: wrapper.get('.tile-grid').element, width: 1920, height: 1000 },
    ]);
    await nextTick();

    expect(tile(wrapper, 'experience').attributes('style')).toBe(
      expectedRect('experience', 'profile'),
    );
  });

  it('contenu qui change de hauteur à largeur égale : remesuré ; qui change de largeur : rien', async () => {
    const wrapper = await mountGrid();
    const target = wrapper.get('.tile-grid__content--recommendations').element;
    const observer = FakeResizeObserver.last!;
    observer.fire([{ target, width: 380, height: 300 }]);
    measured = [];

    observer.fire([{ target, width: 400, height: 320 }]);
    expect(measured).toEqual([]);

    observer.fire([{ target, width: 400, height: 340 }]);
    expect(measured.length).toBeGreaterThan(0);
  });

  it('contenu masqué par un aperçu limité (0 × 0) : aucune remesure', async () => {
    const wrapper = await mountGrid();
    const target = wrapper.get('.tile-grid__content--profile').element;
    const observer = FakeResizeObserver.last!;
    observer.fire([{ target, width: 370, height: 900 }]);
    measured = [];

    observer.fire([{ target, width: 0, height: 0 }]);

    expect(measured).toEqual([]);
  });

  it('observateur déclenché après le démontage : rien (garde racine nulle)', async () => {
    const wrapper = await mountGrid();
    const gridElement = wrapper.get('.tile-grid').element;
    const observer = FakeResizeObserver.last!;
    wrapper.unmount();
    mounted.splice(0);
    measured = [];

    observer.fire([{ target: gridElement, width: 1920, height: 1000 }]);
    await nextTick();

    expect(measured).toEqual([]);
  });

  it('réglage du texte changé sur <html> : remesuré', async () => {
    await mountGrid();
    measured = [];

    FakeMutationObserver.last!.callback();

    expect(measured.length).toBeGreaterThan(0);
  });

  it('polices chargées : remesuré, sauf après le démontage', async () => {
    const wrapper = await mountGrid();
    profileArea = 220_000;
    fontsLoaded();
    await nextTick();
    await nextTick();

    expect(tile(wrapper, 'profile').attributes('style')).toBe(expectedRect('profile', 'profile'));
    // 220000 / 820 = 268,3 → 269 (arrondi, + 0,5 px de décor) + 48 de barre et bordures.
    expect(tile(wrapper, 'profile').attributes('style')).toContain('height: 317px');
  });

  it('polices chargées après le démontage : rien n’est mesuré', async () => {
    const wrapper = await mountGrid();
    wrapper.unmount();
    mounted.splice(0);
    measured = [];

    fontsLoaded();
    await Promise.resolve();
    await Promise.resolve();

    expect(measured).toEqual([]);
  });

  it('premier placement sans animation (classe `--instant`)', async () => {
    const wrapper = await mountGrid();

    expect(wrapper.get('.tile-grid').classes()).toContain('tile-grid--instant');
  });
});
