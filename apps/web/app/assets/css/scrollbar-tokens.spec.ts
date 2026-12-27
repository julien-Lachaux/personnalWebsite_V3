/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Barre de défilement (D93) : classe globale `scrollbar` dans `assets/css`, tokens dans
// `control-tokens.css` définis pour clair, sombre et contraste renforcé (les mêmes blocs que les
// autres tokens, `prefers-color-scheme` compris). Ce garde-fou calcule depuis la CSS livrée
// (tokens.css puis control-tokens.css, dans l'ordre de nuxt.config.ts) les variables de la racine
// dans les quatre palettes (clair, sombre, clair renforcé, sombre renforcé) et vérifie :
// - `--scrollbar-size` vaut 12 px ;
// - la poignée (`--scrollbar-thumb`, et `--scrollbar-thumb-hover` au survol) contraste d'au moins 3:1
//   avec le rail (`--scrollbar-track`) et avec les fonds `--card` et `--bg` (WCAG 2.2, 1.4.11).
// Il vérifie aussi la structure de la classe livrée : à la souris (`(hover: hover) and (pointer:
// fine)`) sur un navigateur qui connaît `::-webkit-scrollbar` (`@supports selector(::-webkit-scrollbar)`)
// : barre de `--scrollbar-size`, poignée arrondie d'au moins 40 px de haut, et ni `scrollbar-width` ni
// `scrollbar-color` posés (Chrome ignorerait alors ces styles) ; ailleurs (Firefox) : `scrollbar-width:
// auto` et `scrollbar-color`. La largeur réelle de 12 px est mesurée dans Chromium par
// `test/scrollbar.e2e.ts`.

const cssDir = import.meta.dirname;
const FILES = ['tokens.css', 'control-tokens.css'];
/** Feuilles globales où la classe `scrollbar` peut être posée. */
const CLASS_FILES = ['tokens.css', 'control-tokens.css', 'base.css', 'motion.css'];

/** État de <html> : attributs posés par les préférences et schéma de couleur du système. */
interface RootState {
  theme?: 'sombre' | 'clair';
  contrast?: 'renforce';
  systemDark: boolean;
}

interface Rule {
  selectors: string[];
  media: string[];
  declarations: Record<string, string>;
}

function parseRules(css: string): Rule[] {
  const rules: Rule[] = [];
  postcss.parse(css).walkRules((rule) => {
    const media: string[] = [];
    let parent = rule.parent;
    while (parent?.type === 'atrule') {
      media.unshift((parent as postcss.AtRule).params);
      parent = parent.parent;
    }
    const declarations: Record<string, string> = {};
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
    rules.push({ selectors: rule.selectors.map((s) => s.replace(/\s/g, '')), media, declarations });
  });
  return rules;
}

const MEDIA: Record<string, (state: RootState) => boolean> = {
  '': () => true,
  '(prefers-color-scheme: dark)': (state) => state.systemDark,
  // Mouvement non réduit dans ces états : seules les durées en dépendent.
  '(prefers-reduced-motion: reduce)': () => false,
  // Bureau (D51 (4)) : seules les piles de polices en dépendent, aucune couleur. Vrai, pour que
  // la règle soit appliquée à la cascade et que toute couleur qu'elle poserait soit vue.
  '(min-width: 1024px)': () => true,
};

function mediaMatches(media: string, state: RootState): boolean {
  const test = MEDIA[media];
  if (test === undefined) throw new Error(`requête média inconnue : ${media}`);
  return test(state);
}

const ATTRIBUTE = /^(:not\()?\[([\w-]+)(?:=['"]?([\w-]+)['"]?)?\]\)?/;

/** Spécificité (nombre de classes et attributs, `:root` compris) si le sélecteur s'applique, sinon null. */
function selectorMatches(selector: string, state: RootState): number | null {
  if (!selector.startsWith(':root')) throw new Error(`sélecteur hors de la racine : ${selector}`);
  const attributes: Record<string, string | undefined> = {
    'data-theme': state.theme,
    'data-contrast': state.contrast,
  };
  let rest = selector.slice(':root'.length);
  let specificity = 1;
  let matches = true;
  while (rest !== '') {
    const part = ATTRIBUTE.exec(rest);
    if (part === null) throw new Error(`sélecteur non pris en charge : ${selector}`);
    const [whole, negated, name = '', value] = part;
    const actual = attributes[name];
    const present = value === undefined ? actual !== undefined : actual === value;
    if (present === (negated !== undefined)) matches = false;
    specificity += 1;
    rest = rest.slice(whole.length);
  }
  return matches ? specificity : null;
}

const RULES = FILES.flatMap((file) => parseRules(readFileSync(join(cssDir, file), 'utf8')));

/** Variables calculées sur <html> : règles applicables triées par spécificité puis ordre source. */
function computed(state: RootState, rules: readonly Rule[] = RULES): Record<string, string> {
  const applicable = rules.flatMap((rule, order) => {
    if (!rule.media.every((media) => mediaMatches(media, state))) return [];
    const specificities = rule.selectors
      .map((selector) => selectorMatches(selector, state))
      .filter((value): value is number => value !== null);
    return specificities.length === 0
      ? []
      : [{ rule, order, specificity: Math.max(...specificities) }];
  });
  applicable.sort((a, b) => a.specificity - b.specificity || a.order - b.order);
  const result: Record<string, string> = {};
  for (const { rule } of applicable) {
    for (const [name, value] of Object.entries(rule.declarations)) {
      if (name.startsWith('--')) result[name] = value;
    }
  }
  return result;
}

/** Valeur d'une variable, `var(--x)` résolu. */
function resolved(variables: Record<string, string>, name: string, seen: string[] = []): string {
  const value = variables[`--${name}`];
  if (value === undefined) throw new Error(`variable absente : --${name}`);
  const reference = /^var\(--([a-z-]+)\)$/.exec(value.trim());
  if (reference?.[1] === undefined) return value.trim().toLowerCase();
  if (seen.includes(reference[1])) throw new Error(`référence circulaire : --${name}`);
  return resolved(variables, reference[1], [...seen, name]);
}

function rgb(value: string): [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex?.[1] === undefined) throw new Error(`couleur opaque attendue : ${value}`);
  const digits = hex[1];
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminance relative WCAG 2.2. */
function luminance(color: string): number {
  const [r = 0, g = 0, b = 0] = rgb(color).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG, sans arrondi. */
function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Les quatre palettes : thème posé, contraste normal ou renforcé. */
const PALETTES: { name: string; state: RootState }[] = [
  { name: 'clair', state: { theme: 'clair', systemDark: false } },
  { name: 'sombre', state: { theme: 'sombre', systemDark: false } },
  { name: 'clair renforcé', state: { theme: 'clair', contrast: 'renforce', systemDark: true } },
  { name: 'sombre renforcé', state: { theme: 'sombre', contrast: 'renforce', systemDark: false } },
];

describe('cascade de la racine (témoins)', () => {
  it('calcule les rapports connus de WCAG et résout var()', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 10);
    expect(contrast('#777777', '#ffffff')).toBeLessThan(4.5);
    expect(resolved({ '--a': 'var(--b)', '--b': '#ABCDEF' }, 'a')).toBe('#abcdef');
    expect(() => resolved({ '--a': 'var(--a)' }, 'a')).toThrow('référence circulaire');
    expect(() => mediaMatches('print', { systemDark: false })).toThrow('requête média inconnue');
  });
});

describe('barre de défilement (D93) : tokens et contrastes', () => {
  for (const { name, state } of PALETTES) {
    it(`${name} : --scrollbar-size vaut 12 px`, () => {
      expect(resolved(computed(state), 'scrollbar-size')).toBe('12px');
    });

    it(`${name} : poignée et rail définis, poignée ≥ 3:1 sur le rail et sur --card / --bg`, () => {
      const variables = computed(state);
      const thumb = resolved(variables, 'scrollbar-thumb');
      const hover = resolved(variables, 'scrollbar-thumb-hover');
      const track = resolved(variables, 'scrollbar-track');
      for (const [label, color] of [
        ['poignée', thumb],
        ['poignée au survol', hover],
      ] as const) {
        for (const background of ['scrollbar-track', 'card', 'bg'] as const) {
          const value = contrast(color, resolved(variables, background));
          expect(
            value,
            `${label} sur --${background} : ${value.toFixed(2)}`,
          ).toBeGreaterThanOrEqual(3);
        }
      }
      expect(track).not.toBe(thumb);
    });
  }
});

describe('barre de défilement (D93) : structure de la classe `scrollbar` livrée', () => {
  const rules = CLASS_FILES.flatMap((file) => parseRules(readFileSync(join(cssDir, file), 'utf8')));
  const HOVER = '(hover: hover) and (pointer: fine)';
  const WEBKIT = 'selector(::-webkit-scrollbar)';

  /** Règles dont un sélecteur contient `part`, avec le chemin de leurs at-rules. */
  const of = (part: string): Rule[] =>
    rules.filter((rule) => rule.selectors.some((selector) => selector.includes(part)));

  it('à la souris, sur un navigateur qui connaît ::-webkit-scrollbar : barre de 12 px, poignée arrondie ≥ 40 px, sans scrollbar-width ni scrollbar-color', () => {
    const webkit = of('::-webkit-scrollbar');
    // Le bloc webkit est gardé par la souris fine ET par @supports selector(::-webkit-scrollbar).
    const inWebkit = webkit.filter(
      (rule) => rule.media.includes(HOVER) && rule.media.some((m) => m.includes(WEBKIT)),
    );
    expect(inWebkit.length, 'règles ::-webkit-scrollbar à la souris').toBeGreaterThan(0);
    const bar = inWebkit.find((rule) =>
      rule.selectors.some((s) => s.endsWith('::-webkit-scrollbar')),
    )!;
    expect(bar.declarations['width']).toBe('var(--scrollbar-size)');
    const thumb = inWebkit.find((rule) =>
      rule.selectors.some((s) => s.endsWith('::-webkit-scrollbar-thumb')),
    )!;
    expect(thumb.declarations['background-color'] ?? thumb.declarations['background']).toBe(
      'var(--scrollbar-thumb)',
    );
    expect(Number.parseFloat(thumb.declarations['min-height'] ?? '0')).toBeGreaterThanOrEqual(40);
    expect(Number.parseFloat(thumb.declarations['border-radius'] ?? '0')).toBeGreaterThan(0);
    const hover = inWebkit.find((rule) =>
      rule.selectors.some((s) => s.includes('::-webkit-scrollbar-thumb:hover')),
    )!;
    expect(hover.declarations['background-color'] ?? hover.declarations['background']).toBe(
      'var(--scrollbar-thumb-hover)',
    );
    const track = inWebkit.find((rule) =>
      rule.selectors.some((s) => s.endsWith('::-webkit-scrollbar-track')),
    )!;
    expect(track.declarations['background-color'] ?? track.declarations['background']).toBe(
      'var(--scrollbar-track)',
    );
    // Chrome ignorerait ces styles s'ils étaient posés dans ce bloc.
    for (const rule of inWebkit) {
      expect(rule.declarations['scrollbar-width']).toBeUndefined();
      expect(rule.declarations['scrollbar-color']).toBeUndefined();
    }
  });

  it('ailleurs (Firefox) : scrollbar-width auto et scrollbar-color posés sur la classe', () => {
    const plain = of('.scrollbar').filter(
      (rule) => !rule.media.includes(HOVER) && !rule.selectors.some((s) => s.includes('::-webkit')),
    );
    const base = plain.find((rule) => rule.selectors.includes('.scrollbar'))!;
    expect(base).toBeDefined();
    expect(base.declarations['scrollbar-width']).toBe('auto');
    expect(base.declarations['scrollbar-color']).toBe(
      'var(--scrollbar-thumb) var(--scrollbar-track)',
    );
  });
});
