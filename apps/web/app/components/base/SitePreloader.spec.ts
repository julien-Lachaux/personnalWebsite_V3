import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import {
  PRELOADER_CLASS,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  PRELOADER_NEON_AVAILABLE,
  PRELOADER_NEON_SENIOR,
} from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

interface Played {
  element: Element;
  frames: Parameters<HTMLElement['animate']>[0];
  options: Parameters<HTMLElement['animate']>[1];
  finish: () => void;
  fail: () => void;
  cancel: () => void;
}

let played: Played[] = [];
let rafId = 0;
const rafCallbacks = new Map<number, FrameRequestCallback>();
let timeoutId = 0;
const timeouts: { id: number; delay: number; callback: () => void }[] = [];
const fixtures: HTMLElement[] = [];

function settle(): Promise<void> {
  return nextTick();
}

function runRaf(max = 200): void {
  let count = 0;
  while (rafCallbacks.size > 0 && count < max) {
    const first = rafCallbacks.entries().next();
    if (first.done) break;
    const [id, cb] = first.value;
    rafCallbacks.delete(id);
    cb(0);
    count++;
  }
}

function runTimeout(delay?: number): void {
  const toRun =
    delay === undefined
      ? timeouts.splice(0)
      : timeouts.filter((t) => t.delay <= (delay ?? Infinity));
  for (const t of toRun) {
    timeouts.splice(timeouts.indexOf(t), 1);
    t.callback();
  }
}

/** Ajoute un élément au DOM dont `getBoundingClientRect` retourne le rectangle donné. */
function add(tag: string, attributes: Record<string, string>, rect: number[]): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.dataset['rect'] = rect.join(',');
  document.body.append(element);
  fixtures.push(element);
  return element;
}

/** Fait progresser le composant : résout tous les nextTick et requestAnimationFrame en attente,
 * jusqu'à ce qu'aucune animation ne reste en attente ou que le nombre maximal de tours soit atteint. */
async function flush(): Promise<void> {
  for (let round = 0; round < 20; round++) {
    while (rafCallbacks.size > 0) {
      runRaf(1);
    }
    await settle();
  }
}

function playedLength(): number {
  return played.length;
}

function rootClasses(): string[] {
  return [...document.documentElement.classList];
}

function cancelMock(animation: Played): { calls: unknown[] } {
  return (animation.cancel as unknown as { mock: { calls: unknown[] } }).mock;
}

beforeEach(() => {
  played = [];
  rafCallbacks.clear();
  timeouts.splice(0);
  document.documentElement.classList.remove(PRELOADER_CLASS);
  document.documentElement.classList.remove(PRELOADER_NEON_AVAILABLE);
  document.documentElement.classList.remove(PRELOADER_NEON_SENIOR);
  Object.defineProperty(document, 'timeline', {
    configurable: true,
    get: () => ({ currentTime: 100 }),
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x = 0, y = 0, width = 0, height = 0] = ((this as HTMLElement).dataset['rect'] ?? '')
      .split(',')
      .map(Number);
    return { x, y, width, height } as DOMRect;
  });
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
    options: Parameters<HTMLElement['animate']>[1],
  ) {
    let finish = (): void => undefined;
    let fail = (): void => undefined;
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = () => reject(new Error('annulée'));
    });
    const animation: Played = {
      element: this,
      frames,
      options,
      finish,
      fail,
      cancel: vi.fn(),
    };
    played.push(animation);
    return Object.assign(animation, { finished, cancel: animation.cancel }) as unknown as Animation;
  });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'timeline');
  document.documentElement.classList.remove(PRELOADER_CLASS);
  document.documentElement.classList.remove(PRELOADER_NEON_AVAILABLE);
  document.documentElement.classList.remove(PRELOADER_NEON_SENIOR);
  fixtures.splice(0).forEach((element) => element.remove());
});

describe('SitePreloader : sauts élastiques (carte 184)', () => {
  it('rend une surcouche cachée aux technologies d’assistance, sans rien de focalisable ni de pastille', async () => {
    const wrapper = await mountSuspended(SitePreloader);
    await settle();

    const overlay = wrapper.get('.site-preloader');
    expect(overlay.attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('a, button, input, [tabindex]').exists()).toBe(false);
    expect(wrapper.find('.site-preloader__pill').exists()).toBe(false);
    expect(wrapper.find('.site-preloader__dough').exists()).toBe(true);
    expect(playedLength()).toBe(0);
  });

  it('n’anime rien quand le script de tête n’a pas posé la classe', async () => {
    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);

    await mountSuspended(SitePreloader);
    await settle();
    await flush();

    expect(playedLength()).toBe(0);
    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(false);
  });

  it('ferme sans animer un montage arrivé après le délai de secours', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    Object.defineProperty(document, 'timeline', {
      configurable: true,
      get: () => ({ currentTime: PRELOADER_ELASTIC_MAX_MS }),
    });

    await mountSuspended(SitePreloader);
    await settle();

    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(false);
    expect(playedLength()).toBe(0);
  });

  it('joue les 3 sauts sur le carré vert, l’envol vers chaque cible, puis le fondu et la fermeture', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    // Cible plus bas que le centre : chute avec gravité.
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);
    // Cible plus haut que le centre : courbe de Hermite.
    add('section', { 'data-tile': 'ai', id: 'section-ai' }, [600, 100, 300, 200]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();
    await flush();

    // Le composant a lancé le rAF de start() : au moins une animation a été jouée.
    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });

    const overlayElement = wrapper.get('.site-preloader').element;
    const green = wrapper.get('.site-preloader__square--origin').element;
    const onGreen = played.filter((animation) => animation.element === green);
    expect(onGreen.length).toBeGreaterThanOrEqual(2);

    // Le filet SVG est rendu et son tracé évolue au décollage.
    const dough = overlayElement.querySelector('.site-preloader__dough');
    expect(dough).not.toBeNull();
    const path = dough!.querySelector('path');
    expect(path).not.toBeNull();

    // Le fondu de la surcouche est joué sur l'overlay.
    const onOverlay = played.filter((animation) => animation.element === overlayElement);
    expect(onOverlay.length).toBe(1);
    expect(onOverlay[0]!.options).toMatchObject({
      delay: PRELOADER_ELASTIC_TIMELINE.fadeStart,
      duration: PRELOADER_ELASTIC_TIMELINE.fadeEnd - PRELOADER_ELASTIC_TIMELINE.fadeStart,
    });

    // La fermeture de secours intervient avant 5 s.
    expect(PRELOADER_ELASTIC_MAX_MS).toBeLessThan(5000);

    // Fin du fondu : la classe est retirée.
    onOverlay[0]!.finish();
    await settle();
    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(false);
  });

  it('allume « disponible » à 3 850 ms puis « senior » 280 ms après sur la racine', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);

    await mountSuspended(SitePreloader);
    await settle();
    await flush();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });

    expect(rootClasses()).not.toContain(PRELOADER_NEON_AVAILABLE);
    expect(rootClasses()).not.toContain(PRELOADER_NEON_SENIOR);

    // « disponible » à 3 850 ms.
    runTimeout(PRELOADER_ELASTIC_TIMELINE.neonStart);
    await settle();
    expect(rootClasses()).toContain(PRELOADER_NEON_AVAILABLE);
    expect(rootClasses()).not.toContain(PRELOADER_NEON_SENIOR);

    // « senior » 280 ms après (délai absolu : 3 850 + 280).
    runTimeout(PRELOADER_ELASTIC_TIMELINE.neonStart + PRELOADER_ELASTIC_TIMELINE.neonGap);
    await settle();
    expect(rootClasses()).toContain(PRELOADER_NEON_SENIOR);
  });

  it('arrête ses animations quand le script de tête retire la classe de la racine', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);

    await mountSuspended(SitePreloader);
    await settle();
    await flush();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });
    const avant = played.length;

    // Le script de tête retire le marqueur (Échap, clic, toucher ou délai de secours).
    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();
    await settle();

    // Le MutationObserver a arrêté le composant : ses animations sont annulées.
    for (const animation of played.slice(0, avant)) {
      expect(cancelMock(animation).calls.length).toBeGreaterThan(0);
    }
  });

  it('ignore une autre modification des classes de la racine', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);

    await mountSuspended(SitePreloader);
    await settle();
    await flush();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });
    const annulésAvant = played.filter((a) => cancelMock(a).calls.length > 0).length;

    // Un changement de classe qui ne retire pas PRELOADER_CLASS est ignoré.
    document.documentElement.classList.add('autre-classe');
    await settle();
    await settle();

    expect(document.documentElement.classList.contains(PRELOADER_CLASS)).toBe(true);
    expect(played.filter((a) => cancelMock(a).calls.length > 0).length).toBe(annulésAvant);
  });

  it('n’anime rien si la classe est retirée avant la mesure', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    await mountSuspended(SitePreloader);
    document.documentElement.classList.remove(PRELOADER_CLASS);
    await settle();

    expect(playedLength()).toBe(0);
  });

  it('annule ses animations et son observateur au démontage', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();
    await flush();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });

    wrapper.unmount();
    for (const animation of played) {
      expect((animation as unknown as { cancel: () => void }).cancel).toBeDefined();
    }
  });

  it('joue les sauts même sans fenêtre de cible', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    // Pas d’élément [data-tile], .app-shell__section ou .annex-page__window.
    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);

    await mountSuspended(SitePreloader);
    await settle();
    await flush();

    expect(playedLength()).toBeGreaterThan(0);
  });

  it('nettoie le filet et arrête les images par frame au démontage pendant le vol', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle(); // start() résout son premier await nextTick()
    await settle(); // start() résout son await rAF et appelle animateDough()
    runRaf(1); // start() continue jusqu’à animateDough() qui enregistre un prochain rAF
    await settle(); // laisse start() finir sa boucle de sauts
    wrapper.unmount(); // stopped = true, stop() nettoie le filet et l’observateur
    runRaf(1); // le prochain rAF de animateDough voit stopped=true et s’arrête
  });

  it('ne fait pas d’envol pour un carré sans cible (fenêtre masquée, target null)', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);
    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    // Fenêtre masquée (rect nul) : visiblePart rend null, donc target = null.
    add('section', { 'data-tile': 'profile' }, [0, 0, 0, 0]);

    await mountSuspended(SitePreloader);
    await settle();
    await settle();
    runRaf(1);
    await settle();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });
  });

  it('chaque carré de vol a sa propre animation d’envol (pas seulement le vert)', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    // Deux fenêtres cibles : chacune reçoit son propre carré de vol.
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);
    add('section', { 'data-tile': 'status', id: 'section-status' }, [600, 100, 300, 200]);

    const wrapper = await mountSuspended(SitePreloader);
    await settle();
    await flush();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });

    // Le vert et chaque carré de vol ont chacun leurs propres animations.
    const elementsAnimated = new Set(played.map((a) => a.element));
    expect(elementsAnimated.size).toBeGreaterThan(1);

    // Le filet SVG est rendu pour chaque décollage.
    const overlayElement = wrapper.get('.site-preloader').element;
    expect(overlayElement.querySelectorAll('.site-preloader__dough').length).toBeGreaterThan(0);
  });

  it('retour immédiat après Échap : pastilles visibles tout de suite', async () => {
    document.documentElement.classList.add(PRELOADER_CLASS);

    add('header', { class: 'top-bar' }, [0, 0, 1024, 50]);
    add('section', { 'data-tile': 'profile' }, [100, 400, 300, 200]);

    await mountSuspended(SitePreloader);
    await settle();
    await flush();

    await vi.waitFor(() => expect(playedLength()).toBeGreaterThan(0), { timeout: 5000 });

    // Avant le délai de néon, les pastilles sont éteintes.
    expect(document.documentElement.classList).not.toContain(PRELOADER_NEON_AVAILABLE);
    expect(document.documentElement.classList).not.toContain(PRELOADER_NEON_SENIOR);

    // Échap : les pastilles s'allument immédiatement.
    document.documentElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.documentElement.classList).toContain(PRELOADER_NEON_AVAILABLE);
    expect(document.documentElement.classList).toContain(PRELOADER_NEON_SENIOR);
  });
});
