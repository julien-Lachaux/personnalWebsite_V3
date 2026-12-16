/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Contraste du texte du bas du préloader (D83, carte Trello : au moins 4,5:1) : le style livré du
// composant pose `color` et le fond opaque de la surcouche par des variables, résolues ici dans les
// quatre palettes de `tokens.css` (sombre, clair, et leur contraste renforcé).

const baseDir = import.meta.dirname;
const tokensCss = readFileSync(join(baseDir, '../../assets/css/tokens.css'), 'utf8');
const component = readFileSync(join(baseDir, 'SitePreloader.vue'), 'utf8');

type Block = Record<string, string>;

/** Déclarations de chaque règle, par « requête média | sélecteur » (sans espaces ni guillemets). */
function blocks(css: string): Map<string, Block> {
  const result = new Map<string, Block>();
  postcss.parse(css).walkRules((rule) => {
    const media = rule.parent?.type === 'atrule' ? (rule.parent as { params: string }).params : '';
    const key = `${media}|${rule.selector.replace(/[\s'"]/g, '')}`;
    const declarations: Block = {};
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
    result.set(key, { ...result.get(key), ...declarations });
  });
  return result;
}

function block(map: Map<string, Block>, key: string): Block {
  const found = map.get(key);
  if (found === undefined) throw new Error(`règle absente : ${key}`);
  return found;
}

const tokens = blocks(tokensCss);
const style = blocks(
  component.slice(component.indexOf('<style scoped>') + 14, component.indexOf('</style>')),
);

const PALETTES: Record<string, string[]> = {
  sombre: ['|:root[data-theme=sombre]'],
  clair: ['|:root:not([data-theme]),:root[data-theme=clair]'],
  'sombre, contraste renforcé': [
    '|:root[data-theme=sombre]',
    '|:root[data-theme=sombre][data-contrast=renforce]',
  ],
  'clair, contraste renforcé': [
    '|:root:not([data-theme]),:root[data-theme=clair]',
    '|:root[data-theme=clair][data-contrast=renforce]',
  ],
};

type Rgb = readonly [number, number, number];

/** Couleur opaque d'une variable (`var(--x)` résolu), en hexadécimal comme dans `tokens.css`. */
function colorOf(palette: Block, value: string): Rgb {
  const reference = /^var\(--([a-z-]+)\)$/.exec(value.trim());
  if (reference?.[1] !== undefined) {
    const next = palette[`--${reference[1]}`];
    if (next === undefined) throw new Error(`variable absente : --${reference[1]}`);
    return colorOf(palette, next);
  }
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (hex?.[1] === undefined) throw new Error(`couleur opaque attendue : ${value}`);
  const digits = hex[1];
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as unknown as Rgb;
}

/** Luminance relative WCAG 2.2. */
function luminance(color: Rgb): number {
  const [r = 0, g = 0, b = 0] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('contraste du texte du préloader', () => {
  const overlay = block(style, '|:root.preloading.site-preloader');
  const caption = block(style, '|.site-preloader__caption');

  it('le texte et le fond opaque de la surcouche viennent des variables du thème', () => {
    expect(overlay['background']).toBe('var(--bg)');
    expect(caption['color']).toBe('var(--muted)');
    expect(caption['opacity']).toBeUndefined();
  });

  it.each(Object.entries(PALETTES))('au moins 4,5:1 en palette %s', (_name, selectors) => {
    const palette = Object.assign({}, ...selectors.map((key) => block(tokens, key))) as Block;
    const ratio = contrast(
      colorOf(palette, caption['color']!),
      colorOf(palette, overlay['background']!),
    );
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
