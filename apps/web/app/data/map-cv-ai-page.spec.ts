import { describe, expect, it } from 'vitest';

import { cvEn } from './fixtures/cv.en.js';
import { cvFr } from './fixtures/cv.fr.js';
import { mapAiPage } from './map-cv.js';

const pageFr = cvFr.aiOverview!.pageV8;
const pageEn = cvEn.aiOverview!.pageV8;

describe('mapAiPage (page IA v8, SPEC V8-8)', () => {
  it('reprend l’accroche, les six parties et l’appel final, dans l’ordre d’affichage', () => {
    const view = mapAiPage(pageFr);

    expect(view).toEqual(pageFr);
    expect(Object.keys(view)).toEqual([
      'title',
      'intro',
      'level',
      'method',
      'loops',
      'team',
      'examples',
      'product',
      'closingQuestion',
    ]);
  });

  it('ne garde ni sommaire ni parties garde-fous, outils ou exemple concret de la v7', () => {
    const view = mapAiPage(pageFr);

    expect(view).not.toHaveProperty('guardrails');
    expect(view).not.toHaveProperty('tools');
    expect(view).not.toHaveProperty('example');
    expect(view.level).not.toHaveProperty('navLabel');
  });

  it('expose le contenu des parties tel que servi', () => {
    const view = mapAiPage(pageFr);

    expect(view.title).toEqual({
      lead: 'L’IA, ',
      emphasis: 'dans le produit',
      tail: ' et au quotidien',
    });
    expect(view.level.levels).toHaveLength(5);
    expect(view.level.currentLevel).toBe(4);
    expect(view.method.steps.map((step) => step.title)).toEqual([
      'Cadrer',
      'Déléguer',
      'Vérifier',
      'Décider',
    ]);
    expect(view.loops.development.stages.length).toBeGreaterThan(0);
    expect(view.loops.improvement.items).toHaveLength(4);
    expect(view.team.agents.tags).toEqual(['développer', 'tester', 'relire']);
    expect(view.examples.items.map((item) => item.title)).toEqual([
      'Ce site',
      'Jarvis',
      'Spillway',
    ]);
    expect(view.product.items).toHaveLength(3);
  });

  it('suit la langue servie', () => {
    const view = mapAiPage(pageEn);

    expect(view).toEqual(pageEn);
    expect(view.closingQuestion).toBe(pageEn.closingQuestion);
    expect(view.closingQuestion).not.toBe(pageFr.closingQuestion);
  });
});
