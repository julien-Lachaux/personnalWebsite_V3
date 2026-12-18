import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Tailles du texte courant du Profil, identiques à la maquette v8 (D84, qui l'emporte sur D41) : intro
// à 18 px sur la planche 390 et 17 px sur la planche 1920, accroches à 16 px sur les deux. La mission
// garde ses jetons. Lecture du CSS des composants : jsdom ne calcule pas les feuilles `scoped`.

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Jeton `font-size` d'un sélecteur, au niveau racine (`desktop` faux) ou dans `@media (min-width: 1024px)` (repli sur le niveau racine). */
const fontSize = (source: string, selector: string, desktop: boolean): string => {
  const style = source.slice(source.indexOf('<style'));
  const mediaStart = style.indexOf('@media (min-width: 1024px)');
  const escaped = selector.replace(/[.\\]/g, '\\$&');
  const rule = new RegExp(`(?:^|[\\s,])${escaped}\\s*(?:,[^{]*)?\\{([^}]*)\\}`, 'g');
  const last = (scope: string): string | undefined =>
    [...scope.matchAll(rule)]
      .map((match) => /font-size:\s*var\((--[a-z0-9-]+)\)/.exec(match[1] ?? '')?.[1])
      .filter((token): token is string => token !== undefined)
      .at(-1);
  const inMedia = desktop ? last(style.slice(mediaStart)) : undefined;
  return inMedia ?? last(style.slice(0, mediaStart)) ?? 'absent';
};

const profile = read('./ProfileSection.vue');

describe('tailles de texte du Profil (maquette v8, D84)', () => {
  it.each([
    ['.profile__mission', '--font-size-lead', '--font-size-body-mobile'],
    ['.profile__intro', '--font-size-lead-mobile', '--font-size-lead'],
    ['.profile__taglines', '--font-size-body-mobile', '--font-size-body-mobile'],
  ])('%s : %s sous 1024 px, %s au-delà', (selector, mobile, desktop) => {
    expect(fontSize(profile, selector, false), 'sous 1024 px').toBe(mobile);
    expect(fontSize(profile, selector, true), 'dès 1024 px').toBe(desktop);
  });
});
