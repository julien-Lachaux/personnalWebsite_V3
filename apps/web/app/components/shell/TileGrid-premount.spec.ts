/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import postcss, { type AtRule, type Rule } from 'postcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';

import {
  BREAKPOINTS,
  EXPANDED_MAX_WIDTH,
  GAP,
  SIDE_MIN_WIDTH,
  TILE_ORDER,
  computeLayout,
} from '../../domain/layout.js';
import type { MosaicLayout, Rect, TileId, Zone } from '../../domain/layout-types.js';
import TileGrid from './TileGrid.vue';

// Mosaïque avant le montage (D49, F11-02, D93) : la CSS de `TileGrid` dessine la même disposition que montée
// — toujours une section ouverte, le Profil au chargement — avant que `computeLayout` ne place les tuiles ;
// le montage ne doit rien déplacer. Garde-fou côté Vitest : les règles de la page générée (grille, requêtes
// média) sont lues dans le bloc <style> livré, évaluées pour un balayage de zones (pistes de la grille,
// `round()`, `max()`, `min()`, pourcentages), et chaque rectangle obtenu est comparé à celui de
// `computeLayout` avec `expanded: 'profile'`. Contrat de la CSS pré-montage :
// - à partir de 1244 px (2 × GAP + EXPANDED_MAX_WIDTH + GAP + SIDE_MIN_WIDTH) : grille de 2 colonnes
//   `868px 1fr` et 4 rangées `1fr` chacune — le Profil en `1 / 1 / 5 / 2` à la hauteur de son contenu
//   plafonnée (`align-self: start; max-height: 100%`), les quatre autres dans la colonne de droite, une
//   par rangée, dans l'ordre des sections ;
// - de 1024 à 1243 px : une colonne `min(868px, 100%)` centrée (`justify-content: center`), le Profil seul,
//   les quatre autres `display: none` (poussées hors zone au montage) ;
// - sous 1024 px : pas de grille, les cinq tuiles dans le flux (comme avant).
// Le parcours `test/hydration-shift.e2e.ts` refait la comparaison dans le navigateur.

const PREMOUNT = '.tile-grid:not(.tile-grid--placed)';

/** Seuil de la colonne latérale (px) : 2 × GAP + EXPANDED_MAX_WIDTH + GAP + SIDE_MIN_WIDTH. */
const SIDE_THRESHOLD = 2 * GAP + EXPANDED_MAX_WIDTH + GAP + SIDE_MIN_WIDTH;

const style = (() => {
  const source = readFileSync(join(import.meta.dirname, 'TileGrid.vue'), 'utf8');
  const block = /<style scoped>([\s\S]*?)<\/style>/.exec(source);
  if (block?.[1] === undefined) throw new Error('aucun bloc <style scoped> dans TileGrid.vue');
  return postcss.parse(block[1]);
})();

/**
 * Vrai si la requête média `params` (min-width / max-width en px, `scripting`, jointes par `and`)
 * vaut à `width` avec `jsActive` (JavaScript actif dans la page : `(scripting: none)` est alors
 * faux).
 */
function mediaMatches(params: string, width: number, jsActive = true): boolean {
  const parts = params.split(' and ');
  return parts.every((part) => {
    const scripting = /^\(scripting: (none|enabled)\)$/.exec(part.trim());
    if (scripting !== null) return scripting[1] === 'enabled' ? jsActive : !jsActive;
    const found = /^\((min|max)-width: (\d+)px\)$/.exec(part.trim());
    if (found === null) throw new Error(`requête média non lue : ${params}`);
    const limit = Number(found[2]);
    return found[1] === 'min' ? width >= limit : width <= limit;
  });
}

/**
 * Déclarations des règles dont la liste de sélecteurs contient `selector` et qui s'appliquent à la largeur `width`, dans l'ordre de la feuille :
 * `pick` choisit, pour une propriété déclarée plusieurs fois, la dernière (celle du navigateur) ou la
 * première (le repli).
 */
function declarations(
  selector: string,
  width: number,
  pick: 'last' | 'first' = 'last',
  jsActive = true,
): Record<string, string> {
  const result: Record<string, string> = {};
  style.walkRules((rule: Rule) => {
    if (!rule.selectors.includes(selector)) return;
    const parent = rule.parent;
    if (parent?.type === 'atrule' && !mediaMatches((parent as AtRule).params, width, jsActive))
      return;
    const seen = new Set<string>();
    rule.walkDecls((declaration) => {
      if (pick === 'first' && seen.has(declaration.prop)) return;
      seen.add(declaration.prop);
      result[declaration.prop] = declaration.value;
    });
  });
  return result;
}

/** Morceaux de premier niveau d'une valeur séparés par des espaces (hors parenthèses). */
function topLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value.trim()) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (/\s/.test(char) && depth === 0) {
      if (current !== '') parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current !== '') parts.push(current);
  return parts;
}

/**
 * Valeur en px d'une expression CSS : nombres en px ou en %, `+ - * /`, parenthèses, `calc()`,
 * `max()`, `min()`, `round(a, b)` (au plus proche, à égalité vers +∞, comme `Math.round`).
 */
function evaluate(expression: string, percentBase: number): number {
  const tokens = expression.match(/\d+(?:\.\d+)?(?:px|%)?|[a-z]+|[()+\-*/,]/g) ?? [];
  let index = 0;
  const peek = (): string | undefined => tokens[index];
  const next = (): string => {
    const token = tokens[index++];
    if (token === undefined) throw new Error(`expression incomplète : ${expression}`);
    return token;
  };
  const consume = (token: string): void => {
    if (next() !== token) throw new Error(`« ${token} » attendu dans ${expression}`);
  };
  const sum = (): number => {
    let value = product();
    while (peek() === '+' || peek() === '-') {
      value = next() === '+' ? value + product() : value - product();
    }
    return value;
  };
  const product = (): number => {
    let value = factor();
    while (peek() === '*' || peek() === '/') {
      value = next() === '*' ? value * factor() : value / factor();
    }
    return value;
  };
  const args = (): number[] => {
    consume('(');
    const values = [sum()];
    while (peek() === ',') {
      next();
      values.push(sum());
    }
    consume(')');
    return values;
  };
  const factor = (): number => {
    const token = next();
    if (token === '(') {
      const value = sum();
      consume(')');
      return value;
    }
    if (token === '-') return -factor();
    if (token === 'calc') return args()[0]!;
    if (token === 'max') return Math.max(...args());
    if (token === 'min') return Math.min(...args());
    if (token === 'round') {
      const [value, step] = args();
      return Math.round(value! / step!) * step!;
    }
    if (token.endsWith('%')) return (Number.parseFloat(token) * percentBase) / 100;
    if (/^\d/.test(token)) return Number.parseFloat(token);
    throw new Error(`jeton non lu « ${token} » dans ${expression}`);
  };
  const value = sum();
  if (index !== tokens.length) throw new Error(`fin inattendue de ${expression}`);
  return value;
}

/** Tailles des pistes d'une grille (`Npx`, expressions, `Nfr`) dans une place de `size` px. */
function tracks(template: string, size: number, gap: number): number[] {
  const parts = topLevel(template);
  const fixed = parts.map((part) => (part.endsWith('fr') ? null : evaluate(part, size)));
  const fractions = parts.map((part) => (part.endsWith('fr') ? Number.parseFloat(part) : 0));
  const free =
    size -
    gap * (parts.length - 1) -
    fixed.reduce<number>((total, value) => total + (value ?? 0), 0);
  const totalFr = fractions.reduce((total, value) => total + value, 0);
  return fixed.map((value, i) => value ?? (free * fractions[i]!) / totalFr);
}

/** Début et longueur des pistes `[start, end)` (lignes de grille numérotées depuis 1). */
function span(sizes: number[], gap: number, start: number, end: number): [number, number] {
  const before = sizes.slice(0, start - 1).reduce((total, value) => total + value + gap, 0);
  const inside = sizes.slice(start - 1, end - 1).reduce((total, value) => total + value, 0);
  return [before, inside + gap * (end - start - 1)];
}

/**
 * Rectangles des tuiles que la CSS de la page générée dessine dans `zone` ; `null` pour une tuile invisible
 * (poussée hors zone), ou la fonction rend `null` sous 1024 px (pas de grille).
 */
function cssRects(zone: Zone, pick: 'last' | 'first' = 'last'): Record<TileId, Rect | null> | null {
  const grid = declarations(PREMOUNT, zone.width, pick);
  if (grid['display'] !== 'grid') return null;
  const gap = evaluate(grid['gap']!, zone.width);
  const padding = evaluate(grid['padding']!, zone.width);
  const inline = topLevel(grid['padding-inline'] ?? `${padding}px`);
  const left = evaluate(inline[0]!, zone.width);
  const right = evaluate(inline[1] ?? inline[0]!, zone.width);
  const contentWidth = zone.width - left - right;
  const contentHeight = zone.height - 2 * padding;
  const columns = tracks(grid['grid-template-columns']!, contentWidth, gap);
  const rows = tracks(grid['grid-template-rows'] ?? '1fr', contentHeight, gap);
  // `justify-content: center` (Profil seul centré de 1024 à 1243 px) : décalage du contenu, arrondi comme
  // `computeLayout` (Math.round).
  const justify = grid['justify-content'] ?? 'start';
  const used = columns.reduce((total, value) => total + value, 0) + gap * (columns.length - 1);
  const offsetX = justify === 'center' ? Math.round(Math.max(0, contentWidth - used) / 2) : 0;

  const rects = {} as Record<TileId, Rect | null>;
  for (const id of TILE_ORDER) {
    const tile = declarations(`${PREMOUNT} [data-tile='${id}']`, zone.width, pick);
    if (tile['display'] === 'none') {
      rects[id] = null;
      continue;
    }
    const area = tile['grid-area'];
    if (area === undefined) throw new Error(`grid-area absente pour ${id} à ${zone.width} px`);
    const [rowStart, columnStart, rowEnd, columnEnd] = area.split('/').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    const [sx, width] = span(columns, gap, columnStart, columnEnd);
    const [sy, height] = span(rows, gap, rowStart, rowEnd);
    // Hauteur de contenu plafonnée : `max-height: 100%` résolu contre la hauteur de la grille.
    const capped =
      tile['max-height'] === undefined
        ? height
        : Math.min(height, evaluate(tile['max-height'], contentHeight));
    rects[id] = { x: left + offsetX + sx, y: padding + sy, width, height: capped };
  }
  return rects;
}

/** `computeLayout` avec le Profil ouvert, hauteurs de contenu inconnues (plafonds). */
function layoutOf(zone: Zone): MosaicLayout {
  const layout = computeLayout({ zone, expanded: 'profile', contentHeight: () => undefined });
  if (layout.mode !== 'mosaic') throw new Error(`mosaïque attendue à ${zone.width} px`);
  return layout;
}

function layoutRects(zone: Zone): Record<TileId, Rect> {
  const layout = layoutOf(zone);
  return Object.fromEntries(TILE_ORDER.map((id) => [id, layout.tiles[id].rect])) as Record<
    TileId,
    Rect
  >;
}

const WIDTHS = [
  1024, 1025, 1100, 1199, 1243, 1244, 1245, 1280, 1439, 1440, 1441, 1555, 1920, 2561, 3440,
];
const HEIGHTS = [401, 555, 712, 788, 1001, 1384];

describe('TileGrid avant le montage : CSS de la page générée et computeLayout (D49, D93)', () => {
  it('évaluateur : pourcentages, round(), max(), min(), pistes en fr (témoins)', () => {
    expect(evaluate('round((100% - 12px) * 0.5, 1px)', 25)).toBe(7);
    expect(evaluate('round((100% - 12px) * 0.5, 1px)', 24)).toBe(6);
    expect(evaluate('calc(max(0px, 100% - 30px) + 12px)', 20)).toBe(12);
    expect(evaluate('min(868px, 100%)', 1000)).toBe(868);
    expect(evaluate('min(868px, 100%)', 800)).toBe(800);
    expect(tracks('10px 1fr 3fr', 114, 2)).toEqual([10, 25, 75]);
    expect(() => evaluate('clamp(1px, 2px, 3px)', 0)).toThrow('jeton non lu');
    expect(mediaMatches('(min-width: 1024px) and (max-width: 1243px)', 1243)).toBe(true);
    expect(mediaMatches('(min-width: 1244px)', 1243)).toBe(false);
    // `scripting` : `(scripting: none)` vaut faux quand JavaScript est actif.
    expect(mediaMatches('(scripting: none)', 1280)).toBe(false);
    expect(mediaMatches('(scripting: none)', 1280, false)).toBe(true);
    expect(mediaMatches('(min-width: 1024px) and (scripting: none)', 1280, false)).toBe(true);
    expect(mediaMatches('(scripting: enabled)', 1280)).toBe(true);
  });

  for (const width of WIDTHS) {
    it(`${width} px : chaque tuile à la place que computeLayout donne au Profil ouvert`, () => {
      for (const height of HEIGHTS) {
        const zone = { width, height };
        const layout = layoutOf(zone);
        const expected = layoutRects(zone);
        const actual = cssRects(zone)!;
        const fallback = cssRects(zone, 'first')!;
        for (const id of TILE_ORDER) {
          // Visibilité : poussée hors zone (pas de colonne latérale) ⇔ `display: none` en CSS.
          expect(actual[id] === null, `${id} visible à ${width} × ${height}`).toBe(
            !layout.tiles[id].visible,
          );
          if (actual[id] === null) continue;
          // La spécification admet 1 px d'arrondi pour les aperçus (y et hauteur seulement) ;
          // le Profil et x / width restent exacts.
          const preview = layout.tiles[id].placement === 'side';
          for (const key of ['x', 'y', 'width', 'height'] as const) {
            const label = `${id} ${key} à ${width} × ${height}`;
            if (preview && (key === 'y' || key === 'height')) {
              expect(Math.abs(actual[id][key] - expected[id][key]), label).toBeLessThan(1);
              expect(
                Math.abs(fallback[id]![key] - expected[id][key]),
                `repli, ${label}`,
              ).toBeLessThan(1);
            } else {
              expect(actual[id][key], label).toBeCloseTo(expected[id][key], 9);
              expect(
                Math.abs(fallback[id]![key] - expected[id][key]),
                `repli, ${label}`,
              ).toBeLessThan(0.51);
            }
          }
        }
      }
    });
  }

  it('sous 1024 px, aucune grille : la page générée montre les cinq sections dans le flux', () => {
    expect(cssRects({ width: BREAKPOINTS.portable - 1, height: 800 })).toBeNull();
    const tile = '.tile-grid .tile-grid__tile';
    expect(declarations(tile, BREAKPOINTS.portable - 1)['display']).toBe('block');
    const others = `${tile}:not([data-tile='profile'])`;
    expect(declarations(others, BREAKPOINTS.portable - 1)['display']).toBeUndefined();
    expect(declarations(others, BREAKPOINTS.portable - 1)['margin-top']).toBe(
      'var(--tile-padding)',
    );
    expect(declarations(others, BREAKPOINTS.portable)['margin-top']).toBeUndefined();
    expect(declarations(tile, BREAKPOINTS.portable)['display']).toBeUndefined();
    expect(declarations('.tile-grid', BREAKPOINTS.portable - 1)).toMatchObject({
      position: 'static',
    });
    expect(declarations('.tile-grid', BREAKPOINTS.portable)).toMatchObject({
      position: 'absolute',
    });
  });

  it(`à partir de ${SIDE_THRESHOLD} px : Profil à gauche (868 px, hauteur de contenu plafonnée), quatre aperçus égaux à droite dans l’ordre des sections`, () => {
    for (const width of [SIDE_THRESHOLD, 1280, 1440, 1920]) {
      const grid = declarations(PREMOUNT, width);
      expect(grid['grid-template-columns'], `${width}`).toBe('868px 1fr');
      expect(grid['grid-template-rows'], `${width}`).toBe('1fr 1fr 1fr 1fr');
      // Profil sur les 4 rangées, colonne de gauche, plafonné à la hauteur de la grille.
      const profile = declarations(`${PREMOUNT} [data-tile='profile']`, width);
      expect(profile['grid-area'], `${width}`).toBe('1 / 1 / 5 / 2');
      expect(profile['max-height'], `${width}`).toBe('100%');
      expect(profile['align-self'], `${width}`).toBe('start');
      // Les quatre autres : une rangée chacune, colonne de droite, dans l'ordre des sections.
      const others = TILE_ORDER.filter((id) => id !== 'profile');
      others.forEach((id, index) => {
        const tile = declarations(`${PREMOUNT} [data-tile='${id}']`, width);
        expect(tile['grid-area'], `${width} ${id}`).toBe(`${index + 1} / 2 / ${index + 2} / 3`);
        expect(tile['display'], `${width} ${id}`).toBeUndefined();
      });
    }
  });

  it('de 1024 à 1243 px : le Profil seul, centré, les quatre autres invisibles', () => {
    for (const width of [BREAKPOINTS.portable, 1100, SIDE_THRESHOLD - 1]) {
      const grid = declarations(PREMOUNT, width);
      expect(grid['grid-template-columns'], `${width}`).toBe('min(868px, 100%)');
      expect(grid['justify-content'], `${width}`).toBe('center');
      const profile = declarations(`${PREMOUNT} [data-tile='profile']`, width);
      expect(profile['display'], `${width}`).toBeUndefined();
      for (const id of TILE_ORDER.filter((other) => other !== 'profile')) {
        expect(
          declarations(`${PREMOUNT} [data-tile='${id}']`, width)['display'],
          `${width} ${id}`,
        ).toBe('none');
      }
    }
  });

  it('sous (scripting: none) : aucune tuile en display: none, aperçus masqués, contenus affichés', () => {
    // JavaScript inactif : `@media (scripting: none)` s'applique (D93 : les cinq sections restent
    // lisibles, chaque tuile montre son contenu complet et défile seule à la place de l'aperçu).
    for (const width of [BREAKPOINTS.portable, SIDE_THRESHOLD - 1, SIDE_THRESHOLD, 1280, 1920]) {
      for (const id of TILE_ORDER) {
        expect(
          declarations(`${PREMOUNT} [data-tile='${id}']`, width, 'last', false)['display'],
          `${width} px, ${id} : tuile visible sans JavaScript`,
        ).not.toBe('none');
      }
      // L'aperçu limité est masqué, le contenu complet de la tuile est affiché.
      expect(
        declarations(`${PREMOUNT} .tile-grid__preview`, width, 'last', false)['display'],
        `${width} px : aperçu masqué`,
      ).toBe('none');
      expect(
        declarations(`${PREMOUNT} .tile-grid__content`, width, 'last', false)['display'],
        `${width} px : contenu affiché`,
      ).not.toBe('none');
    }
  });
});

describe('TileGrid : classe `--placed`', () => {
  let zone: Zone = { width: 0, height: 0 };
  const mounted: VueWrapper[] = [];

  beforeEach(() => {
    zone = { width: 0, height: 0 };
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = (): undefined => undefined;
        disconnect = (): undefined => undefined;
      },
    );
    vi.stubGlobal(
      'MutationObserver',
      class {
        observe = (): undefined => undefined;
        disconnect = (): undefined => undefined;
      },
    );
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: new Promise<void>(() => undefined) },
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
  });

  afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function mountGrid(): Promise<VueWrapper> {
    const wrapper = await mountSuspended(TileGrid, {
      props: { expanded: 'profile' },
      attachTo: document.body,
      slots: Object.fromEntries(TILE_ORDER.map((id) => [id, () => h('p', `contenu ${id}`)])),
    });
    mounted.push(wrapper);
    await nextTick();
    return wrapper;
  }

  it('zone de bureau : tuiles placées par computeLayout, la grille de la page générée s’efface', async () => {
    zone = { width: 1280, height: 788 };
    const wrapper = await mountGrid();

    expect(wrapper.get('.tile-grid').classes()).toContain('tile-grid--placed');
    // Profil ouvert à gauche ; XP en aperçu dans la colonne latérale (x = 892).
    expect(wrapper.get('[data-tile="profile"]').attributes('style')).toContain('left: 12px');
    expect(wrapper.get('[data-tile="experience"]').attributes('style')).toContain('left: 892px');
  });

  it('zone sous 1024 px (avant que la coquille ne passe aux onglets) : rien de placé, aucun style en ligne', async () => {
    zone = { width: 390, height: 700 };
    const wrapper = await mountGrid();

    expect(wrapper.get('.tile-grid').classes()).not.toContain('tile-grid--placed');
    for (const id of TILE_ORDER) {
      expect(wrapper.get(`[data-tile="${id}"]`).attributes('style')).toBeUndefined();
    }
  });
});
