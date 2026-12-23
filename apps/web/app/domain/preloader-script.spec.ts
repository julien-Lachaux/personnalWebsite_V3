/// <reference types="node" />
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { PRELOADER_CLASS, PRELOADER_ELASTIC_MAX_MS } from './preloader.js';
import {
  PRELOADER_SCRIPT_SHA256,
  preloaderScript,
  preloaderScriptConfig,
} from './preloader-script.js';

// Le script de tête du préloader (D83) est exécuté tel qu'il sera posé dans la page, dans un contexte
// isolé qui imite le navigateur : racine (attribut `data-motion` posé par le script de thème, classes),
// minuteur et écouteurs de `window`.

type Listener = () => void;

interface Sandbox {
  classes: Set<string>;
  listeners: Map<string, { listener: Listener; capture: unknown }>;
  timers: { delay: number; callback: Listener; cleared: boolean }[];
}

/** Exécute le script ; `motion` : valeur de `data-motion` (`null` : absent). */
function run(motion: string | null, options: { classListThrows?: boolean } = {}): Sandbox {
  const state: Sandbox = { classes: new Set(['autre']), listeners: new Map(), timers: [] };
  const root = {
    getAttribute: (name: string) => (name === 'data-motion' ? motion : null),
    classList: {
      add: (name: string) => {
        if (options.classListThrows === true) throw new Error('classList indisponible');
        state.classes.add(name);
      },
      remove: (name: string) => state.classes.delete(name),
    },
  };
  runInNewContext(preloaderScript(), {
    document: { documentElement: root },
    setTimeout: (callback: Listener, delay: number) => {
      state.timers.push({ delay, callback, cleared: false });
      return state.timers.length - 1;
    },
    clearTimeout: (id: number) => {
      const timer = state.timers[id];
      if (timer !== undefined) timer.cleared = true;
    },
    addEventListener: (type: string, listener: Listener, capture: unknown) => {
      state.listeners.set(type, { listener, capture });
    },
    removeEventListener: (type: string, listener: Listener, capture: unknown) => {
      const entry = state.listeners.get(type);
      if (entry?.listener === listener && entry.capture === capture) state.listeners.delete(type);
    },
  });
  return state;
}

describe('script de tête du préloader : affichage', () => {
  it('pose le marqueur quand les animations sont gardées (`data-motion="normal"`)', () => {
    const state = run('normal');
    expect([...state.classes]).toEqual(['autre', PRELOADER_CLASS]);
  });

  it.each([['reduit'], [null], ['autre']])(
    'ne pose rien avec `data-motion` = %s : ni marqueur, ni minuteur, ni écouteur',
    (motion) => {
      const state = run(motion);
      expect([...state.classes]).toEqual(['autre']);
      expect(state.timers).toEqual([]);
      expect(state.listeners.size).toBe(0);
    },
  );

  it('ne lève jamais : une erreur laisse la page sans surcouche', () => {
    expect(() => run('normal', { classListThrows: true })).not.toThrow();
  });
});

describe('script de tête du préloader : fermeture', () => {
  it('programme la fermeture de secours après PRELOADER_ELASTIC_MAX_MS, au plus 4,900 s (< 5 s)', () => {
    const state = run('normal');
    expect(state.timers.map((timer) => timer.delay)).toEqual([PRELOADER_ELASTIC_MAX_MS]);
    expect(PRELOADER_ELASTIC_MAX_MS).toBeLessThan(5000);
    expect(PRELOADER_ELASTIC_MAX_MS).toBe(4900);
  });

  it('écoute toute touche et tout appui, en capture', () => {
    const state = run('normal');
    expect([...state.listeners.keys()]).toEqual(['keydown', 'pointerdown']);
    expect([...state.listeners.values()].map((entry) => entry.capture)).toEqual([true, true]);
  });

  it('le minuteur retire le marqueur et les écouteurs', () => {
    const state = run('normal');
    state.timers[0]?.callback();
    expect([...state.classes]).toEqual(['autre']);
    expect(state.listeners.size).toBe(0);
  });

  it.each([['keydown'], ['pointerdown']])(
    '%s retire le marqueur, annule le minuteur et retire les deux écouteurs',
    (type) => {
      const state = run('normal');
      state.listeners.get(type)?.listener();
      expect([...state.classes]).toEqual(['autre']);
      expect(state.timers[0]?.cleared).toBe(true);
      expect(state.listeners.size).toBe(0);
    },
  );
});

describe('script de tête du préloader : texte et empreinte', () => {
  it('embarque sa configuration en JSON', () => {
    expect(preloaderScriptConfig()).toEqual({
      cls: PRELOADER_CLASS,
      max: PRELOADER_ELASTIC_MAX_MS,
      events: ['keydown', 'pointerdown'],
    });
    expect(preloaderScript()).toContain(JSON.stringify(preloaderScriptConfig()));
  });

  it("l'empreinte CSP est celle du texte exact (à mettre à jour à chaque modification du script)", () => {
    const digest = createHash('sha256').update(preloaderScript(), 'utf8').digest('base64');
    expect(PRELOADER_SCRIPT_SHA256).toBe(`sha256-${digest}`);
  });
});
