/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// RC106-2 (revue de code du lot 106) : le rebond de la flèche « faire défiler » prend sa durée dans un
// token de motion.css, `--dur-scroll-bounce`, tiré du handoff v7 (`design-tokens.json`,
// `motion.scrollBounce`, 1,4 s) et réduit à 0,01 ms sous mouvement réduit comme toutes les durées ;
// ScrollHint.vue l'utilise sans durée écrite en dur.

const cssDir = import.meta.dirname;
const appDir = join(cssDir, '..', '..');

/** Déclarations de chaque règle, par « requête média|sélecteur ». */
function declarations(source: string): Record<string, Record<string, string>> {
  const blocks: Record<string, Record<string, string>> = {};
  postcss.parse(source).walkRules((rule) => {
    const parent = rule.parent;
    const media = parent?.type === 'atrule' ? (parent as postcss.AtRule).params : '';
    const key = `${media}|${rule.selector.replace(/\s/g, '')}`;
    const block = (blocks[key] ??= {});
    rule.walkDecls((declaration) => {
      block[declaration.prop] = declaration.value;
    });
  });
  return blocks;
}

interface HandoffMotion {
  motion: Record<string, { duration?: string; easing?: string }>;
}
const handoff = JSON.parse(
  readFileSync(join(appDir, '..', 'design', 'handoff-v7', 'design-tokens.json'), 'utf8'),
) as HandoffMotion;

describe('durée du rebond de la flèche « faire défiler » (RC106-2)', () => {
  const motion = declarations(readFileSync(join(cssDir, 'motion.css'), 'utf8'));

  it('reprend la durée du handoff v7 (`motion.scrollBounce`, 1,4 s)', () => {
    expect(handoff.motion['scrollBounce']?.duration).toBe('1.4s');
    expect(motion['|:root']?.['--dur-scroll-bounce']).toBe('1400ms');
  });

  it('vaut 0,01 ms sous mouvement réduit (réglage, ou système sauf data-motion="normal")', () => {
    expect(motion["|:root[data-motion='reduit']"]?.['--dur-scroll-bounce']).toBe('0.01ms');
    expect(
      motion["(prefers-reduced-motion: reduce)|:root:not([data-motion='normal'])"]?.[
        '--dur-scroll-bounce'
      ],
    ).toBe('0.01ms');
  });

  it('ScrollHint l’utilise, sans durée écrite en dur dans ses animations', () => {
    const component = readFileSync(join(appDir, 'components/shell/ScrollHint.vue'), 'utf8');
    const style = component.slice(
      component.indexOf('>', component.indexOf('<style')) + 1,
      component.lastIndexOf('</style>'),
    );
    const animations = Object.values(declarations(style)).flatMap((block) =>
      ['animation', 'animation-duration', 'animation-delay']
        .map((prop) => block[prop])
        .filter((value): value is string => value !== undefined && value !== 'none'),
    );
    expect(animations).toEqual([
      `scroll-hint-nudge var(--dur-scroll-bounce) ${handoff.motion['scrollBounce']?.easing} infinite`,
    ]);
  });
});
