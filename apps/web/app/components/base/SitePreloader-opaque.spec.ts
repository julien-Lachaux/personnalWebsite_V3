/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Carrés opaques (D83, recette de Julien du 17 déc. 2026) : le fond de chaque ton est une couleur pleine
// dans les quatre palettes ; la teinte du vert, translucide en sombre, est posée par-dessus en image.

const baseDir = import.meta.dirname;
const read = (path: string): string => readFileSync(join(baseDir, path), 'utf8');
const component = read('SitePreloader.vue');

type Block = Record<string, string>;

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

const tokens = [
  read('../../assets/css/tokens.css'),
  read('../../assets/css/control-tokens.css'),
].map(blocks);
const style = blocks(
  component.slice(component.indexOf('<style scoped>') + 14, component.indexOf('</style>')),
);

const DARK = ':root[data-theme=sombre]';
const LIGHT = [':root:not([data-theme]),:root[data-theme=clair]', ':root[data-theme=clair]'];
const PALETTES: Record<string, string[]> = {
  sombre: [':root', DARK],
  clair: [':root', ...LIGHT],
  'sombre, contraste renforcé': [':root', DARK, ':root[data-theme=sombre][data-contrast=renforce]'],
  'clair, contraste renforcé': [
    ':root',
    ...LIGHT,
    ':root[data-theme=clair][data-contrast=renforce]',
  ],
};

function paletteOf(selectors: string[]): Block {
  return Object.assign(
    {},
    ...tokens.flatMap((file) => selectors.map((selector) => file.get(`|${selector}`) ?? {})),
  ) as Block;
}

function resolve(palette: Block, value: string | undefined): string {
  if (value === undefined) throw new Error('valeur absente');
  const reference = /^var\((--[a-z-]+)\)$/.exec(value.trim());
  return reference?.[1] === undefined ? value.trim() : resolve(palette, palette[reference[1]]);
}

const TONES = ['nav', 'window', 'ai'];

describe('fonds des carrés du préloader', () => {
  describe.each(Object.entries(PALETTES))('palette %s', (_name, selectors) => {
    it.each(TONES)('%s : fond plein', (tone) => {
      const rule = style.get(`|.site-preloader__square--${tone}`)!;
      const background = rule['background-color'] ?? rule['background'];
      expect(resolve(paletteOf(selectors), background)).toMatch(/^#[0-9a-f]{6}$/i);
    });
  });

  it('vert : la teinte de la pastille « senior » posée sur le fond de la page', () => {
    const rule = style.get('|.site-preloader__square--nav')!;
    expect(rule['background-color']).toBe('var(--bg)');
    expect(rule['background-image']).toBe('linear-gradient(var(--sen-bg), var(--sen-bg))');
    expect(rule['background']).toBeUndefined();
  });

  it('le fond passe sous la bordure, translucide en sombre : aucun `background-clip`', () => {
    for (const [selector, rule] of style) {
      if (selector.includes('square')) expect(rule['background-clip']).toBeUndefined();
    }
  });
});
