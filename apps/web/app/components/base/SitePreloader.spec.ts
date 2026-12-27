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

// Préloader « sauts élastiques » (carte 184) : ce que le composant donne à l'API Web Animations,
// mesuré aux instants clés. Le carré central fait 80 px en (400, 300) ; un élément de vol, posé au
// même endroit, a la taille de sa fenêtre.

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

/** Image clé d'un élément à l'instant `t` (ms) ; la dernière en cas de relève. */
function at(element: Element, t: number): Frame {
  const [{ frames }] = on(element) as [Played];
  return frames.findLast(
    (entry) => (entry['offset'] as number) * PRELOADER_ELASTIC_TIMELINE.fadeEnd <= t + 0.001,
  )!;
}

/** Rectangle affiché d'un élément à l'instant `t`, lu dans ses images clés. */
function shown(element: HTMLElement, t: number) {
  const [dx, dy, sx, sy] = /translate\((\S+)px, (\S+)px\).*scale\((\S+), (\S+)\)/
    .exec(String(at(element, t)['transform']))!
    .slice(1)
    .map(Number) as [number, number, number, number];
  const width = element.offsetWidth * sx;
  const height = element.offsetHeight * sy;
  const x = element.offsetLeft + element.offsetWidth / 2 + dx;
  const y = element.offsetTop + element.offsetHeight / 2 + dy;
  return { x, y, left: x - width / 2, top: y - height / 2, width, height };
}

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
    expect(wrapper.findAll('.site-preloader__square')).toHaveLength(1);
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
    expect(fading!.options).toEqual({ delay: 3360, duration: 540, fill: 'forwards' });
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
    expect(wrapper.findAll('.site-preloader__dough')).toHaveLength(0);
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

  it('n’anime rien si la fermeture arrive pendant le rendu des carrés', async () => {
    desktop();
    document.documentElement.classList.add(PRELOADER_CLASS);
    const spy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      queueMicrotask(() => document.documentElement.classList.remove(PRELOADER_CLASS));
      return 0;
    });

    await mountSuspended(SitePreloader);
    await settle();

    expect(spy).toHaveBeenCalledOnce();
    expect(played).toEqual([]);
  });

  it('annule ses animations et le tracé des filets au démontage', async () => {
    add('p', { class: 'status-pill' });
    const wrapper = await run();

    wrapper.unmount();

    for (const entry of played) expect(entry.cancel).toHaveBeenCalled();
    frame(10);
    expect(rafCallbacks.size).toBe(0);
  });
});

describe('SitePreloader : trajectoires (bureau)', () => {
  it('une animation par élément, sur toute la chorégraphie, sans toucher à sa place', async () => {
    desktop();
    const wrapper = await run();
    const squares = elements(wrapper, '.site-preloader__square');

    expect(squares).toHaveLength(6);
    for (const square of squares) {
      expect(on(square)).toHaveLength(1);
      expect(on(square)[0]!.options).toEqual({ duration: 3900, fill: 'both' });
      expect(on(square)[0]!.startTime).toBe(100);
      expect(square.style.left).toBe('');
      expect(square.style.top).toBe('');
      expect(square.style.transform).toBe('');
    }
  });

  it('saut 1 : le vert reste au centre ; les formes apparaissent au décollage du saut 2', async () => {
    desktop();
    const wrapper = await run();
    const [green] = elements(wrapper, '.site-preloader__square--origin');
    const rows = elements(wrapper, '.site-preloader__square--row');

    for (const t of [0, 320, 600, 1000, 1290]) {
      expect(shown(green!, t).x).toBe(440);
      for (const row of rows) expect(at(row, t)['opacity']).toBe(0);
    }
    expect(shown(green!, 600).y).toBeLessThan(200);
    for (const row of rows) expect(at(row, 1300)['opacity']).toBe(1);
    // Rang de trois, pas de 80 + 30 px, le vert au milieu.
    expect(shown(rows[0]!, 2000).x).toBeCloseTo(330, 1);
    expect(shown(rows[1]!, 2000).x).toBeCloseTo(550, 1);
  });

  it('envol : chaque fenêtre reçoit un élément à sa taille, qui relaie la forme sans fondu', async () => {
    desktop();
    const wrapper = await run();
    const rows = elements(wrapper, '.site-preloader__square--row');
    const flyers = elements(wrapper, '.site-preloader__square--flying');

    expect(flyers.map((flyer) => [...flyer.classList].at(-1))).toEqual([
      'site-preloader__square--window',
      'site-preloader__square--nav',
      'site-preloader__square--ai',
    ]);
    const targets = [
      { left: 100, top: 400, width: 300, height: 200 },
      { left: 0, top: 0, width: 1024, height: 50 },
      { left: 600, top: 100, width: 300, height: 200 },
    ];
    for (const [i, flyer] of flyers.entries()) {
      expect(flyer.style.width).toBe(`${targets[i]!.width}px`);
      expect(flyer.style.height).toBe(`${targets[i]!.height}px`);
      expect(at(flyer, 0)['opacity']).toBe(0);
      const end = shown(flyer, 3900);
      for (const [key, value] of Object.entries(targets[i]!)) {
        expect(Math.abs(end[key as keyof typeof end] - value), key).toBeLessThan(1);
      }
      expect(at(flyer, 3900)['borderRadius']).toBe('6px / 6px');
      expect(at(flyer, 3900)['borderWidth']).toBe('1.5px 1.5px');
      expect(at(flyer, 3900)['opacity']).toBe(1);
    }
    expect(at(rows[0]!, 3900)['opacity']).toBe(0);
  });

  it('la commande s’efface d’un coup, sans opacité intermédiaire', async () => {
    const wrapper = await run();
    const [hide] = on(wrapper.get('.site-preloader__caption').element);

    expect(hide!.frames).toEqual([{ opacity: 0 }, { opacity: 0 }]);
    expect(hide!.options).toEqual({ delay: 2500, duration: 1400, fill: 'forwards' });
  });

  it('un filet par forme au plus, de sa couleur, tracé avec le temps réel puis effacé', async () => {
    desktop();
    const wrapper = await run();
    const drawn = () => elements(wrapper, '.site-preloader__dough[opacity="1"]');

    frame(320 + 50);
    await settle();
    expect(elements(wrapper, '.site-preloader__dough')).toHaveLength(3);
    expect(drawn().map((dough) => dough.classList[1])).toEqual(['site-preloader__dough--nav']);
    const path = () => drawn()[0]!.querySelector('.site-preloader__dough-fill')!.getAttribute('d');
    const early = path();
    expect(early).toMatch(/^M.*C.*L.*Z$/);
    frame(30);
    await settle();
    expect(path()).not.toBe(early);

    frame(1350 - 400);
    await settle();
    expect(drawn().map((dough) => dough.classList[1])).toEqual([
      'site-preloader__dough--window',
      'site-preloader__dough--nav',
      'site-preloader__dough--ai',
    ]);

    frame(3000);
    await settle();
    expect(drawn()).toEqual([]);
    expect(rafCallbacks.size).toBe(0);
  });
});

describe('SitePreloader : autres pages et dispositions', () => {
  it('mobile : rayon nul à l’arrivée ; une forme sans fenêtre tourne et disparaît', async () => {
    add('nav', { class: 'bottom-nav' }, [0, 700, 1024, 68]);
    add('main', { class: 'app-shell__main' }, [0, 0, 1024, 700]);
    add('section', { class: 'app-shell__section', id: 'section-profile' }, [0, 0, 1024, 600]);
    add('section', { class: 'app-shell__section', id: 'section-xp' }, [0, 0, 0, 0]);
    const wrapper = await run();
    const flyers = elements(wrapper, '.site-preloader__square--flying');
    const rows = elements(wrapper, '.site-preloader__square--row');

    expect(flyers).toHaveLength(2);
    expect(at(flyers[0]!, 3900)['borderRadius']).toBe('0px / 0px');
    const gone = at(rows[0]!, 3900);
    expect(gone['opacity']).toBe(0);
    expect(gone['transform']).toContain('rotate(60deg) scale(0, 0)');
  });

  it('prend la fenêtre d’une page annexe et sa barre d’en-tête', async () => {
    add('header', { class: 'annex-layout__header' }, [0, 0, 1024, 60]);
    add('div', { class: 'annex-page__window' }, [100, 80, 800, 600]);
    const wrapper = await run();
    const flyers = elements(wrapper, '.site-preloader__square--flying');

    expect(flyers.map((flyer) => flyer.style.height)).toEqual(['60px', '600px']);
    expect(flyers[1]!.classList.contains('site-preloader__square--window')).toBe(true);
  });

  it('reconnaît l’onglet IA des onglets', async () => {
    add('section', { class: 'app-shell__section', id: 'section-ai' }, [0, 0, 400, 600]);
    add('section', { class: 'app-shell__section', id: 'section-xp' }, [0, 0, 0, 0]);
    const wrapper = await run();

    expect(
      elements(wrapper, '.site-preloader__square--row').map((s) => [...s.classList].at(-1)),
    ).toEqual(['site-preloader__square--ai', 'site-preloader__square--window']);
    // Sans navigation, le vert n'a pas de cible : seul l'onglet IA, affiché, a un élément de vol.
    expect(
      elements(wrapper, '.site-preloader__square--flying').map((s) => [...s.classList].at(-1)),
    ).toEqual(['site-preloader__square--ai']);
  });
});

describe('SitePreloader : pastilles néon de la page', () => {
  const pills = () => [add('p', { class: 'status-pill' }), add('span', { class: 'senior-badge' })];

  it('« disponible » s’allume à 3,85 s, « senior » 0,28 s après, sans rien poser sur la racine', async () => {
    const [available, senior] = pills();
    const before = document.documentElement.className;
    await run();

    for (const [pill, delay] of [
      [available!, 3850],
      [senior!, 4130],
    ] as const) {
      const [lit] = on(pill);
      expect(lit!.frames).toEqual(neonFrames());
      expect(lit!.options).toEqual({ delay, duration: 1300, fill: 'backwards' });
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

  it('les carrés sont cachés par défaut, le vert visible et au-dessus d’eux', () => {
    expect(rule('.site-preloader__square')).toContain('opacity: 0;');
    expect(rule('.site-preloader__square')).toContain('will-change: transform, opacity');
    expect(rule('.site-preloader__square--origin')).toContain('opacity: 1;');
    expect(rule('.site-preloader__square--origin')).toContain('z-index: 1;');
  });

  it('les carrés du rang précèdent le vert dans le DOM', async () => {
    desktop();
    const wrapper = await run();

    expect(
      elements(wrapper, '.site-preloader__square:not(.site-preloader__square--flying)').map(
        (square) => square.classList.contains('site-preloader__square--origin'),
      ),
    ).toEqual([false, false, true]);
  });
});
