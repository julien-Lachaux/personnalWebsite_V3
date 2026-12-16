import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Durées d'animation et de transition des sections IA et Statut (`.claude/rules/front.md` : jamais
// de durée écrite en dur, tokens `--dur-*` de motion.css, réduits sous mouvement réduit). Lues dans
// les fichiers : jsdom ne calcule ni les feuilles `scoped` ni les animations.

const styleOf = (url: URL): string => {
  const source = readFileSync(url, 'utf8');
  const start = source.indexOf('<style');
  return start < 0 ? '' : source.slice(start);
};

const components = (dir: string): { name: string; style: string }[] => {
  const base = new URL(dir, import.meta.url);
  return readdirSync(base)
    .filter((file) => file.endsWith('.vue'))
    .map((file) => ({ name: `${dir}${file}`, style: styleOf(new URL(file, base)) }));
};

/** Déclarations `animation*` et `transition*` (valeur sur une ou plusieurs lignes). */
const motionDeclarations = (style: string): string[] =>
  [...style.matchAll(/(?:^|[\s{;])((?:animation|transition)[a-z-]*\s*:[^;{}]*);/g)].map((match) =>
    match[1]!.replace(/\s+/g, ' '),
  );

/**
 * Durées littérales (`1.4s`, `200ms`) hors d'un token : le nom d'un token (`--dur-ia-flow`) et les
 * noms d'animation ne sont pas des durées ; la valeur de repli d'un `var(--x, …)` est retirée.
 */
const literalDurations = (declaration: string): string[] => {
  const value = declaration
    .slice(declaration.indexOf(':') + 1)
    .replace(/var\(\s*(--[\w-]+)\s*,[^()]*\)/g, 'var($1)');
  return value.match(/(?<![\w-])\d*\.?\d+m?s\b/g) ?? [];
};

describe('durées des animations des sections IA et Statut', () => {
  it('anime le flux du schéma d’équipe au rythme du token --dur-ia-flow', () => {
    const [team] = components('./').filter(({ name }) => name === './AiTeamDiagram.vue');
    expect(motionDeclarations(team!.style)).toContain(
      'animation: ai-crew-flow var(--dur-ia-flow) linear infinite',
    );
  });

  it.each([
    ['components/ai', './'],
    ['components/status', '../status/'],
  ])('%s : aucune durée d’animation ou de transition écrite en dur', (_label, dir) => {
    const found = components(dir).flatMap(({ name, style }) =>
      motionDeclarations(style)
        .filter((declaration) => literalDurations(declaration).length > 0)
        .map((declaration) => `${name} : ${declaration}`),
    );
    expect(found).toEqual([]);
  });

  it('reconnaît une durée en dur, et non un token ni un nom d’animation', () => {
    expect(literalDurations('animation: ai-team-flow 1.4s linear infinite')).toEqual(['1.4s']);
    expect(literalDurations('transition: opacity 200ms, transform .3s')).toEqual(['200ms', '.3s']);
    expect(literalDurations('animation: x2s var(--dur-ia-flow) linear infinite')).toEqual([]);
    expect(motionDeclarations('a {\n  transition:\n    filter 1s;\n}')).toEqual([
      'transition: filter 1s',
    ]);
  });
});
