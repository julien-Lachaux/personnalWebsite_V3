// Préloader « sauts en une seule masse » (D83 révisée, cartes 184 et 188) : la navigation (carré vert)
// fait deux sauts, se divise en un rang de formes, une par fenêtre (violets, orange pour l'IA), qui
// s'envolent chacune vers sa cible. Module pur : il reçoit les rectangles relevés dans le DOM
// (navigation, fenêtres, blocs mobiles), rend le plan du rang et conserve la trajectoire de départ et
// d'envol utilisée par `preloader-morph.ts`. Rien n'y dépend d'une largeur d'écran écrite en dur : la
// variante suit la position de la navigation affichée (en bas : mobile ; en haut ou absente : bureau).
// `PRELOADER_TIMELINE`, `splitFrames` et les constantes voisines viennent de la première version : sans
// appel en production, gardés tant que leurs tests (`preloader-prototype.spec.ts`) les importent.
// `@__PURE__` : le paquet de l'accueil écarte ainsi les constantes gelées que rien n'y utilise.

/** Rectangle en pixels CSS, relatif à la fenêtre du navigateur (`getBoundingClientRect`). */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Taille de la fenêtre du navigateur. */
export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** Fenêtre de la page relevée dans le DOM ; `ai` : fenêtre `ia.md` (carré orange). */
export interface PreloaderWindow {
  readonly rect: Rect;
  readonly ai: boolean;
}

/** Blocs de la page en disposition mobile, relevés dans le DOM ; absent : bloc non rendu. */
export interface PreloaderBlocks {
  readonly header?: Rect; // .mobile-header
  readonly actions?: Rect; // .action-bar
  readonly tabs?: Rect; // .bottom-nav
  readonly section?: Rect; // .app-shell__main
}

/** Superposition pendant l'envol en mobile. */
export type PreloaderLayer = 'front' | 'bar' | 'back';

/** Couleur d'un carré : navigation (vert, pastille « senior »), fenêtre (violet), IA (orange). */
export type SquareTone = 'nav' | 'window' | 'ai';

/** Variante : navigation en bas (mobile) ou en haut (bureau). */
export type PreloaderLayout = 'mobile' | 'desktop';

/** Ce que le composant relève dans le DOM au montage. */
export interface PreloaderInput {
  readonly viewport: Viewport;
  /** Côté du carré central (px), tel que la CSS l'affiche avant le montage. */
  readonly square: number;
  /** Éléments de la navigation affichés (barre du haut, ou barre d'actions et onglets du bas). */
  readonly nav: readonly Rect[];
  /** Fenêtres de la page, dans l'ordre du DOM (ordre de lecture). */
  readonly windows: readonly PreloaderWindow[];
  /** Blocs de l'interface en mobile ; ignorés au bureau. */
  readonly blocks?: PreloaderBlocks;
}

/** Un carré du rang. */
export interface PlannedSquare {
  readonly tone: SquareTone;
  /** Décalage horizontal (px) de sa place dans le rang par rapport au carré central. */
  readonly offset: number;
  /** Hauteur (px) de son saut vers sa place. */
  readonly jump: number;
  /** Cible visible (px, rognée à la fenêtre du navigateur) ; `null` : le carré tourne et disparaît. */
  readonly target: Rect | null;
  /** Superposition en mobile ; absent sans cible et au bureau. */
  readonly layer?: PreloaderLayer;
}

/** Plan de l'animation. */
export interface PreloaderPlan {
  readonly layout: PreloaderLayout;
  /** Échelle du rang (≤ 1) : réduit pour tenir dans la largeur de l'écran. */
  readonly scale: number;
  /** Carrés dans l'ordre du rang, de gauche à droite. */
  readonly squares: readonly PlannedSquare[];
}

/**
 * Jalons de l'animation, en ms depuis le début du chargement de la page (origine de
 * `document.timeline`), chorégraphie de la recette de Julien du 17 déc. 2026 :
 * - `intro` : fin de l'attente (167 ms) et des deux sauts complets du carré vert sur place, 667 ms chacun
 *   (CSS, `--dur-preloader-intro` de motion.css) ;
 * - `land` : saut de division, les carrés sortent du vert en l'air, retombent en rang et s'écrasent ;
 * - `vanish` : fin de la disparition des carrés sans cible (mobile) ;
 * - `caption` : texte du bas effacé ;
 * - `arrive` : fin du vol et de l'étirement vers les cibles (le dernier carré finit 30 ms × rang après) ;
 * - `fade` puis `end` : fondu de la surcouche. environ 3,7 s en tout (D83).
 */
export const PRELOADER_TIMELINE = /* @__PURE__ */ Object.freeze({
  intro: 1500,
  land: 2500,
  caption: 2625,
  vanish: 2875,
  arrive: 3330,
  fade: 3515,
  end: 3705,
});

/** Nombre de caractères de la commande tapée sous l'animation (`npm run julien-lachaux --cv`). */
export const PRELOADER_COMMAND_LENGTH = 27;

/** Décalage (ms) entre deux carrés du rang, le vert d'abord (maquettes : 0,03 s).
 * Première version seulement : l'animation élastique a son propre décalage,
 * `PRELOADER_ELASTIC_STAGGER`. */
export const PRELOADER_STAGGER = 30;

/**
 * Fermeture de secours (ms depuis le chargement) : le script de tête retire le marqueur même si
 * l'animation n'a pas fini ou ne s'est jamais lancée (application non chargée). Fin du fondu plus
 * 500 ms de marge (D83).
 */
export const PRELOADER_MAX_MS = 4205;

/** Classe posée sur `<html>` par le script de tête tant que la surcouche est affichée. */
export const PRELOADER_CLASS = 'preloading';

/** Écart entre deux carrés du rang, en fraction du côté (maquettes : 30/80 au bureau, 12/60 mobile). */
const GAP_RATIO: Record<PreloaderLayout, number> = { desktop: 0.375, mobile: 0.2 };

/** Plus petit rectangle qui contient tous ceux donnés ; `null` sans rectangle. */
export function unionRect(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Partie d'un rectangle visible dans la fenêtre du navigateur ; `null` si rien n'en est visible. */
export function visiblePart(rect: Rect, viewport: Viewport): Rect | null {
  const left = Math.max(rect.x, 0);
  const top = Math.max(rect.y, 0);
  const right = Math.min(rect.x + rect.width, viewport.width);
  const bottom = Math.min(rect.y + rect.height, viewport.height);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Variante : la navigation visible est-elle dans la moitié basse de l'écran ? */
export function preloaderLayout(nav: Rect | null, viewport: Viewport): PreloaderLayout {
  if (nav === null) return 'desktop';
  return nav.y + nav.height / 2 > viewport.height / 2 ? 'mobile' : 'desktop';
}

/**
 * Hauteur du saut, en côtés de carré, selon la distance au milieu du rang (maquettes : 90, 70 et 50 px
 * pour un carré de 80 au bureau ; 100, 75 et 50 px pour un carré de 60 en mobile).
 */
const JUMP: Record<PreloaderLayout, { top: number; step: number }> = {
  desktop: { top: 1.25, step: 0.25 },
  mobile: { top: 5 / 3, step: 5 / 12 },
};

/** Hauteur du saut d'un carré, d'autant plus bas qu'il est loin du milieu du rang. */
function jumpHeight(square: number, distance: number, layout: PreloaderLayout): number {
  const { top, step } = JUMP[layout];
  return square * Math.max(0.5, top - step * distance);
}

/** Attribue les blocs visibles aux carrés du rang mobile, sans changer leur ordre. */
function mobileTargets(
  row: readonly { readonly tone: SquareTone }[],
  input: PreloaderInput,
  nav: Rect | null,
  green: number,
  opened: number | undefined,
): Pick<PlannedSquare, 'tone' | 'target' | 'layer'>[] {
  const visible = (rect: Rect | undefined): Rect | null =>
    rect === undefined ? null : visiblePart(rect, input.viewport);
  const actions = visible(input.blocks?.actions);
  const violets = row.flatMap((square, index) =>
    square.tone === 'window' && index !== opened ? [index] : [],
  );
  const left = violets[0];
  const right = actions !== null && violets.length > 1 ? violets.at(-1) : undefined;
  const targets = new Map<number | undefined, { target: Rect; layer: PreloaderLayer }>();
  const assign = (index: number | undefined, target: Rect | null, layer: PreloaderLayer): void => {
    if (target !== null) targets.set(index, { target, layer });
  };
  assign(green, actions ?? nav, 'front');
  assign(opened, visible(input.blocks?.section), 'back');
  assign(left, visible(input.blocks?.header), 'bar');
  assign(right, visible(input.blocks?.tabs), 'bar');
  return row.map((square, index) => ({ tone: square.tone, target: null, ...targets.get(index) }));
}

/**
 * Plan de l'animation : un carré par fenêtre et un pour la navigation, le vert au milieu du rang (à gauche
 * du milieu pour un nombre pair), les fenêtres dans l'ordre du DOM autour de lui. En mobile, le carré de la
 * section affichée se pose juste à droite du vert et `mobileTargets` attribue les blocs visibles. Ailleurs,
 * chaque carré vise la partie visible de sa fenêtre (la navigation : l'ensemble de ses éléments visibles) ;
 * un carré dont la fenêtre n'est pas visible tourne et disparaît.
 */
export function planPreloader(input: PreloaderInput): PreloaderPlan {
  const { viewport, square } = input;
  const nav = unionRect(input.nav.flatMap((rect) => visiblePart(rect, viewport) ?? []));
  const layout = preloaderLayout(nav, viewport);
  const gap = square * GAP_RATIO[layout];
  const count = input.windows.length + 1;
  const green = Math.floor(input.windows.length / 2);
  const width = count * square + (count - 1) * gap;
  const scale = Math.min(1, (viewport.width - 2 * gap) / width);
  const step = (square + gap) * scale;
  const windows = input.windows.map((window): { tone: SquareTone; target: Rect | null } => ({
    tone: window.ai ? 'ai' : 'window',
    target: visiblePart(window.rect, viewport),
  }));
  const shown = layout === 'mobile' ? windows.filter((window) => window.target) : [];
  const rest = windows.filter((window) => !shown.includes(window));
  const row = [
    ...rest.slice(0, green),
    { tone: 'nav' as const, target: nav },
    ...shown,
    ...rest.slice(green),
  ];
  const targeted =
    layout === 'mobile'
      ? mobileTargets(row, input, nav, green, shown.length > 0 ? green + 1 : undefined)
      : row;
  const middle = (count - 1) / 2;
  return {
    layout,
    scale,
    squares: targeted.map((entry, index) => ({
      ...entry,
      offset: (index - middle) * step,
      jump: jumpHeight(square * scale, Math.abs(index - middle), layout),
    })),
  };
}

/** Image clé de l'API Web Animations. */
export type Frame = Readonly<Record<string, string | number>>;

/**
 * Repères du saut de division (de `intro` à `land`), en fraction de la phase : écrasement d'appel,
 * étirement au décollage, sommet où les carrés sortent du vert (`split`), carrés écartés au-dessus de
 * leurs places (`spread`), atterrissage, écrasement. Avant `split`, tous ont la même trajectoire.
 */
const SPLIT_SPAN = PRELOADER_TIMELINE.land - PRELOADER_TIMELINE.intro;
export const SPLIT_OFFSETS = /* @__PURE__ */ Object.freeze({
  crouch: 150 / SPLIT_SPAN,
  stretch: 242 / SPLIT_SPAN,
  split: 433 / SPLIT_SPAN,
  spread: 683 / SPLIT_SPAN,
  touch: 833 / SPLIT_SPAN,
  squash: 900 / SPLIT_SPAN,
});

/**
 * Courbes du saut de division, par segment : la vitesse ne retombe à zéro qu'aux vrais points de
 * rebroussement (fond de l'écrasement d'appel, sommet, forme rendue). Aux autres images clés, la pente de
 * sortie d'un segment est celle d'entrée du suivant. Montée qui ralentit, descente qui accélère.
 */
const JUMP_EASING = /* @__PURE__ */ Object.freeze({
  crouch: 'cubic-bezier(0.45, 0, 0.55, 1)',
  push: 'cubic-bezier(0.333, 0, 0.667, 0.687)',
  rise: 'cubic-bezier(0.333, 0.424, 0.667, 0.76)',
  apex: 'cubic-bezier(0.333, 0.667, 0.667, 1)',
  fall: 'cubic-bezier(0.333, 0, 0.667, 0.333)',
  impact: 'cubic-bezier(0.13, 1, 0.5, 1)',
  recover: 'cubic-bezier(0.45, 0, 0.55, 1)',
});

/** Étirement au contact du sol, avant l'écrasement : le carré ne s'aplatit pas en l'air. */
const CONTACT = { x: 0.9, y: 1.12 };

/** Écrasement à l'atterrissage (maquettes : 93 × 70 pour un carré de 80), posé sur sa base. */
const SQUASH = { x: 1.1625, y: 0.875 };

/** Taille d'un carré à sa naissance, rapportée à celle du vert : il tient derrière lui, ombre comprise. */
const BIRTH_SCALE = 0.8;

/**
 * Saut de division (de `intro` à `land`) : le vert s'écrase, s'étire et saute ; les autres carrés font la
 * même trajectoire, cachés derrière lui (le composant ne les montre qu'à `split`), sortent de lui au
 * sommet, s'en écartent jusqu'au-dessus de leur place dans le rang, retombent, s'écrasent sur leur base
 * et reprennent leur forme. `transform` seulement.
 */
export function splitFrames(square: PlannedSquare, scale: number): Frame[] {
  const at = (x: number, y: string, sx: number, sy: number): string =>
    `translate(${x}px, ${y}) scale(${sx}, ${sy})`;
  const born = (square.tone === 'nav' ? 1 : BIRTH_SCALE) * scale;
  // Base au sol, étiré ou écrasé : le centre se décale de la moitié de la hauteur gagnée ou perdue.
  const grounded = (sy: number): string => `${(scale * (1 - sy) * 100) / 2}%`;
  return [
    { offset: 0, transform: at(0, '0%', 1, 1), easing: JUMP_EASING.crouch },
    { offset: SPLIT_OFFSETS.crouch, transform: at(0, '10%', 1.2, 0.8), easing: JUMP_EASING.push },
    {
      offset: SPLIT_OFFSETS.stretch,
      transform: at(0, '-27.5%', 0.8375, 1.2),
      easing: JUMP_EASING.rise,
    },
    { offset: SPLIT_OFFSETS.split, transform: at(0, '-85%', born, born), easing: JUMP_EASING.apex },
    {
      offset: SPLIT_OFFSETS.spread,
      transform: at(square.offset, `${-square.jump}px`, scale, scale),
      easing: JUMP_EASING.fall,
    },
    {
      offset: SPLIT_OFFSETS.touch,
      transform: at(square.offset, grounded(CONTACT.y), CONTACT.x * scale, CONTACT.y * scale),
      easing: JUMP_EASING.impact,
    },
    {
      offset: SPLIT_OFFSETS.squash,
      transform: at(square.offset, grounded(SQUASH.y), SQUASH.x * scale, SQUASH.y * scale),
      easing: JUMP_EASING.recover,
    },
    { offset: 1, transform: at(square.offset, '0px', scale, scale) },
  ];
}

/* =====================================================================
 * Préloader « sauts en une seule masse » (cartes Trello 184 et 188) :
 * fonctions pures du temps pour le départ, l'envol du 3e saut et les pastilles néon.
 * ===================================================================== */

/** Jalons du préloader élastique, en ms depuis le début du chargement.
 * Table « Après » de la carte 188 : toute la chorégraphie est ralentie de 15 %. */
export const PRELOADER_ELASTIC_TIMELINE = /* @__PURE__ */ Object.freeze({
  /** Repos avant le premier saut. */
  rest: 230,
  /** Saut 1 (cercle vert seul) : appel, vol, atterrissage. */
  jump1: Object.freeze({ crouch: 138, air: 644, land: 345 }),
  /** Saut 2 (division) : appel, vol, atterrissage. */
  jump2: Object.freeze({ crouch: 138, air: 713, land: 345 }),
  /** Saut 3, envol : appel, vol de décollage (pas d'atterrissage). */
  jump3: Object.freeze({ crouch: 115, air: 552 }),
  /** Envol vers la cible, en gardant la vitesse du saut. */
  flyToWindow: 828,
  /** Effacement d'un coup de la commande tapée (début de son fondu dans `gen2.py`). */
  captionOff: 2875,
  /** Fondu de la surcouche. */
  fadeStart: 3864,
  fadeEnd: 4485,
  /** Pastilles néon : début de l'allumage, durée, écart « senior ». */
  neonStart: 4428,
  neonDuration: 1495,
  neonGap: 322,
  /** Disparition des formes sans cible en mobile : rotation, rétrécissement. */
  vanishMobile: 632.5,
});

/** Décalage (ms) entre deux formes du rang dans l'animation élastique (carte 188 : 34,5 ms).
 * Constante propre à cette animation : `PRELOADER_STAGGER`, utilisé par la première version,
 * ne change pas. */
export const PRELOADER_ELASTIC_STAGGER = 34.5;

/** Fermeture de secours : 5,485 s, soit 1 000 ms après la fin du fondu (décision de Julien du
 * 27 déc. 2026, lot 156, carte 188). */
export const PRELOADER_ELASTIC_MAX_MS = 5485;

/** Départ de la chorégraphie sur l'horloge du document : le montage, avancé si la fermeture de
 * secours ne laisse plus le temps de jouer le fondu en entier. */
export function choreographyOrigin(now: number): number {
  return Math.min(now, PRELOADER_ELASTIC_MAX_MS - PRELOADER_ELASTIC_TIMELINE.fadeEnd);
}

/** Hauteur du saut 1, en côtés de carré. */
export const JUMP1_HEIGHT = 2.4;
/** Hauteur du saut 2, en côtés de carré (selon la place dans le rang). */
export const JUMP2_HEIGHT_MIN = 2.2;
/** Hauteur du saut 2, en côtés de carré (au centre du rang). */
export const JUMP2_HEIGHT_MAX = 3.0;
/** Hauteur du vol de décollage du saut 3, en côtés de carré. */
export const JUMP3_HEIGHT = 1.5;
/** Amplitude maximale des petits arcs en envol, en côtés de carré. */
export const ARC_MAX = 2.2;
/** Part de la distance utilisée pour l'amplitude des petits arcs. */
export const ARC_RATIO = 0.18;
/** Rayon de la forme au sol, en fraction du côté. */
export const RADIUS_GROUND = 0.5;
/** Rayon de la forme en l'air, en fraction du côté. */
export const RADIUS_AIR = 0.12;
/** Étirement vertical max au sommet du vol, en fraction du côté. */
export const STRETCH_APEX = 0.38;

/** État d'une forme à un instant t de sa phase (px, degrés, opacité 0-1). */
export interface FormState {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly rotation: number;
  readonly opacity: number;
}

/** Fraction du parcours (0 à 1) avec une courbe smoothstep. */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Parabole de vol : montée qui ralentit vers le sommet, descente qui accélère.
 * Retourne le décalage Y (négatif = vers le haut) et la vitesse normalisée v (1 = haut, -1 = bas).
 * t en ms, height en côtés de carré. */
export function jumpArc(
  t: number,
  duration: number,
  height: number,
): {
  readonly translateY: number;
  readonly v: number;
} {
  const q = Math.min(Math.max(t / duration, 0), 1);
  const v = 1 - 2 * q; // vitesse normalisée : +1 au départ, 0 au sommet, -1 à l'arrivée
  const translateY = -4 * height * q * (1 - q);
  return { translateY, v };
}

/** Étirement vertical selon la vitesse (ressort amorti) au cours du vol.
 * Retourne les facteurs scaleX, scaleY. t en ms, height en côtés de carré. */
export function stretchState(
  t: number,
  duration: number,
  _height: number,
): {
  readonly scaleX: number;
  readonly scaleY: number;
} {
  const q = Math.min(Math.max(t / duration, 0), 1);
  const v = 1 - 2 * q;
  // Étirement vertical : fort au sommet, nul au sol ; amorti exponenentiellement.
  const stretch =
    STRETCH_APEX * Math.exp(-q / 0.2) * Math.cos((2 * Math.PI * q) / 0.45) +
    0.28 * Math.pow(Math.max(0, -v), 2);
  // À la descente, on étire selon la vitesse ; à la montée, on compresse légèrement.
  const scaleY = 1 + stretch;
  const scaleX = 1 - 0.6 * stretch;
  return { scaleX, scaleY };
}

/** Rayon de la forme selon la progression du vol : cercle au sol (S/2), carré en l'air (12% de S).
 * La transition a lieu dans les 30 premiers % de chaque vol. t en ms. */
export function radiusState(t: number, duration: number, square: number): number {
  const q = Math.min(Math.max(t / duration, 0), 1);
  const m = smoothstep(Math.min(q / 0.3, 1));
  return RADIUS_AIR * square + (RADIUS_GROUND - RADIUS_AIR) * square * (1 - m);
}

/** Envol vers une cible plus basse : chute avec gravité.
 * v0 : vitesse initiale vers le haut (px/ms, négative). distY : déplacement vertical (px, positif vers le bas).
 * Retourne x, y (départ = 0). t en ms. */
export function fallState(
  t: number,
  duration: number,
  v0: number,
  distY: number,
): { readonly x: number; readonly y: number } {
  const u = Math.min(Math.max(t / duration, 0), 1);
  const T = duration;
  // y = y0 + v0*T*u + (distY - v0*T) * u^2  (accélération constante vers le bas)
  const y = v0 * T * u + (distY - v0 * T) * u * u;
  const x = 0;
  return { x, y };
}

/** Envol vers une cible plus haute : courbe de Hermite.
 * p0, p1 : positions de départ et d'arrivée (px). v0, v1 : vitesses de départ et d'arrivée (px/ms).
 * Retourne x (interpolation smoothstep) et y (Hermite). t en ms. */
export function hermiteState(
  t: number,
  duration: number,
  p0: number,
  p1: number,
  v0: number,
  v1: number,
): { readonly x: number; readonly y: number } {
  const u = Math.min(Math.max(t / duration, 0), 1);
  const T = duration;
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
  const h10 = u ** 3 - 2 * u ** 2 + u;
  const h01 = -2 * u ** 3 + 3 * u ** 2;
  const h11 = u ** 3 - u ** 2;
  const y = h00 * p0 + h10 * T * v0 + h01 * p1 + h11 * T * v1;
  const x = smoothstep(u) * (p1 - p0);
  return { x, y };
}

/** Petit arc perpendiculaire en sinus, sens alterné.
 * amplitude : 18 % de la distance (au plus 2,2 S). sens = +1 ou -1. t en ms. */
export function arcState(
  t: number,
  duration: number,
  amplitude: number,
  sens: number,
): { readonly x: number; readonly y: number } {
  const u = Math.min(Math.max(t / duration, 0), 1);
  const arc = amplitude * Math.sin(Math.PI * u);
  return { x: sens === 1 ? arc : -arc, y: 0 };
}

/** Forme du rang : ce qu'il faut pour connaître son état à tout instant. */
export interface ShapeSpec {
  /** Place dans le rang, de gauche à droite (décale le 3e saut, alterne le sens des arcs). */
  readonly index: number;
  readonly count: number;
  /** La navigation, seule visible avant la division. */
  readonly green: boolean;
  /** Côté S du carré central (px). */
  readonly square: number;
  /** Côté dans le rang (px) : S, réduit si le rang ne tient pas dans l'écran. */
  readonly size: number;
  /** Abscisse du centre de départ et ordonnée du sol (px). */
  readonly originX: number;
  readonly ground: number;
  /** Abscisse de sa place dans le rang (px). */
  readonly rowX: number;
  readonly target: Rect | null;
  /** Rayon à l'arrivée (px) : 6 au bureau, 0 en mobile. */
  readonly targetRadius: number;
}

const { rest, jump1, jump2, jump3, flyToWindow, vanishMobile } = PRELOADER_ELASTIC_TIMELINE;
/** Fin de l'atterrissage du 2e saut, avant le décollage décalé du 3e. */
const WAVE = rest + jump1.crouch + jump1.air + jump1.land + jump2.crouch + jump2.air + jump2.land;
/** Part du vol du 3e saut jouée avant l'envol (la forme vient de devenir carrée). */
const ENVOL_AT = 0.3;

function takeoff3(shape: ShapeSpec): number {
  return WAVE + PRELOADER_ELASTIC_STAGGER * shape.index + jump3.crouch;
}

/** Instant (ms) où la forme quitte son 3e saut pour sa cible. */
export function envolStart(shape: ShapeSpec): number {
  return takeoff3(shape) + ENVOL_AT * jump3.air;
}

/** Forme posée sur sa base au sol : position du centre depuis le bas et la taille. */
function grounded(
  shape: ShapeSpec,
  x: number,
  width: number,
  height: number,
  radius: number,
  bottom = shape.ground,
): FormState {
  return { x, y: bottom - height / 2, width, height, radius, rotation: 0, opacity: 1 };
}

/** 3e saut puis envol : de l'état en l'air vers la cible en gardant la vitesse du saut ; sans cible,
 * la forme tombe en tournant et disparaît. Avant l'envol, le temps d'envol est nul et la forme suit
 * son saut. */
function leaving(shape: ShapeSpec, t: number): FormState {
  const hop = JUMP3_HEIGHT * shape.size;
  const q = Math.min((t - takeoff3(shape)) / jump3.air, ENVOL_AT);
  const { scaleX, scaleY } = stretchState(q, 1, hop);
  const from = grounded(
    shape,
    shape.rowX,
    shape.size * scaleX,
    shape.size * scaleY,
    radiusState(q, 1, shape.size),
    shape.ground + jumpArc(q, 1, hop).translateY,
  );
  const sens = shape.index % 2 === 0 ? 1 : -1;
  const { target } = shape;
  const to =
    target === null
      ? {
          x: from.x + sens * 0.8 * shape.square,
          y: from.y + 4 * shape.square,
          width: shape.size,
          height: shape.size,
          radius: from.radius,
        }
      : {
          x: target.x + target.width / 2,
          y: target.y + target.height / 2,
          width: target.width,
          height: target.height,
          radius: shape.targetRadius,
        };
  const duration = target === null ? vanishMobile : flyToWindow;
  const elapsed = Math.max(t - envolStart(shape), 0);
  const u = Math.min(elapsed / duration, 1);
  const sm = smoothstep(u);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const speed = (-4 * hop * (1 - 2 * ENVOL_AT)) / jump3.air;
  const down = dy > 0;
  const x = from.x + dx * (down ? u : sm);
  const y = down
    ? from.y + fallState(elapsed, duration, speed, dy).y
    : hermiteState(elapsed, duration, from.y, to.y, speed, 0).y;
  const distance = Math.hypot(dx, dy);
  const amplitude = Math.min(ARC_RATIO * distance, ARC_MAX * shape.square);
  const arc = arcState(elapsed, duration, amplitude, sens).x;
  const nx = distance === 0 ? 0 : -dy / distance;
  const ny = distance === 0 ? 0 : dx / distance;
  const vanish = vanishMobileState(elapsed, duration);
  const shrink = target === null ? vanish.scale : 1;
  return {
    x: x + nx * arc,
    y: y + ny * arc,
    width: (from.width + (to.width - from.width) * sm) * shrink,
    height: (from.height + (to.height - from.height) * sm) * shrink,
    radius: from.radius + (to.radius - from.radius) * sm,
    rotation: target === null ? (sens === 1 ? vanish.rotation : -vanish.rotation) : 0,
    opacity: target === null ? 1 - u * u : 1,
  };
}

/** État de la forme pendant son 3e saut et son envol (centre, taille, rayon, rotation, opacité).
 * `preloader-morph.ts` calcule les deux premiers sauts : seule cette phase lui est encore demandée. */
export function shapeState(t: number, shape: ShapeSpec): FormState {
  return leaving(shape, t);
}

/** Disparition des formes sans cible en mobile : rotation 60° et rétrécissement sur `duration` ms.
 * Retourne rotation (degrés) et scale. t en ms. */
export function vanishMobileState(
  t: number,
  duration: number,
): {
  readonly rotation: number;
  readonly scale: number;
} {
  const u = Math.min(Math.max(t / duration, 0), 1);
  return { rotation: 60 * u, scale: 1 - u };
}

/** Points clés de l'allumage (fraction de la durée, opacité, luminosité). */
const NEON_KEYS = [
  { f: 0.0, opacity: 0, brightness: 0.4 },
  { f: 0.18, opacity: 0.85, brightness: 1.3 },
  { f: 0.3, opacity: 0.25, brightness: 0.6 },
  { f: 0.55, opacity: 1, brightness: 1.5 },
  { f: 0.68, opacity: 0.55, brightness: 0.8 },
  { f: 1.0, opacity: 1, brightness: 1 },
] as const;

/** Images clés de l'allumage d'une pastille, courbe de `gen2.py` entre deux points. */
export function neonFrames(): Frame[] {
  return NEON_KEYS.map((key) => ({
    offset: key.f,
    opacity: key.opacity,
    filter: `brightness(${key.brightness})`,
    easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)',
  }));
}
