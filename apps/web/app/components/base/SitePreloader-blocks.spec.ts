/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { PRELOADER_CLASS, PRELOADER_ELASTIC_TIMELINE } from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

// Lot 156 : en disposition mobile, quatre blocs de l'interface reçoivent une forme de l'envol
// (`.mobile-header`, `.action-bar`, `.app-shell__main`, `.bottom-nav`), qui porte en plus une classe
// de superposition `--layer-front` (vert), `--layer-bar` (titre, navigation) ou `--layer-back`
// (section ouverte) ; les formes sans cible n'en ont aucune, et aucune classe `--layer-` n'est
// posée au bureau ni sur une page annexe. Montage repris de `SitePreloader.spec.ts`.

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

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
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

/** Monte le préloader et mène `start()` jusqu'au lancement des animations. */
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

/** Boîte du remplissage d'une forme, élargie de 1,5 px : couvre la cible à l'arrivée. */
function fillBox(shape: Element): Box {
  const path = shape.querySelector('.site-preloader__shape-fill');
  if (path === null) throw new Error('forme sans tracé de remplissage');
  const values = [...(path.getAttribute('d') ?? '').matchAll(/-?\d+(?:\.\d+)?/g)].map((m) =>
    Number(m[0]),
  );
  const xs = values.filter((_, index) => index % 2 === 0);
  const ys = values.filter((_, index) => index % 2 === 1);
  const x = Math.min(...xs) - 1.5;
  const y = Math.min(...ys) - 1.5;
  return {
    x,
    y,
    width: Math.max(...xs) - Math.min(...xs) + 3,
    height: Math.max(...ys) - Math.min(...ys) + 3,
  };
}

const elements = (wrapper: Awaited<ReturnType<typeof run>>, selector: string): HTMLElement[] =>
  wrapper.findAll(selector).map((found) => found.element as HTMLElement);

const LAYER = 'site-preloader__shape--layer-';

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

describe('SitePreloader : blocs de l’interface en mobile (lot 156)', () => {
  it('quatre formes avec leur classe de superposition, et leur tracé sur les quatre blocs à fadeStart', async () => {
    setViewport(390, 844);
    mobileBlocks();
    const wrapper = await run();
    frame(PRELOADER_ELASTIC_TIMELINE.fadeStart);
    await settle();

    const shapes = elements(wrapper, '.site-preloader__shape');
    // D'abord qu'elles existent.
    expect(shapes).toHaveLength(6);
    const layered = shapes.filter((shape) =>
      [...shape.classList].some((cls) => cls.includes(LAYER)),
    );
    expect(layered).toHaveLength(4);
    // Ordre du rang, classe de superposition, ton et bloc visé : titre, actions (vert), section
    // ouverte, navigation. Chaque forme se compare à SON bloc, par l'ordre du rang.
    const expected = [
      {
        layer: 'site-preloader__shape--layer-bar',
        nav: false,
        rect: { x: 0, y: 0, width: 390, height: 52.5 }, // .mobile-header
      },
      {
        layer: 'site-preloader__shape--layer-front',
        nav: true,
        rect: { x: 0, y: 714, width: 390, height: 66 }, // .action-bar
      },
      {
        layer: 'site-preloader__shape--layer-back',
        nav: false,
        rect: { x: 0, y: 52.5, width: 390, height: 661.5 }, // .app-shell__main
      },
      {
        layer: 'site-preloader__shape--layer-bar',
        nav: false,
        rect: { x: 0, y: 780, width: 390, height: 64 }, // .bottom-nav
      },
    ];
    expect(layered.map((shape) => [...shape.classList].find((cls) => cls.includes(LAYER)))).toEqual(
      expected.map((entry) => entry.layer),
    );
    expect(layered.map((shape) => shape.classList.contains('site-preloader__shape--nav'))).toEqual(
      expected.map((entry) => entry.nav),
    );
    // À fadeStart, le tracé de chaque forme couvre son bloc à 0,11 px près (tracé arrondi au
    // dixième) ; deux formes sur le même bloc feraient échouer ce pairage par rang.
    for (const [index, shape] of layered.entries()) {
      expect(Number(shape.getAttribute('opacity'))).toBe(1);
      const box = fillBox(shape);
      const entry = expected[index]!;
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(
          Math.abs(box[key] - entry.rect[key]),
          `${entry.layer} (forme ${index}) ${key} : ${box[key]} au lieu de ${entry.rect[key]}`,
        ).toBeLessThanOrEqual(0.11);
      }
    }
  });

  it('deux formes sans classe de superposition : six formes au total, quatre avec', async () => {
    setViewport(390, 844);
    mobileBlocks();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');

    expect(shapes).toHaveLength(6);
    expect(shapes.map((shape) => [...shape.classList].some((cls) => cls.includes(LAYER)))).toEqual([
      true,
      false,
      true,
      true,
      false,
      true,
    ]);
  });

  it('aucune classe de superposition au bureau (et il y a des formes)', async () => {
    desktop();
    const wrapper = await run();

    expect(elements(wrapper, '.site-preloader__shape').length).toBeGreaterThan(0);
    expect(wrapper.findAll('[class*="site-preloader__shape--layer-"]')).toHaveLength(0);
  });

  it('aucune classe de superposition sur une page annexe', async () => {
    add('header', { class: 'annex-layout__header' }, [0, 0, 1024, 60]);
    add('div', { class: 'annex-page__window' }, [100, 80, 800, 600]);
    const wrapper = await run();

    expect(elements(wrapper, '.site-preloader__shape')).toHaveLength(2);
    expect(wrapper.findAll('[class*="site-preloader__shape--layer-"]')).toHaveLength(0);
  });
});

describe('SitePreloader : superposition lue dans la feuille de style (lot 156)', () => {
  const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');
  const rule = (selector: string): string | undefined =>
    new RegExp(`${selector.replaceAll('.', '\\.')} \\{([^}]*)\\}`).exec(component)?.[1];
  /** `z-index` déclaré dans la règle du sélecteur ; `null` sans règle ni sans déclaration (`auto` = 0). */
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

    expect(front, 'z-index de --layer-front').not.toBeNull();
    expect(bar, 'z-index de --layer-bar').not.toBeNull();
    expect(back, 'z-index de --layer-back').not.toBeNull();
    // Les formes qui disparaissent n'ont pas de classe de superposition : z-index de la règle de
    // base des formes, `auto` comptant pour 0.
    const plain = zIndex('.site-preloader__shape') ?? 0;

    expect(front!).toBeGreaterThan(bar!);
    expect(bar!).toBeGreaterThan(plain);
    expect(plain).toBeGreaterThan(back!);
  });
});
