/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Bandeau mobile ton sur ton (lot 136, SPEC v8 § V8-6, D76) : l'en-tête mobile prend la couleur de la
// section ouverte, violet (`--file-*` de control-tokens.css) hors IA, mandarine (`--ia-bar`, `--ia-line`,
// `--ia`) pour l'IA ; il fond d'une couleur à l'autre en `--dur-header-tone` (0,2 s), réduite avec les
// autres durées. Contrastes calculés depuis les tokens dans les quatre palettes (deux thèmes, normal et
// renforcé) : invite et nom du fichier, et textes des contrôles de l'en-tête (langue : `--text`,
// `--accent`), au moins 4,5:1 sur le fond du bandeau posé sur la page.

const cssDir = import.meta.dirname;
const appDir = join(cssDir, '..', '..');

type Block = Record<string, string>;

/** Déclarations de chaque règle, par « requête média|sélecteur » (sans espaces ni guillemets). */
function blocks(source: string): Map<string, Block> {
  const result = new Map<string, Block>();
  postcss.parse(source).walkRules((rule) => {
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

const read = (file: string): string => readFileSync(join(appDir, file), 'utf8');
const tokens = blocks(read('assets/css/tokens.css'));
const controls = blocks(read('assets/css/control-tokens.css'));
const motion = blocks(read('assets/css/motion.css'));

const ROOT = '|:root';
const CLAIR = '|:root:not([data-theme]),:root[data-theme=clair]';
const SOMBRE = '|:root[data-theme=sombre]';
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

/** Rapport de contraste de `fg` sur `bg`, lui-même posé sur `--bg` (la page). */
function contrast(source: Block, fg: string, bg: string): number {
  const background = over(colorOf(source, bg), colorOf(source, '--bg'));
  const [light = 0, dark = 0] = [
    luminance(over(colorOf(source, fg), background)),
    luminance(background),
  ].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Bloc `<style scoped>` de MobileHeader.vue, lu comme une feuille. */
function headerStyles(): Map<string, Block> {
  const component = read('components/shell/MobileHeader.vue');
  return blocks(
    component.slice(
      component.indexOf('>', component.indexOf('<style')) + 1,
      component.lastIndexOf('</style>'),
    ),
  );
}

describe('calcul des contrastes (témoins)', () => {
  it('rend les rapports connus : blanc sur noir 21:1, gris #767676 sur blanc 4,54:1', () => {
    const source = { '--bg': '#000000', '--w': '#ffffff', '--k': 'var(--n)', '--n': '#000000' };
    expect(contrast(source, '--w', '--k')).toBeCloseTo(21, 5);
    expect(contrast({ ...source, '--g': '#767676' }, '--g', '--w')).toBeCloseTo(4.54, 2);
    expect(contrast({ ...source, '--t': 'rgba(255, 255, 255, 0)' }, '--w', '--t')).toBeCloseTo(
      21,
      5,
    );
  });

  it('refuse une couleur illisible ou une variable absente', () => {
    expect(() => colorOf({ '--x': 'red' }, '--x')).toThrow('couleur illisible');
    expect(() => colorOf({}, '--x')).toThrow('variable absente');
    expect(() => colorOf({ '--x': 'var(--x)' }, '--x')).toThrow('variable absente');
  });
});

describe('bandeau mobile ton sur ton (V8-6)', () => {
  const styles = headerStyles();

  it('violet par défaut : fond, trait, invite et nom du fichier en `--file-*`, fondu en `--dur-header-tone`', () => {
    expect(styles.get('|.mobile-header')).toMatchObject({
      'border-bottom-color': 'var(--file-line)',
      'background-color': 'var(--file-bar)',
    });
    expect(styles.get('|.mobile-header')?.['transition']?.replace(/\s+/g, ' ')).toBe(
      'background-color var(--dur-header-tone), border-color var(--dur-header-tone)',
    );
    expect(styles.get('|.mobile-header__prompt')).toEqual({ color: 'var(--file-prompt)' });
    expect(styles.get('|.mobile-header__title')?.['color']).toBe('var(--file-title)');
  });

  it('mandarine pour l’IA : `--ia-bar`, `--ia-line`, invite et nom en `--ia`', () => {
    expect(styles.get('|.mobile-header--ia')).toEqual({
      'border-bottom-color': 'var(--ia-line)',
      'background-color': 'var(--ia-bar)',
    });
    expect(
      styles.get(
        '|.mobile-header--ia.mobile-header__title,.mobile-header--ia.mobile-header__prompt',
      ),
    ).toEqual({
      color: 'var(--ia)',
    });
  });

  it('fondu de 0,2 s, ramené à 0,01 ms sous mouvement réduit (réglage, ou système sauf « normal »)', () => {
    expect(motion.get(ROOT)?.['--dur-header-tone']).toBe('200ms');
    expect(motion.get('|:root[data-motion=reduit]')?.['--dur-header-tone']).toBe('0.01ms');
    expect(
      motion.get('(prefers-reduced-motion: reduce)|:root:not([data-motion=normal])')?.[
        '--dur-header-tone'
      ],
    ).toBe('0.01ms');
  });

  const PALETTES = [
    ['sombre', false],
    ['clair', false],
    ['sombre', true],
    ['clair', true],
  ] as const;

  /** Fond du bandeau et textes posés dessus, par ton. */
  const TONES = {
    violet: { bar: '--file-bar', texts: ['--file-prompt', '--file-title', '--text', '--accent'] },
    mandarine: { bar: '--ia-bar', texts: ['--ia', '--text', '--accent'] },
  } as const;

  it.each(PALETTES)(
    '%s (renforcé : %s) : invite, nom du fichier et contrôles ≥ 4,5:1 sur les deux tons',
    (theme, reinforced) => {
      const source = palette(theme, reinforced);
      const ratios = Object.values(TONES).flatMap(({ bar, texts }) =>
        texts.map((text) => ({ text, bar, ratio: contrast(source, text, bar) })),
      );
      expect(ratios.filter(({ ratio }) => ratio < 4.5)).toEqual([]);
    },
  );
});
