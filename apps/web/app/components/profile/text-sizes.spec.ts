import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// D41 : les textes du Profil reprennent les tokens de taille de la section IA, à chaque point de rupture
// (texte courant ↔ texte courant). Référence : les listes de la page IA (`AiEntryList`, SPEC v7 § 6),
// qui gardent les tokens de l'ancien texte courant de la section IA (lead sous 1024 px, body-mobile
// au-delà). L'encart « en ce moment / ce que je recherche » est passé au Statut (D56) : ses tailles
// sont celles de la section Statut. Lecture du CSS des composants : jsdom ne calcule pas les feuilles
// `scoped`.

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Jeton `font-size` d'un sélecteur, au niveau racine (`desktop` faux) ou dans `@media (min-width: 1024px)`. */
const fontSize = (source: string, selector: string, desktop: boolean): string => {
  const style = source.slice(source.indexOf('<style'));
  const mediaStart = style.indexOf('@media (min-width: 1024px)');
  const scope = desktop ? style.slice(mediaStart) : style.slice(0, mediaStart);
  const escaped = selector.replace(/[.\\]/g, '\\$&');
  const rule = new RegExp(`(?:^|[\\s,])${escaped}\\s*(?:,[^{]*)?\\{([^}]*)\\}`, 'g');
  const sizes = [...scope.matchAll(rule)]
    .map((match) => /font-size:\s*var\((--[a-z0-9-]+)\)/.exec(match[1] ?? '')?.[1])
    .filter((token): token is string => token !== undefined);
  return sizes.at(-1) ?? 'absent';
};

const ai = read('../ai/AiEntryList.vue');
const profile = read('./ProfileSection.vue');

describe('tailles de texte du Profil (D41)', () => {
  it.each([
    [false, '--font-size-lead'],
    [true, '--font-size-body-mobile'],
  ])(
    'texte courant du Profil = texte courant de la section IA (bureau : %s)',
    (desktop, expected) => {
      const reference = fontSize(ai, '.ai-entry-list', desktop);
      expect(reference).toBe(expected);
      for (const selector of ['.profile__mission', '.profile__intro', '.profile__taglines']) {
        expect(fontSize(profile, selector, desktop), selector).toBe(reference);
      }
    },
  );
});
