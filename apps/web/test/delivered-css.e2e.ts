import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import postcss, { type AtRule, type Declaration, type Root } from 'postcss';

// D90 : le CSS livré reste lisible par les navigateurs d'avant Safari 16.4 et Chrome 104. Relu dans le
// site construit (feuilles de `_nuxt/` et `<style>` des pages) : les navigateurs des parcours, récents,
// lisent aussi la forme que les anciens ignorent, et les sources ne montrent pas ce que la
// construction réécrit.

const publicDir = resolve(import.meta.dirname, '../.output/public');

interface Sheet {
  readonly name: string;
  readonly root: Root;
}

const files = readdirSync(publicDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(publicDir.length + 1))
  .sort();

const read = (name: string): string => readFileSync(join(publicDir, name), 'utf8');

/** `<style>` d'une page, dans l'ordre. */
const inlineStyles = (html: string): string[] =>
  [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]!);

const sheets: Sheet[] = files.flatMap((name) => {
  if (name.endsWith('.css')) return [{ name, root: postcss.parse(read(name)) }];
  if (!name.endsWith('.html')) return [];
  return inlineStyles(read(name)).map((css, index) => ({
    name: `${name} (<style> ${index + 1})`,
    root: postcss.parse(css),
  }));
});

function mediaRules(root: Root): AtRule[] {
  const rules: AtRule[] = [];
  root.walkAtRules('media', (rule) => {
    rules.push(rule);
  });
  return rules;
}

function dynamicHeights(root: Root): Declaration[] {
  const declarations: Declaration[] = [];
  root.walkDecls((declaration) => {
    if (declaration.value.includes('100dvh')) declarations.push(declaration);
  });
  return declarations;
}

/**
 * Le repli est la dernière déclaration de la même propriété avant celle en `100dvh`, dans le même
 * bloc (la construction peut intercaler d'autres propriétés). Une valeur avec `var()` est acceptée à la
 * lecture puis annulée au calcul : un repli n'y servirait à rien, il n'est pas demandé.
 */
function lacksFallback(declaration: Declaration): boolean {
  if (declaration.value.includes('var(')) return false;
  let previous = declaration.prev();
  while (previous && !(previous.type === 'decl' && previous.prop === declaration.prop)) {
    previous = previous.prev();
  }
  return !(
    previous?.type === 'decl' && previous.value === declaration.value.replaceAll('100dvh', '100vh')
  );
}

test('le site construit livre des feuilles et des <style> à relire', () => {
  const names = sheets.map((sheet) => sheet.name);
  expect(names.some((name) => name.startsWith('_nuxt/') && name.endsWith('.css'))).toBe(true);
  for (const page of ['index.html', 'en/index.html', '404.html', '50x.html']) {
    expect(names).toContain(`${page} (<style> 1)`);
  }
  expect(sheets.flatMap((sheet) => mediaRules(sheet.root)).length).toBeGreaterThan(0);
  expect(sheets.flatMap((sheet) => dynamicHeights(sheet.root)).length).toBeGreaterThan(0);
});

test('aucune requête média livrée en syntaxe `width<=` ou `>=`', () => {
  const faulty = sheets.flatMap(({ name, root }) =>
    mediaRules(root)
      .filter((rule) => /[<>]/.test(rule.params))
      .map((rule) => `${name} : @media ${rule.params}`),
  );
  expect(faulty).toEqual([]);
});

test('chaque `100dvh` livré garde son repli `100vh`', () => {
  const faulty = sheets.flatMap(({ name, root }) =>
    dynamicHeights(root)
      .filter(lacksFallback)
      .map((declaration) => `${name} : ${declaration.parent!.toString()}`),
  );
  expect(faulty).toEqual([]);
});

test('le préfixe de l’iPhone contre l’agrandissement du texte est livré', () => {
  const found = sheets.flatMap((sheet) => {
    const names: string[] = [];
    sheet.root.walkDecls('-webkit-text-size-adjust', () => {
      names.push(sheet.name);
    });
    return names;
  });
  expect(found.length).toBeGreaterThan(0);
});

for (const page of ['index.html', 'en/index.html']) {
  test(`${page} : la coquille reste fixée à l’écran sans \`dvh\``, () => {
    const html = read(page);
    const linked = [...html.matchAll(/<link\b[^>]*>/g)]
      .map(([tag]) =>
        tag.includes('rel="stylesheet"') ? /href="\/([^"]+)"/.exec(tag)?.[1] : undefined,
      )
      .filter((href) => href !== undefined);
    const fixed: string[] = [];
    for (const css of [...linked.map(read), ...inlineStyles(html)]) {
      postcss.parse(css).walkAtRules('supports', (supports) => {
        if (!/^not\s*\(height:\s*100dvh\)$/.test(supports.params)) return;
        supports.walkDecls('position', (declaration) => {
          if (declaration.value === 'fixed') fixed.push(declaration.parent!.toString());
        });
      });
    }
    expect(fixed.join('\n'), page).toContain('.app-shell');
  });
}
