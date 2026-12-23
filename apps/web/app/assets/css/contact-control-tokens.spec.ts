/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

// Bordures de la fiche `contact.sh` (D12, D87, WCAG 2.2, 1.4.11) : `--contact-control` et
// `--contact-control-ia`, mélangés sur `--card`, atteignent 3:1 dans chaque palette, calculés depuis la
// CSS livrée (tokens.css puis control-tokens.css), et les lignes, les boutons et les blocs d'arrivée les
// emploient.

const app = join(import.meta.dirname, '../..');
const sheets = ['tokens.css', 'control-tokens.css'].map((file) =>
  postcss.parse(readFileSync(join(import.meta.dirname, file), 'utf8')),
);

const DARK_MEDIA = '(prefers-color-scheme: dark)';

/** Variables d'une palette : les règles de la racine appliquées dans l'ordre de la cascade. */
function palette(selectors: readonly string[], systemDark: boolean): Map<string, string> {
  const found: { rank: number; values: [string, string][] }[] = [];
  for (const sheet of sheets) {
    sheet.walkRules((rule) => {
      const parent = rule.parent;
      const media = parent?.type === 'atrule' ? (parent as postcss.AtRule).params : '';
      if (media !== '' && !(media === DARK_MEDIA && systemDark)) return;
      const selector = rule.selectors
        .map((s) => s.replaceAll('"', "'"))
        .find((s) => selectors.includes(s));
      if (selector === undefined) return;
      const values: [string, string][] = [];
      rule.walkDecls((declaration) => {
        values.push([declaration.prop, declaration.value]);
      });
      found.push({ rank: selectors.indexOf(selector), values });
    });
  }
  // Le tri est stable : à rang égal, l'ordre des feuilles est gardé.
  return new Map(found.sort((a, b) => a.rank - b.rank).flatMap((rule) => rule.values));
}

function resolve(values: Map<string, string>, name: string): string {
  const value = values.get(name);
  if (value === undefined) throw new Error(`variable absente : ${name}`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference ? resolve(values, reference[1]!) : value;
}

/** Couleur `#rrggbb` ou `rgba(…)`, mélangée au fond opaque. */
function channels(color: string, under: number[] = [0, 0, 0]): number[] {
  const hex = /^#([\da-f]{6})$/i.exec(color);
  if (hex) return [0, 2, 4].map((at) => parseInt(hex[1]!.slice(at, at + 2), 16));
  const rgba = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(color);
  if (!rgba) throw new Error(`couleur non lue : ${color}`);
  const alpha = Number(rgba[4]);
  return under.map((below, at) => Number(rgba[at + 1]) * alpha + below * (1 - alpha));
}

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: number[], b: number[]): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

const DARK = ":root[data-theme='sombre']";
const LIGHT = ":root[data-theme='clair']";
const PALETTES: [string, string[], boolean][] = [
  ['sombre posé', [':root', DARK], false],
  ['sombre du système', [':root', ':root:not([data-theme])'], true],
  ['sombre renforcé', [':root', DARK, `${DARK}[data-contrast='renforce']`], false],
  ['clair sans attribut', [':root', ':root:not([data-theme])'], false],
  ['clair posé', [':root', LIGHT], true],
  ['clair renforcé', [':root', LIGHT, `${LIGHT}[data-contrast='renforce']`], false],
];

describe('bordures de la fiche : 3:1 sur --card', () => {
  for (const [name, selectors, systemDark] of PALETTES) {
    it.each(['--contact-control', '--contact-control-ia'])(`${name} : %s`, (token) => {
      const values = palette(selectors, systemDark);
      const card = channels(resolve(values, '--card'));

      expect(contrast(channels(resolve(values, token), card), card)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('bordures de la fiche : les jetons sont employés', () => {
  it.each([
    ['ContactDialog', '.contact__row', 'border', '--contact-control'],
    ['ContactDialog', '.contact__row--phone', 'border-color', '--contact-control-ia'],
    ['ContactDialog', '.contact__action', 'border', '--contact-control-ia'],
    ['ContactFold', '.contact-fold__block--linkedin', 'border-color', '--contact-control'],
    ['ContactFold', '.contact-fold__block--email', 'border-color', '--contact-control'],
    ['ContactFold', '.contact-fold__block--phone', 'border-color', '--contact-control-ia'],
  ])('%s %s : %s', (component, selector, property, token) => {
    const source = readFileSync(join(app, 'components/shell', `${component}.vue`), 'utf8');
    const values: string[] = [];
    postcss.parse(/<style[^>]*>([\s\S]*)<\/style>/.exec(source)![1]!).walkRules((rule) => {
      if (!rule.selectors.includes(selector)) return;
      rule.walkDecls(property, (declaration) => {
        values.push(declaration.value);
      });
    });

    // La dernière déclaration l'emporte, à spécificité égale.
    expect(values.at(-1)).toContain(`var(${token})`);
  });
});
