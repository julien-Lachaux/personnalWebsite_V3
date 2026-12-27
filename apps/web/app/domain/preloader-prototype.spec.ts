/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  planPreloader,
  PRELOADER_COMMAND_LENGTH,
  PRELOADER_MAX_MS,
  PRELOADER_STAGGER,
  PRELOADER_TIMELINE,
  SPLIT_OFFSETS,
  splitFrames,
  type PlannedSquare,
  type PreloaderBlocks,
} from './preloader.js';

// Préloader : dessin du rang calé sur les maquettes (`design/handoff-v8/preloader/source/`), jalons,
// repères de la division et fermeture de secours fixés en recette par Julien le 17 déc. 2026 (D83).

describe('jalons de la recette du 17 déc. 2026', () => {
  it('deux sauts 1,5 s, division 1 s, vol 830 ms, attente puis fondu de 190 ms', () => {
    const { intro, land, caption, vanish, arrive, fade, end } = PRELOADER_TIMELINE;
    expect([intro, land, caption, vanish, arrive, fade, end]).toEqual([
      1500, 2500, 2625, 2875, 3330, 3515, 3705,
    ]);
  });

  it('décalage de 30 ms entre deux carrés, le dernier posé avant le fondu', () => {
    expect(PRELOADER_STAGGER).toBe(30);
    expect(PRELOADER_TIMELINE.arrive + 6 * PRELOADER_STAGGER).toBeLessThan(PRELOADER_TIMELINE.fade);
  });

  it('fermeture de secours 500 ms après la fin du fondu', () => {
    expect(PRELOADER_MAX_MS).toBe(PRELOADER_TIMELINE.end + 500);
    expect(PRELOADER_MAX_MS).toBe(4205);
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

describe('saut de division', () => {
  const span = PRELOADER_TIMELINE.land - PRELOADER_TIMELINE.intro;
  const green: PlannedSquare = { tone: 'nav', offset: -55, jump: 90, target: null };
  const born: PlannedSquare = { tone: 'window', offset: 165, jump: 70, target: null };

  it('repères : appel, étirement, sortie du vert, écartement, contact, écrasement', () => {
    expect(SPLIT_OFFSETS).toEqual({
      crouch: 150 / span,
      stretch: 242 / span,
      split: 433 / span,
      spread: 683 / span,
      touch: 833 / span,
      squash: 900 / span,
    });
  });

  it('jusqu’à la sortie, un carré suit exactement la trajectoire du vert', () => {
    expect(splitFrames(born, 1).slice(0, 3)).toEqual(splitFrames(green, 1).slice(0, 3));
  });

  it('il naît à la place du vert, plus petit que lui : il tient derrière', () => {
    expect(splitFrames(green, 1)[3]?.['transform']).toBe('translate(0px, -85%) scale(1, 1)');
    expect(splitFrames(born, 1)[3]?.['transform']).toBe('translate(0px, -85%) scale(0.8, 0.8)');
  });

  it('puis il s’écarte jusqu’au-dessus de sa place, à la hauteur de son propre saut', () => {
    expect(splitFrames(born, 1)[4]?.['transform']).toBe('translate(165px, -70px) scale(1, 1)');
  });

  it('il touche le sol encore étiré, base posée, avant de s’écraser', () => {
    const frames = splitFrames(born, 1);
    expect(frames[5]?.['transform']).toBe(
      `translate(165px, ${((1 - 1.12) * 100) / 2}%) scale(0.9, 1.12)`,
    );
    expect(frames[6]?.['transform']).toBe('translate(165px, 6.25%) scale(1.1625, 0.875)');
    expect(frames[7]?.['transform']).toBe('translate(165px, 0px) scale(1, 1)');
  });

  it('aucune opacité dans les images clés : pas de naissance en fondu', () => {
    for (const square of [green, born]) {
      for (const frame of splitFrames(square, 0.7)) expect(frame).not.toHaveProperty('opacity');
    }
  });
});

describe('plan calé sur les maquettes', () => {
  const HIDDEN = { x: 0, y: 0, width: 0, height: 0 };
  /** Blocs de l'interface relevés à 390 × 844 : titre 0–52,5 ; section 52,5–714 ; actions 714–780 ; navigation 780–844. */
  const BLOCKS_390: PreloaderBlocks = {
    header: { x: 0, y: 0, width: 390, height: 52.5 },
    section: { x: 0, y: 52.5, width: 390, height: 661.5 },
    actions: { x: 0, y: 714, width: 390, height: 66 },
    tabs: { x: 0, y: 780, width: 390, height: 64 },
  };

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
      blocks: BLOCKS_390,
    });
    expect(plan.layout).toBe('mobile');
    expect(plan.squares.map((square) => [square.tone, square.target])).toEqual([
      ['window', { x: 0, y: 0, width: 390, height: 52.5 }],
      ['ai', null],
      ['nav', { x: 0, y: 714, width: 390, height: 66 }],
      ['window', { x: 0, y: 52.5, width: 390, height: 661.5 }],
      ['window', { x: 0, y: 780, width: 390, height: 64 }],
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
      blocks: BLOCKS_390,
    });
    expect(plan.squares.map((square) => [square.tone, square.target])).toEqual([
      ['window', { x: 0, y: 0, width: 390, height: 52.5 }],
      ['window', null],
      ['nav', { x: 0, y: 714, width: 390, height: 66 }],
      ['ai', { x: 0, y: 52.5, width: 390, height: 661.5 }],
      ['window', { x: 0, y: 780, width: 390, height: 64 }],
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
