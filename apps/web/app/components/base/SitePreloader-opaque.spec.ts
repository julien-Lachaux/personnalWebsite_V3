/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Carré vert opaque (carte 184, couleurs de D83 révisée) : le fond du carré de navigation est une
// couleur pleine `#152C2D` (équivalent du néon 8 % sur le fond), bordure et halo néon inchangés.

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

const style = blocks(
  component.slice(component.indexOf('<style scoped>') + 14, component.indexOf('</style>')),
);

describe('fonds opaques des carrés du préloader (carte 184)', () => {
  it('vert : fond opaque `#152C2D` (néon 8 % sur le fond)', () => {
    const rule = style.get('|.site-preloader__square--nav')!;
    expect(rule['background-color']).toBe('#152c2d');
    expect(rule['background-image']).toBe('linear-gradient(#152c2d, #152c2d)');
    expect(rule['background']).toBeUndefined();
  });

  it('le fond passe sous la bordure, opaque : aucun `background-clip`', () => {
    for (const [selector, rule] of style) {
      if (selector.includes('square')) expect(rule['background-clip']).toBeUndefined();
    }
  });
});
