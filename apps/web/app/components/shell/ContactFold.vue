<script setup lang="ts">
// Surcouche du repli de la page en fiche `contact.sh` (D87) : blocs pleins, cubes et commande, animés
// par l'API Web Animations d'après le plan et les images clés de `domain/contact-fold.ts`
// (`transform` et `opacity` seulement ; positions posées par le CSSOM, la CSP refusant l'attribut
// `style`). Montée le temps d'un passage, décorative (`aria-hidden`) ; un clic la passe. La fermeture
// joue les mêmes images à l'envers.
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

import {
  captionFrames,
  CONTACT_TIMELINE,
  dialogFrames,
  overlayFrames,
  planFold,
  rowFrames,
  sourceFrames,
  targetFrames,
  toneFrames,
  veilFrames,
  type FoldBlock,
  type FoldPlan,
  type FoldRole,
  type FoldTarget,
} from '../../domain/contact-fold.js';
import { type Frame, type Rect } from '../../domain/preloader.js';

const props = defineProps<{
  /** Contenu de la fiche, rendu : ses blocs `data-contact-block` sont les cibles. */
  card: HTMLElement;
  /** Vrai à la fermeture : la même animation, à l'envers. */
  reverse: boolean;
}>();

const emit = defineEmits<{ done: []; skip: [] }>();

/** Commande affichée sous les cubes, identique dans les deux langues. */
const COMMAND = '$ ./contact.sh --julien▌';

/** Blocs visibles de la page : barres et tuiles au bureau, parties de l'écran en onglets. */
const PAGE_BLOCKS =
  '.top-bar, [data-tile], .mobile-header, [data-mode="tabs"] .app-shell__main, .scroll-hint, ' +
  '.action-bar__contact, .action-bar__cv, .bottom-nav, .annex-layout__header, .annex-page__window';

const root = ref<HTMLElement | null>(null);
const probe = ref<HTMLElement | null>(null);
const plan = shallowRef<FoldPlan | null>(null);
let animations: Animation[] = [];

const rectOf = (element: Element): Rect => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};

function toneOf(element: Element): FoldBlock['tone'] {
  if (element.matches('.top-bar, .bottom-nav, .annex-layout__header')) return 'nav';
  return element.matches('.action-bar__contact, [data-tile="ai"]') ? 'ai' : 'window';
}

function pageBlocks(): FoldBlock[] {
  return [...document.querySelectorAll(PAGE_BLOCKS)]
    .filter((element) => element.closest('[inert]') === null)
    .map((element) => ({ tone: toneOf(element), rect: rectOf(element) }));
}

function cardTargets(): FoldTarget[] {
  const window = props.card.closest('.window')!;
  const blocks = [...props.card.querySelectorAll<HTMLElement>('[data-contact-block]')];
  return [
    { role: 'bar', rect: rectOf(window.querySelector('.window__bar')!) },
    { role: 'window', rect: rectOf(window) },
    ...blocks.map((element) => ({
      role: element.dataset['contactBlock'] as FoldRole,
      rect: rectOf(element),
    })),
  ];
}

const place = (element: HTMLElement, { x, y, width, height }: Rect): void => {
  Object.assign(element.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${width}px`,
    height: `${height}px`,
  });
};

function animate(element: Element, frames: Frame[]): Animation {
  const animation = element.animate(frames, {
    duration: CONTACT_TIMELINE.end,
    fill: 'both',
  });
  if (props.reverse) animation.reverse();
  animations.push(animation);
  return animation;
}

onMounted(async () => {
  const size = probe.value!.getBoundingClientRect();
  plan.value = planFold({
    viewport: { width: window.innerWidth, height: window.innerHeight },
    size: size.width,
    gap: size.height,
    blocks: pageBlocks(),
    targets: cardTargets(),
  });
  if (plan.value === null) {
    emit('done');
    return;
  }
  await nextTick();
  const all = (name: string): HTMLElement[] => [
    ...root.value!.querySelectorAll<HTMLElement>(`[data-fold="${name}"]`),
  ];
  const sources = all('from');
  const rows = all('row');
  const targets = all('to');
  const caption = all('caption')[0]!;
  plan.value.cubes.forEach((cube, index) => {
    place(sources[index]!, cube.source);
    place(rows[index]!, cube.cell);
    place(targets[index]!, cube.target);
    animate(sources[index]!, sourceFrames(cube));
    animate(rows[index]!, rowFrames(cube));
    animate(targets[index]!, targetFrames(cube));
    animate(targets[index]!.firstElementChild!, toneFrames());
  });
  caption.style.top = `${plan.value.captionTop}px`;
  animate(caption, captionFrames());
  animate(all('veil')[0]!, veilFrames());
  animate(props.card.closest('.window-layer')!, dialogFrames());
  animate(root.value!, overlayFrames()).onfinish = () => emit('done');
});

onBeforeUnmount(() => {
  animations.forEach((animation) => animation.cancel());
  animations = [];
});
</script>

<template>
  <Teleport to="body">
    <div ref="root" class="contact-fold" aria-hidden="true" @click="emit('skip')">
      <div ref="probe" class="contact-fold__probe"></div>
      <template v-if="plan">
        <div class="contact-fold__veil" data-fold="veil"></div>
        <div
          v-for="(cube, index) in plan.cubes"
          :key="`from-${index}`"
          class="contact-fold__cube"
          :class="`contact-fold__cube--${cube.tone}`"
          data-fold="from"
        ></div>
        <div
          v-for="(cube, index) in plan.cubes"
          :key="`row-${index}`"
          class="contact-fold__cube"
          :class="`contact-fold__cube--${cube.tone}`"
          data-fold="row"
        ></div>
        <div
          v-for="(cube, index) in plan.cubes"
          :key="`to-${index}`"
          class="contact-fold__cube"
          :class="`contact-fold__block--${cube.role}`"
          data-fold="to"
          :data-role="cube.role"
        >
          <div class="contact-fold__tone" :class="`contact-fold__cube--${cube.tone}`"></div>
        </div>
        <p class="contact-fold__caption" lang="en" data-fold="caption">{{ COMMAND }}</p>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.contact-fold {
  position: fixed;
  inset: 0;
  z-index: 60;
  overflow: hidden;
}

/* Côté et écart des cubes, relevés par le script : 80 px et 30 px à 1920, 52 et 8 px sur mobile. */
.contact-fold__probe {
  position: absolute;
  width: clamp(3.25rem, 4.2vw, 5rem);
  height: clamp(0.5rem, 1.5625vw, 1.875rem);
  visibility: hidden;
}

.contact-fold__veil {
  position: absolute;
  inset: 0;
  background-color: var(--bg);
  opacity: 0;
}

.contact-fold__cube {
  position: absolute;
  box-sizing: border-box;
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-window);
  opacity: 0;
  transform-origin: 0 0;
}

.contact-fold__cube--nav {
  border-color: var(--contact-line);
  background-color: var(--contact-bar);
}

.contact-fold__cube--window {
  border-color: var(--file-line);
  background-color: var(--file-bar);
}

.contact-fold__cube--ai {
  border-color: var(--ia-line);
  background-color: var(--ia-bar);
}

/* Aspect final, sous la couleur de départ qui s'efface pendant le vol. */
.contact-fold__block--bar {
  border-color: var(--contact-line);
  border-radius: var(--radius-window) var(--radius-window) 0 0;
  background-color: var(--contact-bar);
}

.contact-fold__block--window {
  border-color: var(--line-control);
  background-color: var(--card);
  box-shadow: var(--shadow);
}

.contact-fold__block--linkedin,
.contact-fold__block--email,
.contact-fold__block--phone {
  border-color: var(--contact-control);
  background-color: var(--card);
  box-shadow: var(--shadow);
}

.contact-fold__block--phone {
  border-color: var(--contact-control-ia);
  box-shadow: var(--ia-sh);
}

.contact-fold__tone {
  position: absolute;
  inset: calc(-1 * var(--border-width));
  border: var(--border-width) solid;
  border-radius: inherit;
}

/* La fenêtre passe sous les autres blocs de la fiche. */
.contact-fold__block--window {
  z-index: 0;
}

.contact-fold__block--bar,
.contact-fold__block--linkedin,
.contact-fold__block--email,
.contact-fold__block--phone {
  z-index: 1;
}

.contact-fold__caption {
  position: absolute;
  inset-inline: 0;
  z-index: 1;
  margin: 0;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  text-align: center;
  opacity: 0;
}
</style>
