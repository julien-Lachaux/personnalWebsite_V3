<script setup lang="ts">
// Préloader « sauts en une seule masse » (cartes Trello 184 et 188, révision de D83) : surcouche posée
// par app.vue sur chaque page, affichée seulement si le script de tête (`domain/preloader-script.ts`)
// a posé `PRELOADER_CLASS` sur `<html>` avant le premier affichage ; sans JavaScript ou avec moins
// d'animations, elle reste cachée. Dès le montage, le composant relève dans le DOM la navigation, les
// fenêtres et, en mobile, les quatre blocs de l'interface, puis calcule le plan (`planPreloader`).
// Chaque forme est un unique tracé SVG calculé image par image par `blob` et `outline`, sur l'horloge
// du document. Le cercle initial, visible dans la page générée, est mesuré puis masqué au premier tracé.
//
// Les pastilles « disponible » et « senior » de la page s'allument en néon par leur propre animation,
// qui survit à la fermeture de la surcouche et ne laisse rien derrière elle ; Échap, un clic ou un
// toucher l'annulent : elles sont alors visibles tout de suite.
//
// Accessibilité : `aria-hidden`, rien de focalisable, le focus n'est jamais déplacé. Position fixe :
// aucun décalage de mise en page. La page générée ne porte aucun attribut `style` (CSP). Fichier partagé,
// réservé au lead-architecte.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

import { SITE_HANDLE } from '../../composables/shell/sections.js';
import {
  choreographyOrigin,
  neonFrames,
  planPreloader,
  PRELOADER_CLASS,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  type Frame,
  type PreloaderBlocks,
  type PreloaderLayer,
  type PreloaderWindow,
  type Rect,
  type ShapeSpec,
  type SquareTone,
} from '../../domain/preloader.js';
import { blob, outline } from '../../domain/preloader-morph.js';

/** Texte du bas (carte Trello, D83) : le même en français et en anglais. */
const PROMPT = '$ ';
const COMMAND = `npm run ${SITE_HANDLE} --cv`;
/** Rentrée du contour pour laisser 1,5 px de bordure après le remplissage. */
const OUTLINE_INSET = 1.5;
/** Les formes non vertes restent vertes pendant les 80 ms qui suivent la division. */
const GREEN_DELAY = 80;
const { rest, jump1, jump2 } = PRELOADER_ELASTIC_TIMELINE;
const DIVISION_START = rest + jump1.crouch + jump1.air + jump1.land + jump2.crouch;
const DIVISION_END = DIVISION_START + jump2.air;

const BLOCK_SELECTORS = {
  header: '.mobile-header',
  actions: '.action-bar',
  tabs: '.bottom-nav',
  section: '.app-shell__main',
} as const;

interface Shape {
  readonly tone: SquareTone;
  readonly spec: ShapeSpec;
  readonly layer: PreloaderLayer | undefined;
}

interface RenderedShape extends Shape {
  readonly d: string;
  readonly opacity: number;
  /** Ombre masquée sous le vert avant la division, sans changer l'opacité de la forme. */
  readonly shadowOpacity: number;
  /** Classe verte transitoire, y compris sur les tracés de la fusion. */
  readonly green: boolean;
}

const overlay = ref<HTMLElement | null>(null);
const originElement = ref<HTMLElement | null>(null);
const caption = ref<HTMLElement | null>(null);
/** Formes effectivement tracées, dans l'ordre du rang de gauche à droite (liste remplacée à chaque image). */
const shapes = shallowRef<RenderedShape[]>([]);
/** La fusion n'existe que pendant le vol du deuxième saut. */
const division = ref(false);
const originHidden = ref(false);
/** Dans la fusion, le vert est toujours dessiné en dernier. */
const fusionShapes = computed(() => [
  ...shapes.value.filter((shape) => !shape.spec.green),
  ...shapes.value.filter((shape) => shape.spec.green),
]);

let plannedShapes: Shape[] = [];
const animations: Animation[] = [];
const neon: Animation[] = [];
let observer: MutationObserver | null = null;
let traceFrame: number | null = null;
let stopped = false;

const rectOf = (element: Element): Rect => element.getBoundingClientRect();

/** Boîte mise en page d'un élément de la surcouche, indépendante de ses transformations. */
function boxOf(element: HTMLElement): Rect {
  return {
    x: element.offsetLeft,
    y: element.offsetTop,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

function windowsOf(): PreloaderWindow[] {
  const selectors = ['[data-tile]', '.app-shell__section', '.annex-page__window'];
  for (const selector of selectors) {
    const elements = [...document.querySelectorAll(selector)];
    if (elements.length > 0) {
      return elements.map((element) => ({
        rect: rectOf(element),
        ai: element.getAttribute('data-tile') === 'ai' || element.id === 'section-ai',
      }));
    }
  }
  return [];
}

/** Quatre blocs de l'accueil en mobile ; une clé absente signifie que le bloc n'est pas rendu. */
function blocksOf(): PreloaderBlocks {
  const blocks: { -readonly [K in keyof PreloaderBlocks]: PreloaderBlocks[K] } = {};
  for (const key of Object.keys(BLOCK_SELECTORS) as (keyof PreloaderBlocks)[]) {
    const element = document.querySelector(BLOCK_SELECTORS[key]);
    if (element !== null) blocks[key] = rectOf(element);
  }
  return blocks;
}

/** Lance une animation sur l'horloge du document, comptée depuis `origin`. */
function play(
  element: Element,
  frames: Frame[],
  origin: number,
  options: KeyframeAnimationOptions,
): Animation {
  const animation = element.animate(frames, options);
  animation.startTime = origin;
  return animation;
}

function close(): void {
  document.documentElement.classList.remove(PRELOADER_CLASS);
}

/** Arrête la surcouche : son unique tracé, ses animations et son observation. */
function stopShapes(): void {
  stopped = true;
  observer?.disconnect();
  observer = null;
  if (traceFrame !== null) {
    cancelAnimationFrame(traceFrame);
    traceFrame = null;
  }
  plannedShapes = [];
  shapes.value = [];
  division.value = false;
  animations.forEach((animation) => animation.cancel());
}

const SKIP_EVENTS = ['keydown', 'pointerdown'] as const;

function releaseSkip(): void {
  for (const type of SKIP_EVENTS) window.removeEventListener(type, showPills, true);
}

/** Les pastilles reviennent à leur état de page : visibles, sans trace du préloader. */
function showPills(): void {
  releaseSkip();
  neon.forEach((animation) => animation.cancel());
}

function stop(): void {
  stopShapes();
  showPills();
}

/** Observe la classe de la racine : quand le script de tête retire `PRELOADER_CLASS`
 * (Échap, clic, toucher ou délai de secours), le composant arrête ses animations.
 * Les autres changements de classe de la racine sont ignorés. */
function watchRoot(): void {
  const root = document.documentElement;
  observer = new MutationObserver(() => {
    if (!root.classList.contains(PRELOADER_CLASS)) stop();
  });
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
}

/** Allume les pastilles de la page : invisibles jusqu'à leur tour, « senior » après « disponible ». */
function lightPills(origin: number): void {
  const { neonStart, neonGap, neonDuration } = PRELOADER_ELASTIC_TIMELINE;
  for (const [selector, delay] of [
    ['.status-pill', neonStart],
    ['.senior-badge', neonStart + neonGap],
  ] as const) {
    for (const pill of document.querySelectorAll(selector)) {
      neon.push(
        play(pill, neonFrames(), origin, { delay, duration: neonDuration, fill: 'backwards' }),
      );
    }
  }
  for (const type of SKIP_EVENTS) window.addEventListener(type, showPills, true);
  void Promise.all(neon.map((animation) => animation.finished))
    .then(releaseSkip)
    .catch(() => undefined);
}

/** Trace toutes les silhouettes dans une seule boucle d'images, jusqu'au fondu. */
function traceShapes(origin: number): void {
  const specs = plannedShapes;
  const draw = (): void => {
    traceFrame = null;
    if (stopped) return;
    const t = Number(document.timeline.currentTime) - origin;
    shapes.value = specs.map((shape) => {
      const silhouette = blob(t, shape.spec);
      return {
        ...shape,
        d: outline(silhouette, OUTLINE_INSET),
        // Avant la division, les autres silhouettes sont identiques sous le vert ; leurs ombres
        // sont masquées pour ne pas doubler celle du vert. L'opacité du SVG reste celle de `blob`.
        opacity: silhouette.opacity,
        shadowOpacity: !shape.spec.green && t < DIVISION_START ? 0 : 1,
        green: !shape.spec.green && t < DIVISION_START + GREEN_DELAY,
      };
    });
    division.value = t >= DIVISION_START && t < DIVISION_END;
    originHidden.value = true;
    if (t < PRELOADER_ELASTIC_TIMELINE.fadeEnd) traceFrame = requestAnimationFrame(draw);
  };
  // Le premier tracé est posé dès le montage mesuré ; les images suivantes ont toutes la même boucle.
  draw();
}

async function start(): Promise<void> {
  await nextTick();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (stopped) return;
  const center = boxOf(originElement.value!);
  const plan = planPreloader({
    viewport: { width: window.innerWidth, height: window.innerHeight },
    square: center.width,
    nav: [
      ...document.querySelectorAll('.top-bar, .action-bar, .bottom-nav, .annex-layout__header'),
    ].map(rectOf),
    windows: windowsOf(),
    blocks: blocksOf(),
  });
  const originX = center.x + center.width / 2;
  plannedShapes = plan.squares.map((square, index) => ({
    tone: square.tone,
    layer: square.layer,
    spec: {
      index,
      count: plan.squares.length,
      green: square.tone === 'nav',
      square: center.width,
      size: center.width * plan.scale,
      originX,
      ground: center.y + center.height,
      rowX: originX + square.offset,
      target: square.target,
      targetRadius: plan.layout === 'mobile' ? 0 : 6,
    },
  }));

  const origin = choreographyOrigin(Number(document.timeline.currentTime));
  const { fadeStart, fadeEnd, captionOff } = PRELOADER_ELASTIC_TIMELINE;
  // La commande s'efface d'un coup, sans texte à demi transparent.
  animations.push(
    play(caption.value!, [{ opacity: 0 }, { opacity: 0 }], origin, {
      delay: captionOff,
      duration: fadeEnd - captionOff,
      fill: 'forwards',
    }),
  );
  traceShapes(origin);
  lightPills(origin);

  // Fondu de la surcouche, puis fermeture ; les pastilles continuent.
  const fade = play(overlay.value!, [{ opacity: 1 }, { opacity: 0 }], origin, {
    delay: fadeStart,
    duration: fadeEnd - fadeStart,
    fill: 'forwards',
  });
  animations.push(fade);
  fade.finished
    .then(() => {
      stopShapes();
      close();
    })
    .catch(() => undefined);
}

onMounted(() => {
  const root = document.documentElement;
  if (!root.classList.contains(PRELOADER_CLASS)) return;
  if (Number(document.timeline.currentTime) >= PRELOADER_ELASTIC_MAX_MS) {
    close();
    return;
  }
  watchRoot();
  void start();
});

onBeforeUnmount(() => {
  stop();
});
</script>

<template>
  <div ref="overlay" class="site-preloader" aria-hidden="true">
    <span ref="originElement" class="site-preloader__origin" :hidden="originHidden"></span>
    <svg
      v-for="shape in shapes"
      :key="shape.spec.index"
      class="site-preloader__shape"
      :class="[
        `site-preloader__shape--${shape.tone}`,
        shape.layer && `site-preloader__shape--layer-${shape.layer}`,
        shape.green && 'site-preloader__shape--green',
      ]"
      :opacity="shape.opacity"
      aria-hidden="true"
    >
      <path class="site-preloader__shape-shadow" :d="shape.d" :opacity="shape.shadowOpacity" />
      <path class="site-preloader__shape-stroke" :d="shape.d" />
      <path class="site-preloader__shape-fill" :d="shape.d" />
    </svg>
    <svg v-if="division" class="site-preloader__fusion" aria-hidden="true">
      <path
        v-for="shape in fusionShapes"
        :key="`fusion-${shape.spec.index}`"
        class="site-preloader__shape-fill"
        :class="[
          `site-preloader__shape--${shape.tone}`,
          shape.green && 'site-preloader__shape--green',
        ]"
        :d="shape.d"
        :opacity="shape.opacity"
      />
    </svg>
    <p ref="caption" class="site-preloader__caption" lang="en">
      <span class="site-preloader__line"
        >{{ PROMPT }}<span class="site-preloader__typed">{{ COMMAND }}</span
        ><span class="site-preloader__cursor"></span
      ></span>
    </p>
  </div>
</template>

<style scoped>
.site-preloader {
  --preloader-green-fill: var(--preloader-nav-fill);
  --preloader-green-shadow: var(--preloader-nav-glow);
  display: none;
}

:root[data-theme='clair'] .site-preloader {
  --preloader-green-fill: var(--sen-bg);
  --preloader-green-shadow: 2px 2px 0 var(--line-control);
}

:root.preloading .site-preloader {
  --preloader-square: clamp(3.75rem, 4.2vw, 5rem);
  position: fixed;
  z-index: 300;
  display: block;
  overflow: hidden;
  background: var(--bg);
  inset: 0;
}

/* Cercle de la page générée : aucune taille ni position n'est écrite en attribut style. */
.site-preloader__origin {
  position: absolute;
  z-index: 6;
  top: calc(50% - var(--preloader-square) * 0.75);
  left: calc(50% - var(--preloader-square) / 2);
  box-sizing: border-box;
  width: var(--preloader-square);
  height: var(--preloader-square);
  border: 1.5px solid var(--neon);
  border-radius: 50%;
  background: var(--preloader-green-fill);
  box-shadow: var(--sen-sh);
  opacity: 1;
  pointer-events: none;
}

.site-preloader__origin[hidden] {
  display: none;
}

/* Chaque SVG couvre la surcouche ; les coordonnées des tracés sont celles de la page. */
.site-preloader__shape {
  position: absolute;
  z-index: 0;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.site-preloader__fusion {
  position: absolute;
  z-index: 5;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.site-preloader__shape--nav {
  --shape-fill: var(--preloader-green-fill);
  --shape-stroke: var(--neon);
  --shape-shadow: var(--preloader-green-fill);
  z-index: 4;
}

.site-preloader__shape--window {
  --shape-fill: var(--file-bar);
  --shape-stroke: var(--file-line);
  --shape-shadow: var(--preloader-window-shadow-color);
}

.site-preloader__shape--ai {
  --shape-fill: var(--ia-bar);
  --shape-stroke: var(--ia-line);
  --shape-shadow: var(--preloader-ai-shadow-color);
}

/* Cette classe est posée sur les formes non vertes jusqu'à 80 ms après la division. */
.site-preloader__shape--green {
  --shape-fill: var(--preloader-green-fill);
  --shape-stroke: var(--neon);
  --shape-shadow: var(--preloader-green-fill);
}

.site-preloader__shape-shadow {
  fill: var(--shape-shadow);
  stroke: none;
  transform: translate(4px, 4px);
  transition: fill var(--dur-preloader-color);
}

.site-preloader__shape-stroke {
  fill: none;
  stroke: var(--shape-stroke);
  stroke-width: 3px;
  stroke-linejoin: round;
  transition: stroke var(--dur-preloader-color);
}

.site-preloader__shape-fill {
  fill: var(--shape-fill);
  stroke: none;
  transition: fill var(--dur-preloader-color);
}

/* Seul le vert a un halo filtré ; les autres ombres sont les tracés décalés ci-dessus. */
.site-preloader__shape--nav .site-preloader__shape-shadow {
  filter: drop-shadow(var(--preloader-green-shadow));
  transform: none;
}

/* En mobile : vert devant les barres, formes sans cible devant la section. */
.site-preloader__shape--layer-front {
  z-index: 3;
}

.site-preloader__shape--layer-bar {
  z-index: 2;
}

.site-preloader__shape--layer-back {
  z-index: -1;
}

.site-preloader__caption {
  position: absolute;
  z-index: 6;
  top: calc(50% + var(--preloader-square) * 1.125);
  right: 0;
  left: 0;
  margin: 0;
  padding: 0 1rem;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-body);
  text-align: center;
}

.site-preloader__line {
  display: inline-block;
  width: calc(29ch + 0.7em);
  max-width: 100%;
  text-align: left;
}

.site-preloader__typed {
  white-space: nowrap;
  animation: site-preloader-type var(--dur-preloader-type) steps(27, end)
    var(--dur-preloader-type-delay) both;
}

.site-preloader__cursor {
  display: inline-block;
  width: 0.6em;
  height: 1.1em;
  margin-left: 0.1em;
  background: currentcolor;
  vertical-align: text-bottom;
  animation:
    site-preloader-blink var(--dur-cursor-blink) steps(1) infinite,
    site-preloader-follow var(--dur-preloader-type) steps(27, end) var(--dur-preloader-type-delay)
      both,
    site-preloader-enter 1ms var(--dur-preloader-elastic-intro) forwards;
}

@keyframes site-preloader-type {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0);
  }
}

@keyframes site-preloader-follow {
  from {
    transform: translateX(-27ch);
  }
  to {
    transform: none;
  }
}

@keyframes site-preloader-enter {
  to {
    opacity: 0;
  }
}

@keyframes site-preloader-blink {
  50% {
    opacity: 0;
  }
}
</style>
