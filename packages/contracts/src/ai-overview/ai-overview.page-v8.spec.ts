import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  aiOverviewPageV8EnExample,
  aiOverviewPageV8FrExample,
} from './ai-overview.page-v8.fixtures.js';
import { AiOverviewPageV8Schema } from './ai-overview.page-v8.js';

const page = aiOverviewPageV8FrExample;

type Json = string | number | Json[] | { [key: string]: Json };
type Path = (string | number)[];

/** Copie profonde de `root` où la valeur au chemin `path` est remplacée par `value`. */
function withValue(root: unknown, path: Path, value: unknown): unknown {
  const copy = structuredClone(root) as Record<string | number, unknown>;
  let node = copy;
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>;
  node[path.at(-1)!] = value;
  return copy;
}

const nodeAt = (path: Path) =>
  path.reduce<unknown>((acc, key) => (acc as Record<string | number, unknown>)[key], page);

/** Tous les chemins de la page vers une chaîne, un tableau ou un objet. */
function collect(value: Json, path: Path = []): { kind: string; path: Path }[] {
  if (typeof value === 'string') return [{ kind: 'string', path }];
  if (typeof value === 'number') return [];
  if (Array.isArray(value)) {
    return [
      { kind: 'array', path },
      ...value.flatMap((item, index) => collect(item, [...path, index])),
    ];
  }
  return [
    { kind: 'object', path },
    ...Object.entries(value).flatMap(([key, item]) => collect(item, [...path, key])),
  ];
}

const show = (path: Path) => path.join('.') || '(page)';

/** Seuls textes qui peuvent être vides : fin d'un texte à relief et suite d'un principe. */
const mayBeEmpty = (path: Path) =>
  path.at(-1) === 'tail' || (path.at(-3) === 'principles' && path.at(-1) === 'text');

const nodes = collect(page);
const cases = (kind: string, filter: (path: Path) => boolean = () => true) =>
  nodes
    .filter((n) => n.kind === kind && filter(n.path))
    .map((n) => [show(n.path), n.path] as const);

const accepts = (value: unknown) => AiOverviewPageV8Schema.safeParse(value).success;

function levelWith(levels: number, currentLevel: unknown): unknown {
  return withValue(
    withValue(page, ['level', 'levels'], page.level.levels.slice(0, levels)),
    ['level', 'currentLevel'],
    currentLevel,
  );
}

describe('AiOverviewPageV8Schema (BF-30)', () => {
  it.each([
    ['FR', aiOverviewPageV8FrExample],
    ['EN', aiOverviewPageV8EnExample],
  ])('accepte la page %s, telle quelle', (_, example) => {
    expect(AiOverviewPageV8Schema.parse(example)).toEqual(example);
  });

  it('nomme les parties dans l’ordre d’affichage', () => {
    expect(Object.keys(AiOverviewPageV8Schema.shape)).toEqual([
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

  it.each(cases('string', (path) => !mayBeEmpty(path)))('refuse %s vide', (_, path) => {
    expect(accepts(withValue(page, path, ''))).toBe(false);
  });

  it.each(cases('string', mayBeEmpty))('accepte %s vide, refuse un nombre', (_, path) => {
    expect(accepts(withValue(page, path, ''))).toBe(true);
    expect(accepts(withValue(page, path, 1))).toBe(false);
  });

  it.each(cases('array'))('refuse %s vide', (_, path) => {
    expect(accepts(withValue(page, path, []))).toBe(false);
  });

  it.each(cases('object'))('refuse une clé inconnue dans %s', (_, path) => {
    expect(accepts(withValue(page, [...path, 'inconnue'], 'x'))).toBe(false);
  });

  it.each(cases('object'))('exige chaque clé de %s, sans null', (_, path) => {
    const node = nodeAt(path) as Record<string, unknown>;
    for (const key of Object.keys(node)) {
      const copy = structuredClone(node);
      delete copy[key];
      const root = path.length === 0 ? copy : withValue(page, path, copy);
      expect(accepts(root), `${show(path)}.${key}`).toBe(false);
      expect(accepts(withValue(page, [...path, key], null)), `${show(path)}.${key}`).toBe(false);
    }
  });

  it('exige au moins deux niveaux', () => {
    expect(accepts(levelWith(2, 2))).toBe(true);
    expect(accepts(levelWith(1, 1))).toBe(false);
  });

  it('borne currentLevel entre 1 et le nombre de niveaux, en entier', () => {
    expect(accepts(levelWith(5, 1))).toBe(true);
    expect(accepts(levelWith(5, 5))).toBe(true);
    for (const bad of [0, -1, 2.5, '4']) expect(accepts(levelWith(5, bad))).toBe(false);
  });

  it('signale un niveau marqué au-delà du dernier sur currentLevel', () => {
    const result = AiOverviewPageV8Schema.safeParse(levelWith(3, 4));
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['level', 'currentLevel'],
        message: 'Le niveau marqué dépasse le nombre de niveaux.',
      }),
    ]);
  });
});

interface Meta {
  id?: string;
  description?: string;
  examples?: unknown[];
}

/** Chaque nœud d'un schéma, avec son chemin. */
function walk(schema: z.ZodType, path = '(racine)'): { path: string; schema: z.ZodType }[] {
  const children =
    schema instanceof z.ZodObject
      ? Object.entries(schema.shape as Record<string, z.ZodType>).flatMap(([key, child]) =>
          walk(child, `${path}.${key}`),
        )
      : schema instanceof z.ZodArray
        ? walk(schema.element as z.ZodType, `${path}[]`)
        : [];
  return [{ path, schema }, ...children];
}

const meta = (schema: z.ZodType) => (schema.meta() ?? {}) as Meta;

describe('métadonnées OpenAPI de la page IA v8 (BF-30)', () => {
  it('nomme le schéma de la page', () => {
    expect(meta(AiOverviewPageV8Schema).id).toBe('AiOverviewPageV8');
  });

  it('décrit chaque nœud, avec un exemple valide sur chaque feuille', () => {
    for (const { path, schema } of walk(AiOverviewPageV8Schema)) {
      const { description, examples } = meta(schema);
      expect(description, path).toMatch(/\S/);
      if (schema instanceof z.ZodObject || schema instanceof z.ZodArray) continue;
      expect(examples?.length, path).toBe(1);
      expect(schema.safeParse(examples?.[0]).success, path).toBe(true);
    }
  });

  it('donne un exemple vide à la suite d’un principe, seul texte propre à la v8 facultatif', () => {
    const principle = AiOverviewPageV8Schema.shape.team.shape.principles.element;
    expect(meta(principle.shape.text).examples).toEqual(['']);
  });
});

describe('contenu FR et EN de la page IA v8 (BF-30)', () => {
  const join = ({ lead, emphasis, tail }: typeof page.title) => lead + emphasis + tail;

  it('marque le niveau 4 sur 5, avec quatre étapes et trois réalisations par liste', () => {
    for (const { level, method, examples, product } of [page, aiOverviewPageV8EnExample]) {
      expect([level.levels.length, level.currentLevel]).toEqual([5, 4]);
      expect(method.steps).toHaveLength(4);
      expect(examples.items).toHaveLength(3);
      expect(product.items).toHaveLength(3);
    }
  });

  it('reprend les titres des planches', () => {
    expect(join(page.title)).toBe('L’IA, dans le produit et au quotidien');
    expect(join(aiOverviewPageV8EnExample.title)).toBe('AI, in the product and in my daily work');
    expect(page.method.steps.map((step) => step.title)).toEqual([
      'Cadrer',
      'Déléguer',
      'Vérifier',
      'Décider',
    ]);
  });

  it('met en français les insécables de la ponctuation double et des guillemets (P121-5)', () => {
    const french = JSON.stringify(page);

    // Aucune espace sécable ni absente devant « ; ? ! % » et dans les guillemets.
    expect(french).not.toMatch(/ [:;?!%»]|« /);
    expect(french).not.toMatch(/[^\xa0][;?!%»]|«(?!\xa0)/);
    expect(page.closingQuestion.endsWith('la main ?')).toBe(true);
    expect(JSON.stringify(aiOverviewPageV8EnExample)).not.toContain(' ');
  });
});
