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
