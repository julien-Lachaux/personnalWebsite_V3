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
  const controls = blocks(read('../../assets/css/control-tokens.css'));

  it('vert : fond opaque `#152C2D` (néon 8 % sur le fond), carré et filet, par son jeton', () => {
    const rule = style.get('|.site-preloader__square--nav')!;
    expect(rule['background-color']).toBe('var(--preloader-nav-fill)');
    expect(rule['background-image']).toBe(
      'linear-gradient(var(--preloader-nav-fill), var(--preloader-nav-fill))',
    );
    expect(rule['background']).toBeUndefined();
    const dough = style.get('|.site-preloader__dough--nav.site-preloader__dough-fill')!;
    expect(dough['fill']).toBe('var(--preloader-nav-fill)');
    // Une seule valeur, déclarée à la racine pour toutes les palettes.
    const declared = [...controls].filter(([, block]) => '--preloader-nav-fill' in block);
    expect(declared.map(([key, block]) => [key, block['--preloader-nav-fill']])).toEqual([
      ['|:root', '#152c2d'],
    ]);
  });

  it('halo du filet vert : jeton `--preloader-nav-glow`, aucune valeur en dur', () => {
    const dough = style.get('|.site-preloader__dough--nav')!;
    expect(dough['filter']).toBe('drop-shadow(var(--preloader-nav-glow))');
    expect(controls.get('|:root')!['--preloader-nav-glow']).toBe('0 0 6px var(--neon-glow)');
  });

  it('vert en thème clair : aplat du jeton `--sen-bg` (`#295B43`, rendu D83), carré et filet', () => {
    const square = style.get('|:root[data-theme=clair].site-preloader__square--nav')!;
    expect(square['background-color']).toBe('var(--sen-bg)');
    expect(square['background-image']).toBe('linear-gradient(var(--sen-bg), var(--sen-bg))');
    const dough = style.get(
      '|:root[data-theme=clair].site-preloader__dough--nav.site-preloader__dough-fill',
    )!;
    expect(dough['fill']).toBe('var(--sen-bg)');
    const light = blocks(read('../../assets/css/tokens.css')).get(
      '|:root:not([data-theme]),:root[data-theme=clair]',
    )!;
    expect(light['--sen-bg']).toBe('#295b43');
  });

  it('le fond passe sous la bordure, opaque : aucun `background-clip`', () => {
    for (const [selector, rule] of style) {
      if (selector.includes('square')) expect(rule['background-clip']).toBeUndefined();
    }
  });
});
