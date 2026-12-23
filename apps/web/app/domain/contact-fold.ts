// Repli de la page en fiche `contact.sh` (D87, carte Trello 182, maquettes
// `design/handoff-v8/contact/`) : les blocs visibles de la page deviennent des blocs pleins, se ratatinent
// en cubes sur une ligne (mosaïque carrée `ceil(√n)` si elle ne tient pas), s'écrasent, sautent en vague,
// puis se posent sur les blocs de la fiche, sans dépassement, avant que la surcouche s'efface. La
// fermeture joue les mêmes images clés à l'envers. Module pur : il reçoit les rectangles relevés dans le
// DOM et rend le plan, puis des images clés (`transform` et `opacity` seulement, technique FLIP) sur
// toute la durée, pour qu'une seule animation par élément se lise dans les deux sens.

import { visiblePart, type Frame, type Rect, type Viewport } from './preloader.js';

/** Couleur d'un cube au départ : navigation (vert), fenêtre (violet), IA et contact (mandarine). */
export type FoldTone = 'nav' | 'window' | 'ai';

/** Bloc de la fiche sur lequel un cube se pose. */
export type FoldRole = 'bar' | 'window' | 'linkedin' | 'email' | 'phone';

/** Bloc de la page relevé dans le DOM, dans l'ordre du document. */
export interface FoldBlock {
  readonly tone: FoldTone;
  readonly rect: Rect;
}

/** Bloc de la fiche relevé dans le DOM. */
export interface FoldTarget {
  readonly role: FoldRole;
  readonly rect: Rect;
}

export interface FoldInput {
  readonly viewport: Viewport;
  /** Côté d'un cube (px), tel que la CSS le donne. */
  readonly size: number;
  /** Écart entre deux cubes (px). */
  readonly gap: number;
  readonly blocks: readonly FoldBlock[];
  readonly targets: readonly FoldTarget[];
}

export interface FoldCube {
  readonly tone: FoldTone;
  readonly role: FoldRole;
  /** Partie visible du bloc de page d'où part le cube. */
  readonly source: Rect;
  /** Place du cube dans le rang ou la mosaïque. */
  readonly cell: Rect;
  /** Partie visible du bloc de la fiche où il se pose. */
  readonly target: Rect;
  /** Hauteur (px) de son saut. */
  readonly lift: number;
}

export interface FoldPlan {
  readonly mosaic: boolean;
  /** Cubes dans l'ordre du rang (de gauche à droite, puis de haut en bas). */
  readonly cubes: readonly FoldCube[];
  /** Ordonnée (px) de la commande affichée sous les cubes. */
  readonly captionTop: number;
}

/**
 * Jalons (ms depuis le clic), d'après les images clés des maquettes (boucle de 8 s ramenée à une passe) :
 * blocs pleins à `appear`, tenus jusqu'à `hold`, cubes en ligne à `row`, écrasement à `squash`, forme
 * rendue à `stand`, départ du saut à `leap`, sommet à `apex`, retour à `ground`, écrasement à `impact`,
 * envol vers la fiche à `takeoff`, pose à `arrive`, surcouche effacée à `end`. Environ 3,5 s, durée à
 * fixer en recette comme pour D83.
 */
export const CONTACT_TIMELINE = Object.freeze({
  appear: 300,
  hold: 500,
  row: 1400,
  squash: 1530,
  stand: 1725,
  leap: 1850,
  apex: 2100,
  ground: 2360,
  impact: 2425,
  takeoff: 2550,
  arrive: 3200,
  end: 3500,
});

/** Fondu simple (ms) sous mouvement réduit, sans cubes. */
export const CONTACT_FADE_MS = 200;

/** Courbe des déplacements, sans dépassement (celle des maquettes). */
export const CONTACT_EASING = 'cubic-bezier(0.5, 0, 0.3, 1)';

/** Écrasement à l'atterrissage (maquettes : 92 × 70 pour un cube de 80), posé sur sa base. */
const SQUASH = { x: 1.15, y: 0.875 };

/** Saut des cubes de rang pair puis impair, en côtés de cube (maquettes : 90 et 70 px pour 80). */
const LIFT = { even: 1.125, odd: 0.875 };

const PREFERRED: Record<FoldRole, FoldTone> = {
  bar: 'nav',
  window: 'window',
  linkedin: 'window',
  email: 'window',
  phone: 'ai',
};

interface Pair {
  readonly block: number;
  readonly tone: FoldTone;
  readonly source: Rect;
  readonly role: FoldRole;
  readonly target: Rect;
}

/**
 * Associe blocs de page et blocs de fiche : chaque bloc de la fiche prend d'abord un bloc de sa couleur,
 * puis un bloc libre ; s'il n'en reste pas, un cube de plus part d'un bloc déjà pris. Les blocs de page
 * sans rôle rejoignent la fenêtre.
 */
function pair(blocks: readonly FoldBlock[], targets: readonly FoldTarget[]): Pair[] {
  const free = blocks.map((_, index) => index);
  const chosen: (number | undefined)[] = targets.map(({ role }) => {
    const at = free.findIndex((index) => blocks[index]!.tone === PREFERRED[role]);
    return at === -1 ? undefined : free.splice(at, 1)[0];
  });
  const make = (block: number, target: FoldTarget): Pair => ({
    block,
    tone: blocks[block]!.tone,
    source: blocks[block]!.rect,
    role: target.role,
    target: target.rect,
  });
  const pairs = targets.map((target, index) => {
    const own = chosen[index] ?? free.shift();
    if (own !== undefined) return make(own, target);
    // Un bloc de sa couleur, sinon un bloc autre que la barre, sinon le premier.
    const same = blocks.findIndex((block) => block.tone === PREFERRED[target.role]);
    const other = same === -1 ? blocks.findIndex((block) => block.tone !== 'nav') : same;
    return make(Math.max(other, 0), target);
  });
  const fallback = targets.find((target) => target.role === 'window') ?? targets[0]!;
  return [...pairs, ...free.map((index) => make(index, fallback))];
}

/** Ordre du rang : celui de la page, le premier cube vert au milieu (à gauche du milieu si pair). */
function ordered(pairs: readonly Pair[]): Pair[] {
  const sorted = [...pairs].sort((a, b) => a.block - b.block);
  const green = sorted.findIndex((entry) => entry.tone === 'nav');
  if (green === -1) return sorted;
  const [nav] = sorted.splice(green, 1);
  sorted.splice(Math.floor(sorted.length / 2), 0, nav!);
  return sorted;
}

/** Places des cubes : une ligne centrée, sinon une mosaïque carrée de `ceil(√n)` colonnes. */
export function foldCells(
  count: number,
  size: number,
  gap: number,
  viewport: Viewport,
): { mosaic: boolean; cells: Rect[] } {
  const span = (n: number): number => n * size + (n - 1) * gap;
  const mosaic = span(count) + 2 * gap > viewport.width;
  const columns = mosaic ? Math.ceil(Math.sqrt(count)) : count;
  const rows = Math.ceil(count / columns);
  const left = (viewport.width - span(columns)) / 2;
  // Maquettes : un peu au-dessus du centre.
  const top = viewport.height / 2 - size / 4 - span(rows) / 2;
  const cells = Array.from({ length: count }, (_, index) => ({
    x: left + (index % columns) * (size + gap),
    y: top + Math.floor(index / columns) * (size + gap),
    width: size,
    height: size,
  }));
  return { mosaic, cells };
}

function visible<T extends { readonly rect: Rect }>(items: readonly T[], viewport: Viewport): T[] {
  return items.flatMap((item) => {
    const rect = visiblePart(item.rect, viewport);
    return rect === null ? [] : [{ ...item, rect }];
  });
}

/** Plan du repli ; `null` quand rien n'est visible d'un côté ou de l'autre (aucune animation). */
export function planFold(input: FoldInput): FoldPlan | null {
  const { viewport, size, gap } = input;
  const blocks = visible(input.blocks, viewport);
  const targets = visible(input.targets, viewport);
  if (blocks.length === 0 || targets.length === 0) return null;
  const pairs = ordered(pair(blocks, targets));
  const { mosaic, cells } = foldCells(pairs.length, size, gap, viewport);
  const last = cells[cells.length - 1]!;
  return {
    mosaic,
    cubes: pairs.map(({ tone, role, source, target }, index) => ({
      tone,
      role,
      source,
      target,
      cell: cells[index]!,
      lift: size * (index % 2 === 0 ? LIFT.even : LIFT.odd),
    })),
    captionTop: last.y + size * 1.75,
  };
}

/** Transformation (origine en haut à gauche) qui montre à `shown` un élément posé sur `own`. */
export function flip(own: Rect, shown: Rect): string {
  return `translate(${shown.x - own.x}px, ${shown.y - own.y}px) scale(${shown.width / own.width}, ${shown.height / own.height})`;
}

const at = (ms: number): number => ms / CONTACT_TIMELINE.end;

/** Image clé à l'instant `ms`. */
function key(ms: number, values: Frame, easing = 'linear'): Frame {
  return { offset: at(ms), easing, ...values };
}

/** Bloc plein posé sur le bloc de page : il apparaît, puis se ratatine jusqu'à sa place dans le rang. */
export function sourceFrames(cube: FoldCube): Frame[] {
  const { appear, hold, row, end } = CONTACT_TIMELINE;
  const still = flip(cube.source, cube.source);
  const small = flip(cube.source, cube.cell);
  return [
    key(0, { opacity: 0, transform: still }),
    key(appear, { opacity: 1, transform: still }),
    key(hold, { opacity: 1, transform: still }, CONTACT_EASING),
    key(row, { opacity: 1, transform: small }),
    key(row, { opacity: 0, transform: small }),
    key(end, { opacity: 0, transform: small }),
  ];
}

/** Cube dans le rang : écrasement à l'atterrissage, petit saut, écrasement, puis relève. */
export function rowFrames(cube: FoldCube): Frame[] {
  const { row, squash, stand, leap, apex, ground, impact, takeoff, end } = CONTACT_TIMELINE;
  const { cell } = cube;
  const flat = flip(cell, {
    x: cell.x - (cell.width * (SQUASH.x - 1)) / 2,
    y: cell.y + cell.height * (1 - SQUASH.y),
    width: cell.width * SQUASH.x,
    height: cell.height * SQUASH.y,
  });
  const rest = flip(cell, cell);
  const high = flip(cell, { ...cell, y: cell.y - cube.lift });
  const shown = (ms: number, transform: string, easing = CONTACT_EASING): Frame =>
    key(ms, { opacity: 1, transform }, easing);
  return [
    key(0, { opacity: 0, transform: rest }),
    key(row, { opacity: 0, transform: rest }),
    shown(row, rest),
    shown(squash, flat),
    shown(stand, rest),
    shown(leap, rest),
    shown(apex, high),
    shown(ground, rest),
    shown(impact, flat),
    shown(takeoff, rest),
    key(takeoff, { opacity: 0, transform: rest }),
    key(end, { opacity: 0, transform: rest }),
  ];
}

/** Cube posé sur le bloc de la fiche : il part du rang et arrive à l'identité, sans dépasser. */
export function targetFrames(cube: FoldCube): Frame[] {
  const { takeoff, arrive, end } = CONTACT_TIMELINE;
  const small = flip(cube.target, cube.cell);
  const still = flip(cube.target, cube.target);
  return [
    key(0, { opacity: 0, transform: small }),
    key(takeoff, { opacity: 0, transform: small }),
    key(takeoff, { opacity: 1, transform: small }, CONTACT_EASING),
    key(arrive, { opacity: 1, transform: still }),
    key(end, { opacity: 1, transform: still }),
  ];
}

/** Couleur de départ posée sur le cube en vol, qui cède la place à son aspect final. */
export function toneFrames(): Frame[] {
  const { takeoff, arrive, end } = CONTACT_TIMELINE;
  return [
    key(0, { opacity: 1 }),
    key(takeoff, { opacity: 1 }, CONTACT_EASING),
    key(arrive, { opacity: 0 }),
    key(end, { opacity: 0 }),
  ];
}

/** Voile de fond : la page disparaît sous les blocs pleins. */
export function veilFrames(): Frame[] {
  const { appear, hold, end } = CONTACT_TIMELINE;
  return [
    key(0, { opacity: 0 }),
    key(appear, { opacity: 0 }),
    key(hold, { opacity: 1 }),
    key(end, { opacity: 1 }),
  ];
}

/** Commande sous les cubes, montrée et cachée d'un coup : un texte jamais à demi opaque. */
export function captionFrames(): Frame[] {
  const { row, takeoff, end } = CONTACT_TIMELINE;
  return [
    key(0, { opacity: 0 }),
    key(row, { opacity: 0 }),
    key(row, { opacity: 1 }),
    key(takeoff, { opacity: 1 }),
    key(takeoff, { opacity: 0 }),
    key(end, { opacity: 0 }),
  ];
}

/** La surcouche entière s'efface une fois les cubes posés et révèle la fiche en place. */
export function overlayFrames(): Frame[] {
  const { arrive, end } = CONTACT_TIMELINE;
  return [key(0, { opacity: 1 }), key(arrive, { opacity: 1 }), key(end, { opacity: 0 })];
}

/** La fiche, sous la surcouche, ne paraît qu'à la pose des cubes (et disparaît là à la fermeture). */
export function dialogFrames(): Frame[] {
  const { arrive, end } = CONTACT_TIMELINE;
  return [
    key(0, { opacity: 0 }),
    key(arrive, { opacity: 0 }),
    key(arrive, { opacity: 1 }),
    key(end, { opacity: 1 }),
  ];
}
