/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Néon du schéma de la tuile IA (L109-02, décision de Julien du 11 déc. 2026) : en thème sombre
// seulement, double halo court autour des traits et des nœuds, aux couleurs de la section (`--ia` à
// 90 % puis 45 %, soit rgba(255, 165, 82, .9) et .45 en sombre) ; rien en clair. Le thème sombre est
// posé par `data-theme`, ou suivi du système quand l'attribut manque (repli sans JS, tokens.css).

const source = readFileSync(join(import.meta.dirname, 'AiDiagram.vue'), 'utf8');
const css = source.slice(
  source.indexOf('>', source.indexOf('<style')) + 1,
  source.lastIndexOf('</style>'),
);

/** Valeur de `filter` de chaque règle qui en pose un, par « requête média|sélecteur ». */
function filters(): Record<string, string> {
  const found: Record<string, string> = {};
  postcss.parse(css).walkDecls('filter', (declaration) => {
    const rule = declaration.parent as postcss.Rule;
    const parent = rule.parent;
    const media = parent?.type === 'atrule' ? (parent as postcss.AtRule).params : '';
    found[`${media}|${rule.selector.replace(/\s/g, '')}`] = declaration.value.replace(/\s+/g, ' ');
  });
  return found;
}

const GLOW =
  'drop-shadow(0 0 1.5px color-mix(in srgb, var(--ia) 90%, transparent)) ' +
  'drop-shadow(0 0 4px color-mix(in srgb, var(--ia) 45%, transparent))';

describe('néon du schéma IA', () => {
  it('pose le double halo en thème sombre, choisi ou suivi du système, et nulle part ailleurs', () => {
    expect(filters()).toEqual({
      "|:root[data-theme='sombre'].ai-diagram": GLOW,
      '(prefers-color-scheme: dark)|:root:not([data-theme]).ai-diagram': GLOW,
    });
  });

  it('tire ses couleurs des tokens de la section, sans couleur écrite en dur', () => {
    const values = Object.values(filters()).join(' ');
    expect(values).not.toMatch(/#|\brgba?\(|\bhsla?\(/);
    expect(values).toContain('var(--ia)');
  });
});
