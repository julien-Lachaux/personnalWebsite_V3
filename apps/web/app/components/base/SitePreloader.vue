<script setup lang="ts">
// Préloader « carrés » (D83, lot 139, maquettes `design/handoff-v8/preloader/`) : surcouche posée par
// app.vue sur chaque page, affichée seulement si le script de tête (`domain/preloader-script.ts`) a posé
// `PRELOADER_CLASS` sur `<html>` avant le premier affichage ; sans JavaScript ou avec moins d'animations,
// elle reste cachée. Dès le premier affichage, la CSS pose le carré vert au centre, l'y fait attendre puis
// sauter deux fois ; au montage, le
// composant relève dans le DOM la navigation et les fenêtres, calcule le plan (`planPreloader`) et anime
// les carrés (opaques) par l'API Web Animations, `transform` (FLIP) et `opacity` (bascules instantanées,
// fondu final seulement) : saut de division d'où les carrés sortent de derrière le vert,
// relève par des carrés de vol nés invisibles sur leurs cibles (aucun élément affiché ne change de place :
// décalage de mise en page nul), vol, attente, puis fondu de la surcouche, qu'il ferme en retirant le
// marqueur. Chaque carré autre que le vert part `PRELOADER_STAGGER` ms après le précédent (maquettes).
// Les jalons sont comptés depuis le départ de l'intro CSS du vert (`originOf`), origine commune de toute
// la chorégraphie ; un montage tardif retarde la division ou rattrape l'animation, au-delà du vol il
// ferme sans animer. La fermeture de secours (au plus tard 4,2 s),
// Échap, toute touche et tout appui appartiennent au script de tête : ils marchent avant le montage ;
// le composant arrête alors ses animations.
//
// Accessibilité : `aria-hidden`, rien de focalisable, le focus n'est jamais déplacé ; le texte du bas est
// une commande, identique dans les deux langues, marquée `lang="en"`. Position fixe : aucun décalage de
// mise en page. La page générée ne porte aucun attribut `style` (CSP) : les positions des carrés en vol
// sont posées par le CSSOM au montage. Fichier partagé, réservé au lead-architecte.
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import { SITE_HANDLE } from '../../composables/shell/sections.js';
import {
  flyFrames,
  planPreloader,
  PRELOADER_CLASS,
  PRELOADER_EASING,
  PRELOADER_MAX_MS,
  PRELOADER_STAGGER,
  PRELOADER_TIMELINE,
  rowRect,
  SPLIT_OFFSETS,
  splitFrames,
  vanishFrames,
  type Frame,
  type PlannedSquare,
  type PreloaderWindow,
  type Rect,
} from '../../domain/preloader.js';

/**
 * Texte du bas (carte Trello, D83) : le même en français et en anglais. L'invite `$ ` est là dès le
 * premier affichage, la commande s'écrit lettre à lettre (`--dur-preloader-type`, une étape par
 * caractère, `PRELOADER_COMMAND_LENGTH` de `domain/preloader.ts`), puis se lance à la fin de
 * l'introduction : le curseur s'éteint quand le carré vert se divise.
 */
const PROMPT = '$ ';
const COMMAND = `npm run ${SITE_HANDLE} --cv`;

/** Navigation affichée : barre du haut (bureau, pages annexes), barre d'actions et onglets du bas. */
const NAV_SELECTOR = '.top-bar, .action-bar, .bottom-nav, .annex-layout__header';
/** Fenêtres, par ordre de préférence : tuiles de la mosaïque, onglets, fenêtre d'une page annexe. */
const WINDOW_SELECTORS = ['[data-tile]', '.app-shell__section', '.annex-page__window'];

const overlay = ref<HTMLElement | null>(null);
const green = ref<HTMLElement | null>(null);
const caption = ref<HTMLElement | null>(null);
/** Carrés du rang autres que le vert, dans l'ordre du rang (rendus au montage). */
const others = ref<PlannedSquare[]>([]);
/** Carrés de vol, un par carré qui a une cible, vert compris (rendus au montage). */
const flights = ref<PlannedSquare[]>([]);

const animations: Animation[] = [];
let observer: MutationObserver | null = null;
let stopped = false;

function rectOf(element: Element): Rect {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
}

function windowsOf(): PreloaderWindow[] {
  for (const selector of WINDOW_SELECTORS) {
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

/** Origine des jalons sur `document.timeline` (ms), relevée au montage (`originOf`). */
let origin = 0;

/**
 * Origine commune de la chorégraphie : le départ réel de l'intro CSS du carré vert, qui commence au
 * premier calcul de style et non à 0. Comptée depuis 0, la division lui prendrait la main avant la fin
 * de son deuxième saut (saut de position). Un montage après la fin de l'intro retarde d'autant la
 * division, dans la limite de ce que la fermeture de secours laisse jouer. Sans intro relevée : 0.
 */
function originOf(element: HTMLElement): number {
  // Vue suffixe le nom des @keyframes d'un style scoped.
  const css = element
    .getAnimations()
    .find((animation) =>
      (animation as CSSAnimation).animationName.startsWith('site-preloader-intro'),
    );
  if (css === undefined) return 0;
  const now = Number(document.timeline.currentTime);
  const started = css.startTime === null ? now : Number(css.startTime);
  return Math.min(
    Math.max(started, now - PRELOADER_TIMELINE.intro),
    PRELOADER_MAX_MS - PRELOADER_TIMELINE.end,
  );
}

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
  animations.forEach((animation) => animation.cancel());
}

function squaresOf(kind: string): HTMLElement[] {
  // Ordre du DOM = ordre des listes (les tableaux de `ref` dans un `v-for` ne le garantissent pas).
  return [...overlay.value!.querySelectorAll<HTMLElement>(`.site-preloader__square--${kind}`)];
}

async function start(): Promise<void> {
  // La coquille choisit sa disposition à son propre montage (`useShellMode`) : mesurer après son rendu
  // et une image, onglets ou mosaïque posés.
  await nextTick();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (stopped) return;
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
    nav: [...document.querySelectorAll(NAV_SELECTOR)].map(rectOf),
    windows: windowsOf(),
  });
  others.value = plan.squares.filter((square) => square.tone !== 'nav');
  flights.value = plan.squares.filter((square) => square.target !== null);
  await nextTick();
  if (stopped) return;
  // Les carrés de vol naissent invisibles sur leur cible, avant toute image : aucun élément affiché
  // ne change de place dans la mise en page (décalage nul), le vol n'anime que `transform`.
  const flyers = squaresOf('flying');
  flights.value.forEach((square, index) => {
    const { x, y, width, height } = square.target!;
    Object.assign(flyers[index]!.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
  });
  origin = originOf(element);
  const rest = squaresOf('row');
  const { intro, land, caption: hide, vanish, arrive, fade, end } = PRELOADER_TIMELINE;
  let rank = 0;
  for (const square of plan.squares) {
    const row = square.tone === 'nav' ? element : rest.shift()!;
    // Courbe portée par chaque image clé de la division (`splitFrames`).
    const lag = square.tone === 'nav' ? 0 : ++rank * PRELOADER_STAGGER;
    // Saut de division commun, sans décalage : les carrés restent derrière le vert jusqu'au sommet.
    play(row, splitFrames(square, plan.scale), intro, land);
    if (square.tone !== 'nav') {
      // Montré d'un coup au sommet, caché avant (jamais de fondu).
      const born = intro + SPLIT_OFFSETS.split * (land - intro);
      play(row, [{ opacity: 1 }, { opacity: 1 }], born, land);
    }
    if (square.target === null) {
      play(row, vanishFrames(square, plan.scale), land, vanish, PRELOADER_EASING, lag);
      continue;
    }
    // Relève : le carré du rang s'efface quand son carré de vol paraît à sa place, puis vole.
    play(row, [{ opacity: 0 }, { opacity: 0 }], land, arrive, 'linear', lag);
    const frames = flyFrames(rowRect(center, square, plan.scale), square.target);
    play(
      flyers.shift()!,
      frames.map((frame) => ({ ...frame, opacity: 1 })),
      land,
      arrive,
      PRELOADER_EASING,
      lag,
    );
  }
  // Texte du bas effacé d'un coup pendant le vol (maquettes : 40 %), jamais en fondu : une opacité
  // partielle le rendrait illisible (contraste sous 4,5:1, relevé par axe pendant le chargement).
  play(caption.value!, [{ opacity: 0 }, { opacity: 0 }], hide, end);
  play(overlay.value!, [{ opacity: 1 }, { opacity: 0 }], fade, end, PRELOADER_EASING).finished.then(
    close,
    () => undefined,
  );
}

onMounted(() => {
  const root = document.documentElement;
  if (!root.classList.contains(PRELOADER_CLASS)) return;
  if (Number(document.timeline.currentTime) >= PRELOADER_TIMELINE.arrive) {
    close();
    return;
  }
  observer = new MutationObserver(() => {
    if (!root.classList.contains(PRELOADER_CLASS)) stop();
  });
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  void start();
});

onBeforeUnmount(stop);
</script>

<template>
  <div ref="overlay" class="site-preloader" aria-hidden="true">
    <span
      v-for="(square, index) in others"
      :key="index"
      class="site-preloader__square site-preloader__square--row"
      :class="`site-preloader__square--${square.tone}`"
    ></span>
    <span
      ref="green"
      class="site-preloader__square site-preloader__square--nav site-preloader__square--origin"
    ></span>
    <span
      v-for="(square, index) in flights"
      :key="index"
      class="site-preloader__square site-preloader__square--flying"
      :class="`site-preloader__square--${square.tone}`"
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
/* Cachée par défaut : seule la classe du script de tête l'affiche (rien sans JavaScript). */
.site-preloader {
  display: none;
}

:root.preloading .site-preloader {
  /* Côté du carré central : 60 px sur un téléphone, 80 px au bureau (maquettes), mis à l'échelle du texte. */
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
  border-radius: 0.5rem;
  opacity: 0;
  /* Couche propre dès l'affichage : ni promotion au départ d'une animation ou à la relève, ni
     redessin de l'ombre et de la bordure à chaque échelle. */
  will-change: transform, opacity;
}

/* Vert : même dessin que la pastille « senior » dans chaque thème, ombre comprise, mais opaque : sa
   teinte (translucide en sombre) est posée sur un fond plein `--bg`, le rendu sur la page est le même. */
.site-preloader__square--nav {
  border-color: var(--neon);
  background-color: var(--bg);
  background-image: linear-gradient(var(--sen-bg), var(--sen-bg));
  box-shadow: var(--sen-sh);
}

/* Carré vert du départ : visible dès le premier affichage au centre, il attend puis saute deux fois.
   Au-dessus des carrés du rang, qui naissent derrière lui. */
.site-preloader__square--origin {
  z-index: 1;
  opacity: 1;
  animation: site-preloader-intro var(--dur-preloader-intro) cubic-bezier(0.45, 0, 0.55, 1) both;
}

/* Violet : barre de titre des fenêtres. */
.site-preloader__square--window {
  border-color: var(--file-line);
  background: var(--file-bar);
  box-shadow: var(--shadow);
}

/* Orange : barre de titre de `ia.md`. */
.site-preloader__square--ai {
  border-color: var(--ia-line);
  background: var(--ia-bar);
  box-shadow: var(--ia-sh);
}

/* Carré de vol : né invisible sur sa cible (positions par le CSSOM), la transformation part du coin
   haut gauche. */
.site-preloader__square--flying {
  border-radius: var(--radius-window);
  transform-origin: 0 0;
}

/* Le vert vole au-dessus des fenêtres (maquettes : dessiné en dernier) : en mobile, la section ouverte
   déborde sous la zone du bas, qui reste visible. */
.site-preloader__square--flying.site-preloader__square--nav {
  z-index: 1;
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

/* Ligne de commande : largeur fixe (invite, commande et curseur, police à chasse fixe), alignée à gauche
   et centrée en bloc, pour que le texte ne se recentre pas à chaque lettre tapée. */
.site-preloader__line {
  display: inline-block;
  width: calc(29ch + 0.7em);
  max-width: 100%;
  text-align: left;
}

/* Commande tapée : révélée caractère par caractère (27 étapes, une par caractère), jamais en fondu. Par
   découpe (`clip-path`) et non par largeur : rien ne bouge dans la mise en page (décalage nul). */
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

/* Attente de 167 ms puis deux sauts complets de 667 ms : écrasement sur sa base (+133 ms), étirement au
   décollage (+225), sommet (+392), contact au sol encore étiré (+500), écrasement (+558), forme rendue
   (+667) ; transform seulement. Courbe par segment : la vitesse ne retombe à zéro qu'aux points de
   rebroussement (écrasement d'appel, sommet, forme rendue). */
@keyframes site-preloader-intro {
  0%,
  11.111%,
  55.556%,
  100% {
    transform: none;
  }

  20%,
  64.444% {
    transform: translateY(10%) scale(1.2, 0.8);
    animation-timing-function: cubic-bezier(0.333, 0, 0.667, 0.094);
  }

  26.111%,
  70.556% {
    transform: translateY(-27.5%) scale(0.8375, 1.2);
    animation-timing-function: cubic-bezier(0.333, 0.667, 0.667, 1);
  }

  37.222%,
  81.667% {
    transform: translateY(-120%) scale(1, 1);
    animation-timing-function: cubic-bezier(0.333, 0, 0.667, 0.333);
  }

  44.444%,
  88.889% {
    transform: translateY(-6%) scale(0.9, 1.12);
    animation-timing-function: cubic-bezier(0.13, 1, 0.5, 1);
  }

  48.333%,
  92.778% {
    transform: translateY(10%) scale(1.2, 0.8);
  }
}

@keyframes site-preloader-type {
  from {
    clip-path: inset(0 100% 0 0);
  }

  to {
    clip-path: inset(0);
  }
}

/* Le curseur suit la dernière lettre tapée, par `transform` (décalage de mise en page nul). */
@keyframes site-preloader-follow {
  from {
    transform: translateX(-27ch);
  }

  to {
    transform: none;
  }
}

/* Commande lancée (Entrée) : le curseur s'éteint. */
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
