import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Contrôles de santé des fichiers compose sous Podman (lot 86) : Podman redécoupe sur les espaces le test
 * `['CMD', …]` reçu de docker-compose ; le `node -e "… () => …"` du service playwright devenait
 * `node -e "require('net').connect(3000,"` (« SyntaxError: Unexpected end of input »), service jamais
 * sain alors que le serveur répondait. Forme `CMD` : aucun argument avec un espace. Forme `CMD-SHELL` :
 * une seule chaîne, confiée à `/bin/sh -c` par les deux moteurs.
 */

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

const composeFiles = [
  'docker-compose.yml',
  ...readdirSync(root('docker'))
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => `docker/${name}`),
];

/** Tests de santé en séquence YAML en ligne (`test: [ … ]`, sur une ou plusieurs lignes). */
function healthcheckTests(file: string): string[][] {
  const source = readFileSync(root(file), 'utf8');
  const tests: string[][] = [];
  for (const match of source.matchAll(/^\s+test:\s*\[([\s\S]*?)\]\s*$/gm)) {
    const items = [...(match[1] ?? '').matchAll(/'([^']*)'|"([^"]*)"/g)].map(
      (item) => item[1] ?? item[2] ?? '',
    );
    tests.push(items);
  }
  return tests;
}

describe('fichiers compose : contrôles de santé indépendants du découpage des arguments', () => {
  it('relève le contrôle du service playwright, sans espace dans ses arguments', () => {
    const tests = healthcheckTests('docker-compose.yml');
    const node = tests.find((test) => test[1] === 'node');

    expect(node?.slice(0, 3)).toEqual(['CMD', 'node', '-e']);
    expect(node?.[3]).toContain("connect(3000,'127.0.0.1')");
    expect(node?.every((argument) => !/\s/.test(argument))).toBe(true);
  });

  it.each(composeFiles)('%s : forme CMD sans espace, ou CMD-SHELL en une seule chaîne', (file) => {
    for (const test of healthcheckTests(file)) {
      expect(['CMD', 'CMD-SHELL', 'NONE']).toContain(test[0]);
      if (test[0] === 'CMD') {
        expect(
          test.filter((argument) => /\s/.test(argument)),
          `${file} : ${test.join(' ')}`,
        ).toEqual([]);
      }
      if (test[0] === 'CMD-SHELL') {
        expect(test, file).toHaveLength(2);
      }
    }
  });
});
