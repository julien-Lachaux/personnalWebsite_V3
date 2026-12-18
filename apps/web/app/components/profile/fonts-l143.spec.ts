import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// L143-05 (décision de Julien du 17 déc. 2026 : « pour les polices d'écriture, on prend la police de la
// maquette »). Planches v8 `S-mobile-390` et `S-fullhd-1920`, police calculée relevée par
// `getComputedStyle` : le bouton « Lire mon parcours et ma stack » et les étiquettes de la pile du Profil
// sont en Space Grotesk (aux deux largeurs pour la pile), pas en JetBrains Mono. Lecture du CSS des
// composants : jsdom ne calcule pas les feuilles `scoped`. La police rendue est vérifiée par
// `test/fonts-l143.e2e.ts`.

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Jeton `font-family` de la dernière règle dont le sélecteur est exactement `selector`, ou `absent`. */
function fontFamily(source: string, selector: string): string {
  const style = source.slice(source.indexOf('<style'));
  const escaped = selector.replace(/[.\\]/g, '\\$&');
  const rule = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'gm');
  const tokens = [...style.matchAll(rule)]
    .map((match) => /font-family:\s*var\((--[a-z0-9-]+)\)/.exec(match[1] ?? '')?.[1])
    .filter((token): token is string => token !== undefined);
  return tokens.at(-1) ?? 'absent';
}

describe('polices du Profil de la maquette v8 (L143-05, D84)', () => {
  it.each([
    ['./ProfileSection.vue', '.profile__more', '« Lire mon parcours et ma stack »'],
    ['./ProfileStack.vue', '.profile-stack__item', 'étiquette de la pile'],
  ])('%s %s (%s) : Space Grotesk', (file, selector) => {
    expect(fontFamily(read(file), selector)).toBe('--font-sans');
  });

  it('témoin : le titre « stack » reste en JetBrains Mono, comme sur la planche', () => {
    expect(fontFamily(read('./ProfileStack.vue'), '.profile-stack__title')).toBe('--font-mono');
  });

  it('la lecture du CSS retient la dernière règle et ignore un sélecteur voisin', () => {
    const source = `<template><p /></template>
<style scoped>
.x { font-family: var(--font-mono); }
.x { font-family: var(--font-sans); }
.xy { font-family: var(--font-mono); }
.z { color: red; }
</style>`;
    expect(fontFamily(source, '.x')).toBe('--font-sans');
    expect(fontFamily(source, '.z')).toBe('absent');
    expect(fontFamily(source, '.absent')).toBe('absent');
  });
});
