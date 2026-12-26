/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Durées des animations des sections Statut et IA (handoff v7, `design-tokens.json`, `motion`) :
// pulsation de la pastille du Statut, flux et pulsation du schéma IA, flèche du bouton « Explorer ».
// Tokens de motion.css (L105-01), réduits à 0,01 ms sous mouvement réduit comme toutes les durées ;
// les composants les utilisent à la place de valeurs écrites en dur.

const cssDir = import.meta.dirname;
const appDir = join(cssDir, '..', '..');
const read = (path: string): string => readFileSync(join(appDir, path), 'utf8');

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

/** Feuille `<style>` d'un composant. */
const style = (component: string): string => {
  const source = read(component);
  return source.slice(
    source.indexOf('>', source.indexOf('<style')) + 1,
    source.lastIndexOf('</style>'),
  );
};

interface HandoffMotion {
  motion: Record<string, { duration?: string }>;
}
const handoff = JSON.parse(
  readFileSync(join(appDir, '..', 'design', 'handoff-v7', 'design-tokens.json'), 'utf8'),
) as HandoffMotion;
const ms = (duration: string | undefined): string =>
  `${Math.round(Number.parseFloat(duration ?? '') * 1000)}ms`;

const TOKENS = {
  '--dur-status-pulse': ms(handoff.motion['statusPulse']?.duration),
  '--dur-ia-flow': ms(handoff.motion['aiFlow']?.duration),
  '--dur-ia-nudge': ms(handoff.motion['aiNudge']?.duration),
  '--dur-ia-pulse': ms(handoff.motion['statusPulse']?.duration),
};

describe('durées des animations du Statut et de l’IA', () => {
  const motion = declarations(read('assets/css/motion.css'));

  it('reprennent les durées du handoff v7 (2,2 s, 1,4 s, 1,6 s, 2,2 s)', () => {
    expect(TOKENS).toEqual({
      '--dur-status-pulse': '2200ms',
      '--dur-ia-flow': '1400ms',
      '--dur-ia-nudge': '1600ms',
      '--dur-ia-pulse': '2200ms',
    });
    expect(motion['|:root']).toMatchObject(TOKENS);
  });

  it('valent 0,01 ms sous mouvement réduit (réglage, ou système sauf data-motion="normal")', () => {
    const reduced = Object.fromEntries(Object.keys(TOKENS).map((name) => [name, '0.01ms']));
    expect(motion["|:root[data-motion='reduit']"]).toMatchObject(reduced);
    expect(
      motion["(prefers-reduced-motion: reduce)|:root:not([data-motion='normal'])"],
    ).toMatchObject(reduced);
  });

  it('les composants les utilisent, sans durée écrite en dur dans leurs animations', () => {
    const diagram = declarations(style('components/ai/AiDiagram.vue'));
    // D93 : AiTile supprimé, le bouton « Explorer » et sa flèche sont ceux de l'aperçu IA.
    const preview = declarations(style('components/ai/AiPreview.vue'));
    const pill = declarations(style('components/status/StatusPill.vue'));
    const animations = [diagram, preview, pill].flatMap((blocks) =>
      Object.values(blocks).flatMap((block) =>
        ['animation', 'animation-duration', 'animation-delay']
          .map((prop) => block[prop])
          .filter((value): value is string => value !== undefined && value !== 'none'),
      ),
    );

    expect(
      animations.filter((value) =>
        /(^|[\s(])-?\d*\.?\d+m?s\b/.test(value.replace(/var\([^)]*\)/g, '')),
      ),
    ).toEqual([]);
    expect(animations.join(' ')).toContain('var(--dur-ia-flow)');
    expect(animations.join(' ')).toContain('var(--dur-ia-pulse)');
    expect(animations.join(' ')).toContain('var(--dur-ia-nudge)');
    expect(animations.join(' ')).toContain('var(--dur-status-pulse');
  });
});
