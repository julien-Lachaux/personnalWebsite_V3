import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PRELOADER_CLASS,
  PRELOADER_EASING,
  PRELOADER_STAGGER,
  PRELOADER_TIMELINE,
  SPLIT_OFFSETS,
} from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

/** Animation simulée : son `finished` se résout ou se rejette à la demande du test. */
interface Played {
  element: HTMLElement;
  frames: Keyframe[];
  options: KeyframeAnimationOptions;
  startTime: number | null;
  cancel: ReturnType<typeof vi.fn>;
  finish: () => void;
  fail: () => void;
}

let played: Played[] = [];
let currentTime = 0;
const fixtures: HTMLElement[] = [];

function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 30));
}

/** Élément de la page relevé par le préloader, de rectangle donné. */
function add(tag: string, attributes: Record<string, string>, rect: number[]): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.dataset['rect'] = rect.join(',');
  document.body.append(element);
  fixtures.push(element);
  return element;
}

function playedOn(selector: string): Played[] {
  return played.filter((animation) => animation.element.matches(selector));
}

beforeEach(() => {
  played = [];
  currentTime = 0;
  Object.defineProperty(document, 'timeline', {
    configurable: true,
    get: () => ({ currentTime }),
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x = 0, y = 0, width = 0, height = 0] = ((this as HTMLElement).dataset['rect'] ?? '')
      .split(',')
      .map(Number);
    return { x, y, width, height } as DOMRect;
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
    const animation: Played = {
      element: this as HTMLElement,
      frames: frames as Keyframe[],
      options: options as KeyframeAnimationOptions,
      startTime: null,
      cancel: vi.fn(),
      finish,
      fail,
    };
    played.push(animation);
    return Object.assign(animation, { finished }) as unknown as Animation;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'timeline');
  document.documentElement.classList.remove(PRELOADER_CLASS);
  fixtures.splice(0).forEach((element) => element.remove());
});

describe('SitePreloader', () => {
  it('rend une surcouche cachée aux technologies d’assistance, sans rien de focalisable', async () => {
    const wrapper = await mountSuspended(SitePreloader);

    const overlay = wrapper.get('.site-preloader');
    expect(overlay.attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('a, button, input, [tabindex]').exists()).toBe(false);
    const caption = wrapper.get('.site-preloader__caption');
    expect(caption.attributes('lang')).toBe('en');
    expect(caption.text()).toBe('$ npm run julien-lachaux --cv');
  });

  it('n’anime rien quand le script de tête n’a pas posé la classe (sans JS, moins d’animations)', async () => {
    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [0, 60, 400, 300]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();

    expect(played).toEqual([]);
    expect(wrapper.findAll('.site-preloader__square')).toHaveLength(1);
  });

  it('ferme sans animer un montage arrivé après le vol', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    currentTime = PRELOADER_TIMELINE.arrive;

    await mountSuspended(SitePreloader);
    await settle();

    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(false);
    expect(played).toEqual([]);
  });

  it('divise le carré en rang, relaie chaque carré par un carré de vol posé sur sa fenêtre, puis ferme après le fondu', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    currentTime = PRELOADER_TIMELINE.arrive - 1;
    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [10, 60, 400, 300]);
    add('section', { 'data-tile': 'ai' }, [420, 60, 300, 200]);
    add('section', { 'data-tile': 'recommendations' }, [10, 2000, 400, 300]);
    // Carré central de 60 px (happy-dom ne met rien en page) : le rang a des décalages non nuls.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(60);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();

    const element = (selector: string): HTMLElement[] =>
      wrapper.findAll(selector).map((found) => found.element as HTMLElement);
    const rows = element('.site-preloader__square--row');
    const [green] = element('.site-preloader__square--origin');
    const flyers = element('.site-preloader__square--flying');
    const tones = (list: HTMLElement[]): string[] =>
      list.map((item) => [...item.classList].at(-1)!.replace('site-preloader__square--', ''));
    expect(tones(rows)).toEqual(['window', 'ai', 'window']);
    expect(green!.classList.contains('site-preloader__square--nav')).toBe(true);
    // Un carré de vol par cible, dans l'ordre du plan ; la fenêtre hors de l'écran n'en a pas.
    expect(tones(flyers)).toEqual(['window', 'nav', 'ai']);
    const [profileFlyer, navFlyer, aiFlyer] = flyers;
    expect(profileFlyer!.style.left).toBe('10px');
    expect(profileFlyer!.style.top).toBe('60px');
    expect(profileFlyer!.style.width).toBe('400px');
    expect(profileFlyer!.style.height).toBe('300px');
    expect(navFlyer!.style.width).toBe('1024px');
    expect(navFlyer!.style.height).toBe('50px');
    expect(aiFlyer!.style.left).toBe('420px');
    for (const square of [...rows, green]) expect(square!.style.left).toBe('');

    const { intro, land, caption, arrive, fade, end } = PRELOADER_TIMELINE;
    expect(played.every((animation) => animation.startTime === 0)).toBe(true);
    const on = (target: HTMLElement): Played[] =>
      played.filter((animation) => animation.element === target);
    const [profileRow, aiRow, offscreenRow] = rows;
    // Décalage des maquettes, pour le vol et la disparition : le vert d'abord, puis 30 ms par carré.
    const lag = new Map([
      [profileRow, PRELOADER_STAGGER],
      [green, 0],
      [aiRow, 2 * PRELOADER_STAGGER],
      [offscreenRow, 3 * PRELOADER_STAGGER],
    ]);
    // Saut de division commun, sans décalage : les carrés restent derrière le vert jusqu'à en sortir.
    for (const row of [profileRow, green, aiRow, offscreenRow]) {
      expect(on(row!)[0]!.options).toEqual({
        delay: intro,
        duration: land - intro,
        easing: 'linear',
        fill: 'forwards',
      });
    }
    // Chaque carré autre que le vert est montré d'un coup, au moment où il sort de lui.
    const born = intro + SPLIT_OFFSETS.split * (land - intro);
    for (const row of [profileRow, aiRow, offscreenRow]) {
      expect(on(row!)[1]!.frames).toEqual([{ opacity: 1 }, { opacity: 1 }]);
      expect(on(row!)[1]!.options).toEqual({
        delay: born,
        duration: land - born,
        easing: 'linear',
        fill: 'forwards',
      });
    }
    // Ordre du plan : rang de quatre, pas de 60 + 22,5 px, le vert deuxième.
    expect(on(profileRow!)[0]!.frames.at(-1)!['transform']).toMatch(/^translate\(-123.75px, 0px\)/);
    expect(on(green!)[0]!.frames.at(-1)!['transform']).toMatch(/^translate\(-41.25px, 0px\)/);
    expect(on(aiRow!)[0]!.frames.at(-1)!['transform']).toMatch(/^translate\(41.25px, 0px\)/);
    // Relève : après la naissance, sauf pour le vert, visible depuis le départ.
    for (const [row, index] of [
      [profileRow, 2],
      [green, 1],
      [aiRow, 2],
    ] as const) {
      expect(on(row!)[index]!.frames).toEqual([{ opacity: 0 }, { opacity: 0 }]);
      expect(on(row!)[index]!.options).toMatchObject({
        delay: land + lag.get(row)!,
        duration: arrive - land,
      });
    }
    const vanish = on(offscreenRow!)[2]!;
    expect(vanish.options).toMatchObject({
      delay: land + 3 * PRELOADER_STAGGER,
      easing: PRELOADER_EASING,
    });
    expect(vanish.frames.at(-1)!['transform']).toMatch(/rotate\(45deg\) scale\(0\)$/);
    const flightLags = [PRELOADER_STAGGER, 0, 2 * PRELOADER_STAGGER];
    for (const [index, flyer] of flyers.entries()) {
      const [move] = on(flyer);
      expect(move!.options).toEqual({
        delay: land + flightLags[index]!,
        duration: arrive - land,
        easing: PRELOADER_EASING,
        fill: 'forwards',
      });
      expect(move!.frames[0]!['opacity']).toBe(1);
      expect(move!.frames.at(-1)).toEqual({
        transform: 'translate(0px, 0px) scale(1, 1)',
        opacity: 1,
      });
    }
    // Texte du bas : effacé d'un coup pendant le vol, sans opacité intermédiaire (contraste).
    const [captionHide] = playedOn('.site-preloader__caption');
    expect(captionHide!.frames).toEqual([{ opacity: 0 }, { opacity: 0 }]);
    expect(captionHide!.options).toMatchObject({ delay: caption, duration: end - caption });
    const [fading] = playedOn('.site-preloader');
    expect(fading!.frames).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(fading!.options).toMatchObject({ delay: fade, duration: end - fade });
    expect(played).toHaveLength(4 + 3 + 4 + 3 + 2);
    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(true);

    fading!.finish();
    await settle();
    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(false);
  });

  it('arrête ses animations quand le script de tête ferme (touche, appui, délai)', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    add('nav', { class: 'bottom-nav' }, [0, 700, 1024, 68]);
    add('section', { class: 'app-shell__section', id: 'section-profile' }, [0, 0, 1024, 600]);

    await mountSuspended(SitePreloader);
    await settle();
    expect(played.length).toBeGreaterThan(0);

    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();
    for (const animation of played) expect(animation.cancel).toHaveBeenCalledOnce();
  });

  it('ignore une autre modification des classes de la racine', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    await mountSuspended(SitePreloader);
    await settle();
    document.documentElement.classList.add('autre');
    await settle();

    expect(played.every((animation) => animation.cancel.mock.calls.length === 0)).toBe(true);
    document.documentElement.classList.remove('autre');
  });

  it('n’anime rien si la fermeture arrive avant la mesure', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    await mountSuspended(SitePreloader);
    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();

    expect(played).toEqual([]);
  });

  it('n’anime rien si la fermeture arrive pendant le rendu des carrés', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    add('section', { 'data-tile': 'profile' }, [0, 60, 400, 300]);
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      queueMicrotask(() => document.documentElement.classList.remove(PRELOADER_CLASS));
      return 0;
    });

    await mountSuspended(SitePreloader);
    await settle();

    expect(frame).toHaveBeenCalledOnce();
    expect(played).toEqual([]);
  });

  it('garde la classe si le fondu de la surcouche est annulé', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    await mountSuspended(SitePreloader);
    await settle();
    const [fading] = playedOn('.site-preloader');
    fading!.fail();
    await settle();

    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(true);
  });

  it('prend la fenêtre d’une page annexe et sa barre d’en-tête', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    add('header', { class: 'annex-layout__header' }, [0, 0, 1024, 60]);
    add('div', { class: 'annex-page__window' }, [100, 80, 800, 600]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();

    // Une seule fenêtre : le vert est le premier du rang.
    const [nav, annex] = wrapper
      .findAll('.site-preloader__square--flying')
      .map((found) => found.element as HTMLElement);
    expect(annex!.classList.contains('site-preloader__square--window')).toBe(true);
    expect(annex!.style.left).toBe('100px');
    expect(nav!.classList.contains('site-preloader__square--nav')).toBe(true);
    expect(nav!.style.height).toBe('60px');
  });

  it('reconnaît l’onglet IA des onglets', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    add('section', { class: 'app-shell__section', id: 'section-ai' }, [0, 0, 400, 600]);
    add('section', { class: 'app-shell__section', id: 'section-xp' }, [0, 0, 0, 0]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();

    expect(wrapper.findAll('.site-preloader__square--row').map((s) => s.classes().at(-1))).toEqual([
      'site-preloader__square--ai',
      'site-preloader__square--window',
    ]);
    // Sans navigation, le vert n'a pas de cible : seul l'onglet IA, affiché, a un carré de vol.
    expect(
      wrapper.findAll('.site-preloader__square--flying').map((s) => s.classes().at(-1)),
    ).toEqual(['site-preloader__square--ai']);
  });

  it('annule ses animations au démontage', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();
    expect(played.length).toBeGreaterThan(0);
    wrapper.unmount();

    for (const animation of played) expect(animation.cancel).toHaveBeenCalledOnce();
  });
});
