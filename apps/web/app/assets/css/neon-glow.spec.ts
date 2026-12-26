/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Lueur tournante des pastilles néon (L108-02 et L108-03, décision de Julien du 11 déc. 2026) : un arc
// de lumière fait le tour du contour (`::before`, dégradé conique tourné par `--glow-a`, enregistré par
// `@property`, masqué sur la bordure) et un halo flou le suit (`::after`). Tours et décalages en tokens
// (tokens.css), coupés par « Réduire les animations » et `prefers-reduced-motion`. Lu dans les
// fichiers : jsdom ne calcule ni les pseudo-éléments, ni les animations, ni les requêtes média.

const appDir = join(import.meta.dirname, '..', '..');

type Block = Record<string, string>;

/** Déclarations de chaque règle, par « requête média|sélecteur » (sans espaces ni guillemets). */
function blocks(css: string): Map<string, Block> {
  const result = new Map<string, Block>();
  postcss.parse(css).walkRules((rule) => {
    const media = rule.parent?.type === 'atrule' ? (rule.parent as postcss.AtRule).params : '';
    const key = `${media}|${rule.selector.replace(/[\s'"]/g, '')}`;
    const declarations: Block = { ...result.get(key) };
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value.replace(/\s+/g, ' ');
    });
    result.set(key, declarations);
  });
  return result;
}

/** Feuille `<style>` d'un composant. */
function style(component: string): string {
  const source = readFileSync(join(appDir, component), 'utf8');
  return source.slice(
    source.indexOf('>', source.indexOf('<style')) + 1,
    source.lastIndexOf('</style>'),
  );
}

const tokens = blocks(readFileSync(join(appDir, 'assets', 'css', 'tokens.css'), 'utf8'));

describe('durées et décalages de la lueur (tokens.css)', () => {
  it('« senior » 4 s, « disponible » 4,6 s décalée de −1,5 s, bouton IA 4,2 s décalé de −3 s', () => {
    expect(tokens.get('|:root')).toMatchObject({
      '--dur-glow-senior': '4000ms',
      '--dur-glow-status': '4600ms',
      '--dur-glow-ia': '4200ms',
      '--delay-glow-status': '-1500ms',
      '--delay-glow-ia': '-3000ms',
    });
  });

  it('les durées valent 0,01 ms sous mouvement réduit (réglage, ou système sauf « normal »)', () => {
    const reduced = {
      '--dur-glow-senior': '0.01ms',
      '--dur-glow-status': '0.01ms',
      '--dur-glow-ia': '0.01ms',
    };
    expect(tokens.get('|:root[data-motion=reduit]')).toMatchObject(reduced);
    expect(
      tokens.get('(prefers-reduced-motion: reduce)|:root:not([data-motion=normal])'),
    ).toMatchObject(reduced);
  });
});

const CASES = [
  {
    name: '« senior »',
    file: 'components/base/SeniorBadge.vue',
    host: '.senior-badge',
    color: '--neon',
    spot: '--glow-spot-neon',
    animation: /^senior-badge-glow var\(--dur-glow-senior\) linear infinite$/,
    spill: '4px',
    blur: 'blur(7px)',
    opacity: 'var(--glow-halo)',
  },
  {
    name: '« disponible »',
    file: 'components/status/StatusPill.vue',
    host: '.status-pill',
    color: '--hl',
    spot: '--glow-spot-hl',
    animation:
      /^status-pill-glow var\(--dur-glow-status\) linear infinite var\(--delay-glow-status\)$/,
    spill: '2px',
    blur: 'blur(5px)',
    opacity: 'calc(var(--glow-halo) * 0.35)',
  },
  {
    // D93 : le bouton néon « Explorer » est celui de l'aperçu IA (AiPreview), AiTile étant supprimé.
    name: 'bouton « Explorer ma méthode IA » de l’aperçu',
    file: 'components/ai/AiPreview.vue',
    host: '.ai-preview__button',
    color: '--ia',
    spot: '--glow-spot-ia',
    animation: /^ai-preview-glow var\(--dur-glow-ia\) linear infinite var\(--delay-glow-ia\)$/,
    spill: '0px',
    // AiPreview écrit le débord nul du halo sans « + 0px ».
    haloInset: 'calc(-1 * var(--border-width))',
    haloPadding: 'var(--border-width)',
    blur: 'blur(2px)',
    opacity: 'calc(var(--glow-halo) * 0.25)',
  },
] as const;

describe.each(CASES)('lueur tournante : $name', (glow) => {
  const css = style(glow.file);
  const rules = blocks(css);
  const pair = `|${glow.host}::before,${glow.host}::after`;

  it('enregistre --glow-a (angle, non hérité, 0deg) pour animer l’arc', () => {
    const property: Block = {};
    postcss.parse(css).walkAtRules('property', (rule) => {
      expect(rule.params).toBe('--glow-a');
      rule.walkDecls((declaration) => {
        property[declaration.prop] = declaration.value;
      });
    });
    expect(property).toEqual({ syntax: "'<angle>'", inherits: 'false', 'initial-value': '0deg' });
  });

  it('la pastille porte ses pseudo-éléments : position relative, contexte isolé', () => {
    expect(rules.get(`|${glow.host}`)).toMatchObject({
      position: 'relative',
      isolation: 'isolate',
    });
  });

  it('arc : dégradé conique tourné par --glow-a, couleur et point clair, masqué sur la bordure', () => {
    const arc = rules.get(pair);
    expect(arc).toMatchObject({
      content: "''",
      position: 'absolute',
      inset: 'calc(-1 * var(--border-width))',
      padding: 'var(--border-width)',
      'border-radius': 'inherit',
      'pointer-events': 'none',
      mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
    });
    expect(arc?.['background']).toBe(
      `conic-gradient( from var(--glow-a), transparent 0turn 0.7turn, var(${glow.color}) 0.84turn, ` +
        `var(${glow.spot}) 0.9turn, var(${glow.color}) 0.96turn, transparent 1turn )`,
    );
    expect(arc?.['animation']).toMatch(glow.animation);
  });

  it('halo : sous le texte, débord, flou et opacité de la pastille', () => {
    // Le halo partage le bloc de l’arc (`::before, ::after`) pour le positionnement, et précise `::after`.
    const halo = { ...rules.get(pair), ...rules.get(`|${glow.host}::after`) };
    expect(halo).toMatchObject({
      'z-index': '-1',
      inset:
        'haloInset' in glow ? glow.haloInset : `calc(-1 * (var(--border-width) + ${glow.spill}))`,
      padding:
        'haloPadding' in glow ? glow.haloPadding : `calc(var(--border-width) + ${glow.spill})`,
      filter: glow.blur,
      opacity: glow.opacity,
    });
  });

  it('un tour complet de l’angle par cycle', () => {
    const name = /^([\w-]+)/.exec(rules.get(pair)?.['animation'] ?? '')?.[1];
    const frames: string[] = [];
    postcss.parse(css).walkAtRules('keyframes', (rule) => {
      if (rule.params === name) frames.push(rule.toString().replace(/\s+/g, ' '));
    });
    expect(frames).toEqual([`@keyframes ${name} { to { --glow-a: 1turn; } }`]);
  });

  it('« Réduire les animations » et prefers-reduced-motion arrêtent l’arc et le halo', () => {
    // Les règles de réduction peuvent grouper plusieurs sélecteurs : on les retrouve par filtrage.
    for (const source of ['data-motion=reduit', 'prefers-reduced-motion']) {
      for (const pseudo of ['::before', '::after']) {
        const stop = [...rules.entries()].find(
          ([key, block]) =>
            key.includes(source) &&
            key.includes(`${glow.host}${pseudo}`) &&
            block['animation'] === 'none',
        );
        expect(stop, `${source} arrête ${pseudo}`).toBeDefined();
      }
    }
  });
});
