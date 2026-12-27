/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Cercle d'origine et remplissage des formes verts opaques (carte 188, couleurs de D83 révisée) :
// le fond est une couleur pleine `#152C2D` (équivalent du néon 8 % sur le fond), atteinte par le
// jeton `--preloader-nav-fill` ; bordure et halo néon inchangés, le halo par `--preloader-nav-glow`.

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

describe('fonds opaques du préloader (carte 188)', () => {
  const controls = blocks(read('../../assets/css/control-tokens.css'));

  it('vert : fond opaque `#152c2d` par son jeton, sur le cercle d’origine et le remplissage des formes', () => {
    // Le cercle d'origine de la page générée.
    const origin = style.get('|.site-preloader__origin')!;
    expect(origin['background']).toBe('var(--preloader-green-fill)');
    expect(origin['background-color']).toBeUndefined();
    expect(origin['background-image']).toBeUndefined();
    // La surcouche raccorde le cercle au remplissage des formes vertes.
    const overlay = style.get('|.site-preloader')!;
    expect(overlay['--preloader-green-fill']).toBe('var(--preloader-nav-fill)');
    // Remplissage des formes : vert pour la navigation et pendant la division (classe --green).
    for (const selector of ['|.site-preloader__shape--nav', '|.site-preloader__shape--green']) {
      expect(style.get(selector)!['--shape-fill']).toBe('var(--preloader-green-fill)');
    }
    expect(style.get('|.site-preloader__shape-fill')!['fill']).toBe('var(--shape-fill)');
    // Une seule valeur, déclarée à la racine pour toutes les palettes.
    const declared = [...controls].filter(([, block]) => '--preloader-nav-fill' in block);
    expect(declared.map(([key, block]) => [key, block['--preloader-nav-fill']])).toEqual([
      ['|:root', '#152c2d'],
    ]);
  });

  it('halo du vert : jeton `--preloader-nav-glow`, aucune valeur en dur', () => {
    const overlay = style.get('|.site-preloader')!;
    expect(overlay['--preloader-green-shadow']).toBe('var(--preloader-nav-glow)');
    const shadow = style.get('|.site-preloader__shape--nav.site-preloader__shape-shadow')!;
    expect(shadow['filter']).toBe('drop-shadow(var(--preloader-green-shadow))');
    expect(controls.get('|:root')!['--preloader-nav-glow']).toBe('0 0 6px var(--neon-glow)');
  });

  it('vert en thème clair : aplat du jeton `--sen-bg` (`#295B43`, rendu D83), par la surcouche', () => {
    const light = style.get('|:root[data-theme=clair].site-preloader')!;
    expect(light['--preloader-green-fill']).toBe('var(--sen-bg)');
    expect(light['--preloader-green-shadow']).toBe('2px 2px 0 var(--line-control)');
    const tokens = blocks(read('../../assets/css/tokens.css')).get(
      '|:root:not([data-theme]),:root[data-theme=clair]',
    )!;
    expect(tokens['--sen-bg']).toBe('#295b43');
  });

  it('le fond passe sous la bordure, opaque : aucun `background-clip`', () => {
    for (const [selector, rule] of style) {
      if (selector.includes('origin') || selector.includes('shape'))
        expect(rule['background-clip'], selector).toBeUndefined();
    }
  });
});
