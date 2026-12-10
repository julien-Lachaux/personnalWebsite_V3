import { describe, expect, it } from 'vitest';

import { aiOverviewPageFrExample as page } from './ai-overview.fixtures.js';
import { AiOverviewPagePartsSchema, AiOverviewPageSchema } from './ai-overview.page.js';

const PART_KEYS = ['method', 'team', 'guardrails', 'tools', 'example', 'level', 'product'] as const;

type Json = string | number | Json[] | { [key: string]: Json };
type Path = (string | number)[];

const { title: _title, intro: _intro, closingQuestion: _closing, ...parts } = page;

/** Copie profonde de `root` où la valeur au chemin `path` est remplacée par `value`. */
function withValue(root: unknown, path: Path, value: unknown): unknown {
  const copy = structuredClone(root) as Record<string | number, unknown>;
  let node = copy;
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>;
  node[path.at(-1)!] = value;
  return copy;
}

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

const nodes = collect(page);
const strings = nodes.filter((n) => n.kind === 'string' && n.path.at(-1) !== 'tail');
const tails = nodes.filter((n) => n.path.at(-1) === 'tail');
const arrays = nodes.filter((n) => n.kind === 'array');
const objects = nodes.filter((n) => n.kind === 'object');

const show = (path: Path) => path.join('.') || '(page)';

function levelWith(levels: number, currentLevel: unknown): unknown {
  return withValue(
    withValue(page, ['level', 'levels'], page.level.levels.slice(0, levels)),
    ['level', 'currentLevel'],
    currentLevel,
  );
}

describe('AiOverviewPageSchema (BF-19)', () => {
  it('accepte la page FR, telle quelle', () => {
    expect(AiOverviewPageSchema.parse(page)).toEqual(page);
  });

  it('parcourt toute la page (garde-fou des tests génériques)', () => {
    expect(strings.length).toBe(171);
    expect(tails.map((n) => show(n.path))).toEqual(['title.tail', 'team.checks.conclusion.tail']);
    expect(arrays.length).toBe(22);
    expect(objects.length).toBe(73);
  });

  it.each(strings.map((n) => [show(n.path), n.path] as const))('refuse %s vide', (_, path) => {
    expect(AiOverviewPageSchema.safeParse(withValue(page, path, '')).success).toBe(false);
  });

  it.each(tails.map((n) => [show(n.path), n.path] as const))(
    'accepte %s vide, refuse un nombre',
    (_, path) => {
      expect(AiOverviewPageSchema.safeParse(withValue(page, path, '')).success).toBe(true);
      expect(AiOverviewPageSchema.safeParse(withValue(page, path, 1)).success).toBe(false);
    },
  );

  it.each(arrays.map((n) => [show(n.path), n.path] as const))('refuse %s vide', (_, path) => {
    expect(AiOverviewPageSchema.safeParse(withValue(page, path, [])).success).toBe(false);
  });

  it.each(objects.map((n) => [show(n.path), n.path] as const))(
    'refuse une clé inconnue dans %s',
    (_, path) => {
      expect(
        AiOverviewPageSchema.safeParse(withValue(page, [...path, 'inconnue'], 'x')).success,
      ).toBe(false);
    },
  );

  it.each(objects.map((n) => [show(n.path), n.path] as const))(
    'exige chaque clé de %s',
    (_, path) => {
      const node = path.reduce<unknown>(
        (acc, key) => (acc as Record<string | number, unknown>)[key],
        page,
      ) as Record<string, unknown>;
      for (const key of Object.keys(node)) {
        const copy = structuredClone(node);
        delete copy[key];
        const root = path.length === 0 ? copy : withValue(page, path, copy);
        expect(AiOverviewPageSchema.safeParse(root).success, `${show(path)}.${key}`).toBe(false);
      }
    },
  );

  it('exige au moins deux niveaux', () => {
    expect(AiOverviewPageSchema.safeParse(levelWith(2, 2)).success).toBe(true);
    expect(AiOverviewPageSchema.safeParse(levelWith(1, 1)).success).toBe(false);
  });

  it('borne currentLevel entre 1 et le nombre de niveaux, en entier', () => {
    expect(AiOverviewPageSchema.safeParse(levelWith(5, 1)).success).toBe(true);
    expect(AiOverviewPageSchema.safeParse(levelWith(5, 5)).success).toBe(true);
    expect(AiOverviewPageSchema.safeParse(levelWith(5, 0)).success).toBe(false);
    expect(AiOverviewPageSchema.safeParse(levelWith(5, -1)).success).toBe(false);
    expect(AiOverviewPageSchema.safeParse(levelWith(5, 2.5)).success).toBe(false);
    expect(AiOverviewPageSchema.safeParse(levelWith(5, '4')).success).toBe(false);
    expect(AiOverviewPageSchema.safeParse(levelWith(3, 3)).success).toBe(true);
  });

  it('signale un niveau marqué au-delà du dernier sur currentLevel', () => {
    const result = AiOverviewPageSchema.safeParse(levelWith(3, 4));
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['level', 'currentLevel'],
        message: 'Le niveau marqué dépasse le nombre de niveaux.',
      }),
    ]);
  });

  it.each([
    ['sans protocole', 'github.com/example'],
    ['texte', 'pas une adresse'],
    ['javascript:', 'javascript:alert(1)'],
    ['mailto:', 'mailto:contact@example.org'],
  ])('refuse une source %s', (_, url) => {
    const invalid = withValue(page, ['example', 'source', 'url'], url);
    expect(AiOverviewPageSchema.safeParse(invalid).success).toBe(false);
  });

  it('accepte une source http', () => {
    const http = withValue(page, ['example', 'source', 'url'], 'http://example.org/depot');
    expect(AiOverviewPageSchema.safeParse(http).success).toBe(true);
  });
});

describe('AiOverviewPagePartsSchema (BF-19)', () => {
  it('accepte les sept parties seules, comme la page', () => {
    expect(AiOverviewPagePartsSchema.parse(parts)).toEqual(parts);
    expect(Object.keys(AiOverviewPagePartsSchema.shape)).toEqual(PART_KEYS);
    for (const key of PART_KEYS) {
      expect(AiOverviewPagePartsSchema.shape[key]).toBe(AiOverviewPageSchema.shape[key]);
    }
  });

  it.each(PART_KEYS)('exige %s', (key) => {
    const copy: Partial<typeof parts> = { ...parts };
    delete copy[key];
    expect(AiOverviewPagePartsSchema.safeParse(copy).success).toBe(false);
  });

  it('refuse les champs de la page hors parties (objet strict)', () => {
    expect(AiOverviewPagePartsSchema.safeParse({ ...parts, intro: page.intro }).success).toBe(
      false,
    );
    expect(AiOverviewPagePartsSchema.safeParse(page).success).toBe(false);
  });

  it('valide le niveau marqué dans les parties seules', () => {
    const tooHigh = withValue(parts, ['level', 'currentLevel'], 6);
    expect(AiOverviewPagePartsSchema.safeParse(tooHigh).success).toBe(false);
  });
});
