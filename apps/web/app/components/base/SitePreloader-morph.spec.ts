/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import {
  planPreloader,
  PRELOADER_CLASS,
  PRELOADER_ELASTIC_TIMELINE,
  type ShapeSpec,
} from '../../domain/preloader.js';
import { blob, outline } from '../../domain/preloader-morph.js';
import SitePreloader from './SitePreloader.vue';

// Lot 156, carte 188 (« sauts en une seule masse ») : contrat de `spec-lot156-sauts-2.md` pour le
// composant — un svg par forme avec trois tracés de même `d` (`outline(blob(t, spec), 1.5)`), une
// fusion pendant le 2e saut, la classe `--green` à la division, les classes `--layer-…` en mobile, un
// seul `requestAnimationFrame` par image. Montage repris de `SitePreloader.spec.ts` (horloge simulée
// comprise : `document.timeline` et `requestAnimationFrame` remplacés).

type Frame = Record<string, string | number>;

interface Played {
  element: HTMLElement;
  frames: Frame[];
  options: KeyframeAnimationOptions;
  startTime: number | null;
  finish: () => void;
  fail: () => void;
  cancel: ReturnType<typeof vi.fn>;
}

let played: Played[] = [];
let now = 100;
let rafId = 0;
const rafCallbacks = new Map<number, FrameRequestCallback>();
const fixtures: HTMLElement[] = [];

/** Joue une image, `step` ms plus tard. */
function frame(step = 0): void {
  const callbacks = [...rafCallbacks.values()];
  rafCallbacks.clear();
  now += step;
  for (const callback of callbacks) callback(now);
}

async function settle(): Promise<void> {
  for (let round = 0; round < 5; round++) await nextTick();
}

/** Monte le préloader et mène `start()` jusqu’au premier tracé des formes. */
async function run() {
  document.documentElement.classList.add(PRELOADER_CLASS);
  const wrapper = await mountSuspended(SitePreloader);
  await nextTick();
  await nextTick();
  frame();
  await settle();
  return wrapper;
}

/** Ajoute un élément au DOM dont `getBoundingClientRect` retourne le rectangle donné. */
function add(tag: string, attributes: Record<string, string>, rect: number[] = []): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.dataset['rect'] = rect.join(',');
  document.body.append(element);
  fixtures.push(element);
  return element;
}

function desktop(): void {
  add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
  add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);
  add('section', { 'data-tile': 'ai', id: 'section-ai' }, [600, 100, 300, 200]);
}

/** Page d'accueil en disposition mobile (390 × 844) : les quatre blocs et les cinq sections. */
function mobileBlocks(): void {
  add('header', { class: 'mobile-header' }, [0, 0, 390, 52.5]);
  add('main', { class: 'app-shell__main' }, [0, 52.5, 390, 661.5]);
  add('div', { class: 'action-bar' }, [0, 714, 390, 66]);
  add('nav', { class: 'bottom-nav' }, [0, 780, 390, 64]);
  add('section', { class: 'app-shell__section', id: 'section-profile' }, [0, 52.5, 390, 661.5]);
  add('section', { class: 'app-shell__section', id: 'section-experience' });
  add('section', { class: 'app-shell__section', id: 'section-projects' });
  add('section', { class: 'app-shell__section', id: 'section-ai' });
  add('section', { class: 'app-shell__section', id: 'section-recommendations' });
}

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

const elements = (wrapper: Awaited<ReturnType<typeof run>>, selector: string): HTMLElement[] =>
  wrapper.findAll(selector).map((found) => found.element as HTMLElement);

const TRACES = ['shadow', 'stroke', 'fill'] as const;

/** Opacité posée par l’attribut `opacity` du svg ou de son groupe. */
function opacityOf(svg: Element): number {
  const own = svg.getAttribute('opacity');
  if (own !== null) return Number(own);
  const group = svg.querySelector('g');
  return group === null ? 1 : Number(group.getAttribute('opacity') ?? '1');
}

/** Classe `--layer-…` d’un élément, `null` sans. */
const layerOf = (element: Element): string | null =>
  [...element.classList].find((cls) => cls.startsWith('site-preloader__shape--layer-')) ?? null;

beforeEach(() => {
  played = [];
  now = 100;
  rafCallbacks.clear();
  Object.defineProperty(document, 'timeline', {
    configurable: true,
    get: () => ({ currentTime: now }),
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x = 0, y = 0, width = 0, height = 0] = ((this as HTMLElement).dataset['rect'] ?? '')
      .split(',')
      .map(Number);
    return { x, y, width, height } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return parseFloat(this.style.width || '80');
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return parseFloat(this.style.height || '80');
  });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(300);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    rafCallbacks.set(++rafId, callback);
    return rafId;
  });
  vi.spyOn(Element.prototype, 'animate').mockImplementation(function (
    this: Element,
    frames,
    options,
  ) {
    let finish = (): void => undefined;
    let fail = (): void => undefined;
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = () => reject(new Error('annulée'));
    });
    const animation = {
      element: this as HTMLElement,
      frames: frames as Frame[],
      options: options as KeyframeAnimationOptions,
      startTime: null,
      finished,
      finish,
      fail,
      cancel: vi.fn(),
    };
    played.push(animation);
    return animation as unknown as Animation;
  });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'timeline');
  document.documentElement.classList.remove(PRELOADER_CLASS);
  fixtures.splice(0).forEach((element) => element.remove());
});

describe('SitePreloader morph : tracés des formes (bureau)', () => {
  /** Specs reconstruites comme le composant les calcule (mêmes mocks : centre en (400, 300), côté 80). */
  function specsOf(): ShapeSpec[] {
    const plan = planPreloader({
      viewport: { width: 1024, height: 768 },
      square: 80,
      nav: [{ x: 0, y: 0, width: 1024, height: 50 }],
      windows: [
        { rect: { x: 100, y: 400, width: 300, height: 200 }, ai: false },
        { rect: { x: 600, y: 100, width: 300, height: 200 }, ai: true },
      ],
    });
    return plan.squares.map((square, index) => ({
      index,
      count: plan.squares.length,
      green: square.tone === 'nav',
      square: 80,
      size: 80 * plan.scale,
      originX: 440,
      ground: 380,
      rowX: 440 + square.offset,
      target: square.target,
      targetRadius: 6,
    }));
  }

  it('un svg par forme, trois tracés de même d, égal à outline(blob(t, spec), 1.5) à un instant de chaque saut', async () => {
    desktop();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');
    // D'abord qu'ils existent : un par forme du rang.
    expect(shapes).toHaveLength(3);
    const specs = specsOf();
    // Un instant dans chaque saut : vol du 1er (600 ms), vol du 2e (1 700 ms), envol du 3e (3 100 ms).
    let t = 0;
    for (const next of [600, 1700, 3100]) {
      frame(next - t);
      t = next;
      await settle();
      for (const [index, svg] of shapes.entries()) {
        const expected = outline(blob(t, specs[index]!), 1.5);
        for (const trace of TRACES) {
          const path = svg.querySelector(`.site-preloader__shape-${trace}`);
          expect(path, `t=${t}, forme ${index}, tracé ${trace}`).not.toBeNull();
          expect(path!.getAttribute('d'), `t=${t}, forme ${index}, tracé ${trace}`).toBe(expected);
        }
      }
    }
  });

  it('à la division, les formes non vertes portent --green jusqu’à 80 ms de vol, puis la classe part', async () => {
    desktop();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');
    expect(shapes).toHaveLength(3);
    const others = shapes.filter((svg) => !svg.classList.contains('site-preloader__shape--nav'));
    expect(others).toHaveLength(2);
    frame(1500); // 5 ms après le décollage du 2e saut (230+138+644+345+138 = 1495 ms)
    await settle();
    for (const svg of others) {
      expect(svg.classList.contains('site-preloader__shape--green'), 'à 5 ms de vol').toBe(true);
    }
    frame(100); // 105 ms de vol
    await settle();
    for (const svg of others) {
      expect(svg.classList.contains('site-preloader__shape--green'), 'à 105 ms de vol').toBe(false);
    }
  });

  it('la fusion n’est présente que pendant le 2e vol : un tracé par forme, le vert en dernier', async () => {
    desktop();
    const wrapper = await run();
    frame(1400); // avant le décollage du 2e saut
    await settle();
    expect(wrapper.findAll('.site-preloader__fusion')).toHaveLength(0);
    frame(300); // t = 1700 ms, dans le vol du 2e saut
    await settle();
    const fusions = elements(wrapper, '.site-preloader__fusion');
    expect(fusions).toHaveLength(1);
    const fills = [...fusions[0]!.querySelectorAll('.site-preloader__shape-fill')];
    expect(fills).toHaveLength(3);
    const navFill = wrapper.get('.site-preloader__shape--nav .site-preloader__shape-fill')
      .element as SVGPathElement;
    expect(fills.at(-1)!.getAttribute('d'), 'le vert en dernier').toBe(navFill.getAttribute('d'));
    frame(600); // t = 2300 ms, après l’atterrissage du 2e saut (1495 + 713 = 2208 ms)
    await settle();
    expect(wrapper.findAll('.site-preloader__fusion')).toHaveLength(0);
  });
});

describe('SitePreloader morph : superposition et opacité', () => {
  it('en mobile, les classes --layer-… du plan sont posées sur les svg des formes', async () => {
    setViewport(390, 844);
    mobileBlocks();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');
    expect(shapes).toHaveLength(6);
    // Ordre du rang de gauche à droite : titre (bar), rien, actions (vert, front), section
    // ouverte (back), rien (orange), navigation (bar).
    expect(shapes.map(layerOf)).toEqual([
      'site-preloader__shape--layer-bar',
      null,
      'site-preloader__shape--layer-front',
      'site-preloader__shape--layer-back',
      null,
      'site-preloader__shape--layer-bar',
    ]);
  });

  it('au bureau, aucune classe --layer-…', async () => {
    desktop();
    const wrapper = await run();
    expect(elements(wrapper, '.site-preloader__shape').length).toBeGreaterThan(0);
    expect(wrapper.findAll('[class*="site-preloader__shape--layer-"]')).toHaveLength(0);
  });

  it('à la fin (fadeEnd), les formes sans cible ont une opacité nulle', async () => {
    setViewport(390, 844);
    mobileBlocks();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');
    expect(shapes).toHaveLength(6);
    frame(PRELOADER_ELASTIC_TIMELINE.fadeEnd);
    await settle();
    expect(shapes.map(opacityOf)).toEqual([1, 0, 1, 1, 0, 1]);
  });
});

describe('SitePreloader morph : horloge et cycle de vie', () => {
  it('un seul rappel d’image en attente à la fois, aucun après la fermeture', async () => {
    desktop();
    const wrapper = await run();
    for (const step of [500, 500, 1000]) {
      frame(step);
      await settle();
      expect(rafCallbacks.size, `après ${step} ms de plus`).toBeLessThanOrEqual(1);
    }
    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();
    frame(100);
    await settle();
    expect(rafCallbacks.size).toBe(0);
    expect(wrapper.exists()).toBe(true);
  });

  it('aucun rappel d’image après le démontage', async () => {
    desktop();
    const wrapper = await run();
    frame(500);
    await settle();
    wrapper.unmount();
    frame(100);
    await settle();
    expect(rafCallbacks.size).toBe(0);
  });

  it('plus aucun élément __square ni __dough', async () => {
    desktop();
    const wrapper = await run();
    frame(600);
    await settle();
    // Les formes existent bien…
    expect(elements(wrapper, '.site-preloader__shape')).toHaveLength(3);
    // …et il ne reste aucun ancien élément de saut ou de filet.
    expect(
      wrapper.findAll('[class*="site-preloader__square"], [class*="site-preloader__dough"]'),
    ).toHaveLength(0);
  });

  it('le cercle d’origine est caché dès le premier tracé', async () => {
    desktop();
    const wrapper = await run();
    // `run()` a laissé passer une image : le premier tracé est posé.
    const fill = wrapper.get('.site-preloader__shape .site-preloader__shape-fill')
      .element as SVGPathElement;
    expect(fill.getAttribute('d') ?? '').not.toBe('');
    const origin = wrapper.get('.site-preloader__origin').element as HTMLElement;
    expect(origin.hidden).toBe(true);
  });
});

describe('SitePreloader morph : feuille de style', () => {
  const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');
  const styleBlock = component.slice(component.indexOf('<style'));
  const rule = (selector: string): string | undefined =>
    new RegExp(`${selector.replaceAll('.', '\\.')} \\{([^}]*)\\}`).exec(styleBlock)?.[1];
  /** `z-index` déclaré dans la règle du sélecteur ; `null` sans règle ni sans déclaration. */
  const zIndex = (selector: string): number | null => {
    const body = rule(selector);
    if (body === undefined) return null;
    const match = /z-index:\s*(-?\d+)/.exec(body);
    return match === null ? null : Number(match[1]);
  };

  it('ordre des z-index : front > bar > formes sans layer > back', () => {
    const front = zIndex('.site-preloader__shape--layer-front');
    const bar = zIndex('.site-preloader__shape--layer-bar');
    const back = zIndex('.site-preloader__shape--layer-back');
    // Les formes qui disparaissent n'ont pas de classe de superposition : z-index de la règle de
    // base (`auto` compte pour 0).
    const plain = zIndex('.site-preloader__shape') ?? 0;
    expect(front, 'z-index de --layer-front').not.toBeNull();
    expect(bar, 'z-index de --layer-bar').not.toBeNull();
    expect(back, 'z-index de --layer-back').not.toBeNull();
    expect(front!).toBeGreaterThan(bar!);
    expect(bar!).toBeGreaterThan(plain);
    expect(plain).toBeGreaterThan(back!);
  });

  it('aucun filtre sur les formes violettes et orange ; au plus un filtre, celui du vert', () => {
    const rules = [...styleBlock.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((match) => ({
      selector: match[1]!.trim(),
      body: match[2]!,
    }));
    const shapeRules = rules.filter((entry) => entry.selector.includes('__shape'));
    expect(shapeRules.length).toBeGreaterThan(0);
    for (const entry of shapeRules) {
      if (!entry.selector.includes('--nav')) {
        expect(
          entry.body.includes('filter'),
          `filtre interdit hors du vert : ${entry.selector}`,
        ).toBe(false);
      }
    }
    const navFiltered = shapeRules.filter(
      (entry) => entry.selector.includes('--nav') && entry.body.includes('filter'),
    );
    expect(navFiltered.length).toBeLessThanOrEqual(1);
  });
});
