/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import postcss, { type AtRule, type Rule } from 'postcss';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PRELOADER_CLASS } from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

// Chorégraphie CSS du préloader, recette de Julien du 17 déc. 2026 (D83) : deux sauts complets du carré
// vert, carrés du rang cachés puis dessinés sous lui, rien d'animé hors `transform` et `opacity`.

const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');
const style = postcss.parse(
  component.slice(component.indexOf('<style scoped>') + 14, component.indexOf('</style>')),
);

const keyframes = new Map<string, AtRule>();
style.walkAtRules('keyframes', (rule) => {
  keyframes.set(rule.params, rule);
});

/** Images clés de l'intro, une par pourcentage, dans l'ordre du temps. */
function introFrames(): { at: number; declarations: Record<string, string> }[] {
  const frames: { at: number; declarations: Record<string, string> }[] = [];
  keyframes.get('site-preloader-intro')!.walkRules((rule) => {
    const declarations: Record<string, string> = {};
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
    for (const selector of rule.selector.split(','))
      frames.push({ at: parseFloat(selector), declarations });
  });
  return frames.sort((a, b) => a.at - b.at);
}

function declarationsOf(selector: string): Record<string, string> {
  const declarations: Record<string, string> = {};
  style.walkRules((rule: Rule) => {
    if (rule.selector !== selector) return;
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
  });
  return declarations;
}

describe('deux sauts complets du carré vert', () => {
  const squash = 'translateY(10%) scale(1.2, 0.8)';
  const jump = [
    squash,
    'translateY(-27.5%) scale(0.8375, 1.2)',
    'translateY(-120%) scale(1, 1)',
    'translateY(-6%) scale(0.9, 1.12)',
    squash,
    'none',
  ];

  it('attente, puis deux fois : écrasement, étirement, sommet, contact, écrasement, forme rendue', () => {
    expect(introFrames().map((frame) => frame.declarations['transform'])).toEqual([
      'none',
      'none',
      ...jump,
      ...jump,
    ]);
  });

  it('les deux sauts ont le même rythme', () => {
    const times = introFrames().map((frame) => frame.at);
    const first = times.slice(2, 8);
    const second = times.slice(8);
    second.forEach((time, index) => expect(time - first[index]!).toBeCloseTo(44.444, 2));
    expect(times.at(-1)).toBe(100);
  });

  it('montée qui ralentit vers le sommet, descente qui accélère', () => {
    const frames = introFrames();
    for (const start of [3, 9]) {
      expect(frames[start]!.declarations['animation-timing-function']).toBe(
        'cubic-bezier(0.333, 0.667, 0.667, 1)',
      );
      expect(frames[start + 1]!.declarations['animation-timing-function']).toBe(
        'cubic-bezier(0.333, 0, 0.667, 0.333)',
      );
    }
  });
});

describe('propriétés animées', () => {
  it.each([...keyframes.keys()].filter((name) => name !== 'site-preloader-type'))(
    '%s : transform et opacity seulement',
    (name) => {
      const properties = new Set<string>();
      keyframes.get(name)!.walkDecls((declaration) => {
        if (declaration.prop !== 'animation-timing-function') properties.add(declaration.prop);
      });
      expect(properties.size).toBeGreaterThan(0);
      for (const property of properties) expect(['transform', 'opacity']).toContain(property);
    },
  );

  it('seule exception : la frappe de la commande, par découpe', () => {
    const properties = new Set<string>();
    keyframes.get('site-preloader-type')!.walkDecls((declaration) => {
      properties.add(declaration.prop);
    });
    expect([...properties]).toEqual(['clip-path']);
  });
});

describe('naissance sous le vert', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove(PRELOADER_CLASS);
    document.querySelectorAll('[data-tile]').forEach((element) => element.remove());
  });

  it('les carrés sont cachés par défaut, le vert visible et au-dessus d’eux', () => {
    expect(declarationsOf('.site-preloader__square')['opacity']).toBe('0');
    const origin = declarationsOf('.site-preloader__square--origin');
    expect(origin['opacity']).toBe('1');
    expect(origin['z-index']).toBe('1');
  });

  it('les carrés du rang précèdent le vert dans le DOM', async () => {
    for (const name of ['profile', 'ai']) {
      const tile = document.createElement('section');
      tile.dataset['tile'] = name;
      document.body.append(tile);
    }
    const wrapper = await mountSuspended(SitePreloader);
    document.documentElement.classList.add(PRELOADER_CLASS);
    wrapper.unmount();
    vi.spyOn(Element.prototype, 'animate').mockImplementation(
      () =>
        ({
          cancel: () => undefined,
          finished: new Promise(() => undefined),
        }) as unknown as Animation,
    );
    const running = await mountSuspended(SitePreloader);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const kinds = running
      .findAll('.site-preloader__square:not(.site-preloader__square--flying)')
      .map((square) => square.classes().includes('site-preloader__square--origin'));
    expect(kinds).toEqual([false, false, true]);
    running.unmount();
  });
});
