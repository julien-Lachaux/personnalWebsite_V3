// Préloader « sauts en une seule masse » (carte Trello 188, révision de D83) : chaque forme est
// UNE seule silhouette fermée, du cercle posé au carré en l'air. Plus de filet séparé
// (carte 184) : la base reste collée au sol, le corps monte et tire la matière,
// puis la base est aspirée dans le corps. Fonctions pures du temps, sur l'horloge de
// `preloader.js`. Le calcul des formes vient du code de la carte 188, qui fait foi : seuls les
// identifiants, les commentaires et le découpage sont adaptés aux conventions du dépôt.
import {
  envolStart,
  JUMP1_HEIGHT,
  JUMP2_HEIGHT_MAX,
  JUMP2_HEIGHT_MIN,
  PRELOADER_ELASTIC_TIMELINE as TIMELINE,
  shapeState,
  type ShapeSpec,
} from './preloader.js';

/** Silhouette, de haut en bas. La base peut être décalée : l'étirement suit l'axe. */
export interface Blob {
  readonly x: number;
  readonly top: number;
  /** Bas du corps (la tête) et bas de la silhouette (la base) : confondus quand rien ne s'étire. */
  readonly body: number;
  readonly foot: number;
  readonly footX: number;
  /** Demi-largeurs : corps, taille, base. */
  readonly head: number;
  readonly waist: number;
  readonly base: number;
  /** Rondeur des coins, haut puis bas : 1 = cercle, 0 = angle droit. */
  readonly roundTop: number;
  readonly roundFoot: number;
  /** 0 : la goutte est orientée vers son carré ; 1 : elle s'est fondue dedans, tout est droit. */
  readonly settled: number;
  readonly rotation: number;
  readonly opacity: number;
}

export const MORPH = /* @__PURE__ */ Object.freeze({
  /** Fin de l'adhérence de la base au sol, en part du vol. */
  stick: 0.27,
  /** Base entièrement aspirée dans le corps, en part du vol. */
  absorbed: 0.6,
  /** Le corps est devenu carré, en part du vol. */
  square: 0.4,
  /** La forme recommence à s'arrondir avant de toucher le sol, en part du vol. */
  soften: 0.76,
  /** Demi-largeur du col au plus fin, en côtés (environ 6 px en tout pour un carré de 60). */
  neck: 0.05,
  /** Rayon du cercle du bas : quand il se décolle (part du corps), puis quand il est aspiré (en côtés). */
  dropHeld: 0.7,
  dropEnd: 0.17,
  /** Rondeur du carré en l'air (12 % du côté, soit 24 % du demi-côté). */
  cornerAir: 0.24,
  /** 2e saut : la goutte reste au centre plus longtemps, le temps que les carrés s'écartent. */
  splitStick: 0.4,
  splitAbsorbed: 0.74,
  splitSoften: 0.84,
  /** Hauteur restante au plus bas de l'appel. */
  crouch: 0.66,
});

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);
const smooth = (value: number): number => clamp(value) ** 2 * (3 - 2 * clamp(value));
const mix = (from: number, to: number, u: number): number => from + (to - from) * u;
/** Largeur qui compense la hauteur : le volume paraît constant. */
const widen = (height: number, power = 0.8): number => height ** -power;

const TAKEOFF_1 = TIMELINE.rest + TIMELINE.jump1.crouch;
const LAND_1 = TAKEOFF_1 + TIMELINE.jump1.air;
const CROUCH_2 = LAND_1 + TIMELINE.jump1.land;
const TAKEOFF_2 = CROUCH_2 + TIMELINE.jump2.crouch;
const LAND_2 = TAKEOFF_2 + TIMELINE.jump2.air;
/** Dans le rang, les formes s'élargissent moins : elles ne se recouvrent pas. */
const ROW_WIDEN_POWER = 0.4;
/** Décollage du 3e saut, où commence l'étirement d'envol (`envolStart` moins 30 % du vol). */
const takeoff3 = (shape: ShapeSpec): number => envolStart(shape) - 0.3 * TIMELINE.jump3.air;

/** Forme posée, sans étirement : `height` et `width` en côtés. */
const resting = (
  shape: ShapeSpec,
  x: number,
  side: number,
  height: number,
  width: number,
  round: number,
): Blob => ({
  x,
  footX: x,
  top: shape.ground - side * height,
  body: shape.ground,
  foot: shape.ground,
  head: (side * width) / 2,
  waist: (side * width) / 2,
  base: (side * width) / 2,
  roundTop: round,
  roundFoot: round,
  settled: 1,
  rotation: 0,
  opacity: 1,
});

/** Au sol : contact, écrasement amorti (continu avec la chute), puis appel du saut suivant. */
function ground(
  shape: ShapeSpec,
  since: number,
  push: number,
  x: number,
  side: number,
  power = 0.8,
): Blob {
  const angle = (2 * Math.PI * since) / 241.5;
  const landing =
    since < 0
      ? 1
      : 1 + Math.exp(-since / 97.75) * (0.22 * Math.cos(angle) - 0.58 * Math.sin(angle));
  const height = landing * mix(1, MORPH.crouch, smooth(push));
  const round = since < 0 ? 1 : mix(0.75, 1, smooth(since / 103.5));
  return resting(shape, x, side, height, widen(height, power), round);
}

/** Corps en l'air, en px, vers lequel la matière est tirée. */
interface BodyBox {
  readonly x: number;
  readonly top: number;
  readonly bottom: number;
  /** Demi-largeur. */
  readonly half: number;
  readonly round: number;
  readonly rotation?: number;
  readonly opacity?: number;
}

/** Étire la matière entre le corps (`box`, en px) et la base encore au sol. */
function stretched(
  shape: ShapeSpec,
  q: number,
  side: number,
  fromX: number,
  box: BodyBox,
  power = 0.8,
  stick: number = MORPH.stick,
  absorbed: number = MORPH.absorbed,
): Blob {
  const pulled = clamp((q - stick) / (absorbed - stick));
  /** La base adhère encore au sol. */
  const held = pulled === 0;
  /** La base est entièrement aspirée dans le corps. */
  const sunk = pulled === 1;
  const release = pulled ** 1.7 * (2.7 - 1.7 * pulled); // part lentement, arrive sans à-coup
  const free = smooth(q / 0.13); // le haut quitte la forme écrasée
  const top = mix(shape.ground - side * MORPH.crouch, box.top, free);
  const foot = Math.max(mix(shape.ground, box.bottom, release), box.bottom);
  // Tant que la silhouette est moins haute que le corps, elle se redresse seulement ; au-delà, elle s'étire.
  const body = Math.min(top + (box.bottom - box.top), foot);
  const wide = held ? widen(Math.min((foot - top) / side, 1), power) : 1;
  const half = box.half * wide;
  // Sablier : un cercle en bas, un col très fin, le carré en haut. 0 : rien d'étiré.
  const height = Math.max(box.bottom - box.top, 1);
  // La matière passe du cercle au carré : le cercle du bas se réduit, puis se fond dans le corps.
  const drop = mix(
    half * mix(1, MORPH.dropHeld, smooth(q / stick)),
    side * MORPH.dropEnd,
    smooth(pulled / 0.85),
  );
  // Longueur mesurée le long de l'axe goutte vers carré, qui penche quand le carré s'écarte.
  const footX = mix(fromX, box.x, release);
  const axis = Math.hypot(box.x - footX, foot - drop - (top + body) / 2);
  const along = axis + (body - top) / 2 + drop;
  const length = Math.max(along / (held ? side : height) - 1, 0);
  const pinch = sunk ? 0 : smooth(length / mix(1.3, 0.6, release));
  const merged = held ? 0 : sunk ? 1 : 1 - smooth(length / 0.32);
  const head = half * (1 - 0.16 * pinch * (1 - release));
  const base = mix(drop, head, merged);
  return {
    x: box.x,
    footX,
    top,
    body,
    foot,
    head,
    base,
    waist: mix(Math.min(head, base), side * MORPH.neck, pinch),
    roundTop: box.round,
    roundFoot: mix(1, box.round, merged),
    settled: merged,
    rotation: box.rotation ?? 0,
    opacity: box.opacity ?? 1,
  };
}

/** Vol d'un point du sol à un autre. */
function flight(
  shape: ShapeSpec,
  q: number,
  x: readonly [number, number],
  side: readonly [number, number],
  height: number,
  split = false,
): Blob {
  const stick = split ? MORPH.splitStick : MORPH.stick;
  const absorbed = split ? MORPH.splitAbsorbed : MORPH.absorbed;
  const soften = split ? MORPH.splitSoften : MORPH.soften;
  const power = split ? ROW_WIDEN_POWER : 0.8;
  const size = mix(side[0], side[1], q);
  const rise = 4 * height * q * (1 - q);
  // La base rejoint le corps : il se tasse, vibre un peu, puis s'allonge en retombant.
  const after = Math.max(q - (absorbed - 0.08), 0);
  const recoil = -0.42 * Math.exp(-after / 0.13) * Math.sin((2 * Math.PI * after) / 0.3);
  const scaleY = 1 + recoil + 0.22 * Math.max(0, (q - 0.5) * 2) ** 2;
  const round = mix(
    mix(1, MORPH.cornerAir, smooth(q / MORPH.square)),
    0.75,
    smooth((q - soften) / (1 - soften)),
  );
  const bottom = shape.ground - rise;
  return stretched(
    shape,
    q,
    size,
    x[0],
    {
      // À la division, les carrés s'écartent vite puis ralentissent au-dessus de leur place.
      x: mix(x[0], x[1], split ? 1 - (1 - q) ** 1.7 : q),
      top: bottom - size * scaleY,
      bottom,
      half: (size * widen(scaleY, power)) / 2,
      round,
    },
    0.8,
    stick,
    absorbed,
  );
}

/** Silhouette d'une forme à l'instant `t` (ms depuis le départ de la chorégraphie). */
export function blob(t: number, shape: ShapeSpec): Blob {
  const { originX, rowX, square, size } = shape;
  if (t < TAKEOFF_1)
    return ground(shape, -1, (t - TIMELINE.rest) / TIMELINE.jump1.crouch, originX, square);
  if (t < LAND_1)
    return flight(
      shape,
      (t - TAKEOFF_1) / TIMELINE.jump1.air,
      [originX, originX],
      [square, square],
      JUMP1_HEIGHT * square,
    );
  if (t < TAKEOFF_2)
    return ground(shape, t - LAND_1, (t - CROUCH_2) / TIMELINE.jump2.crouch, originX, square);
  if (t < LAND_2) {
    // Plus haut au centre du rang.
    const middle = (shape.count - 1) / 2;
    const near = middle === 0 ? 1 : 1 - Math.abs(shape.index - middle) / middle;
    const height = square * mix(JUMP2_HEIGHT_MIN, JUMP2_HEIGHT_MAX, near);
    return flight(
      shape,
      (t - TAKEOFF_2) / TIMELINE.jump2.air,
      [originX, rowX],
      [square, size],
      height,
      true,
    );
  }
  const leave = takeoff3(shape);
  if (t < leave)
    return ground(
      shape,
      t - LAND_2,
      (t - leave) / TIMELINE.jump3.crouch + 1,
      rowX,
      size,
      ROW_WIDEN_POWER,
    );
  // Envol : trajectoire inchangée (`shapeState`), la base suit le corps jusqu'à y disparaître.
  const state = shapeState(t, shape);
  const q = (t - leave) / TIMELINE.jump3.air;
  // Taille du corps : sans l'à-coup d'étirement du décollage d'aujourd'hui.
  const bodyHeight = mix(size, state.height, smooth(q / 0.3));
  const bodyWidth = mix(size, state.width, smooth(q / 0.3));
  const bottom = state.y + state.height / 2;
  const corner = state.radius / (Math.min(state.width, state.height) / 2 || 1);
  return stretched(
    shape,
    q,
    size,
    rowX,
    {
      x: state.x,
      top: bottom - bodyHeight,
      bottom,
      half: bodyWidth / 2,
      round: t < envolStart(shape) ? mix(1, MORPH.cornerAir, smooth(q / 0.3)) : corner,
      rotation: state.rotation,
      opacity: state.opacity,
    },
    ROW_WIDEN_POWER,
  );
}

/** Arrondi au dixième, en texte, pour le tracé SVG. */
const formatTenth = (value: number): string => String(Math.round(value * 10) / 10);
/** Approximation d'un quart de cercle par une courbe de Bézier cubique. */
const BEZIER_CIRCLE = 0.5523;

/** Contour fermé de la silhouette, rentré de `inset` px ; toujours les mêmes commandes (interpolable). */
export function outline(silhouette: Blob, inset: number): string {
  const top = silhouette.top + inset;
  const groundY = Math.max(silhouette.foot - inset, top);
  const head = Math.max(silhouette.head - inset, 0);
  const bodyHeight = Math.min(Math.max(silhouette.body - inset - top, 0), groundY - top);
  const tail = Math.hypot(groundY - top - bodyHeight, silhouette.footX - silhouette.x);
  const base = Math.max(silhouette.base - inset, 0);
  // Coins : elliptiques quand la forme est ronde, réguliers quand elle est carrée.
  const headCornerMax = Math.min(head, bodyHeight / 2);
  const squareTop = clamp((1 - silhouette.roundTop) / 0.4);
  const cornerX = silhouette.roundTop * mix(head, headCornerMax, squareTop);
  const cornerY = silhouette.roundTop * mix(bodyHeight / 2, headCornerMax, squareTop);
  const footCornerMax = Math.min(base, (groundY - top) / 2);
  const squareFoot = clamp((1 - silhouette.roundFoot) / 0.4);
  const footCornerX = silhouette.roundFoot * mix(base, footCornerMax, squareFoot);
  const footCornerY =
    silhouette.roundFoot *
    mix(mix(bodyHeight / 2, base, clamp(tail / (base + 1))), footCornerMax, squareFoot);
  // La silhouette se calcule droite, le long de l'axe carré vers goutte, puis se place dans la page.
  const center = top + bodyHeight / 2;
  const down = groundY - footCornerY - center;
  const sideFoot = center + Math.hypot(silhouette.footX - silhouette.x, down);
  const foot = sideFoot + footCornerY;
  const tilt =
    Math.atan2(silhouette.x - silhouette.footX, Math.max(down, 1)) *
    (1 - silhouette.settled) *
    smooth((sideFoot - center) / (head + 1));
  const sideTop = Math.min(top + Math.max(cornerY, bodyHeight / 2), sideFoot);
  // Col : à mi-chemin entre le bas du carré et le haut du cercle ; les courbes y arrivent à la verticale.
  const within = (y: number, from: number, to: number): number => Math.min(Math.max(y, from), to);
  const mid = within((top + bodyHeight + foot - 2 * footCornerY) / 2, sideTop, sideFoot);
  // Le col ne se creuse qu'à mesure qu'il a de la hauteur : pas de pli au début.
  const waist = Math.max(
    silhouette.waist - inset,
    Math.min(head, base) - 1.1 * (mid - sideTop),
    0.4,
  );
  const under = within(top + bodyHeight, sideTop, mix(mid, sideTop, 0.4));
  const over = within(foot - 2 * footCornerY, mix(mid, sideFoot, 0.4), sideFoot);
  const centerY = (top + top + bodyHeight) / 2;
  const angle = (silhouette.rotation * Math.PI) / 180;
  const place = (x: number, y: number): string => {
    const dx = x - silhouette.x;
    const dy = y - centerY;
    return `${formatTenth(silhouette.x + dx * Math.cos(angle) - dy * Math.sin(angle))} ${formatTenth(centerY + dx * Math.sin(angle) + dy * Math.cos(angle))}`;
  };
  /** Point du carré : toujours droit. */
  const squarePoint = (dx: number, y: number): string => place(silhouette.x + dx, y);
  /** Point du col ou de la goutte : tourné vers le carré, autour de sa place sur l'axe. */
  const tiltedPoint = (dx: number, y: number, y0: number): string => {
    const u = sideFoot > center ? (y0 - center) / (sideFoot - center) : 0;
    const dy = y - y0;
    return place(
      silhouette.x +
        (silhouette.footX - silhouette.x) * u +
        dx * Math.cos(tilt) -
        dy * Math.sin(tilt),
      center + down * u + dx * Math.sin(tilt) + dy * Math.cos(tilt),
    );
  };
  const neckPoint = (dx: number, y: number): string => tiltedPoint(dx, y, mid);
  const dropPoint = (dx: number, y: number): string => tiltedPoint(dx, y, sideFoot);
  /** Côté droit, du haut vers le bas. */
  const side = (): string[] => [
    `C${squarePoint(head - cornerX + cornerX * BEZIER_CIRCLE, top)} ${squarePoint(head, top + cornerY - cornerY * BEZIER_CIRCLE)} ${squarePoint(head, top + cornerY)}L${squarePoint(head, sideTop)}`,
    `C${squarePoint(head, under)} ${neckPoint(waist, under)} ${neckPoint(waist, mid)}`,
    `C${neckPoint(waist, over)} ${dropPoint(base, mix(sideFoot, over, BEZIER_CIRCLE))} ${dropPoint(base, sideFoot)}`,
    `C${dropPoint(base, sideFoot + footCornerY * BEZIER_CIRCLE)} ${dropPoint(base - footCornerX + footCornerX * BEZIER_CIRCLE, foot)} ${dropPoint(base - footCornerX, foot)}`,
  ];
  // Le côté gauche se parcourt de bas en haut : mêmes courbes, points inversés.
  const back = [
    `C${dropPoint(-(base - footCornerX + footCornerX * BEZIER_CIRCLE), foot)} ${dropPoint(-base, sideFoot + footCornerY * BEZIER_CIRCLE)} ${dropPoint(-base, sideFoot)}`,
    `C${dropPoint(-base, mix(sideFoot, over, BEZIER_CIRCLE))} ${neckPoint(-waist, over)} ${neckPoint(-waist, mid)}`,
    `C${neckPoint(-waist, under)} ${squarePoint(-head, under)} ${squarePoint(-head, sideTop)}`,
    `L${squarePoint(-head, top + cornerY)}C${squarePoint(-head, top + cornerY - cornerY * BEZIER_CIRCLE)} ${squarePoint(-(head - cornerX + cornerX * BEZIER_CIRCLE), top)} ${squarePoint(-(head - cornerX), top)}`,
  ];
  return `M${squarePoint(-(head - cornerX), top)}L${squarePoint(head - cornerX, top)}${side().join('')}L${dropPoint(-(base - footCornerX), foot)}${back.join('')}Z`;
}
