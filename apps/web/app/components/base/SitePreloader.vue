<script setup lang="ts">
// Préloader « sauts élastiques » (carte Trello 184, révision de D83) : surcouche posée par
// app.vue sur chaque page, affichée seulement si le script de tête (`domain/preloader-script.ts`)
// a posé `PRELOADER_CLASS` sur `<html>` avant le premier affichage ; sans JavaScript ou avec moins
// d'animations, elle reste cachée. Dès le montage, le composant relève dans le DOM la navigation et
// les fenêtres, calcule le plan (`planPreloader`) et anime les carrés par l'API Web Animations,
// `transform` et `opacity` seulement (technique FLIP) : 3 sauts élastiques (appel, vol en parabole
// avec ressort amorti, atterrissage), le 3e saut se prolonge en envol vers chaque fenêtre sans
// atterrissage (chute avec gravité vers le bas, courbe de Hermite vers le haut, petits arcs en
// sinus), puis fondu de la surcouche. Filet de pâte en SVG au décollage, pastilles néon
// « disponible · immédiatement » et « senior » qui s'allument à partir de 3,85 s.
// Chaque carré autre que le vert part `PRELOADER_STAGGER` ms après le précédent (maquettes).
// Les jalons sont comptés depuis le départ de l'intro CSS du vert (`originOf`).
//
// Accessibilité : `aria-hidden`, rien de focalisable, le focus n'est jamais déplacé. Position fixe :
// aucun décalage de mise en page. La page générée ne porte aucun attribut `style` (CSP) : les
// positions des carrés en vol sont posées par le CSSOM au montage. Fichier partagé, réservé au
// lead-architecte.
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import { SITE_HANDLE } from '../../composables/shell/sections.js';
import {
  arcState,
  crouchState,
  doughState,
  fallState,
  hermiteState,
  jumpArc,
  JUMP1_HEIGHT,
  JUMP2_HEIGHT_MAX,
  landState,
  originOfIntro,
  planPreloader,
  PRELOADER_CLASS,
  PRELOADER_ELASTIC_MAX_MS,
  PRELOADER_ELASTIC_TIMELINE,
  PRELOADER_NEON_AVAILABLE,
  PRELOADER_NEON_SENIOR,
  PRELOADER_STAGGER,
  radiusState,
  stretchState,
  type Frame,
  type PlannedSquare,
  type PreloaderWindow,
  type Rect,
} from '../../domain/preloader.js';

/** Texte du bas (carte Trello, D83) : le même en français et en anglais. */
const PROMPT = '$ ';
const COMMAND = `npm run ${SITE_HANDLE} --cv`;

const overlay = ref<HTMLElement | null>(null);
const green = ref<HTMLElement | null>(null);
const caption = ref<HTMLElement | null>(null);
/** Carrés du rang autres que le vert, dans l'ordre du rang (rendus au montage). */
const squares = ref<PlannedSquare[]>([]);
/** Carrés de vol, un par carré qui a une cible, vert compris (rendus au montage). */
const flights = ref<PlannedSquare[]>([]);
/** Filet de pâte au décollage (chemin SVG et opacité, animés image par image). */
const dough = ref<SVGSVGElement | null>(null);
const doughD = ref('');
const doughOpacity = ref(0);

const animations: Animation[] = [];
let observer: MutationObserver | null = null;
let stopped = false;

function rectOf(element: Element): Rect {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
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

/** Origine commune de la chorégraphie : le départ réel de l’intro CSS du carré vert. */
let origin = 0;

/** Lance une animation sur l'horloge du document, comptée depuis l'origine de la chorégraphie. */
function play(
  element: HTMLElement,
  frames: Frame[],
  from: number,
  to: number,
  easing = 'linear',
  lag = 0,
): Animation {
  const animation = element.animate(frames, {
    delay: from + lag,
    duration: to - from,
    easing,
    fill: 'forwards',
  });
  animation.startTime = origin;
  animations.push(animation);
  return animation;
}

function close(): void {
  document.documentElement.classList.remove(PRELOADER_CLASS);
}

function stop(): void {
  stopped = true;
  observer?.disconnect();
  doughD.value = '';
  doughOpacity.value = 0;
  animations.forEach((animation) => animation.cancel());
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

/** Frames d'un saut élastique complet (appel, vol en parabole avec ressort, atterrissage).
 * Retourne une image clé par étape de 10 ms pour que le composant puisse l'interpoler
 * via l'API Web Animations. t en ms, S : côté du carré (px). */
function jumpFrames(squareSide: number, height: number): Frame[] {
  const { jump1, jump2, jump3 } = PRELOADER_ELASTIC_TIMELINE;
  const total =
    jump1.crouch +
    jump1.air +
    jump1.land +
    jump2.crouch +
    jump2.air +
    jump2.land +
    jump3.crouch +
    jump3.air;
  const frames: Frame[] = [];
  const steps = Math.ceil(total / 10);
  for (let k = 0; k <= steps; k++) {
    const t = (k * total) / steps;
    let scaleX = 1;
    let scaleY: number;
    let translateY = 0;
    let radius = squareSide / 2;
    let translateYStr = '0%';

    if (t < jump1.crouch) {
      const { scaleY: sy, translateY: ty } = crouchState(t, jump1.crouch);
      scaleY = sy;
      translateYStr = ty;
    } else if (t < jump1.crouch + jump1.air) {
      const pt = t - jump1.crouch;
      const arc = jumpArc(pt, jump1.air, height);
      const stretch = stretchState(pt, jump1.air, height);
      const r = radiusState(pt, jump1.air, squareSide);
      scaleX = stretch.scaleX;
      scaleY = stretch.scaleY;
      translateY = arc.translateY;
      radius = r;
    } else if (t < jump1.crouch + jump1.air + jump1.land) {
      const pt = t - jump1.crouch - jump1.air;
      const { scaleX: lx, scaleY: ly, translateY: tly } = landState(pt, jump1.land);
      scaleX = lx;
      scaleY = ly;
      translateYStr = tly;
    } else if (t < jump1.crouch + jump1.air + jump1.land + jump2.crouch) {
      const pt = t - jump1.crouch - jump1.air - jump1.land;
      const { scaleY: sy, translateY: ty } = crouchState(pt, jump2.crouch);
      scaleY = sy;
      translateYStr = ty;
    } else if (t < jump1.crouch + jump1.air + jump1.land + jump2.crouch + jump2.air) {
      const pt = t - jump1.crouch - jump1.air - jump1.land - jump2.crouch;
      const arc = jumpArc(pt, jump2.air, height);
      const stretch = stretchState(pt, jump2.air, height);
      const r = radiusState(pt, jump2.air, squareSide);
      scaleX = stretch.scaleX;
      scaleY = stretch.scaleY;
      translateY = arc.translateY;
      radius = r;
    } else if (t < jump1.crouch + jump1.air + jump1.land + jump2.crouch + jump2.air + jump2.land) {
      const pt = t - jump1.crouch - jump1.air - jump1.land - jump2.crouch - jump2.air;
      const { scaleX: lx, scaleY: ly, translateY: tly } = landState(pt, jump2.land);
      scaleX = lx;
      scaleY = ly;
      translateYStr = tly;
    } else {
      const pt = t - jump1.crouch - jump1.air - jump1.land - jump2.crouch - jump2.air - jump2.land;
      const arc = jumpArc(pt, jump3.air, 1.5 * squareSide);
      const stretch = stretchState(pt, jump3.air, 1.5 * squareSide);
      const r = radiusState(pt, jump3.air, squareSide);
      scaleX = stretch.scaleX;
      scaleY = stretch.scaleY;
      translateY = arc.translateY;
      radius = r;
    }

    frames.push({
      offset: k / steps,
      transform: `translate(0px, ${translateYStr === '0%' ? translateY + 'px' : translateYStr}) scale(${scaleX}, ${scaleY})`,
      borderRadius: `${radius}px`,
      easing: 'linear',
    });
  }
  return frames;
}

/** Frames d'envol vers une cible (sans atterrissage). */
function flyToFrames(
  startX: number,
  startY: number,
  target: Rect,
  duration: number,
  down: boolean,
  v0: number,
  sens: number,
): Frame[] {
  const frames: Frame[] = [];
  const steps = Math.ceil(duration / 10);
  const distX = target.x - startX;
  const distY = target.y - startY;
  const dist = Math.hypot(distX, distY);
  const amplitude = Math.min(0.18 * dist, 2.2 * 80) * sens;
  for (let k = 0; k <= steps; k++) {
    const u = k / steps;
    const t = duration * u;
    const base = down
      ? fallState(t, duration, v0, distY)
      : hermiteState(t, duration, 0, distY, v0, 0);
    const arc = arcState(t, duration, amplitude, sens);
    const x = base.x + arc.x;
    const y = base.y + arc.y;
    const sm = u * u * (3 - 2 * u);
    frames.push({
      offset: u,
      transform: `translate(${startX + x}px, ${startY + y}px) scale(${1 - sm}, ${1 - sm})`,
      borderRadius: `${6 * sm}px`,
      opacity: 1,
      easing: 'linear',
    });
  }
  return frames;
}

async function start(): Promise<void> {
  await nextTick();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  const element = green.value!;
  const center: Rect = {
    x: element.offsetLeft,
    y: element.offsetTop,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
  const plan = planPreloader({
    viewport: { width: window.innerWidth, height: window.innerHeight },
    square: center.width,
    nav: [
      ...document.querySelectorAll('.top-bar, .action-bar, .bottom-nav, .annex-layout__header'),
    ].map(rectOf),
    windows: windowsOf(),
  });
  squares.value = plan.squares.filter((square) => square.tone !== 'nav');
  flights.value = plan.squares.filter((square) => square.target !== null);
  await nextTick();
  if (stopped) return;
  origin = originOfIntro(
    element,
    Number(document.timeline.currentTime),
    PRELOADER_ELASTIC_TIMELINE,
    PRELOADER_ELASTIC_MAX_MS,
  );
  const { rest, jump1, jump2, jump3, flyToWindow, fadeStart, fadeEnd } = PRELOADER_ELASTIC_TIMELINE;
  const jump1Total = jump1.crouch + jump1.air + jump1.land;
  const jump2Total = jump2.crouch + jump2.air + jump2.land;
  const jump3Total = jump3.crouch + jump3.air;
  // Filet de pâte au décollage du premier saut (carte 184) : tracé SVG (d) et opacité animés
  // image par image, entre le sol et le bas du carré, jusqu'à ce qu'il casse à 30 % du vol.
  const doughDuration = jump1.air;
  let doughT = 0;
  function animateDough(): void {
    const state = doughState(
      doughT,
      doughDuration,
      center.width,
      center.x + center.width / 2,
      center.y + center.height,
    );
    doughD.value = state.d;
    doughOpacity.value = state.opacity;
    if (state.opacity > 0 && state.d !== '' && !stopped) {
      doughT += 10;
      requestAnimationFrame(animateDough);
    }
  }
  animateDough();
  let rank = 0;
  for (const square of plan.squares) {
    const lag = square.tone === 'nav' ? 0 : ++rank * PRELOADER_STAGGER;
    // Saut 1
    play(
      element,
      jumpFrames(center.width, JUMP1_HEIGHT * center.width),
      rest,
      rest + jump1Total,
      'linear',
      lag,
    );
    // Saut 2
    play(
      element,
      jumpFrames(center.width, JUMP2_HEIGHT_MAX * center.width),
      rest + jump1Total,
      rest + jump1Total + jump2Total,
      'linear',
      lag,
    );
    // Saut 3 + envol
    const jump3End = rest + jump1Total + jump2Total + jump3Total;
    if (square.target !== null) {
      play(
        element,
        flyToFrames(
          center.x,
          center.y,
          square.target,
          flyToWindow,
          square.target.y > center.y,
          -0.5,
          rank % 2 === 0 ? 1 : -1,
        ),
        jump3End,
        jump3End + flyToWindow,
        'linear',
        lag,
      );
    }
  }
  // Pastilles néon de la page (« disponible · immédiatement » et « senior ») : invisibles
  // jusqu'à 3,85 s, puis elles s'allument en néon (opacité + filter seulement, aucun décalage de
  // mise en page) par l'ajout d'une classe sur <html>. « senior » 0,28 s après « disponible ».
  // Rien ne se déclenche si le préloader a été fermé entre-temps.
  setTimeout(() => {
    if (!stopped) document.documentElement.classList.add(PRELOADER_NEON_AVAILABLE);
  }, PRELOADER_ELASTIC_TIMELINE.neonStart);
  setTimeout(() => {
    if (!stopped) document.documentElement.classList.add(PRELOADER_NEON_SENIOR);
  }, PRELOADER_ELASTIC_TIMELINE.neonStart + PRELOADER_ELASTIC_TIMELINE.neonGap);
  // Fondu de la surcouche, puis fermeture.
  play(overlay.value!, [{ opacity: 1 }, { opacity: 0 }], fadeStart, fadeEnd, 'linear')
    .finished.then(close)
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

onBeforeUnmount(stop);
</script>

<template>
  <div ref="overlay" class="site-preloader" aria-hidden="true">
    <span
      ref="green"
      class="site-preloader__square site-preloader__square--nav site-preloader__square--origin"
    ></span>
    <span
      v-for="(square, index) in squares"
      :key="index"
      class="site-preloader__square site-preloader__square--row"
      :class="`site-preloader__square--${square.tone}`"
    ></span>
    <svg ref="dough" class="site-preloader__dough" :style="{ opacity: doughOpacity }">
      <path :d="doughD" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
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
  background-color: #152c2d;
  background-image: linear-gradient(#152c2d, #152c2d);
  box-shadow: var(--sen-sh);
}

.site-preloader__square--origin {
  z-index: 1;
  opacity: 1;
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

/* Pastilles néon de la page : gérées par StatusPill et SeniorBadge via les classes
   preloader-neon-available / preloader-neon-senior posées sur <html> par le préloader. */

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
