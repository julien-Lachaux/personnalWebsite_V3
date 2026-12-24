/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// D89 : sur un téléphone, `100vh` vaut la hauteur SANS la barre d'adresse ; une boîte à cette hauteur
// dépasse l'écran et la page défile. `100vh` ne sert que de repli, redéclaré en `100dvh` juste après.
// Lu dans les fichiers : les navigateurs des parcours n'ont pas de barre d'adresse.

const appDir = import.meta.dirname;
const FULL_VH = /(?<![\d.])100vh\b/g;

/** Lignes des déclarations en `100vh` que la même propriété en `100dvh` ne suit pas dans leur bloc. */
function unguarded(css: string): number[] {
  const lines: number[] = [];
  postcss.parse(css).walkDecls((declaration) => {
    const dynamic = declaration.value.replace(FULL_VH, '100dvh');
    if (dynamic === declaration.value) return;
    let next = declaration.next();
    while (next?.type === 'comment') next = next.next();
    if (next?.type === 'decl' && next.prop === declaration.prop && next.value === dynamic) return;
    lines.push(declaration.source!.start!.line);
  });
  return lines;
}

/** Feuilles d'un fichier : le CSS entier, ou chaque bloc `<style>` d'un `.vue` à sa ligne. */
function sheets(path: string): { css: string; before: number }[] {
  const source = readFileSync(path, 'utf8');
  if (path.endsWith('.css')) return [{ css: source, before: 0 }];
  return [...source.matchAll(/^<style[^>]*>([\s\S]*?)^<\/style>/gm)].map((match) => ({
    css: match[1]!,
    before: source.slice(0, match.index).split('\n').length - 1,
  }));
}

const files = readdirSync(appDir, { recursive: true, encoding: 'utf8' })
  .filter((name) => name.endsWith('.css') || name.endsWith('.vue'))
  .map((name) => join(appDir, name));

describe('hauteur d’écran sur téléphone', () => {
  it('repère un `100vh` sans `100dvh` à sa suite, et lui seul', () => {
    const css = [
      'a { min-height: 100vh; }',
      'b { height: 100vh; height: 100dvh; }',
      'c { height: 100dvh; height: 100vh; }',
      'd { height: 100vh; min-height: 100dvh; }',
      'e { max-height: calc(100vh - 2rem); /* repli */ max-height: calc(100dvh - 2rem); }',
    ].join('\n');

    expect(unguarded(css)).toEqual([1, 3, 4]);
  });

  it('lit les fichiers `.css` et les blocs `<style>` des composants', () => {
    const read = files.filter((path) => sheets(path).length > 0).map((p) => relative(appDir, p));

    expect(read).toContain('assets/css/base.css');
    expect(read).toContain('components/shell/AppShell.vue');
  });

  it('chaque `100vh` de `app/` est suivi de la même propriété en `100dvh`', () => {
    const faulty = files.flatMap((path) =>
      sheets(path).flatMap(({ css, before }) =>
        unguarded(css).map((line) => `${relative(appDir, path)}:${before + line}`),
      ),
    );

    expect(faulty).toEqual([]);
  });
});
