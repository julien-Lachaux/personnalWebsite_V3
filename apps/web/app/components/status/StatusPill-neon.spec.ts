/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import StatusPill from './StatusPill.vue';

// Néon de la pastille « disponible » (L108-01, décision de Julien du 11 déc. 2026) : celui de « senior »
// en rose. Sombre : contour `--hl`, fond teinté, halo `0 0 14px` à 50 % et `inset 0 0 8px` à 18 %, sans
// lueur sur le texte (il serait flou) ; clair : pastille pleine, texte et point blancs, ombre franche.
// Les valeurs de chaque thème sont des tokens de control-tokens.css (neon-pills-tokens.spec.ts) ; le
// style se lit dans le fichier, jsdom ne calcule pas les feuilles `scoped`.

const source = readFileSync(join(import.meta.dirname, 'StatusPill.vue'), 'utf8');
const css = source.slice(
  source.indexOf('>', source.indexOf('<style')) + 1,
  source.lastIndexOf('</style>'),
);

/** Déclarations cumulées des règles hors requête média dont le sélecteur est `selector`. */
function declarations(selector: string): Record<string, string> {
  const result: Record<string, string> = {};
  postcss.parse(css).walkRules((rule) => {
    if (rule.parent?.type === 'root' && rule.selector === selector) {
      rule.walkDecls((declaration) => {
        result[declaration.prop] = declaration.value;
      });
    }
  });
  return result;
}

describe('StatusPill : néon de « senior » en rose', () => {
  it('contour de 1,5 px en --hl, fond, texte et halo par les tokens du thème', () => {
    expect(declarations('.status-pill')).toMatchObject({
      border: 'var(--border-width) solid var(--hl)',
      background: 'var(--hl-pill-bg)',
      color: 'var(--hl-pill-fg)',
      'box-shadow': 'var(--hl-pill-sh)',
    });
  });

  it('aucune lueur sur le texte (texte net), contrairement à « senior »', () => {
    expect(css).not.toContain('text-shadow');
  });

  it('le point prend la couleur du thème : rose en sombre, blanc en clair', () => {
    expect(declarations('.status-pill__dot')).toMatchObject({ background: 'var(--hl-pill-dot)' });
  });

  it('rendu sans attribut style (CSP stricte), le point toujours décoratif', async () => {
    const wrapper = await mountSuspended(StatusPill, { props: { availability: 'immédiatement' } });

    expect(wrapper.find('[style]').exists()).toBe(false);
    expect(wrapper.get('.status-pill__dot').attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('.status-pill').classes()).toEqual(['status-pill']);
  });
});
