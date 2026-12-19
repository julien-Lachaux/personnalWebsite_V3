/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Pastilles néon (lot 108, décision de Julien du 11 déc. 2026) : « senior », « disponible » et le bouton
// « Explorer ma méthode IA » partagent le néon de « senior », chacun dans sa couleur, et une lueur
// tournante. Couleurs dans control-tokens.css (tokens.css reste le handoff à l'identique : tokens.spec.ts
// compare chaque palette au handoff).

const cssDir = import.meta.dirname;

type Block = Record<string, string>;

/** Déclarations de chaque règle, par « requête média|sélecteur » (sans espaces ni guillemets). */
function blocks(file: string): Map<string, Block> {
  const result = new Map<string, Block>();
  postcss.parse(readFileSync(join(cssDir, file), 'utf8')).walkRules((rule) => {
    const media = rule.parent?.type === 'atrule' ? (rule.parent as postcss.AtRule).params : '';
    const key = `${media}|${rule.selector.replace(/[\s'"]/g, '')}`;
    const declarations: Block = { ...result.get(key) };
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
    result.set(key, declarations);
  });
  return result;
}

const tokens = blocks('tokens.css');
const controls = blocks('control-tokens.css');

const ROOT = '|:root';
const CLAIR = '|:root:not([data-theme]),:root[data-theme=clair]';
const SOMBRE = '|:root[data-theme=sombre]';
const SOMBRE_SYSTEM = '(prefers-color-scheme: dark)|:root:not([data-theme])';
const CONTRAST = {
  sombre: '|:root[data-theme=sombre][data-contrast=renforce]',
  clair: '|:root[data-theme=clair][data-contrast=renforce]',
};

type Theme = 'sombre' | 'clair';

/** Variables d'une palette : `:root`, thème, contraste renforcé, de tokens.css puis control-tokens.css. */
function palette(theme: Theme, reinforced: boolean): Block {
  const keys = [
    ROOT,
    theme === 'sombre' ? SOMBRE : CLAIR,
    ...(reinforced ? [CONTRAST[theme]] : []),
  ];
  const layers = [tokens, controls].flatMap((map) => keys.map((key) => map.get(key) ?? {}));
  return layers.reduce<Block>((merged, layer) => ({ ...merged, ...layer }), {});
}

type Rgba = readonly [number, number, number, number];

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (hex?.[1] !== undefined) {
    const digits = hex[1];
    const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
    return [r, g, b, 1];
  }
  const fn = /^rgba\(([^)]+)\)$/i.exec(value.trim());
  const [r = NaN, g = NaN, b = NaN, a = NaN] = (fn?.[1] ?? '').split(',').map(Number);
  if (![r, g, b, a].every(Number.isFinite)) throw new Error(`couleur illisible : ${value}`);
  return [r, g, b, a];
}

/** Couleur d'une variable, `var(--x)` résolu. */
function colorOf(source: Block, name: string, depth = 0): Rgba {
  const value = source[name];
  if (value === undefined || depth > 5) throw new Error(`variable absente : ${name}`);
  const reference = /^var\((--[a-z-]+)\)$/.exec(value.trim());
  return reference?.[1] === undefined
    ? parseColor(value)
    : colorOf(source, reference[1], depth + 1);
}

function over(top: Rgba, bottom: Rgba): Rgba {
  const [r = 0, g = 0, b = 0] = [0, 1, 2].map(
    (i) => (top[i] ?? 0) * top[3] + (bottom[i] ?? 0) * (1 - top[3]),
  );
  return [r, g, b, 1];
}

function luminance([r, g, b]: Rgba): number {
  const [lr = 0, lg = 0, lb = 0] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(source: Block, fg: string, bg: string, under: string): number {
  const background = over(colorOf(source, bg), colorOf(source, under));
  const [light = 0, dark = 0] = [
    luminance(over(colorOf(source, fg), background)),
    luminance(background),
  ].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('calcul des contrastes (témoins)', () => {
  it('rend les rapports connus : blanc sur noir 21:1, gris #767676 sur blanc 4,54:1', () => {
    const source = { '--w': '#ffffff', '--k': 'var(--n)', '--n': '#000000', '--g': '#767676' };
    expect(contrast(source, '--w', '--k', '--k')).toBeCloseTo(21, 5);
    expect(contrast(source, '--g', '--w', '--k')).toBeCloseTo(4.54, 2);
    expect(contrast({ '--t': 'rgba(0, 0, 0, 0)', '--w': '#ffffff' }, '--w', '--t', '--w')).toBe(1);
  });

  it('refuse une couleur illisible ou une variable absente', () => {
    expect(() => colorOf({ '--x': 'red' }, '--x')).toThrow('couleur illisible');
    expect(() => colorOf({}, '--x')).toThrow('variable absente');
    expect(() => colorOf({ '--x': 'var(--x)' }, '--x')).toThrow('variable absente');
  });
});

describe('couleurs des pastilles néon (control-tokens.css)', () => {
  const SOMBRE_VALUES: Block = {
    '--hl-pill-fg': 'var(--hl)',
    '--hl-pill-bg': 'var(--hl-bg)',
    '--hl-pill-dot': 'var(--hl)',
    '--hl-pill-sh': '0 0 14px rgba(255, 140, 198, 0.5), inset 0 0 8px rgba(255, 140, 198, 0.18)',
    '--ia-neon-fg': 'var(--ia)',
    '--ia-neon-bg': 'rgba(255, 165, 82, 0.1)',
    '--ia-neon-sh': '0 0 4px rgba(255, 165, 82, 0.35), inset 0 0 4px rgba(255, 165, 82, 0.1)',
    '--glow-spot-neon': '#d9fff0',
    '--glow-spot-hl': '#ffe3f1',
    '--glow-spot-ia': '#ffc891',
    '--glow-halo': '0.5',
  };

  it('sombre (posé, ou système sans attribut) : contour, fond teinté, halo et point clair', () => {
    expect(controls.get(SOMBRE)).toMatchObject(SOMBRE_VALUES);
    expect(controls.get(SOMBRE_SYSTEM)).toMatchObject(SOMBRE_VALUES);
  });

  it('clair (par défaut) : pastille pleine, texte et point blancs, ombre franche', () => {
    expect(controls.get(ROOT)).toMatchObject({
      '--hl-pill-fg': '#ffffff',
      '--hl-pill-bg': 'var(--hl)',
      '--hl-pill-dot': '#ffffff',
      '--hl-pill-sh': '2px 2px 0 #14262b',
      '--ia-neon-fg': 'var(--ia-on)',
      '--ia-neon-bg': 'var(--ia)',
      '--ia-neon-sh': '2px 2px 0 #14262b',
      '--glow-spot-neon': '#ffffff',
      '--glow-spot-hl': '#ffffff',
      '--glow-spot-ia': '#ffffff',
      '--glow-halo': '0.3',
    });
  });

  const PALETTES = [
    ['sombre', false],
    ['clair', false],
    ['sombre', true],
    ['clair', true],
  ] as const;

  it.each(PALETTES)(
    '%s (renforcé : %s) : texte des trois pastilles ≥ 4,65:1 sur la tuile, la page et la barre',
    (theme, reinforced) => {
      const source = palette(theme, reinforced);
      const couples = [
        ['--sen-fg', '--sen-bg'],
        ['--hl-pill-fg', '--hl-pill-bg'],
        ['--ia-neon-fg', '--ia-neon-bg'],
      ];
      const failures = couples.flatMap(([fg = '', bg = '']) =>
        ['--card', '--bg', '--top']
          .map((under) => ({ under, value: contrast(source, fg, bg, under) }))
          .filter(({ value }) => value < 4.65)
          .map(({ under, value }) => `${fg} sur ${bg} (${under}) : ${value.toFixed(2)}`),
      );
      expect(failures).toEqual([]);
    },
  );
});
