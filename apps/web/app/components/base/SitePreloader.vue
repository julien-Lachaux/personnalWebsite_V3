<script setup lang="ts">
// Préloader « sauts élastiques » (carte Trello 184, révision de D83) : surcouche posée par
// app.vue sur chaque page, affichée seulement si le script de tête (`domain/preloader-script.ts`)
// a posé `PRELOADER_CLASS` sur `<html>` avant le premier affichage ; sans JavaScript ou avec moins
// d'animations, elle reste cachée. Dès le montage, le composant relève dans le DOM la navigation, les
// fenêtres et, en mobile, les quatre blocs de l'interface, calcule le plan (`planPreloader`) et anime
// chaque forme par l'API Web Animations, images clés échantillonnées dans `shapeState` (la seule source
// des trajectoires). Chaque forme a un élément pour ses sauts, à la taille du carré central, puis, si elle
// a une cible, un élément à sa taille qui le relaie à l'envol (bordure, couche et arrivée exactes).
// Le filet de pâte est un tracé SVG mis à jour image par image depuis l'horloge du document.
//
// Les pastilles « disponible » et « senior » de la page s'allument en néon par leur propre animation,
// qui survit à la fermeture de la surcouche et ne laisse rien derrière elle ; Échap, un clic ou un
// toucher l'annulent : elles sont alors visibles tout de suite.
//
// Accessibilité : `aria-hidden`, rien de focalisable, le focus n'est jamais déplacé. Position fixe :
// aucun décalage de mise en page. La page générée ne porte aucun attribut `style` (CSP) : les tailles
// des éléments de vol sont posées par le CSSOM au montage. Fichier partagé, réservé au
// lead-architecte.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import { SITE_HANDLE } from '../../composables/shell/sections.js';
import {
  choreographyOrigin,
  doughEnd,
  envolStart,
  neonFrames,
  planPreloader,
  PRELOADER_CLASS,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  shapeDough,
  shapeFrames,
  type NeckState,
  type Frame,
  type PreloaderBlocks,
  type PreloaderLayer,
  type PreloaderWindow,
  type Rect,
  type ShapeSpec,
  type SquareTone,
} from '../../domain/preloader.js';

/** Texte du bas (carte Trello, D83) : le même en français et en anglais. */
const PROMPT = '$ ';
const COMMAND = `npm run ${SITE_HANDLE} --cv`;
/** Bordure des carrés (px), celle de la feuille de style. */
const BORDER = 1.5;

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

const overlay = ref<HTMLElement | null>(null);
const green = ref<HTMLElement | null>(null);
const caption = ref<HTMLElement | null>(null);
/** Formes du rang, de gauche à droite (rendues au montage). */
const shapes = ref<Shape[]>([]);
/** Filet de chaque forme, dans le même ordre. */
const doughs = ref<NeckState[]>([]);

const rows = computed(() => shapes.value.filter((shape) => !shape.spec.green));
const flyers = computed(() =>
  shapes.value.flatMap(({ tone, spec, layer }) =>
    spec.target === null ? [] : [{ tone, spec, layer, target: spec.target }],
  ),
);

const animations: Animation[] = [];
const neon: Animation[] = [];
let observer: MutationObserver | null = null;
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

/** Arrête la surcouche : ses animations et le tracé des filets. */
function stopShapes(): void {
  stopped = true;
  observer?.disconnect();
  doughs.value = [];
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

/** Trace les filets image par image jusqu'au dernier envol. */
function traceDough(origin: number): void {
  const specs = shapes.value.map((shape) => shape.spec);
  const end = doughEnd(specs);
  function draw(): void {
    if (stopped) return;
    const t = Number(document.timeline.currentTime) - origin;
    doughs.value = specs.map((spec) => shapeDough(t, spec));
    if (t <= end) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

async function start(): Promise<void> {
  await nextTick();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  const center = boxOf(green.value!);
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
  shapes.value = plan.squares.map((square, index) => ({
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
  await nextTick();
  if (stopped) return;

  const origin = choreographyOrigin(Number(document.timeline.currentTime));
  const { fadeStart, fadeEnd, captionOff } = PRELOADER_ELASTIC_TIMELINE;
  const timing: KeyframeAnimationOptions = { duration: fadeEnd, fill: 'both' };
  const find = (selector: string): HTMLElement[] => [
    ...overlay.value!.querySelectorAll<HTMLElement>(selector),
  ];

  const rowElements = find('.site-preloader__square--row');
  const flyerElements = find('.site-preloader__square--flying');
  const jumping = [
    ...rows.value.map((shape, index) => ({ spec: shape.spec, element: rowElements[index]! })),
    ...shapes.value
      .filter((shape) => shape.spec.green)
      .map((shape) => ({ spec: shape.spec, element: green.value! })),
  ];
  for (const { spec, element } of jumping) {
    const to = spec.target === null ? fadeEnd : envolStart(spec);
    const layer = { box: boxOf(element), from: 0, to, border: null };
    animations.push(play(element, shapeFrames(spec, layer, fadeEnd), origin, timing));
  }
  flyers.value.forEach(({ spec }, index) => {
    const element = flyerElements[index]!;
    const layer = { box: boxOf(element), from: envolStart(spec), to: fadeEnd, border: BORDER };
    animations.push(play(element, shapeFrames(spec, layer, fadeEnd), origin, timing));
  });
  // La commande s'efface d'un coup, sans texte à demi transparent.
  animations.push(
    play(caption.value!, [{ opacity: 0 }, { opacity: 0 }], origin, {
      delay: captionOff,
      duration: fadeEnd - captionOff,
      fill: 'forwards',
    }),
  );
  traceDough(origin);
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
    <svg
      v-for="(dough, index) in doughs"
      :key="`dough-${index}`"
      class="site-preloader__dough"
      :class="`site-preloader__dough--${shapes[index]!.tone}`"
      :opacity="dough.opacity"
    >
      <path class="site-preloader__dough-fill" :d="dough.fill" />
      <path class="site-preloader__dough-stroke" :d="dough.stroke" />
    </svg>
    <span
      v-for="(shape, index) in rows"
      :key="`row-${index}`"
      class="site-preloader__square site-preloader__square--row"
      :class="`site-preloader__square--${shape.tone}`"
    ></span>
    <span
      ref="green"
      class="site-preloader__square site-preloader__square--nav site-preloader__square--origin"
    ></span>
    <span
      v-for="(flyer, index) in flyers"
      :key="`flyer-${index}`"
      class="site-preloader__square site-preloader__square--flying"
      :class="[
        `site-preloader__square--${flyer.tone}`,
        flyer.layer && `site-preloader__square--layer-${flyer.layer}`,
      ]"
      :style="{ width: `${flyer.target.width}px`, height: `${flyer.target.height}px` }"
    ></span>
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
  display: none;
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

.site-preloader__square {
  position: absolute;
  top: calc(50% - var(--preloader-square) * 0.75);
  left: calc(50% - var(--preloader-square) / 2);
  box-sizing: border-box;
  width: var(--preloader-square);
  height: var(--preloader-square);
  border: 1.5px solid;
  border-radius: 50%;
  opacity: 0;
  will-change: transform, opacity, border-radius;
}

.site-preloader__square--nav {
  border-color: var(--neon);
  background-color: var(--preloader-nav-fill);
  background-image: linear-gradient(var(--preloader-nav-fill), var(--preloader-nav-fill));
  box-shadow: var(--sen-sh);
}

/* En clair, le vert est l'aplat « senior » (rendu D83) ; `--preloader-nav-fill` ne vaut qu'en sombre. */
:root[data-theme='clair'] .site-preloader__square--nav {
  background-color: var(--sen-bg);
  background-image: linear-gradient(var(--sen-bg), var(--sen-bg));
}

.site-preloader__square--origin {
  z-index: 1;
  opacity: 1;
}

/* En mobile : vert devant les barres, cubes sans cible (z-index auto) devant la section. */
.site-preloader__square--layer-front {
  z-index: 3;
}

.site-preloader__square--layer-bar {
  z-index: 2;
}

.site-preloader__square--layer-back {
  z-index: -1;
}

.site-preloader__square--window {
  border-color: var(--file-line);
  background: var(--file-bar);
  box-shadow: var(--shadow);
}

.site-preloader__square--ai {
  border-color: var(--ia-line);
  background: var(--ia-bar);
  box-shadow: var(--ia-sh);
}

/* Filet de pâte au décollage : tracé SVG positionné sur toute la surcouche, les coordonnées du
   chemin sont celles de la page (cx/cy du carré). */
.site-preloader__dough {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.site-preloader__dough-stroke {
  fill: none;
  stroke-width: 1.5;
}

/* Le filet reprend la couleur et l'ombre de sa forme. */
.site-preloader__dough--nav {
  filter: drop-shadow(var(--preloader-nav-glow));
}

:root[data-theme='clair'] .site-preloader__dough--nav {
  filter: drop-shadow(var(--sen-sh));
}

.site-preloader__dough--nav .site-preloader__dough-fill {
  fill: var(--preloader-nav-fill);
}

:root[data-theme='clair'] .site-preloader__dough--nav .site-preloader__dough-fill {
  fill: var(--sen-bg);
}

.site-preloader__dough--nav .site-preloader__dough-stroke {
  stroke: var(--neon);
}

.site-preloader__dough--window {
  filter: drop-shadow(var(--shadow));
}

.site-preloader__dough--window .site-preloader__dough-fill {
  fill: var(--file-bar);
}

.site-preloader__dough--window .site-preloader__dough-stroke {
  stroke: var(--file-line);
}

.site-preloader__dough--ai {
  filter: drop-shadow(var(--ia-sh));
}

.site-preloader__dough--ai .site-preloader__dough-fill {
  fill: var(--ia-bar);
}

.site-preloader__dough--ai .site-preloader__dough-stroke {
  stroke: var(--ia-line);
}

.site-preloader__caption {
  position: absolute;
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
    site-preloader-enter 1ms var(--dur-preloader-intro) forwards;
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
