import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Styles de la section Statut (SPEC v7 § 5, § 5.3, § 10.2), lus dans les fichiers : jsdom ne calcule
// ni les feuilles `scoped`, ni les requêtes média, ni les animations.

const read = (path: string): string => {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  return source.slice(source.indexOf('<style'));
};

const pill = read('./StatusPill.vue');
const section = read('./StatusSection.vue');

/** Corps de la première règle dont le sélecteur est exactement `selector`, après `from`. */
function rule(style: string, selector: string, from = 0): string {
  const start = style.indexOf(`${selector} {`, from);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return style.slice(start, style.indexOf('}', start));
}

describe('pulsation de la pastille (§ 5.3)', () => {
  it('fait pulser le point en boucle, 2,2 s, halo --hl-glow étendu à 8 px puis effacé', () => {
    expect(rule(pill, '.status-pill__dot')).toContain(
      'animation: status-pill-pulse var(--dur-status-pulse, 2.2s) ease-out infinite;',
    );
    const keyframes = pill.slice(pill.indexOf('@keyframes status-pill-pulse'));
    expect(keyframes).toMatch(/0% \{\s*box-shadow: 0 0 0 0 var\(--hl-glow\);/);
    expect(keyframes).toMatch(/70% \{\s*box-shadow: 0 0 0 8px transparent;/);
    expect(keyframes).toMatch(/100% \{\s*box-shadow: 0 0 0 0 transparent;/);
  });

  it('coupe la pulsation par le réglage « Réduire les animations »', () => {
    expect(rule(pill, ":root[data-motion='reduit'] .status-pill__dot")).toContain(
      'animation: none;',
    );
  });

  it('coupe la pulsation par prefers-reduced-motion, sauf choix explicite de les garder', () => {
    const media = pill.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(media).toBeGreaterThanOrEqual(0);
    expect(rule(pill, ":root:not([data-motion='normal']) .status-pill__dot", media)).toContain(
      'animation: none;',
    );
  });
});

describe('couleurs de section et tokens (§ 1.2, § 5.1)', () => {
  it('pastille : texte et contour --hl, fond --hl-bg, coins ronds, police mono grasse à 14 px', () => {
    const body = rule(pill, '.status-pill');
    for (const declaration of [
      'border: var(--border-width) solid var(--hl);',
      'border-radius: var(--radius-pill);',
      'background: var(--hl-bg);',
      'color: var(--hl);',
      'font-family: var(--font-mono);',
      'font-size: var(--font-size-status-pill);',
      'font-weight: var(--font-weight-bold);',
    ]) {
      expect(body).toContain(declaration);
    }
    expect(rule(pill, '.status-pill__dot')).toContain('width: var(--status-pulse-dot);');
  });

  it('titres des groupes en --hl, étiquettes format et lieu au même style en --muted', () => {
    expect(rule(section, '.status-section__title')).toContain('color: var(--hl);');
    expect(section.match(/\.status-section__term/g)).toHaveLength(1);
    expect(rule(section, '.status-section__term')).toContain('color: var(--muted);');
    expect(rule(section, '.status-section__place')).toContain('color: var(--muted);');
  });

  it('bloc agrandi : colonne de 820 px au plus, « en ce moment » sous un trait pointillé', () => {
    expect(rule(section, '.status-section--full')).toContain('max-width: var(--content-max);');
    expect(rule(section, '.status-section__group--now')).toContain(
      'border-top: var(--border-dashed);',
    );
  });

  it('tailles du bureau : ligne 15 px, format 19 px, lieu 16 px', () => {
    const desktop = section.indexOf('@media (min-width: 1024px)');
    expect(rule(section, '.status-section__line')).toContain(
      'font-size: var(--font-size-status-tile-line);',
    );
    expect(rule(section, '.status-section__format', desktop)).toContain(
      'font-size: var(--font-size-status-format);',
    );
    expect(rule(section, '.status-section__location', desktop)).toContain(
      'font-size: var(--font-size-status-place);',
    );
  });
});
