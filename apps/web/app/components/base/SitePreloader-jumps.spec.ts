/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import postcss, { type AtRule } from 'postcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { PRELOADER_CLASS } from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

// Propriétés animées (carte 184) : seules `transform`, `opacity` et `border-radius` animent les
// carrés de vol (pas de left/top/width/height). La frappe de la commande est la seule exception,
// découpée par `clip-path`.

const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');
const style = postcss.parse(
  component.slice(component.indexOf('<style scoped>') + 14, component.indexOf('</style>')),
);

const keyframes = new Map<string, AtRule>();
style.walkAtRules('keyframes', (rule) => {
  keyframes.set(rule.params, rule);
});

/** Déclarations d'une règle @keyframes, clé = pourcentage. */
function keyframeDeclarations(
  name: string,
): { at: number; declarations: Record<string, string> }[] {
  const frames: { at: number; declarations: Record<string, string> }[] = [];
  keyframes.get(name)!.walkRules((rule) => {
    const declarations: Record<string, string> = {};
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
    for (const selector of rule.selector.split(','))
      frames.push({ at: parseFloat(selector), declarations });
  });
  return frames.sort((a, b) => a.at - b.at);
}

// `borderWidth` : compense l'échelle des éléments de vol, pour une bordure constante à l'écran
// (brief du lot 149) ; les carrés sont en position absolue, rien d'autre ne bouge.
const ANIMATED_FRAME_PROPERTIES = new Set(['transform', 'opacity', 'borderRadius', 'borderWidth']);
const CSS_ANIMATED_PROPERTIES = new Set(['transform', 'opacity', 'border-radius', 'clip-path']);

// ---------------------------------------------------------------------------
// Mock de l'API Web Animations : collecte les propriétés animées par `animate`.

let animatedProperties: string[] = [];

let now = 100;
let rafId = 0;
const rafCallbacks = new Map<number, FrameRequestCallback>();
let timeoutId = 0;
const timeouts: { id: number; delay: number; callback: () => void }[] = [];

function runRaf(max = 200): void {
  let count = 0;
  while (rafCallbacks.size > 0 && count < max) {
    const first = rafCallbacks.entries().next();
    if (first.done) break;
    const [id, cb] = first.value;
    rafCallbacks.delete(id);
    // Le filet se trace jusqu'au dernier envol : l'horloge du document avance à chaque image.
    now += 100;
    cb(now);
    count++;
  }
}

async function flush(): Promise<void> {
  for (let round = 0; round < 20; round++) {
    while (rafCallbacks.size > 0) {
      runRaf(1);
    }
    await nextTick();
  }
}

beforeEach(() => {
  animatedProperties = [];
  rafCallbacks.clear();
  timeouts.splice(0);
  now = 100;
  Object.defineProperty(document, 'timeline', {
    configurable: true,
    get: () => ({ currentTime: now }),
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 400,
    y: 300,
    width: 80,
    height: 80,
  } as unknown as DOMRect);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(80);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(80);
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(300);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
    const id = ++rafId;
    rafCallbacks.set(id, cb);
    return id;
  });
  vi.spyOn(window, 'setTimeout').mockImplementation((cb: () => void, delay?: number) => {
    const id = ++timeoutId;
    timeouts.push({ id, delay: delay ?? 0, callback: cb });
    return id as unknown as ReturnType<typeof setTimeout>;
  });
  vi.spyOn(HTMLElement.prototype, 'animate').mockImplementation(function (
    this: HTMLElement,
    frames: Parameters<HTMLElement['animate']>[0],
  ) {
    const frameList = Array.isArray(frames)
      ? frames
      : frames === null || frames === undefined
        ? []
        : [frames];
    for (const frame of frameList) {
      for (const key of Object.keys(frame)) {
        if (key !== 'offset' && key !== 'easing') animatedProperties.push(key);
      }
    }
    return {
      cancel: () => undefined,
      finished: new Promise(() => undefined),
    } as unknown as Animation;
  });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.classList.remove(PRELOADER_CLASS);
});

describe('propriétés animées du préloader (carte 184)', () => {
  it('les @keyframes CSS n’animent que transform, opacity, border-radius ou clip-path', () => {
    const autorises = CSS_ANIMATED_PROPERTIES;
    let frappeTrouvée = false;
    for (const name of keyframes.keys()) {
      if (name === 'site-preloader-type') {
        frappeTrouvée = true;
        continue;
      }
      for (const frame of keyframeDeclarations(name)) {
        for (const prop of Object.keys(frame.declarations)) {
          if (prop === 'animation-timing-function') continue;
          expect(autorises).toContain(prop);
        }
      }
    }
    expect(frappeTrouvée).toBe(true);
  });

  it('la frappe de la commande est la seule exception, découpée par clip-path', () => {
    const frames = keyframeDeclarations('site-preloader-type');
    expect(frames.length).toBeGreaterThan(0);
    let clipPath = false;
    const frameList = Array.isArray(frames)
      ? frames
      : frames === null || frames === undefined
        ? []
        : [frames];
    for (const frame of frameList) {
      for (const prop of Object.keys(frame.declarations)) {
        if (prop === 'animation-timing-function') continue;
        if (prop === 'clip-path') clipPath = true;
        else expect(CSS_ANIMATED_PROPERTIES).toContain(prop);
      }
    }
    expect(clipPath).toBe(true);
  });

  it('les frames passées à l’API Web Animations n’animent que transform, border-radius, opacity', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    await mountSuspended(SitePreloader);
    await nextTick();
    await flush();

    await vi.waitFor(
      () => {
        const invalides = animatedProperties.filter((prop) => !ANIMATED_FRAME_PROPERTIES.has(prop));
        expect(invalides).toEqual([]);
      },
      { timeout: 5000 },
    );
  });
});
