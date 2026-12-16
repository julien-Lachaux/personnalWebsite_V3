<script setup lang="ts">
// Préloader « carrés » (D83, lot 139, maquettes `design/handoff-v8/preloader/`) : surcouche posée par
// app.vue sur chaque page, affichée seulement si le script de tête (`domain/preloader-script.ts`) a posé
// `PRELOADER_CLASS` sur `<html>` avant le premier affichage ; sans JavaScript ou avec moins d'animations,
// elle reste cachée. Dès le premier affichage, la CSS fait tomber le carré vert au centre ; au montage, le
// composant relève dans le DOM la navigation et les fenêtres, calcule le plan (`planPreloader`) et anime
// les carrés par l'API Web Animations, `transform` et `opacity` seulement (FLIP) : division en rang, saut,
// relève par des carrés de vol nés invisibles sur leurs cibles (aucun élément affiché ne change de place :
// décalage de mise en page nul), vol, puis fondu de la surcouche, qu'il ferme en retirant le marqueur. Les jalons sont
// comptés depuis le début du chargement (`startTime` 0 de `document.timeline`) : un montage tardif
// rattrape l'animation, au-delà du vol il ferme sans animer. La fermeture de secours (au plus tard 1,8 s),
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
  PRELOADER_TIMELINE,
  rowRect,
  splitFrames,
  vanishFrames,
  type Frame,
  type PlannedSquare,
  type PreloaderWindow,
  type Rect,
} from '../../domain/preloader.js';

/** Texte du bas (carte Trello, D83) : le même en français et en anglais. */
const COMMAND = `$ npm run ${SITE_HANDLE} --cv`;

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

/** Lance une animation sur l'horloge du document, comptée depuis le début du chargement. */
function play(
  element: HTMLElement,
  frames: Frame[],
  from: number,
  to: number,
  easing = 'ease-in-out',
): Animation {
  const animation = element.animate(frames, {
    delay: from,
    duration: to - from,
    easing,
    fill: 'forwards',
  });
  animation.startTime = 0;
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
  const rest = squaresOf('row');
  const { drop, split, fly, fade } = PRELOADER_TIMELINE;
  for (const square of plan.squares) {
    const row = square.tone === 'nav' ? element : rest.shift()!;
    play(row, splitFrames(square, plan.scale), drop, split);
    if (square.target === null) {
      play(
        row,
        vanishFrames(square, plan.scale),
        split,
        split + (fly - split) * 0.6,
        PRELOADER_EASING,
      );
      continue;
    }
    // Relève : le carré du rang s'efface quand son carré de vol paraît à sa place, puis vole.
    play(row, [{ opacity: 0 }, { opacity: 0 }], split, fly);
    const frames = flyFrames(rowRect(center, square, plan.scale), square.target);
    play(
      flyers.shift()!,
      frames.map((frame) => ({ ...frame, opacity: 1 })),
      split,
      fly,
      PRELOADER_EASING,
    );
  }
  // Texte du bas effacé d'un coup à la division, jamais en fondu : une opacité partielle le rendrait
  // illisible (contraste sous 4,5:1, relevé par axe pendant le chargement).
  play(caption.value!, [{ opacity: 0 }, { opacity: 0 }], split, fly);
  play(overlay.value!, [{ opacity: 1 }, { opacity: 0 }], fly, fade).finished.then(
    close,
    () => undefined,
  );
}

onMounted(() => {
  const root = document.documentElement;
  if (!root.classList.contains(PRELOADER_CLASS)) return;
  if (Number(document.timeline.currentTime) >= PRELOADER_TIMELINE.fly) {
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
      class="site-preloader__square site-preloader__square--nav site-preloader__square--drop"
    ></span>
    <span
      v-for="(square, index) in flights"
      :key="index"
      class="site-preloader__square site-preloader__square--flying"
      :class="`site-preloader__square--${square.tone}`"
    ></span>
    <p ref="caption" class="site-preloader__caption" lang="en">
      {{ COMMAND }}<span class="site-preloader__cursor"></span>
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
}

/* Vert : même dessin que la pastille « senior » dans chaque thème, ombre comprise. */
.site-preloader__square--nav {
  border-color: var(--neon);
  background: var(--sen-bg);
  box-shadow: var(--sen-sh);
}

/* Carré vert du départ : visible dès le premier affichage, il tombe au centre. */
.site-preloader__square--drop {
  opacity: 1;
  animation: site-preloader-drop var(--dur-preloader-drop) ease-in both;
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

.site-preloader__cursor {
  display: inline-block;
  width: 0.6em;
  height: 1.1em;
  margin-left: 0.1em;
  background: currentcolor;
  vertical-align: text-bottom;
  animation: site-preloader-blink var(--dur-cursor-blink) steps(1) infinite;
}

/* Chute, écrasement puis étirement du carré vert (transform seulement). */
@keyframes site-preloader-drop {
  0% {
    transform: translateY(-50vh);
  }

  55% {
    transform: translateY(0) scale(1, 1);
  }

  70% {
    transform: translateY(10%) scale(1.2, 0.8);
  }

  85% {
    transform: translateY(-10%) scale(0.84, 1.2);
  }

  100% {
    transform: none;
  }
}

@keyframes site-preloader-blink {
  50% {
    opacity: 0;
  }
}
</style>
