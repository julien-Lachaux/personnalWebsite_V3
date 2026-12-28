/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { planPreloader, type PreloaderBlocks } from './preloader.js';

// Préloader : dessin du rang calé sur les maquettes (`design/handoff-v8/preloader/source/`), fixé en
// recette par Julien le 17 déc. 2026 (D83).

describe('commande tapée', () => {
  it('la commande est tapée en moins de 1,5 s', () => {
    const css = readFileSync(join(import.meta.dirname, '../assets/css/motion.css'), 'utf8');
    const ms = (name: string): number =>
      Number(new RegExp(`--${name}: (\\d+)ms;`).exec(css)?.[1] ?? NaN);
    expect(ms('dur-preloader-type-delay') + ms('dur-preloader-type')).toBeLessThan(1500);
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

  it('bureau : le vert au milieu du rang, l’IA en orange', () => {
    const plan = planPreloader({
      viewport: { width: 1920, height: 1080 },
      square: 80,
      nav: [{ x: 0, y: 0, width: 1920, height: 57 }],
      windows: Array.from({ length: 5 }, (_, index) => ({
        rect: { x: 100 + index * 300, y: 100, width: 280, height: 400 },
        ai: index === 3,
      })),
    });
    expect(plan.squares.map((square) => square.tone)).toEqual([
      'window',
      'window',
      'nav',
      'window',
      'ai',
      'window',
    ]);
  });

  it('mobile : violet, orange, vert, section ouverte, violet', () => {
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
});
