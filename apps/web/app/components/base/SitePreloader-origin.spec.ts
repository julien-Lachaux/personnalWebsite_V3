/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PRELOADER_CLASS } from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

// Origine commune des animations (D83, recette du 17 déc. 2026) : l'intro CSS du carré vert démarre au
// premier calcul de style, pas à 0 ; la division et la suite se comptent depuis ce départ réel.

/** Monte le préloader avec une horloge et des animations CSS données ; rend les `startTime` posés. */
async function startTimes(
  now: number,
  css: { animationName: string; startTime: number | null }[],
): Promise<(number | null)[]> {
  Object.defineProperty(document, 'timeline', {
    configurable: true,
    get: () => ({ currentTime: now }),
  });
  vi.spyOn(Element.prototype, 'getAnimations').mockReturnValue(css as unknown as Animation[]);
  const played: { startTime: number | null }[] = [];
  vi.spyOn(Element.prototype, 'animate').mockImplementation(() => {
    const animation = { startTime: null as number | null, cancel: () => undefined };
    played.push(animation);
    return Object.assign(animation, {
      finished: new Promise(() => undefined),
    }) as unknown as Animation;
  });
  document.documentElement.classList.add(PRELOADER_CLASS);
  const wrapper = await mountSuspended(SitePreloader);
  await vi.waitFor(() => expect(played.length).toBeGreaterThan(0));
  wrapper.unmount();
  return [...new Set(played.map((animation) => animation.startTime))];
}

// Nom tel que Vue le produit pour les @keyframes d'un style scoped.
const intro = (startTime: number | null) => ({
  animationName: 'site-preloader-intro-7ba5bd90',
  startTime,
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'timeline');
  document.documentElement.classList.remove(PRELOADER_CLASS);
});

describe('origine commune des animations', () => {
  it('toutes les animations partent du départ de l’intro CSS', async () => {
    expect(await startTimes(600, [intro(300)])).toEqual([300]);
  });

  it('l’intro est reconnue par son nom, parmi d’autres animations', async () => {
    const other = { animationName: 'autre-site-preloader', startTime: 100 };
    expect(await startTimes(600, [other, intro(250)])).toEqual([250]);
  });

  it('sans intro relevée : 0', async () => {
    expect(await startTimes(600, [{ animationName: 'autre', startTime: 300 }])).toEqual([0]);
  });

  it('intro pas encore démarrée (`startTime` null) : elle démarre maintenant', async () => {
    expect(await startTimes(420, [intro(null)])).toEqual([420]);
  });

  it('montage après la fin de l’intro : la division est retardée d’autant', async () => {
    expect(await startTimes(1900, [intro(100)])).toEqual([400]);
  });

  it('jamais au-delà de ce que la fermeture de secours laisse jouer (500 ms)', async () => {
    expect(await startTimes(2400, [intro(100)])).toEqual([500]);
    expect(await startTimes(900, [intro(800)])).toEqual([500]);
  });

  it('les carrés ont leur couche de composition dès l’affichage', () => {
    const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');
    const square = /\.site-preloader__square \{([^}]*)\}/.exec(component)?.[1] ?? '';
    expect(square).toContain('will-change: transform, opacity;');
  });
});
