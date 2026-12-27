/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import {
  neonFrames,
  PRELOADER_CLASS,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
} from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

// Préloader « sauts en une seule masse » (carte 188) : ce que le composant donne au DOM, mesuré
// aux instants clés sur une horloge simulée. Le cercle d'origine fait 80 px en (400, 300) ; chaque
// forme est un svg de trois tracés de même `d`, calculé image par image (`blob` + `outline`).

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

const on = (element: Element): Played[] => played.filter((entry) => entry.element === element);

/** Boîte d'un tracé `d`, élargie de `inset` px de chaque côté (le contour couvre le remplissage). */
function traceBox(d: string, inset = 0): Box {
  const values = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
  const xs = values.filter((_, index) => index % 2 === 0);
  const ys = values.filter((_, index) => index % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x: x - inset,
    y: y - inset,
    width: Math.max(...xs) - x + 2 * inset,
    height: Math.max(...ys) - y + 2 * inset,
  };
}

/** Attribut `d` du tracé de remplissage d'une forme. */
function fillD(shape: Element): string {
  const path = shape.querySelector('.site-preloader__shape-fill');
  if (path === null) throw new Error('forme sans tracé de remplissage');
  return path.getAttribute('d') ?? '';
}

/** Boîte du remplissage d'une forme, élargie de 1,5 px : couvre la cible à l'arrivée. */
function fillBox(shape: Element): Box {
  return traceBox(fillD(shape), 1.5);
}

/** Centre horizontal du tracé `d` (la silhouette est symétrique). */
function traceCenterX(d: string): number {
  const box = traceBox(d);
  return box.x + box.width / 2;
}

/** Rayon du coin lu dans le tracé : écart horizontal entre le premier point `M` et le bord gauche. */
function cornerGap(d: string): number {
  const values = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
  const xs = values.filter((_, index) => index % 2 === 0);
  return values[0]! - Math.min(...xs);
}

/** Écart d'une boîte à sa cible, par clé, au plus 0,11 px (le tracé est arrondi au dixième). */
function expectOnTarget(box: Box, target: Box, label: string): void {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(box[key] - target[key]),
      `${label} ${key} : ${box[key]} au lieu de ${target[key]}`,
    ).toBeLessThanOrEqual(0.11);
  }
}

/** Tonalité d'une forme (`nav`, `window` ou `ai`). */
const toneOf = (shape: Element): string =>
  (['nav', 'window', 'ai'] as const).find((tone) =>
    shape.classList.contains(`site-preloader__shape--${tone}`),
  )!;

const elements = (wrapper: Awaited<ReturnType<typeof run>>, selector: string): HTMLElement[] =>
  wrapper.findAll(selector).map((found) => found.element as HTMLElement);

const rootClass = (): boolean => document.documentElement.classList.contains(PRELOADER_CLASS);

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

describe('SitePreloader : pose et fermeture', () => {
  it('rend une surcouche cachée aux technologies d’assistance, sans rien de focalisable', async () => {
    const wrapper = await mountSuspended(SitePreloader);

    expect(wrapper.get('.site-preloader').attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('a, button, input, [tabindex]').exists()).toBe(false);
    const caption = wrapper.get('.site-preloader__caption');
    expect(caption.attributes('lang')).toBe('en');
    expect(caption.text()).toBe('$ npm run julien-lachaux --cv');
  });

  it('n’anime rien quand le script de tête n’a pas posé la classe (sans JS, moins d’animations)', async () => {
    desktop();
    add('p', { class: 'status-pill' });

    const wrapper = await mountSuspended(SitePreloader);
    await settle();
    frame();
    await settle();

    expect(played).toEqual([]);
    expect(wrapper.findAll('.site-preloader__origin')).toHaveLength(1);
  });

  it('ferme sans animer un montage arrivé après le délai de secours', async () => {
    now = PRELOADER_ELASTIC_MAX_MS;
    add('p', { class: 'status-pill' });

    await run();

    expect(rootClass()).toBe(false);
    expect(played).toEqual([]);
  });

  it('un montage tardif avance le départ pour finir le fondu avant la fermeture de secours', async () => {
    now = 2500;
    await run();

    const max = PRELOADER_ELASTIC_MAX_MS - PRELOADER_ELASTIC_TIMELINE.fadeEnd;
    expect(played.map((entry) => entry.startTime)).toEqual(played.map(() => max));
  });

  it('ferme la surcouche à la fin du fondu', async () => {
    const wrapper = await run();
    const overlay = wrapper.get('.site-preloader').element as HTMLElement;
    const [fading] = on(overlay);
    expect(fading!.frames).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(fading!.options).toEqual({ delay: 3864, duration: 621, fill: 'forwards' });
    expect(rootClass()).toBe(true);

    fading!.finish();
    await settle();

    expect(rootClass()).toBe(false);
    for (const entry of played) expect(entry.cancel).toHaveBeenCalledOnce();
    frame(10);
    expect(rafCallbacks.size).toBe(0);
  });

  it('garde la classe si le fondu de la surcouche est annulé', async () => {
    const wrapper = await run();

    on(wrapper.get('.site-preloader').element)[0]!.fail();
    await settle();

    expect(rootClass()).toBe(true);
  });

  it('arrête ses animations quand le script de tête ferme (touche, appui, délai)', async () => {
    desktop();
    add('p', { class: 'status-pill' });
    const wrapper = await run();
    frame(1310);
    await settle();
    expect(played.length).toBeGreaterThan(0);

    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();

    for (const entry of played) expect(entry.cancel).toHaveBeenCalled();
    expect(wrapper.findAll('.site-preloader__shape')).toHaveLength(0);
  });

  it('ignore une autre modification des classes de la racine', async () => {
    await run();
    document.documentElement.classList.add('autre');
    await settle();

    for (const entry of played) expect(entry.cancel).not.toHaveBeenCalled();
    document.documentElement.classList.remove('autre');
  });

  it('n’anime rien si la fermeture arrive avant la mesure', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    await mountSuspended(SitePreloader);
    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();
    frame();
    await settle();

    expect(played).toEqual([]);
  });

  it('n’anime rien si la fermeture arrive pendant le rendu des formes', async () => {
    desktop();
    document.documentElement.classList.add(PRELOADER_CLASS);
    // La première image est retenue : la fermeture tombe pendant l'attente de cette image.
    const pending: { callback: FrameRequestCallback | null } = { callback: null };
    const spy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      pending.callback = callback;
      return 0;
    });

    await mountSuspended(SitePreloader);
    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();
    pending.callback?.(0);
    await settle();

    expect(spy).toHaveBeenCalledOnce();
    expect(played).toEqual([]);
  });

  it('annule ses animations et le tracé des formes au démontage', async () => {
    add('p', { class: 'status-pill' });
    const wrapper = await run();

    wrapper.unmount();

    for (const entry of played) expect(entry.cancel).toHaveBeenCalled();
    frame(10);
    expect(rafCallbacks.size).toBe(0);
  });
});

describe('SitePreloader : trajectoires (bureau)', () => {
  it('une seule boucle d’images met à jour toutes les formes, sans toucher à leur place', async () => {
    desktop();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');

    expect(shapes).toHaveLength(3);
    // Seules la commande et le fondu passent par l'API Web Animations.
    expect(played.map((entry) => entry.element)).toEqual([
      wrapper.get('.site-preloader__caption').element,
      wrapper.get('.site-preloader').element,
    ]);
    expect(played.map((entry) => entry.startTime)).toEqual([100, 100]);
    for (const shape of shapes) {
      expect(shape.getAttribute('style')).toBeNull();
      const paths = [...shape.querySelectorAll('path')];
      expect(paths).toHaveLength(3);
      expect(paths.map((path) => path.getAttribute('d'))).toEqual([
        paths[0]!.getAttribute('d'),
        paths[0]!.getAttribute('d'),
        paths[0]!.getAttribute('d'),
      ]);
    }
    // Une seule boucle : un seul rappel d'image en attente, et le tracé change à chaque image.
    expect(rafCallbacks.size).toBe(1);
    const before = fillD(shapes[0]!);
    frame(690); // pendant le vol du saut 1, la forme bouge
    await settle();
    expect(fillD(shapes[0]!)).not.toBe(before);
  });

  it('saut 1 : le vert reste au centre à cinq instants ; avant la division, toutes les formes ont le même tracé', async () => {
    desktop();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');
    const fills = (): string[] => shapes.map(fillD);
    const green = wrapper.get('.site-preloader__shape--nav');

    // Cinq instants du saut 1 et de l'atterrissage : le vert reste centré sur le cercle d'origine.
    let step = 0;
    for (const t of [0, 368, 690, 1150, 1494]) {
      frame(t - step);
      step = t;
      await settle();
      expect(Math.abs(traceCenterX(fillD(green.element)) - 440), `t=${t} ms`).toBeLessThanOrEqual(
        0.11,
      );
    }
    // Une seule masse : toutes les formes sont tracées à l'identique, sous le vert.
    expect(new Set(fills()).size).toBe(1);
    expect(wrapper.find('.site-preloader__fusion').exists()).toBe(false);

    // Pendant le vol du 2e saut (1 600 ms) : les formes se séparent, la fusion les redessine.
    frame(1600 - 1494);
    await settle();
    expect(new Set(fills()).size).toBe(3);
    expect(wrapper.findAll('.site-preloader__fusion .site-preloader__shape-fill')).toHaveLength(3);
  });

  it('places du rang après l’atterrissage du 2e saut : les formes sont immobiles au sol', async () => {
    desktop();
    const wrapper = await run();
    const shapes = elements(wrapper, '.site-preloader__shape');
    const { rest, jump1, jump2 } = PRELOADER_ELASTIC_TIMELINE;
    const land2 =
      rest + jump1.crouch + jump1.air + jump1.land + jump2.crouch + jump2.air + jump2.land;

    // De l'atterrissage du 2e saut (2 553 ms) à juste avant l'appel du 3e : centres à 330, 440
    // et 550 px, formes immobiles.
    let step = 0;
    for (const t of [land2, 2600, 2660]) {
      frame(t - step);
      step = t;
      await settle();
      const centers = shapes.map((shape) => traceCenterX(fillD(shape)));
      for (const [index, center] of centers.entries()) {
        expect(
          Math.abs(center - [330, 440, 550][index]!),
          `forme ${index} à ${t} ms : ${center}`,
        ).toBeLessThanOrEqual(0.11);
      }
    }
  });

  it('arrivée : à fadeStart, chaque forme couvre SA cible (ordre du rang et ton), rayon 6 au bureau', async () => {
    desktop();
    const wrapper = await run();
    frame(PRELOADER_ELASTIC_TIMELINE.fadeStart);
    await settle();

    // Cibles dans l'ordre du rang, avec le ton de la forme qui les vise.
    const expected = [
      { tone: 'window', rect: { x: 100, y: 400, width: 300, height: 200 } }, // tuile profile
      { tone: 'nav', rect: { x: 0, y: 0, width: 1024, height: 50 } }, // .top-bar
      { tone: 'ai', rect: { x: 600, y: 100, width: 300, height: 200 } }, // tuile ai
    ];
    const shapes = elements(wrapper, '.site-preloader__shape');
    expect(shapes.map(toneOf)).toEqual(expected.map((entry) => entry.tone));
    for (const [index, shape] of shapes.entries()) {
      expect(Number(shape.getAttribute('opacity'))).toBe(1);
      const entry = expected[index]!;
      expectOnTarget(fillBox(shape), entry.rect, `${entry.tone} (forme ${index})`);
      // Rayon du coin lu dans le tracé (écart M – bord gauche) : 6 px au bureau sur les tuiles.
      if (entry.tone !== 'nav') {
        const gap = cornerGap(fillD(shape));
        expect(Math.abs(gap - 6), `rayon du coin ${entry.tone} : ${gap}`).toBeLessThanOrEqual(0.11);
      }
    }
  });

  it('la commande s’efface d’un coup, sans opacité intermédiaire', async () => {
    const wrapper = await run();
    const [hide] = on(wrapper.get('.site-preloader__caption').element);

    expect(hide!.frames).toEqual([{ opacity: 0 }, { opacity: 0 }]);
    expect(hide!.options).toEqual({ delay: 2875, duration: 1610, fill: 'forwards' });
  });
});

describe('SitePreloader : autres pages et dispositions', () => {
  it('mobile : à l’arrivée, les formes avec cible couvrent les blocs ; celle sans cible a disparu', async () => {
    add('nav', { class: 'bottom-nav' }, [0, 700, 1024, 68]);
    add('main', { class: 'app-shell__main' }, [0, 0, 1024, 700]);
    add('section', { class: 'app-shell__section', id: 'section-profile' }, [0, 0, 1024, 600]);
    add('section', { class: 'app-shell__section', id: 'section-xp' }, [0, 0, 0, 0]);
    const wrapper = await run();
    frame(PRELOADER_ELASTIC_TIMELINE.fadeStart);
    await settle();

    const shapes = elements(wrapper, '.site-preloader__shape');
    expect(shapes).toHaveLength(3);
    const visible = shapes.filter((shape) => Number(shape.getAttribute('opacity')) > 0);
    const gone = shapes.filter((shape) => Number(shape.getAttribute('opacity')) === 0);
    expect(visible).toHaveLength(2);
    expect(gone).toHaveLength(1);
    // Cibles dans l'ordre du rang, avec le ton de chaque forme visible.
    const expected = [
      { tone: 'nav', rect: { x: 0, y: 700, width: 1024, height: 68 } }, // .bottom-nav (vert)
      { tone: 'window', rect: { x: 0, y: 0, width: 1024, height: 700 } }, // .app-shell__main
    ];
    expect(visible.map(toneOf)).toEqual(expected.map((entry) => entry.tone));
    for (const [index, shape] of visible.entries()) {
      const entry = expected[index]!;
      expectOnTarget(fillBox(shape), entry.rect, `${entry.tone} (forme ${index})`);
      // Rayon 0 en mobile : le premier point M est sur le bord gauche du tracé.
      expect(
        Math.abs(cornerGap(fillD(shape))),
        `rayon du coin ${entry.tone} en mobile`,
      ).toBeLessThanOrEqual(0.11);
    }
    // Forme sans cible : opacité nulle et plus aucune surface (boîte brute du remplissage
    // presque nulle : 0,4 × 0,7 px, le col du contour étant planché à 0,4 px).
    const goneBox = traceBox(fillD(gone[0]!));
    expect(goneBox.width, `largeur restante : ${goneBox.width}`).toBeLessThan(1);
    expect(goneBox.height, `hauteur restante : ${goneBox.height}`).toBeLessThan(1);
  });

  it('prend la fenêtre d’une page annexe et sa barre d’en-tête', async () => {
    add('header', { class: 'annex-layout__header' }, [0, 0, 1024, 60]);
    add('div', { class: 'annex-page__window' }, [100, 80, 800, 600]);
    const wrapper = await run();
    frame(PRELOADER_ELASTIC_TIMELINE.fadeStart);
    await settle();

    const shapes = elements(wrapper, '.site-preloader__shape');
    // Cibles dans l'ordre du rang, avec le ton de chaque forme.
    const expected = [
      { tone: 'nav', rect: { x: 0, y: 0, width: 1024, height: 60 } }, // barre d'en-tête (vert)
      { tone: 'window', rect: { x: 100, y: 80, width: 800, height: 600 } }, // fenêtre de la page annexe
    ];
    expect(shapes.map(toneOf)).toEqual(expected.map((entry) => entry.tone));
    for (const [index, shape] of shapes.entries()) {
      expectOnTarget(
        fillBox(shape),
        expected[index]!.rect,
        `${expected[index]!.tone} (forme ${index})`,
      );
    }
  });

  it('reconnaît l’onglet IA des onglets', async () => {
    add('section', { class: 'app-shell__section', id: 'section-ai' }, [0, 0, 400, 600]);
    add('section', { class: 'app-shell__section', id: 'section-xp' }, [0, 0, 0, 0]);
    const wrapper = await run();

    const shapes = elements(wrapper, '.site-preloader__shape');
    expect(shapes.map(toneOf)).toEqual(['ai', 'nav', 'window']);
    // Sans navigation, le vert n'a pas de cible : seule l'onglet IA, affiché, a une forme à l'arrivée.
    frame(PRELOADER_ELASTIC_TIMELINE.fadeStart);
    await settle();
    const visible = shapes.filter((shape) => Number(shape.getAttribute('opacity')) > 0);
    expect(visible.map(toneOf)).toEqual(['ai']);
  });
});

describe('SitePreloader : pastilles néon de la page', () => {
  const pills = () => [add('p', { class: 'status-pill' }), add('span', { class: 'senior-badge' })];

  it('« disponible » s’allume à 4 428 ms, « senior » 322 ms après, sans rien poser sur la racine', async () => {
    const [available, senior] = pills();
    const before = document.documentElement.className;
    await run();

    const { neonStart, neonGap, neonDuration } = PRELOADER_ELASTIC_TIMELINE;
    expect([neonStart, neonGap]).toEqual([4428, 322]);
    for (const [pill, delay] of [
      [available!, neonStart],
      [senior!, neonStart + neonGap],
    ] as const) {
      const [lit] = on(pill);
      expect(lit!.frames).toEqual(neonFrames());
      expect(lit!.options).toEqual({ delay, duration: neonDuration, fill: 'backwards' });
      expect(lit!.startTime).toBe(100);
    }
    expect(document.documentElement.className).toBe(`${before} ${PRELOADER_CLASS}`.trim());
    expect(document.documentElement.getAttribute('style') ?? '').toBe('');
  });

  it('la fermeture de la surcouche ne les coupe pas', async () => {
    const [available] = pills();
    const wrapper = await run();

    on(wrapper.get('.site-preloader').element)[0]!.finish();
    await settle();

    expect(on(available!)[0]!.cancel).not.toHaveBeenCalled();
  });

  it.each(['keydown', 'pointerdown'])(
    '%s après la fermeture : visibles tout de suite',
    async (type) => {
      const [available, senior] = pills();
      const wrapper = await run();
      on(wrapper.get('.site-preloader').element)[0]!.finish();
      await settle();

      window.dispatchEvent(new Event(type));

      expect(on(available!)[0]!.cancel).toHaveBeenCalledOnce();
      expect(on(senior!)[0]!.cancel).toHaveBeenCalledOnce();
    },
  );

  it.each(['keydown', 'pointerdown'])(
    'une fois allumées, plus aucun écouteur (%s)',
    async (type) => {
      const [available, senior] = pills();
      await run();
      on(available!)[0]!.finish();
      on(senior!)[0]!.finish();
      await settle();

      window.dispatchEvent(new Event(type));

      expect(on(available!)[0]!.cancel).not.toHaveBeenCalled();
    },
  );

  it('une animation annulée par ailleurs ne laisse pas d’erreur non gérée', async () => {
    const [available] = pills();
    await run();

    on(available!)[0]!.fail();
    await settle();

    expect(rootClass()).toBe(true);
  });
});

describe('SitePreloader : feuille de style', () => {
  const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');
  const rule = (selector: string): string =>
    new RegExp(`\\n${selector.replaceAll('.', '\\.')} \\{([^}]*)\\}`).exec(component)![1]!;

  it('la surcouche est cachée par défaut, affichée avec la classe ; le cercle d’origine au-dessus', () => {
    expect(rule('.site-preloader')).toContain('display: none;');
    expect(rule(':root.preloading .site-preloader')).toContain('display: block;');
    expect(rule('.site-preloader__origin')).toContain('opacity: 1;');
    expect(rule('.site-preloader__origin')).toContain('z-index: 6;');
  });

  it('les formes sont dans l’ordre du rang, dans le DOM', async () => {
    desktop();
    const wrapper = await run();

    expect(elements(wrapper, '.site-preloader__shape').map(toneOf)).toEqual([
      'window',
      'nav',
      'ai',
    ]);
  });
});
