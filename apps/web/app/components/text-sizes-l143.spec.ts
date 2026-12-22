import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// L143 (D84, décision de Julien du 16 déc. 2026 : « Tout doit être identique à la maquette ») : jetons
// de taille des éléments alignés sur les planches v8, `S-mobile-390` sous 1024 px et `S-fullhd-1920`
// au-delà. Lecture du CSS des composants (jsdom ne calcule pas les feuilles `scoped`) : la cascade est
// rejouée dans l'ordre du source, règles hors média et requêtes de largeur qui s'appliquent à la
// largeur donnée ; une autre condition (`scripting`, `prefers-*`) ne s'applique pas. Valeurs rendues
// vérifiées par `test/text-sizes-l143.e2e.ts`.

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

interface Rule {
  readonly media: string | null;
  readonly selectors: readonly string[];
  readonly body: string;
}

/** Règles des blocs `<style>` d'un composant, dans l'ordre du source, `@media` dépliés. */
function rules(source: string): Rule[] {
  const style = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map((block) => block[1])
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const found: Rule[] = [];
  const walk = (text: string, media: string | null): void => {
    let position = 0;
    for (let open = text.indexOf('{'); open >= 0; open = text.indexOf('{', position)) {
      let depth = 1;
      let end = open + 1;
      for (; depth > 0; end += 1) {
        if (text[end] === '{') depth += 1;
        if (text[end] === '}') depth -= 1;
      }
      const prelude = text.slice(position, open).trim().replace(/\s+/g, ' ');
      const inner = text.slice(open + 1, end - 1);
      if (prelude.startsWith('@media')) walk(inner, prelude);
      else if (!prelude.startsWith('@')) {
        found.push({
          media,
          selectors: prelude.split(',').map((part) => part.trim()),
          body: inner,
        });
      }
      position = end;
    }
  };
  walk(style, null);
  return found;
}

/** Vrai si la requête média s'applique à `width` : seules les conditions de largeur le peuvent. */
function applies(media: string | null, width: number): boolean {
  if (media === null) return true;
  const conditions = media.replace(/^@media\s*/, '').split(/\s+and\s+/);
  return conditions.every((condition) => {
    const match = /^\((min|max)-width:\s*(\d+)px\)$/.exec(condition);
    if (match === null) return false;
    const limit = Number(match[2]);
    return match[1] === 'min' ? width >= limit : width <= limit;
  });
}

/** Jeton `font-size` retenu pour `selector` à la largeur `width`, ou `absent`. */
function fontSize(source: string, selector: string, width: number): string {
  const sizes = rules(source)
    .filter((rule) => rule.selectors.includes(selector) && applies(rule.media, width))
    .map((rule) => /font-size:\s*var\((--[a-z0-9-]+)\)/.exec(rule.body)?.[1])
    .filter((token): token is string => token !== undefined);
  return sizes.at(-1) ?? 'absent';
}

const MOBILE = 390;
const TABLET = 834;
const DESKTOP = 1920;

/** Fichier, sélecteur, jeton sur la planche 390, jeton sur la planche 1920. */
const EXPECTED: readonly (readonly [string, string, string, string])[] = [
  ['./ai/AiOverviewPage.vue', '.ai-page__intro', '--font-size-lead-mobile', '--font-size-lead'],
  ['./ai/AiLevelScale.vue', '.ai-scale__label', '--font-size-lead', '--font-size-body-mobile'],
  ['./ai/AiLevelScale.vue', '.ai-scale__note', '--font-size-lead', '--font-size-body-mobile'],
  ['./ai/AiStepGrid.vue', '.ai-steps__text', '--font-size-body-mobile', '--font-size-body'],
  ['./ai/AiLoops.vue', '.ai-loops__text', '--font-size-body-mobile', '--font-size-body'],
  ['./ai/AiLoops.vue', '.ai-loops__items', '--font-size-body-mobile', '--font-size-body'],
  ['./ai/AiCardList.vue', '.ai-cards__text', '--font-size-body-mobile', '--font-size-body'],
  ['./ai/AiTeamDiagram.vue', '.ai-crew__principles', '--font-size-lead', '--font-size-body-mobile'],
  [
    './profile/ProfileTitle.vue',
    '.profile-title',
    '--font-size-profile-title-mobile',
    '--font-size-h1-portable',
  ],
  [
    './profile/ProfileSituation.vue',
    '.situation__format',
    '--font-size-situation-format-mobile',
    '--font-size-lead-mobile',
  ],
  [
    './shell/LanguageSwitch.vue',
    '.language-switch',
    '--font-size-mobile-header-file',
    '--font-size-meta',
  ],
  [
    './shell/AccessibilityPanel.vue',
    '.a11y-panel__footer .base-button--secondary',
    '--font-size-small',
    '--font-size-small',
  ],
  [
    './recommendations/RecommendationsSection.vue',
    '.recos__note',
    '--font-size-meta',
    '--font-size-meta',
  ],
  [
    './recommendations/RecommendationsSection.vue',
    '.recos__versions :deep(.segmented__option)',
    '--font-size-small',
    '--font-size-small',
  ],
  [
    './experience/FilterDrawer.vue',
    '.filter-drawer__actions .base-button--link',
    '--font-size-body',
    '--font-size-body',
  ],
  // Section Projets (lot 150, carte 155) : tailles des planches S-mobile-390 et S-fullhd-1920.
  [
    './projects/ProjectsSection.vue',
    '.projects-section__intro',
    '--font-size-lead',
    '--font-size-lead',
  ],
  [
    './projects/ProjectsSection.vue',
    '.projects-section__group-title',
    '--font-size-small',
    '--font-size-small',
  ],
  [
    './projects/ProjectCard.vue',
    '.project-card__name',
    '--font-size-project-name',
    '--font-size-project-name-desktop',
  ],
  ['./projects/ProjectCard.vue', '.project-card__period', '--font-size-small', '--font-size-small'],
  [
    './projects/ProjectCard.vue',
    '.project-card__description',
    '--font-size-lead',
    '--font-size-body-mobile',
  ],
  [
    './projects/ProjectCard.vue',
    '.project-card__points li',
    '--font-size-lead',
    '--font-size-body-mobile',
  ],
  [
    './projects/ProjectCard.vue',
    '.project-card__share',
    '--font-size-body-mobile',
    '--font-size-body',
  ],
  [
    './projects/ProjectCard.vue',
    '.project-card__share-label',
    '--font-size-meta',
    '--font-size-meta',
  ],
  ['./projects/ProjectCard.vue', '.project-card__tech', '--font-size-small', '--font-size-small'],
  [
    './projects/ProjectCard.vue',
    '.project-card .project-card__repo.base-button--link',
    '--font-size-body',
    '--font-size-body',
  ],
  ['./projects/ProjectCard.vue', '.project-card__note', '--font-size-small', '--font-size-small'],
  [
    './projects/ProjectsTile.vue',
    '.projects-tile__status',
    '--font-size-project-label',
    '--font-size-project-label',
  ],
  [
    './projects/ProjectsTile.vue',
    '.projects-tile__name',
    '--font-size-lead-mobile',
    '--font-size-lead-mobile',
  ],
  [
    './projects/ProjectsTile.vue',
    '.projects-tile__short',
    '--font-size-small',
    '--font-size-small',
  ],
  [
    './projects/ProjectsTile.vue',
    '.projects-tile__completed',
    '--font-size-small',
    '--font-size-small',
  ],
  [
    './projects/ProjectsTile.vue',
    '.projects-tile__button',
    '--font-size-small',
    '--font-size-small',
  ],
  [
    './projects/ProjectsPreview.vue',
    '.projects-preview__status',
    '--font-size-project-label',
    '--font-size-project-label',
  ],
  [
    './projects/ProjectsPreview.vue',
    '.projects-preview__name',
    '--font-size-body-mobile',
    '--font-size-body-mobile',
  ],
  [
    './projects/ProjectsPreview.vue',
    '.projects-preview__short',
    '--font-size-meta',
    '--font-size-meta',
  ],
];

describe('tailles de texte de la maquette v8 (L143, D84)', () => {
  it.each(EXPECTED)('%s %s : %s sous 1024 px, %s au-delà', (file, selector, mobile, desktop) => {
    const source = read(file);
    expect(fontSize(source, selector, MOBILE), `${selector} à ${MOBILE}`).toBe(mobile);
    expect(fontSize(source, selector, DESKTOP), `${selector} à ${DESKTOP}`).toBe(desktop);
  });

  it('boutons des barres mobiles : « CV PDF » à 15 px, sélecteur de langue à 12 px', () => {
    expect(
      fontSize(read('./shell/ActionBar.vue'), '.action-bar__cv :deep(.cv-menu__trigger)', MOBILE),
    ).toBe('--font-size-body');
    expect(
      fontSize(read('./shell/LanguageSwitch.vue'), '.language-switch .shell-icon-button', MOBILE),
    ).toBe('--font-size-mobile-header-file');
  });

  it('« Lancer l’entretien » de fin de page IA : 15 px au bureau, taille du bouton dessous', () => {
    const source = read('./ai/AiOverviewPage.vue');
    const selector = '.ai-page__closing .ai-page__contact.base-button--solid';
    expect(fontSize(source, selector, DESKTOP)).toBe('--font-size-body');
    expect(fontSize(source, selector, MOBILE)).toBe('absent');
  });

  it('élément absent des planches : le titre du Profil garde sa taille de tablette', () => {
    expect(fontSize(read('./profile/ProfileTitle.vue'), '.profile-title', TABLET)).toBe(
      '--font-size-h1-tablet',
    );
  });

  it('les jetons ajoutés sont en rem, aux valeurs relevées sur la planche 390', () => {
    const tokens = read('../assets/css/tokens.css');
    expect(tokens).toMatch(/--font-size-profile-title-mobile:\s*2\.25rem;/);
    expect(tokens).toMatch(/--font-size-situation-format-mobile:\s*1\.25rem;/);
  });

  it('la lecture du CSS suit la cascade : hors média, largeur minimale et maximale', () => {
    const source = `<template><p /></template>
<style scoped>
/* .x { font-size: var(--commentaire); } */
.x, .y { font-size: var(--base); }
@keyframes k { from { opacity: 0; } }
@media (max-width: 1023px) { .x { font-size: var(--mobile); } }
@media (min-width: 1024px) and (scripting: none) { .x { font-size: var(--sans-script); } }
@media (prefers-reduced-motion: reduce) { .x { font-size: var(--reduit); } }
@media (min-width: 1024px) { .x { color: red; } }
@media (min-width: 1024px) and (max-width: 1199px) { .x { font-size: var(--portable); } }
</style>`;
    expect(fontSize(source, '.x', MOBILE)).toBe('--mobile');
    expect(fontSize(source, '.x', 1100)).toBe('--portable');
    expect(fontSize(source, '.x', DESKTOP)).toBe('--base');
    expect(fontSize(source, '.y', MOBILE)).toBe('--base');
    expect(fontSize(source, '.z', MOBILE)).toBe('absent');
  });
});
