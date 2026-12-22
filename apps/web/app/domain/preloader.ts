// Préloader « carrés » (D83, lot 139, maquettes `design/handoff-v8/preloader/`) : la navigation (carré
// vert), posée au centre, s'écrase et s'étire sur place, puis se divise en un rang de carrés, un par
// fenêtre (violets, orange pour l'IA), qui sautent puis filent chacun vers sa cible, sans rebond à
// l'arrivée ; la surcouche s'efface enfin sur la vraie page. Chorégraphie et durées : celles des
// `@keyframes` des maquettes (cycle de 4,8 s, une seule fois ici). Module pur : il reçoit les rectangles relevés dans le DOM (navigation, fenêtres, fenêtre du
// navigateur) et rend le plan de l'animation, puis les images clés (`transform` et `opacity` seulement,
// technique FLIP). Rien n'y dépend d'une largeur d'écran écrite en dur : la variante suit la position de
// la navigation affichée (en bas : mobile ; en haut ou absente : bureau).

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
export const PRELOADER_TIMELINE = Object.freeze({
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

/** Décalage (ms) entre deux carrés du rang, le vert d'abord (maquettes : 0,03 s). */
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

/** Courbe des mouvements, sans dépassement (pas de rebond, D83) : celle des maquettes. */
export const PRELOADER_EASING = 'cubic-bezier(0.5, 0, 0.3, 1)';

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

/**
 * Plan de l'animation : un carré par fenêtre et un pour la navigation, le vert au milieu du rang
 * (à gauche du milieu pour un nombre pair), les fenêtres dans l'ordre du DOM autour de lui. En mobile,
 * comme sur la maquette, le carré de la section affichée se pose juste à droite du vert (il grandit pour
 * l'ouvrir) et les autres gardent l'ordre du DOM. Chaque carré vise la partie visible de sa fenêtre (la
 * navigation : l'ensemble de ses éléments visibles) ; un carré dont la fenêtre n'est pas visible
 * (onglets mobiles masqués) tourne et disparaît.
 */
export function planPreloader(input: PreloaderInput): PreloaderPlan {
  const { viewport, square } = input;
  const nav = unionRect(
    input.nav
      .map((rect) => visiblePart(rect, viewport))
      .filter((rect): rect is Rect => rect !== null),
  );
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
  const shown = layout === 'mobile' ? windows.filter((window) => window.target !== null) : [];
  const rest = windows.filter((window) => !shown.includes(window));
  const row = [
    ...rest.slice(0, green),
    { tone: 'nav' as const, target: nav },
    ...shown,
    ...rest.slice(green),
  ];
  const middle = (count - 1) / 2;
  return {
    layout,
    scale,
    squares: row.map((entry, index) => ({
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
export const SPLIT_OFFSETS = Object.freeze({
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
const JUMP_EASING = Object.freeze({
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

/**
 * Vol vers la cible (FLIP) : l'élément est déjà posé sur sa cible (`last`) ; la transformation part de sa
 * place dans le rang (`first`, carré de côté `size`) et revient à l'identité, sans dépasser. Origine de
 * la transformation : coin haut gauche.
 */
export function flyFrames(first: Rect, last: Rect): Frame[] {
  const dx = first.x - last.x;
  const dy = first.y - last.y;
  const sx = first.width / last.width;
  const sy = first.height / last.height;
  return [
    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
    { transform: 'translate(0px, 0px) scale(1, 1)' },
  ];
}

/** Disparition d'un carré sans cible : il tourne d'un huitième de tour et se réduit à rien sur place. */
export function vanishFrames(square: PlannedSquare, scale: number): Frame[] {
  const place = `translate(${square.offset}px, 0px)`;
  return [
    { transform: `${place} rotate(0deg) scale(${scale})` },
    { transform: `${place} rotate(45deg) scale(0)` },
  ];
}

/** Place d'un carré dans le rang, en rectangle (px), à partir du carré central affiché. */
export function rowRect(center: Rect, square: PlannedSquare, scale: number): Rect {
  const width = center.width * scale;
  const height = center.height * scale;
  return {
    x: center.x + center.width / 2 + square.offset - width / 2,
    y: center.y + center.height / 2 - height / 2,
    width,
    height,
  };
}

/* =====================================================================
 * Préloader « sauts élastiques » (carte Trello 184, révision de D83) :
 * fonctions pures du temps pour les trajectoires, le filet de pâte,
 * l'envol du 3e saut et les pastilles néon.
 * ===================================================================== */

/** Jalons du préloader élastique, en ms depuis le début du chargement. */
export const PRELOADER_ELASTIC_TIMELINE = Object.freeze({
  /** Repos avant le premier saut. */
  rest: 200,
  /** Saut 1 (cercle vert seul) : appel, vol, atterrissage. */
  jump1: Object.freeze({ crouch: 120, air: 560, land: 300 }),
  /** Saut 2 (division) : appel, vol, atterrissage. */
  jump2: Object.freeze({ crouch: 120, air: 620, land: 300 }),
  /** Saut 3, envol : appel, vol de décollage (pas d'atterrissage). */
  jump3: Object.freeze({ crouch: 100, air: 480 }),
  /** Envol vers la fenêtre, en gardant la vitesse du saut. */
  flyToWindow: 720,
  /** Effacement d'un coup de la commande tapée (début de son fondu dans `gen2.py`). */
  captionOff: 2500,
  /** Fondu de la surcouche. */
  fadeStart: 3360,
  fadeEnd: 3900,
  /** Pastilles néon : début de l'allumage, durée, écart « senior ». */
  neonStart: 3850,
  neonDuration: 1300,
  neonGap: 280,
  /** Disparition des formes sans fenêtre en mobile : rotation, rétrécissement. */
  vanishMobile: 550,
});

/** Fermeture de secours : surcouche fermée avant 5 s. */
export const PRELOADER_ELASTIC_MAX_MS = 4900;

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
/** Écrasement d'appel, en fraction du côté. */
export const CROUCH_SQUASH = 0.3;
/** Étirement vertical max au sommet du vol, en fraction du côté. */
export const STRETCH_APEX = 0.38;
/** Écrasement à l'atterrissage, en fraction du côté. */
export const LAND_SQUASH = 0.32;
/** Période de l'écrasement amorti à l'atterrissage, en ms. */
export const LAND_PERIOD_MS = 190;
/** Durée de l'amortissement à l'atterrissage, en ms. */
export const LAND_DAMP_MS = 80;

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

/** Chemins SVG du filet de pâte à un instant t : fond fermé et côtés. */
export interface NeckState {
  readonly fill: string;
  readonly stroke: string;
  readonly opacity: number;
}

/** Chemin SVG de `doughState` (première version du filet). */
export interface DoughState {
  readonly d: string;
  readonly opacity: number;
}

/** État d'une pastille néon à un instant t. */
export interface NeonState {
  readonly opacity: number;
  readonly brightness: number;
}

/** Fraction du parcours (0 à 1) avec une courbe smoothstep. */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Écrasement d'appel : le carré s'aplatit sur sa base jusqu'à 30 %.
 * Retourne scaleY et le décalage Y pour garder le bas fixe. t en ms. */
export function crouchState(t: number, duration: number): { scaleY: number; translateY: string } {
  const q = Math.min(Math.max(t / duration, 0), 1);
  // Courbe de montée qui ralentit : plus l'écrasement est profond, plus c'est lent.
  const eased = Math.sin((q * Math.PI) / 2);
  const scaleY = 1 - CROUCH_SQUASH * eased;
  // Le bas reste au sol : le centre remonte de la moitié de la hauteur perdue.
  const translateY = ((1 - scaleY) * 100) / 2;
  return { scaleY, translateY: `${translateY}%` };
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
  const m = q <= 0.3 ? smoothstep(q / 0.3) : 1;
  return RADIUS_AIR * square + (RADIUS_GROUND - RADIUS_AIR) * square * (1 - m);
}

/** Écrasement à l'atterrissage : écrasement amorti (32 %, période 0,19 s, amortissement 0,08 s).
 * Retourne scaleX, scaleY et le décalage Y pour garder la base au sol. t en ms. */
export function landState(
  t: number,
  duration: number,
): {
  readonly scaleX: number;
  readonly scaleY: number;
  readonly translateY: string;
} {
  const tau = Math.min(Math.max(t, 0), duration);
  // Écrasement amorti en temps réel : fort au contact, nul à la fin de la phase.
  const k =
    tau >= duration
      ? 0
      : LAND_SQUASH *
        Math.exp(-tau / LAND_DAMP_MS) *
        Math.cos((2 * Math.PI * tau) / LAND_PERIOD_MS);
  const scaleX = 1 + k;
  const scaleY = 1 - k;
  // La base reste au sol : le centre remonte quand le carré s'écrase (scaleY < 1), redescend à la fin.
  const translateY = -((scaleY - 1) * 100) / 2;
  return { scaleX, scaleY, translateY: `${translateY}%` };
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
  // Le sens est contenu dans `arc` ; on ne le réapplique pas.
  const arc = amplitude * Math.sin(Math.PI * u) * sens;
  return { x: arc, y: 0 };
}

/** Bas et largeur de la forme que le filet relie au sol. */
export interface DoughHead {
  readonly x: number;
  readonly bottom: number;
  readonly width: number;
}

/** Point du sol d'où la forme a décollé. */
export interface DoughFoot {
  readonly x: number;
  readonly ground: number;
}

const tenth = (value: number): number => Math.round(value * 10) / 10;

/** Filet de pâte étirée au décollage (`gen2.py`) : entre le sol et le bas de la forme, il s'affine au
 * centre (jusqu'à 2 px) pendant 20 % du vol, puis casse et se rétracte au sol en 10 % du vol.
 * `q` : progression du vol ; `square` : côté S. Le fond est un chemin fermé, le contour n'a que les
 * côtés. */
export function neckState(q: number, head: DoughHead, foot: DoughFoot, square: number): NeckState {
  if (q < 0 || q > 0.3) return { fill: '', stroke: '', opacity: 0 };
  const yb = foot.ground;
  let yt: number;
  let wt: number;
  let wb: number;
  let wm: number;
  let opacity: number;
  if (q <= 0.2) {
    const u = q / 0.2;
    yt = head.bottom;
    wt = head.width * 0.42 * (1 - 0.3 * u);
    wb = square * (1.15 - 0.45 * u);
    wm = square * 0.5 * (1 - u) ** 1.6 + 2;
    opacity = 1;
  } else {
    const u = (q - 0.2) / 0.1;
    yt = head.bottom + (yb - head.bottom) * u;
    wt = 3 * (1 - u);
    wb = square * 0.7 * (1 - u);
    wm = 2 * (1 - u);
    opacity = 1 - u;
  }
  const xm = (head.x + foot.x) / 2;
  const ym = (yt + yb) / 2;
  const hs = yb - yt;
  const tl = head.x - wt / 2;
  const tr = head.x + wt / 2;
  const ml = xm - wm / 2;
  const mr = xm + wm / 2;
  const bl = foot.x - wb / 2;
  const br = foot.x + wb / 2;
  const point = (x: number, y: number): string => `${tenth(x)} ${tenth(y)}`;
  // Courbes de Bézier : tangentes horizontales aux bouts, verticales au milieu.
  const left =
    `M${point(tl, yt)}` +
    `C${point(tl * 0.4 + ml * 0.6, yt)} ${point(ml, ym - 0.35 * hs)} ${point(ml, ym)}` +
    `C${point(ml, ym + 0.35 * hs)} ${point(bl * 0.4 + ml * 0.6, yb)} ${point(bl, yb)}`;
  const right =
    `C${point(br * 0.4 + mr * 0.6, yb)} ${point(mr, ym + 0.35 * hs)} ${point(mr, ym)}` +
    `C${point(mr, ym - 0.35 * hs)} ${point(tr * 0.4 + mr * 0.6, yt)} ${point(tr, yt)}`;
  return {
    fill: `${left}L${point(br, yb)}${right}Z`,
    stroke: `${left}M${point(br, yb)}${right}`,
    opacity,
  };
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
const TAKEOFF_1 = rest + jump1.crouch;
const LAND_1 = TAKEOFF_1 + jump1.air;
const CROUCH_2 = LAND_1 + jump1.land;
const TAKEOFF_2 = CROUCH_2 + jump2.crouch;
const LAND_2 = TAKEOFF_2 + jump2.air;
const WAVE = LAND_2 + jump2.land;
/** Part du vol du 3e saut jouée avant l'envol (la forme vient de devenir carrée). */
const ENVOL_AT = 0.3;

function takeoff3(shape: ShapeSpec): number {
  return WAVE + PRELOADER_STAGGER * shape.index + jump3.crouch;
}

/** Instant (ms) où la forme quitte son 3e saut pour sa fenêtre. */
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

function still(shape: ShapeSpec, x: number, side: number): FormState {
  return grounded(shape, x, side, side, RADIUS_GROUND * side);
}

/** Appel : écrasement jusqu'à 30 %, élargi d'autant. */
function crouching(shape: ShapeSpec, t: number, duration: number, x: number, side: number) {
  const { scaleY } = crouchState(t, duration);
  return grounded(shape, x, side * (2 - scaleY), side * scaleY, RADIUS_GROUND * side);
}

/** Vol en parabole d'un point du sol à un autre, la taille passant de `from` à `to`. */
function flying(
  shape: ShapeSpec,
  q: number,
  x: readonly [number, number],
  side: readonly [number, number],
  height: number,
): FormState {
  const size = side[0] + (side[1] - side[0]) * q;
  const { scaleX, scaleY } = stretchState(q, 1, height);
  return grounded(
    shape,
    x[0] + (x[1] - x[0]) * q,
    size * scaleX,
    size * scaleY,
    radiusState(q, 1, size),
    shape.ground + jumpArc(q, 1, height).translateY,
  );
}

/** Atterrissage : écrasement amorti, redevient cercle en 0,12 s. */
function landing(shape: ShapeSpec, t: number, duration: number, x: number, side: number) {
  const { scaleX, scaleY } = landState(t, duration);
  const m = 1 - (1 - Math.min(t / 120, 1)) ** 2;
  const radius = side * (RADIUS_AIR + (RADIUS_GROUND - RADIUS_AIR) * m);
  return grounded(shape, x, side * scaleX, side * scaleY, radius);
}

/** Envol : de l'état en l'air vers la fenêtre en gardant la vitesse du saut ; sans fenêtre, la forme
 * tombe en tournant et disparaît. */
function leaving(shape: ShapeSpec, t: number): FormState {
  const hop = JUMP3_HEIGHT * shape.size;
  const from = flying(shape, ENVOL_AT, [shape.rowX, shape.rowX], [shape.size, shape.size], hop);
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
  const elapsed = t - envolStart(shape);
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

/** État d'une forme (centre, taille, rayon, rotation, opacité) à l'instant `t` (ms depuis le départ de
 * la chorégraphie) : la seule source des trajectoires (`gen2.py`, variante b). */
export function shapeState(t: number, shape: ShapeSpec): FormState {
  const { originX, rowX, square, size, index, count } = shape;
  const hidden = !shape.green && t < TAKEOFF_2;
  let state: FormState;
  if (t < rest) state = still(shape, originX, square);
  else if (t < TAKEOFF_1) state = crouching(shape, t - rest, jump1.crouch, originX, square);
  else if (t < LAND_1) {
    state = flying(
      shape,
      (t - TAKEOFF_1) / jump1.air,
      [originX, originX],
      [square, square],
      JUMP1_HEIGHT * square,
    );
  } else if (t < CROUCH_2) state = landing(shape, t - LAND_1, jump1.land, originX, square);
  else if (t < TAKEOFF_2) state = crouching(shape, t - CROUCH_2, jump2.crouch, originX, square);
  else if (t < LAND_2) {
    // Plus haut au centre du rang.
    const middle = (count - 1) / 2;
    const near = middle === 0 ? 1 : 1 - Math.abs(index - middle) / middle;
    const height = square * (JUMP2_HEIGHT_MIN + (JUMP2_HEIGHT_MAX - JUMP2_HEIGHT_MIN) * near);
    state = flying(shape, (t - TAKEOFF_2) / jump2.air, [originX, rowX], [square, size], height);
  } else if (t < WAVE) state = landing(shape, t - LAND_2, jump2.land, rowX, size);
  else if (t < takeoff3(shape) - jump3.crouch) state = still(shape, rowX, size);
  else if (t < takeoff3(shape)) {
    state = crouching(shape, t - takeoff3(shape) + jump3.crouch, jump3.crouch, rowX, size);
  } else if (t < envolStart(shape)) {
    state = flying(
      shape,
      (t - takeoff3(shape)) / jump3.air,
      [rowX, rowX],
      [size, size],
      JUMP3_HEIGHT * size,
    );
  } else state = leaving(shape, t);
  return hidden ? { ...state, opacity: 0 } : state;
}

/** Filet d'une forme à l'instant `t` : un par forme au plus, à son dernier décollage. */
export function shapeDough(t: number, shape: ShapeSpec): NeckState {
  const jumps = [
    { start: TAKEOFF_1, air: jump1.air, x: shape.originX, shown: shape.green },
    { start: TAKEOFF_2, air: jump2.air, x: shape.originX, shown: true },
    { start: takeoff3(shape), air: jump3.air, x: shape.rowX, shown: true },
  ];
  const jump = jumps.findLast((entry) => entry.shown && t >= entry.start);
  if (jump === undefined) return { fill: '', stroke: '', opacity: 0 };
  const { x, y, width, height } = shapeState(t, shape);
  return neckState(
    (t - jump.start) / jump.air,
    { x, bottom: y + height / 2, width },
    { x: jump.x, ground: shape.ground },
    shape.square,
  );
}

/** Instant (ms) après lequel plus aucun filet n'est tracé. */
export function doughEnd(shapes: readonly ShapeSpec[]): number {
  return Math.max(...shapes.map(envolStart));
}

/** Élément animé : sa boîte mise en page (centre et taille, px) et son temps d'affichage (ms). */
export interface ShapeLayer {
  readonly box: Rect;
  readonly from: number;
  readonly to: number;
  /** Bordure (px) à garder constante malgré l'échelle ; `null` : échelle proche de 1, sans effet. */
  readonly border: number | null;
}

/** Pas d'échantillonnage (ms) des images clés. */
const SAMPLE_MS = 10;

/** Images clés d'un élément qui suit `shapeState` sur toute la chorégraphie (`duration` ms), visible de
 * `from` à `to`. `transform` seulement pour la position et la taille ; le rayon (et la bordure des
 * éléments très réduits) est divisé par l'échelle pour rester rond et net à l'écran. */
export function shapeFrames(shape: ShapeSpec, layer: ShapeLayer, duration: number): Frame[] {
  const { box, from, to, border } = layer;
  const times = new Set([from, to, duration]);
  for (let t = 0; t < duration; t += SAMPLE_MS) times.add(t);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const frames: Frame[] = [];
  for (const t of [...times].filter((time) => time <= duration).sort((a, b) => a - b)) {
    const state = shapeState(t, shape);
    const sx = state.width / box.width;
    const sy = state.height / box.height;
    // Une forme disparue (échelle nulle) n'a ni rayon ni bordure à compenser.
    const ix = sx === 0 ? 0 : 1 / sx;
    const iy = sy === 0 ? 0 : 1 / sy;
    const frame = (visible: boolean): Frame => ({
      offset: t / duration,
      transform: `translate(${state.x - cx}px, ${state.y - cy}px) rotate(${state.rotation}deg) scale(${sx}, ${sy})`,
      borderRadius: `${state.radius * ix}px / ${state.radius * iy}px`,
      ...(border === null ? {} : { borderWidth: `${border * iy}px ${border * ix}px` }),
      opacity: visible ? state.opacity : 0,
    });
    // Relève d'un élément par un autre : deux images au même instant, sans fondu.
    if (t === from && t > 0) frames.push(frame(false));
    frames.push(frame(t >= from && t <= to));
    if (t === to && t < duration) frames.push(frame(false));
  }
  return frames;
}

/** Disparition des formes sans fenêtre en mobile : rotation 60°, rétrécissement, 0,55 s.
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

/** Animation d'allumage des pastilles néon : opacité et luminosité seulement.
 * Durée 1,3 s : deux vacillements lents, puis allumage franc.
 * Valeurs (carte 184) : opacité 0→0,85→0,25→1→0,55→1 ; luminosité 0,4→1,3→0,6→1,5→0,8→1.
 * t en ms depuis le début de l'allumage. */
export function neonState(t: number, duration: number): NeonState {
  const u = Math.min(Math.max(t / duration, 0), 1);
  const keys = NEON_KEYS;
  // Interpolation linéaire par morceaux entre les points clés (0 <= u < 1).
  // u = 1 exactement échappe à tous les intervalles et est géré après la boucle.
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    if (u >= a.f && u < b.f) {
      const local = (u - a.f) / (b.f - a.f);
      return {
        opacity: a.opacity + (b.opacity - a.opacity) * local,
        brightness: a.brightness + (b.brightness - a.brightness) * local,
      };
    }
  }
  // u = 1 : dernier point clé (allumé franc).
  const last = keys[keys.length - 1]!;
  return { opacity: last.opacity, brightness: last.brightness };
}

/* Première version de l'origine, de l'envol et du filet : plus aucun appel en production, gardée
 * tant que `preloader-elastic.spec.ts` la teste (retrait à faire avec ses blocs, lot 149). */

/** Origine commune de la chorégraphie : le départ réel de l’intro CSS du carré vert.
 * Retourne 0 si aucune animation `site-preloader-intro` n’est trouvée sur l’élément.
 * `now` : valeur de `document.timeline.currentTime` (ms). */
export function originOfIntro(
  element: HTMLElement,
  now: number,
  timeline: { rest: number; fadeEnd: number },
  maxMs: number,
): number {
  const css = element
    .getAnimations()
    .find((animation) =>
      (animation as CSSAnimation).animationName.startsWith('site-preloader-intro'),
    );
  if (css === undefined) return 0;
  const started = css.startTime === null ? now : Number(css.startTime);
  return Math.min(Math.max(started, now - timeline.rest), maxMs - timeline.fadeEnd);
}

/** Frames d'envol vers une cible, de la place de départ vers la cible.
 * `startX`/`startY` : décalage depuis la cible vers la place de départ (l'élément est
 * positionné par `top`/`left` sur la cible, `translate` le ramène à sa place de départ).
 * À u = 0 : l'élément est à sa place de départ ; à u = 1 : il est sur sa cible.
 * Partie basse : chute avec gravité ; partie haute : courbe de Hermite.
 * Petits arcs perpendiculaires en sinus, amplitude 18 % de la distance (au plus 2,2 S).
 * t en ms. */
export function flyToFrames(
  squareSide: number,
  startX: number,
  startY: number,
  target: Rect | null,
  duration: number,
  down: boolean,
  v0: number,
  sens: number,
): Frame[] {
  if (!target) return [];
  const fullDistX = -startX;
  const fullDistY = -startY;
  const dist = Math.hypot(fullDistX, fullDistY);
  const amplitude = Math.min(ARC_RATIO * dist, ARC_MAX * squareSide) * sens;
  const nx = dist ? -(fullDistY / dist) : 0;
  const ny = dist ? fullDistX / dist : 0;
  const frames: Frame[] = [];
  const steps = Math.ceil(duration / 10);
  for (let k = 0; k <= steps; k++) {
    const u = k / steps;
    const sm = u * u * (3 - 2 * u);
    let baseX: number;
    let baseY: number;
    if (down) {
      const T = duration;
      baseX = fullDistX * u;
      baseY = v0 * T * u + (fullDistY - v0 * T) * u * u;
    } else {
      baseX = fullDistX * sm;
      const h = hermiteState(u * duration, duration, 0, fullDistY, v0, 0);
      baseY = h.y;
    }
    const arc = amplitude * Math.sin(Math.PI * u);
    const translateX = Math.round((startX + baseX + nx * arc) * 10) / 10;
    const translateY = Math.round((startY + baseY + ny * arc) * 10) / 10;
    const scaleX = 1 + (target.width / squareSide - 1) * sm;
    const scaleY = 1 + (target.height / squareSide - 1) * sm;
    const radius = RADIUS_AIR * squareSide + (target.width / 2 - RADIUS_AIR * squareSide) * sm;
    frames.push({
      offset: u,
      transform: `translate(${translateX}px, ${translateY}px) scale(${scaleX}, ${scaleY})`,
      borderRadius: `${radius}px`,
      opacity: 1,
      easing: 'linear',
    });
  }
  return frames;
}

/** Filet de pâte étirée au décollage.
 * Entre le sol et le bas de la forme, un filet (fond et bordure, côtés seulement) qui s'affine au centre
 * avec des arcs (tangentes horizontales aux deux bouts, verticales au milieu), jusqu'à 2 px,
 * pendant 20 % du vol, puis casse et se rétracte au sol en 10 % du vol.
 * t en ms, square : côté de la forme (px), cx : X du centre, cy : Y du sol (bas de la forme).
 * Retourne le chemin SVG `d` (remplissage et contour partagent la même géométrie). */
export function doughState(
  t: number,
  duration: number,
  square: number,
  cx: number,
  cy: number,
): DoughState {
  const q = Math.min(Math.max(t / duration, 0), 1);
  if (q > 0.3) {
    return { d: '', opacity: 0 };
  }
  let opacity: number;
  let wt: number; // largeur du haut (largeur de la forme)
  let wb: number; // largeur du bas (au sol)
  let wm: number; // largeur du milieu (étroit)
  let yt: number; // Y du haut (bas de la forme)
  const yb = cy; // Y du bas (sol), ne bouge pas

  if (q <= 0.2) {
    // Phase d'affinage : le filet s'étire vers le haut et s'affine au centre.
    const u = q / 0.2;
    yt = cy;
    wt = square * 0.42 * (1 - 0.3 * u);
    wb = square * (1.15 - 0.45 * u);
    wm = square * 0.5 * (1 - u) ** 1.6 + 2;
    opacity = 1;
  } else {
    // Phase de casse : le filet se rétracte vers le sol.
    const u = (q - 0.2) / 0.1;
    yt = cy;
    wt = 3 * (1 - u);
    wb = square * 0.7 * (1 - u);
    wm = 2 * (1 - u);
    opacity = 1 - u;
  }

  const xm = cx;
  const ym = (yt + yb) / 2;
  const hs = yb - yt;
  const g = (v: number): string => `${v}`;
  const tl = cx - wt / 2;
  const tr = cx + wt / 2;
  const ml = xm - wm / 2;
  const mr = xm + wm / 2;
  const bl = cx - wb / 2;
  const br = cx + wb / 2;

  // Courbes de Bézier : tangentes horizontales aux bouts, verticales au milieu.
  const d =
    `M${g(tl)} ${g(yt)}` +
    `C${g(tl * 0.4 + ml * 0.6)} ${g(yt)} ${g(ml)} ${g(ym - 0.35 * hs)} ${g(ml)} ${g(ym)}` +
    `C${g(ml)} ${g(ym + 0.35 * hs)} ${g(bl * 0.4 + ml * 0.6)} ${g(yb)} ${g(bl)} ${g(yb)}` +
    `L${g(br)} ${g(yb)}` +
    `C${g(br * 0.4 + mr * 0.6)} ${g(yb)} ${g(mr)} ${g(ym + 0.35 * hs)} ${g(mr)} ${g(ym)}` +
    `C${g(mr)} ${g(ym - 0.35 * hs)} ${g(tr * 0.4 + mr * 0.6)} ${g(yt)} ${g(tr)} ${g(yt)}Z`;

  return { d, opacity };
}
