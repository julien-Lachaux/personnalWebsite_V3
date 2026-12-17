/// <reference types="node" />
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { PRELOADER_CLASS } from './preloader.js';
import { preloaderScript } from './preloader-script.js';

// Navigateur piloté (`navigator.webdriver`, décision de Julien du 16 déc. 2026) : pas de préloader, pour
// que les parcours ne paient pas l'intro à chaque chargement ; un navigateur ordinaire le garde.

function classesAfter(navigator: unknown): string[] {
  const classes = new Set<string>();
  const added: unknown[] = [];
  runInNewContext(preloaderScript(), {
    navigator,
    document: {
      documentElement: {
        getAttribute: (name: string) => (name === 'data-motion' ? 'normal' : null),
        classList: {
          add: (name: string) => classes.add(name),
          remove: (name: string) => classes.delete(name),
        },
      },
    },
    setTimeout: () => 0,
    clearTimeout: () => undefined,
    addEventListener: (type: string) => added.push(type),
    removeEventListener: () => undefined,
  });
  return [...classes, ...added.map((type) => `listener:${String(type)}`)];
}

describe('script de tête du préloader : navigateur piloté', () => {
  it('ne pose rien quand `navigator.webdriver` est vrai', () => {
    expect(classesAfter({ webdriver: true })).toEqual([]);
  });

  it.each([[false], [undefined], ['true']])(
    'garde le préloader quand `navigator.webdriver` vaut %s',
    (webdriver) => {
      expect(classesAfter({ webdriver })).toEqual([
        PRELOADER_CLASS,
        'listener:keydown',
        'listener:pointerdown',
      ]);
    },
  );
});
