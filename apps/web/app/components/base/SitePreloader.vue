<script setup lang="ts">
// Préloader « sauts élastiques » (carte Trello 184, révision de D83) : surcouche posée par
// app.vue sur chaque page, affichée seulement si le script de tête (`domain/preloader-script.ts`)
// a posé `PRELOADER_CLASS` sur `<html>` avant le premier affichage ; sans JavaScript ou avec moins
// d'animations, elle reste cachée. Dès le montage, le composant relève dans le DOM la navigation et
// les fenêtres, calcule le plan (`planPreloader`) et anime chaque carré par l'API Web Animations,
// `transform` et `opacity` seulement (technique FLIP) : 3 sauts élastiques (appel, vol en parabole
// avec ressort amorti, atterrissage), le 3e saut se prolonge en envol vers chaque fenêtre sans
// atterrissage (chute avec gravité vers le bas, courbe de Hermite vers le haut, petits arcs en
// sinus), puis fondu de la surcouche. Filet de pâte en SVG au décollage de chaque forme,
// pastilles néon « disponible · immédiatement » et « senior » qui s'allument à partir de 3,85 s.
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
  crouchState,
  doughState,
  flyToFrames,
  jumpArc,
  JUMP1_HEIGHT,
  JUMP2_HEIGHT_MAX,
  JUMP3_HEIGHT,
  landState,
  neonState,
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
/** Filets de pâte au décollage, un par événement de décollage (vert, rang, envol). */
const doughs = ref<{ d: string; opacity: number }[]>([]);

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

/** Origine commune de la chorégraphie : le départ réel de l'intro CSS du carré vert. */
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
  doughs.value = [];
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

/** Rectangle de la place d'un carré dans le rang, à partir du carré central affiché. */
function rowRect(center: Rect, square: PlannedSquare, scale: number): Rect {
  const width = center.width * scale;
  const height = center.height * scale;
  return {
    x: center.x + center.width / 2 + square.offset - width / 2,
    y: center.y + center.height / 2 - height / 2,
    width,
    height,
  };
}

/** Frames du saut 1 (cercle vert seul) : vol vertical au centre, sans déplacement horizontal. */
function jump1Frames(squareSide: number, height: number): Frame[] {
  const { jump1 } = PRELOADER_ELASTIC_TIMELINE;
  const total = jump1.crouch + jump1.air + jump1.land;
  const frames: Frame[] = [];
  const steps = Math.ceil(total / 10);
  for (let k = 0; k <= steps; k++) {
    const t = (k * total) / steps;
    let scaleX = 1;
    let scaleY: number;
    let translateY = 0;
    let translateYStr = '0%';
    let radius = squareSide / 2;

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
    } else {
      const pt = t - jump1.crouch - jump1.air;
      const { scaleX: lx, scaleY: ly, translateY: tly } = landState(pt, jump1.land);
      scaleX = lx;
      scaleY = ly;
      translateYStr = tly;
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

/** Frames du saut 2 (division) : vol du centre vers la place dans le rang, déplacement horizontal inclus. */
function jump2Frames(squareSide: number, height: number, offsetX: number): Frame[] {
  const { jump2 } = PRELOADER_ELASTIC_TIMELINE;
  const total = jump2.crouch + jump2.air + jump2.land;
  const frames: Frame[] = [];
  const steps = Math.ceil(total / 10);
  for (let k = 0; k <= steps; k++) {
    const t = (k * total) / steps;
    let scaleX = 1;
    let scaleY: number;
    let translateY = 0;
    let translateYStr = '0%';
    let translateX = 0;
    let radius = squareSide / 2;

    if (t < jump2.crouch) {
      const { scaleY: sy, translateY: ty } = crouchState(t, jump2.crouch);
      scaleY = sy;
      translateYStr = ty;
    } else if (t < jump2.crouch + jump2.air) {
      const pt = t - jump2.crouch;
      const arc = jumpArc(pt, jump2.air, height);
      const stretch = stretchState(pt, jump2.air, height);
      const r = radiusState(pt, jump2.air, squareSide);
      scaleX = stretch.scaleX;
      scaleY = stretch.scaleY;
      translateY = arc.translateY;
      radius = r;
      // Déplacement horizontal du centre vers la place dans le rang, proportionnel à la progression du vol.
      const q = Math.min(Math.max(pt / jump2.air, 0), 1);
      translateX = offsetX * q;
    } else {
      const pt = t - jump2.crouch - jump2.air;
      const { scaleX: lx, scaleY: ly, translateY: tly } = landState(pt, jump2.land);
      scaleX = lx;
      scaleY = ly;
      translateYStr = tly;
      translateX = offsetX;
    }

    frames.push({
      offset: k / steps,
      transform: `translate(${translateX}px, ${translateYStr === '0%' ? translateY + 'px' : translateYStr}) scale(${scaleX}, ${scaleY})`,
      borderRadius: `${radius}px`,
      easing: 'linear',
    });
  }
  return frames;
}

/** Frames du saut 3 partiel (appel + 30 % du vol aérien) : décollage à la place dans le rang,
 * sans déplacement horizontal. À 30 %, la forme est devenue carrée. */
function jump3PartialFrames(squareSide: number): Frame[] {
  const { jump3 } = PRELOADER_ELASTIC_TIMELINE;
  const total = jump3.crouch + 0.3 * jump3.air;
  const frames: Frame[] = [];
  const steps = Math.ceil(total / 10);
  for (let k = 0; k <= steps; k++) {
    const t = (k * total) / steps;
    let scaleX = 1;
    let scaleY: number;
    let translateY = 0;
    let radius = squareSide / 2;

    if (t < jump3.crouch) {
      const { scaleY: sy } = crouchState(t, jump3.crouch);
      scaleY = sy;
    } else {
      const pt = t - jump3.crouch;
      const arc = jumpArc(pt, jump3.air, JUMP3_HEIGHT * squareSide);
      const stretch = stretchState(pt, jump3.air, JUMP3_HEIGHT * squareSide);
      const r = radiusState(pt, jump3.air, squareSide);
      scaleX = stretch.scaleX;
      scaleY = stretch.scaleY;
      translateY = arc.translateY;
      radius = r;
    }

    frames.push({
      offset: k / steps,
      transform: `translate(0px, ${translateY + 'px'}) scale(${scaleX}, ${scaleY})`,
      borderRadius: `${radius}px`,
      easing: 'linear',
    });
  }
  return frames;
}

/** Filet de pâte au décollage : tracé et opacité mis à jour image par image depuis le temps réel.
 * `index` identifie l'événement de décollage ; l'entrée correspondante du tableau est remplacée
 * à chaque frame pour rester réactive. */
function startDough(index: number, square: number, cx: number, cy: number, duration: number): void {
  let t = 0;
  function animate(): void {
    if (stopped) return;
    const state = doughState(t, duration, square, cx, cy);
    const next = [...doughs.value];
    while (next.length <= index) next.push({ d: '', opacity: 0 });
    next[index] = { d: state.d, opacity: state.opacity };
    doughs.value = next;
    if (state.opacity > 0 && state.d !== '') {
      t += 10;
      requestAnimationFrame(animate);
    } else {
      const final = [...doughs.value];
      final[index] = { d: '', opacity: 0 };
      doughs.value = final;
    }
  }
  requestAnimationFrame(animate);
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
  const jump3End = rest + jump1Total + jump2Total + jump3.crouch + jump3.air;
  // L'envol démarre à 30 % du vol du saut 3 (forme devenue carrée, vitesse conservée).
  const envolStart = rest + jump1Total + jump2Total + jump3.crouch + 0.3 * jump3.air;

  // Filet de pâte au décollage du premier saut (carré vert).
  startDough(0, center.width, center.x + center.width / 2, center.y + center.height, jump1.air);

  // Saut 1 : le carré vert seul saute au centre.
  play(
    element,
    jump1Frames(center.width, JUMP1_HEIGHT * center.width),
    rest,
    rest + jump1Total,
    'linear',
  );

  let rank = 0;
  let doughIndex = 1;
  for (const square of plan.squares) {
    const lag = square.tone === 'nav' ? 0 : ++rank * PRELOADER_STAGGER;
    const place = rowRect(center, square, plan.scale);
    const rowIndex = square.tone === 'nav' ? -1 : rank - 1;
    const rowEl =
      rowIndex >= 0
        ? document.querySelectorAll<HTMLElement>('.site-preloader__square--row')[rowIndex]
        : null;

    if (square.tone !== 'nav' && rowEl) {
      // Saut 2 : chaque carré (sauf le vert) file du centre vers sa place dans le rang.
      play(
        rowEl,
        jump2Frames(center.width, JUMP2_HEIGHT_MAX * center.width, square.offset),
        rest + jump1Total,
        rest + jump1Total + jump2Total,
        'linear',
        lag,
      );
      // Filet de pâte au décollage du saut 2.
      startDough(
        doughIndex++,
        center.width,
        center.x + center.width / 2,
        center.y + center.height,
        jump2.air,
      );
    }

    if (square.target !== null) {
      // Saut 3 + envol : chaque carré qui a une cible décolle de sa place et file vers sa fenêtre.
      const down = square.target.y > place.y;
      const fromPlace = square.tone === 'nav' ? center : place;
      const distX = fromPlace.x - square.target.x;
      const distY = fromPlace.y - square.target.y;
      const targetEl = square.tone === 'nav' ? element : rowEl!;
      if (targetEl) {
        // Positionner l'élément sur sa cible (top/left) avec un translate pour le ramener à sa place de départ.
        targetEl.style.top = square.target.y + 'px';
        targetEl.style.left = square.target.x + 'px';
        targetEl.style.transform = `translate(${distX}px, ${distY}px)`;
        // Saut 3 partiel : appel + décollage vertical (30 % du vol).
        play(
          targetEl,
          jump3PartialFrames(center.width),
          rest + jump1Total + jump2Total,
          envolStart,
          'linear',
          lag,
        );
        // Envol vers la cible, en gardant la vitesse du saut.
        play(
          targetEl,
          flyToFrames(
            center.width,
            distX,
            distY,
            square.target,
            flyToWindow,
            down,
            -0.5,
            rank % 2 === 0 ? 1 : -1,
          ),
          envolStart,
          envolStart + flyToWindow,
          'linear',
          lag,
        );
      }
      // Filet de pâte au décollage de l'envol.
      startDough(
        doughIndex++,
        center.width,
        fromPlace.x + fromPlace.width / 2,
        fromPlace.y + fromPlace.height,
        jump3.air,
      );
    } else if (plan.layout === 'mobile' && rowEl) {
      // Mobile : forme sans fenêtre, elle tombe, tourne de 60°, rétrécit et disparaît en 0,55 s.
      const vanishDuration = PRELOADER_ELASTIC_TIMELINE.vanishMobile;
      const vanishStart = jump3End;
      for (let k = 0; k <= Math.ceil(vanishDuration / 10); k++) {
        const t = (k * vanishDuration) / Math.ceil(vanishDuration / 10);
        const u = t / vanishDuration;
        play(
          rowEl,
          [
            {
              offset: 0,
              transform: `translate(${square.offset}px, 0px) rotate(0deg) scale(${plan.scale})`,
            },
            {
              offset: 1,
              transform: `translate(${square.offset}px, 0px) rotate(${60 * u}deg) scale(${(1 - u) * plan.scale})`,
            },
          ],
          vanishStart,
          vanishStart + vanishDuration,
          'linear',
          lag,
        );
      }
    }
  }

  // Pastilles néon de la page : invisibles jusqu'à 3,85 s, puis elles s'allument en néon
  // (opacité + filter seulement, aucun décalage de mise en page) par l'ajout d'une classe sur <html>
  // et par les valeurs de `neonState` posées en propriétés CSS. « senior » 0,28 s après « disponible ».
  // Rien ne se déclenche si le préloader a été fermé entre-temps.
  function startNeon(pastille: 'available' | 'senior', startDelay: number): void {
    setTimeout(() => {
      if (stopped) return;
      document.documentElement.classList.add(
        pastille === 'available' ? PRELOADER_NEON_AVAILABLE : PRELOADER_NEON_SENIOR,
      );
      let t = 0;
      function animate(): void {
        if (stopped) return;
        const state = neonState(t, PRELOADER_ELASTIC_TIMELINE.neonDuration);
        const prefix = `--preloader-neon-${pastille}`;
        document.documentElement.style.setProperty(`${prefix}-opacity`, String(state.opacity));
        document.documentElement.style.setProperty(
          `${prefix}-brightness`,
          String(state.brightness),
        );
        if (t < PRELOADER_ELASTIC_TIMELINE.neonDuration) {
          t += 10;
          requestAnimationFrame(animate);
        }
      }
      requestAnimationFrame(animate);
    }, startDelay);
  }

  startNeon('available', PRELOADER_ELASTIC_TIMELINE.neonStart);
  startNeon('senior', PRELOADER_ELASTIC_TIMELINE.neonStart + PRELOADER_ELASTIC_TIMELINE.neonGap);

  // Fermeture par l'utilisateur : pastilles visibles tout de suite.
  const revealNeon = (): void => {
    if (!stopped) {
      document.documentElement.classList.add(PRELOADER_NEON_AVAILABLE);
      document.documentElement.classList.add(PRELOADER_NEON_SENIOR);
    }
  };
  document.documentElement.addEventListener('keydown', revealNeon, { once: true });
  document.documentElement.addEventListener('pointerdown', revealNeon, { once: true });

  // Fondu de la surcouche, puis fermeture.
  play(overlay.value!, [{ opacity: 1 }, { opacity: 0 }], fadeStart, fadeEnd, 'linear')
    .finished.then(() => {
      close();
      document.documentElement.removeEventListener('keydown', revealNeon);
      document.documentElement.removeEventListener('pointerdown', revealNeon);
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
    <span
      ref="green"
      class="site-preloader__square site-preloader__square--nav site-preloader__square--origin site-preloader__square--flying"
    ></span>
    <span
      v-for="(square, index) in squares"
      :key="index"
      class="site-preloader__square site-preloader__square--row"
      :class="[
        `site-preloader__square--${square.tone}`,
        square.target !== null ? 'site-preloader__square--flying' : '',
      ]"
    ></span>
    <svg
      v-for="(dough, index) in doughs"
      :key="index"
      class="site-preloader__dough"
      :style="{ opacity: dough.opacity }"
    >
      <path
        :d="dough.d"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>
    <svg v-if="doughs.length === 0" class="site-preloader__dough" style="opacity: 0">
      <path d="" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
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
