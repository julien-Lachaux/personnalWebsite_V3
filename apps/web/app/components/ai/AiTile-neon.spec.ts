/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { aiOverviewTileFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import AiTile from './AiTile.vue';

// Néon du bouton « Explorer ma méthode IA » (L108-01, décision de Julien du 11 déc. 2026) : celui de
// « senior » en mandarine. Sombre : contour `--ia`, fond rgba(255,165,82,.10), halo serré `0 0 4px` à
// 35 % et `inset 0 0 4px` à 10 %, sans lueur sur le texte ; clair : bouton plein, texte blanc, ombre
// franche. Valeurs des thèmes en tokens (control-tokens.css, neon-pills-tokens.spec.ts).

const source = readFileSync(join(import.meta.dirname, 'AiTile.vue'), 'utf8');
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

describe('AiTile : bouton « Explorer » au néon mandarine', () => {
  it('contour de 1,5 px en --ia, fond, texte et halo par les tokens du thème', () => {
    expect(declarations('.ai-tile__button')).toMatchObject({
      border: 'var(--border-width) solid var(--ia)',
      'background-color': 'var(--ia-neon-bg)',
      color: 'var(--ia-neon-fg)',
      'box-shadow': 'var(--ia-neon-sh)',
    });
  });

  it('aucune lueur sur le texte du bouton', () => {
    expect(css).not.toContain('text-shadow');
  });

  it('reste un vrai bouton nommé par son texte, rendu sans attribut style (CSP)', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile: aiOverviewTileFrExample } });

    const button = wrapper.get('button.ai-tile__button');
    expect(button.attributes('type')).toBe('button');
    expect(button.text()).toContain(aiOverviewTileFrExample.button);
    expect(wrapper.find('[style]').exists()).toBe(false);
  });
});
