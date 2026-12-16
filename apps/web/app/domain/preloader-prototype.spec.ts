/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  planPreloader,
  PRELOADER_COMMAND_LENGTH,
  PRELOADER_EASING,
  PRELOADER_MAX_MS,
  PRELOADER_STAGGER,
  PRELOADER_TIMELINE,
  SPLIT_OFFSETS,
  splitFrames,
  type PlannedSquare,
} from './preloader.js';

// Préloader calé sur les `@keyframes` des maquettes (`design/handoff-v8/preloader/source/`, cycle de
// 4,8 s) : jalons, repères de la division, sauts, ordre du rang mobile et fermeture de secours.

/** Instant (ms) d'un pourcentage du cycle de 4,8 s des maquettes. */
const at = (percent: number): number => percent * 48;

describe('jalons des maquettes', () => {
  it('18, 37, 40, 46, 52, 57 et 70 % du cycle', () => {
    const { intro, land, caption, vanish, arrive, fade, end } = PRELOADER_TIMELINE;
    expect([intro, land, caption, vanish, arrive, fade, end]).toEqual(
      [18, 37, 40, 46, 52, 57, 70].map(at),
    );
  });

  it('décalage de 30 ms entre deux carrés, le dernier posé avant le fondu', () => {
    expect(PRELOADER_STAGGER).toBe(30);
    expect(PRELOADER_TIMELINE.arrive + 6 * PRELOADER_STAGGER).toBeLessThan(PRELOADER_TIMELINE.fade);
  });

  it('fermeture de secours après la fin du fondu, au plus 4 s', () => {
    expect(PRELOADER_TIMELINE.end).toBeLessThan(PRELOADER_MAX_MS);
    expect(PRELOADER_MAX_MS).toBe(3800);
  });

  it('l’introduction CSS dure exactement le premier jalon, la commande est tapée avant', () => {
    const css = readFileSync(join(import.meta.dirname, '../assets/css/motion.css'), 'utf8');
    expect(css).toContain(`--dur-preloader-intro: ${PRELOADER_TIMELINE.intro}ms;`);
    const ms = (name: string): number =>
      Number(new RegExp(`--${name}: (\\d+)ms;`).exec(css)?.[1] ?? NaN);
    expect(ms('dur-preloader-type-delay') + ms('dur-preloader-type')).toBeLessThan(
      PRELOADER_TIMELINE.intro,
    );
  });

  it('longueur de la commande tapée', () => {
    expect(PRELOADER_COMMAND_LENGTH).toBe('npm run julien-lachaux --cv'.length);
  });
});

describe('division calée sur les maquettes', () => {
  const span = PRELOADER_TIMELINE.land - PRELOADER_TIMELINE.intro;

  it('repères : apparition (19 %), sommet (26 %), atterrissage (32 %), écrasement (34 %)', () => {
    const offset = (percent: number): number => (at(percent) - PRELOADER_TIMELINE.intro) / span;
    expect(SPLIT_OFFSETS.appear).toBeCloseTo(offset(19), 12);
    expect(SPLIT_OFFSETS.apex).toBeCloseTo(offset(26), 12);
    expect(SPLIT_OFFSETS.touch).toBeCloseTo(offset(32), 12);
    expect(SPLIT_OFFSETS.squash).toBeCloseTo(offset(34), 12);
  });

  it('saut au-dessus de sa place, chute, écrasement sur sa base, courbe sur chaque segment', () => {
    const square: PlannedSquare = { tone: 'window', offset: -110, jump: 80, target: null };
    const easing = PRELOADER_EASING;
    expect(splitFrames(square, 0.5)).toEqual([
      { offset: 0, transform: 'translate(0px, 0px) scale(1, 1)', opacity: 0, easing },
      {
        offset: SPLIT_OFFSETS.appear,
        transform: 'translate(0px, 0px) scale(1, 1)',
        opacity: 1,
        easing,
      },
      {
        offset: SPLIT_OFFSETS.apex,
        transform: 'translate(-110px, -80px) scale(0.5, 0.5)',
        easing,
      },
      { offset: SPLIT_OFFSETS.touch, transform: 'translate(-110px, 0px) scale(0.5, 0.5)', easing },
      {
        offset: SPLIT_OFFSETS.squash,
        transform: 'translate(-110px, 3.125%) scale(0.58125, 0.4375)',
        easing,
      },
      { offset: 1, transform: 'translate(-110px, 0px) scale(0.5, 0.5)', opacity: 1 },
    ]);
  });

  it('le vert est visible dès le début', () => {
    const frames = splitFrames({ tone: 'nav', offset: 0, jump: 90, target: null }, 1);
    expect(frames[0]?.['opacity']).toBe(1);
  });
});

describe('plan calé sur les maquettes', () => {
  const HIDDEN = { x: 0, y: 0, width: 0, height: 0 };

  it('bureau : sauts de 90, 70 et 50 px selon la distance au milieu du rang', () => {
    const plan = planPreloader({
      viewport: { width: 1920, height: 1080 },
      square: 80,
      nav: [{ x: 0, y: 0, width: 1920, height: 57 }],
      windows: Array.from({ length: 5 }, (_, index) => ({
        rect: { x: 100 + index * 300, y: 100, width: 280, height: 400 },
        ai: index === 3,
      })),
    });
    expect(plan.squares.map((square) => square.jump)).toEqual([50, 70, 90, 90, 70, 50]);
    expect(plan.squares.map((square) => square.tone)).toEqual([
      'window',
      'window',
      'nav',
      'window',
      'ai',
      'window',
    ]);
  });

  it('mobile : violet, orange, vert, section ouverte, violet ; sauts de 50, 75, 100, 75 et 50 px', () => {
    const open = { x: 16, y: 60, width: 358, height: 600 };
    const plan = planPreloader({
      viewport: { width: 390, height: 844 },
      square: 60,
      nav: [{ x: 0, y: 713, width: 390, height: 131 }],
      windows: [
        { rect: open, ai: false },
        { rect: HIDDEN, ai: false },
        { rect: HIDDEN, ai: true },
        { rect: HIDDEN, ai: false },
      ],
    });
    expect(plan.layout).toBe('mobile');
    expect(plan.squares.map((square) => [square.tone, square.target])).toEqual([
      ['window', null],
      ['ai', null],
      ['nav', { x: 0, y: 713, width: 390, height: 131 }],
      ['window', open],
      ['window', null],
    ]);
    const jumps = plan.squares.map((square) => square.jump);
    [50, 75, 100, 75, 50].forEach((jump, index) => expect(jumps[index]).toBeCloseTo(jump, 9));
  });

  it('mobile, section ouverte ailleurs que la première : toujours juste à droite du vert', () => {
    const open = { x: 16, y: 60, width: 358, height: 600 };
    const plan = planPreloader({
      viewport: { width: 390, height: 844 },
      square: 60,
      nav: [{ x: 0, y: 713, width: 390, height: 131 }],
      windows: [
        { rect: HIDDEN, ai: false },
        { rect: HIDDEN, ai: false },
        { rect: HIDDEN, ai: false },
        { rect: open, ai: true },
      ],
    });
    expect(plan.squares.map((square) => [square.tone, square.target])).toEqual([
      ['window', null],
      ['window', null],
      ['nav', { x: 0, y: 713, width: 390, height: 131 }],
      ['ai', open],
      ['window', null],
    ]);
  });

  it('bureau : l’ordre du DOM est gardé même si une seule fenêtre est visible', () => {
    const shown = { x: 100, y: 100, width: 600, height: 400 };
    const plan = planPreloader({
      viewport: { width: 1920, height: 1080 },
      square: 80,
      nav: [{ x: 0, y: 0, width: 1920, height: 57 }],
      windows: [
        { rect: HIDDEN, ai: false },
        { rect: HIDDEN, ai: false },
        { rect: shown, ai: false },
      ],
    });
    expect(plan.squares.map((square) => square.target)).toEqual([
      null,
      { x: 0, y: 0, width: 1920, height: 57 },
      null,
      shown,
    ]);
  });

  it('saut plancher à la moitié du côté, loin du milieu d’un long rang', () => {
    const plan = planPreloader({
      viewport: { width: 1920, height: 1080 },
      square: 80,
      nav: [{ x: 0, y: 0, width: 1920, height: 57 }],
      windows: Array.from({ length: 8 }, () => ({ rect: HIDDEN, ai: false })),
    });
    expect(plan.squares[0]?.jump).toBe(40);
  });
});
