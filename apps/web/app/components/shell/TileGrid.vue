<script setup lang="ts">
// Mosaïque du bureau (D93) : une section toujours ouverte, le Profil au chargement. Les cinq sections
// sont des `BaseTile` dans l'ordre `TILE_ORDER`, placées en absolu selon `computeLayout` (`useMosaic`).
// Composant partagé de la coquille, réservé au lead-architecte ; `AppShell` le rend dès 1024 px.
//
// - Zone : taille de la racine suivie par `ResizeObserver`. Les tuiles poussées sortent de la zone,
//   rognée par `overflow: hidden`. Seuls les contenus du Profil et de Recos sont mesurés sur un clone
//   hors écran sans identifiants ; XP, Projets et IA ouverts prennent toute la hauteur.
// - Mesures d'avance : les cinq états sont connus avant une ouverture, qui ne remesure donc rien et
//   s'anime. Nouvelle mesure quand un contenu change de hauteur à largeur égale, quand un réglage
//   d'affichage change sur `<html>` et une fois les polices chargées.
// - Colonne latérale (D68, D76) : les quatre autres tuiles sont des aperçus de même hauteur. Leur corps
//   est rogné sans barre ; le slot `<tuile>-preview`, lorsqu'il existe, remplace visuellement ce corps
//   par un aperçu limité, sans démonter le contenu complet. Texte agrandi ou espacé : l'aperçu qui
//   défile porte `scrollbar` et devient une région nommée atteignable au clavier (P136-1).
// - Animation : position et taille ensemble (`--dur-tile`, `--ease-tile`) ; une tuile sortie devient
//   invisible après l'animation, inerte et `aria-hidden` tout de suite. Pas de transition au premier
//   placement ni quand la zone ou les mesures changent (`instant`).
// - Avant le placement (page générée, D49, D93) : la CSS dessine le Profil ouvert et, dès 1244 px, les
//   quatre aperçus à droite, sans `style` en ligne. De 1024 à 1243 px, le Profil est seul centré et les
//   autres sont invisibles. Le montage pose les positions calculées sans déplacement. Sous 1024 px,
//   les cinq contenus complets restent dans le flux, sans décor de tuile et avec les aperçus masqués,
//   avant que la coquille ne choisisse les onglets.
// - Sans JavaScript au bureau (`scripting: none`, avec repli sans `data-js` pour Safari avant 17,
//   D91) : les cinq tuiles sont visibles côte à côte, leur contenu complet défile dans chacune et les
//   aperçus limités sont masqués.
// - Ordre du focus : Tab et Maj+Tab suivent l'ordre visuel aux frontières de tuile
//   (`useTileFocusOrder`) ; l'ordre du DOM et de lecture reste `TILE_ORDER`.
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
  type CSSProperties,
} from 'vue';
import { useI18n } from '#imports';

import { sectionFile } from '../../composables/shell/sections.js';
import { useMosaic } from '../../composables/shell/useMosaic.js';
import { useTileFocusOrder } from '../../composables/shell/useTileFocusOrder.js';
import { TILE_ORDER } from '../../domain/layout.js';
import type { TileId } from '../../domain/layout-types.js';
import BaseTile from '../base/Tile.vue';

const props = defineProps<{
  /** Section ouverte (D93). */
  expanded: TileId;
}>();

const emit = defineEmits<{ select: [id: TileId] }>();

const slots = defineSlots<{
  profile(props: Record<string, never>): unknown;
  experience(props: Record<string, never>): unknown;
  projects(props: Record<string, never>): unknown;
  recommendations(props: Record<string, never>): unknown;
  ai(props: Record<string, never>): unknown;
  /** Aperçus limités de la colonne latérale (D76), facultatifs. */
  'profile-preview'?(props: Record<string, never>): unknown;
  'experience-preview'?(props: Record<string, never>): unknown;
  'projects-preview'?(props: Record<string, never>): unknown;
  'recommendations-preview'?(props: Record<string, never>): unknown;
  'ai-preview'?(props: Record<string, never>): unknown;
}>();

/** Contenus dont la hauteur naturelle compte dans la mise en page (D93). */
const MEASURED: readonly TileId[] = ['profile', 'recommendations'];
/** Réglages de `<html>` qui changent la composition du texte. */
const TEXT_ATTRIBUTES = ['data-text-size', 'data-font', 'data-spacing'];

const { t, locale } = useI18n();

const root = ref<HTMLElement | null>(null);
const contents: Partial<Record<TileId, HTMLElement>> = {};

/** Hauteur du contenu de `tile` composé à `width` px, mesurée sur un clone hors écran. */
function measure(tile: TileId, width: number): number {
  return offscreen(tile, width, (clone) => clone.getBoundingClientRect().height);
}

/** Lit `read` sur un clone du contenu de `tile` composé à `width` px, hors écran et sans identifiant. */
function offscreen(tile: TileId, width: number, read: (clone: HTMLElement) => number): number {
  const clone = contents[tile]!.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  for (const element of clone.querySelectorAll('[id]')) element.removeAttribute('id');
  Object.assign(clone.style, {
    position: 'absolute',
    top: '0',
    left: '-99999px',
    visibility: 'hidden',
    width: `${width}px`,
    maxWidth: 'none',
    height: 'auto',
    margin: '0',
    transform: 'none',
    transition: 'none',
  });
  root.value!.append(clone);
  const height = read(clone);
  clone.remove();
  return height;
}

const { layout, instant, setZone, remeasure } = useMosaic(
  computed(() => props.expanded),
  measure,
);
useTileFocusOrder(root, layout);

function setContent(id: TileId, element: unknown): void {
  if (element instanceof HTMLElement) contents[id] = element;
}

/**
 * Position calculée d'une tuile, en attribut `style` ; aucun attribut avant le premier placement (la page
 * générée n'a pas de `style=""`, que la CSP stricte refuserait comme style en ligne).
 */
function placement(id: TileId): { style?: CSSProperties } {
  const tile = layout.value?.tiles[id];
  if (tile === undefined) return {};
  const { x, y, width, height } = tile.rect;
  return { style: { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` } };
}

/** XP ne défile pas (sa liste défile seule) ; les aperçus latéraux sont rognés. */
function scrollable(id: TileId): boolean {
  return id !== 'experience' && !isSide(id);
}

function isSide(id: TileId): boolean {
  return layout.value?.tiles[id].placement === 'side';
}

/**
 * Tuile qui montre son aperçu limité. Avant le premier placement, la CSS choisit cette forme dès
 * 1244 px ; après, seule la colonne latérale calculée par `computeLayout` la garde.
 */
function hasPreview(id: TileId): boolean {
  if (slots[`${id}-preview`] === undefined) return false;
  return layout.value === null ? id !== props.expanded : isSide(id);
}

/** Tuiles dont l'aperçu défile (P136-1), mesuré sur l'aperçu rendu. */
const scrolling = reactive<Partial<Record<TileId, boolean>>>({});
/** Aperçus déjà suivis par l'observateur de tailles. */
const watched = new WeakSet<Element>();

/** Attributs d'accessibilité et barre d'un aperçu qui défile réellement (P136-1, D93). */
function previewAccess(id: TileId): Record<string, string | number> {
  return scrolling[id] === true
    ? { tabindex: 0, role: 'region', 'aria-label': t(`shell.headings.${id}`) }
    : {};
}

/** Relève quels aperçus défilent et suit les nouveaux par l'observateur de tailles. */
function updateScrolling(): void {
  if (root.value === null || observer === null) return;
  for (const id of TILE_ORDER) {
    const preview = root.value.querySelector<HTMLElement>(`[data-tile="${id}"] [data-preview]`);
    if (preview !== null && !watched.has(preview)) {
      watched.add(preview);
      observer.observe(preview);
    }
    scrolling[id] =
      preview !== null &&
      getComputedStyle(preview).overflowY === 'auto' &&
      preview.scrollHeight > preview.clientHeight;
  }
}

function isOut(id: TileId): boolean {
  return layout.value?.tiles[id].visible === false;
}

let observer: ResizeObserver | null = null;
let attributes: MutationObserver | null = null;
let alive = true;
/** Dernière taille observée de chaque contenu, pour ne remesurer qu'un changement de hauteur. */
let seen = new WeakMap<Element, { width: number; height: number }>();

// Nouvelle section ouverte ou nouvelle zone : les aperçus changent après le rendu, sans nouvelle mesure.
watch(layout, () => updateScrolling(), { flush: 'post' });

onMounted(() => {
  const element = root.value!;
  const zone = (): void => setZone({ width: element.clientWidth, height: element.clientHeight });

  zone();
  observer = new ResizeObserver((entries) => {
    let changed = false;
    for (const entry of entries) {
      if (entry.target === element) {
        zone();
        continue;
      }
      // Un aperçu n'est pas un contenu mesuré : sa hauteur animée ne relance aucune mesure.
      if (!MEASURED.some((id) => contents[id] === entry.target)) continue;
      const { width, height } = entry.contentRect;
      // Contenu masqué par un aperçu limité : aucune forme nouvelle à mesurer.
      if (width === 0 && height === 0) continue;
      const last = seen.get(entry.target);
      seen.set(entry.target, { width, height });
      if (last?.width === width && last.height !== height) changed = true;
    }
    if (changed) remeasure();
    updateScrolling();
  });
  observer.observe(element);
  for (const id of MEASURED) observer.observe(contents[id]!);
  attributes = new MutationObserver(() => {
    remeasure();
    updateScrolling();
  });
  attributes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: TEXT_ATTRIBUTES,
  });
  updateScrolling();
  void document.fonts.ready.then(() => {
    if (!alive) return;
    remeasure();
    updateScrolling();
  });
});

onBeforeUnmount(() => {
  alive = false;
  observer!.disconnect();
  attributes!.disconnect();
});
</script>

<template>
  <div
    ref="root"
    class="tile-grid"
    :class="{
      'tile-grid--instant': instant,
      'tile-grid--placed': layout !== null,
    }"
  >
    <BaseTile
      v-for="id in TILE_ORDER"
      :key="id"
      class="tile-grid__tile"
      :class="{
        'tile-grid__tile--expanded': expanded === id,
        'tile-grid__tile--out': isOut(id),
        'tile-grid__tile--side': isSide(id),
        'tile-grid__tile--preview': hasPreview(id),
      }"
      v-bind="placement(id)"
      :data-tile="id"
      :title="sectionFile(id, locale)"
      :label="t(`shell.headings.${id}`)"
      :expanded="expanded === id"
      :expand-label="t('common.expand', { name: t(`shell.headings.${id}`) })"
      :pushed-out="isOut(id)"
      :scrollable="scrollable(id)"
      @expand="emit('select', id)"
    >
      <div
        :ref="(element) => setContent(id, element)"
        class="tile-grid__content"
        :class="`tile-grid__content--${id}`"
      >
        <slot :name="id" />
        <div v-if="id !== 'experience'" class="tile-grid__fade" aria-hidden="true"></div>
      </div>
      <div
        v-if="hasPreview(id)"
        class="tile-grid__preview"
        :class="{ scrollbar: scrolling[id] === true }"
        data-preview
        v-bind="previewAccess(id)"
      >
        <slot :name="`${id}-preview`" />
      </div>
    </BaseTile>
  </div>
</template>

<style scoped>
/* Toute la place du parent (positionné), sans dépendre d'une hauteur en pourcentage. */
.tile-grid {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.tile-grid .tile-grid__tile {
  position: absolute;
  box-sizing: border-box;
  z-index: 1;
  visibility: visible;
  transition:
    left var(--dur-tile) var(--ease-tile),
    top var(--dur-tile) var(--ease-tile),
    width var(--dur-tile) var(--ease-tile),
    height var(--dur-tile) var(--ease-tile),
    visibility 0s linear 0s;
}

/* Section ouverte : au-dessus des autres, bordure et ombre normales (L106-07). */
.tile-grid .tile-grid__tile--expanded {
  z-index: 2;
}

/* Sortie de la zone : invisible une fois l'animation finie (D93). */
.tile-grid .tile-grid__tile--out {
  visibility: hidden;
  transition-delay: 0s, 0s, 0s, 0s, var(--dur-tile);
}

/* IA : barre de titre et ombre dans la couleur de sa section. */
@media (min-width: 1024px) {
  .tile-grid .tile-grid__tile[data-tile='ai'] {
    box-shadow: var(--ia-sh);
  }
}

/* Profil, XP, Projets et Recos : tokens `--file-*` de control-tokens.css. */
.tile-grid .tile-grid__tile[data-tile='profile'] :deep(.tile__bar),
.tile-grid .tile-grid__tile[data-tile='experience'] :deep(.tile__bar),
.tile-grid .tile-grid__tile[data-tile='projects'] :deep(.tile__bar),
.tile-grid .tile-grid__tile[data-tile='recommendations'] :deep(.tile__bar) {
  border-bottom-color: var(--file-line);
  background-color: var(--file-bar);
}

.tile-grid .tile-grid__tile[data-tile='profile'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='experience'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='projects'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='recommendations'] :deep(.tile__prompt) {
  color: var(--file-prompt);
}

.tile-grid .tile-grid__tile[data-tile='profile'] :deep(.tile__title),
.tile-grid .tile-grid__tile[data-tile='experience'] :deep(.tile__title),
.tile-grid .tile-grid__tile[data-tile='projects'] :deep(.tile__title),
.tile-grid .tile-grid__tile[data-tile='recommendations'] :deep(.tile__title) {
  color: var(--file-title);
}

.tile-grid .tile-grid__tile[data-tile='ai'] :deep(.tile__bar) {
  border-bottom-color: var(--ia-line);
  background-color: var(--ia-bar);
}

.tile-grid .tile-grid__tile[data-tile='ai'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='ai'] :deep(.tile__title) {
  color: var(--ia);
}

/* XP dans la colonne latérale : sans sa zone de filtre (SPEC v7 § 13.6). */
.tile-grid .tile-grid__tile--side :deep(.experience-section__filter) {
  display: none;
}

/* Aperçus rognés (D68) : ni défilement ni barre ; le fondu du bas marque la coupe. */
.tile-grid .tile-grid__tile--side :deep(.tile__body),
.tile-grid .tile-grid__tile--side :deep(.experience-section__list) {
  overflow: hidden;
  scrollbar-width: none;
}

/* Aperçu limité (D76) : centré, marges de 12 × 20 px, rogné par défaut. */
.tile-grid__preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 100%;
  padding: 12px 20px;
  overflow: hidden;
  text-align: center;
}

.tile-grid__preview:not(.scrollbar) {
  scrollbar-width: none;
}

:root[data-text-size='115'] .tile-grid__preview,
:root[data-text-size='130'] .tile-grid__preview,
:root[data-spacing='augmente'] .tile-grid__preview {
  justify-content: flex-start;
  overflow-y: auto;
}

/* Le contenu complet cède la place à l'aperçu seulement quand la colonne latérale tient. */
@media (min-width: 1244px) {
  .tile-grid .tile-grid__tile--preview .tile-grid__content {
    display: none;
  }
}

@media (max-width: 1243px) {
  .tile-grid__preview {
    display: none;
  }
}

/* Avant le premier placement (D49, D93), bureau : Profil ouvert, seule ou avec quatre aperçus.
   Zone de 1440 px au plus, centrée, marges et gouttières de 12 px. Les px reproduisent `computeLayout`,
   quelle que soit la taille du texte ; `round()` est précédé du repli pour les navigateurs qui l'ignorent. */
@media (min-width: 1024px) {
  .tile-grid:not(.tile-grid--placed) {
    display: grid;
    box-sizing: border-box;
    gap: 12px;
    padding: 12px;
    grid-template-columns: min(868px, 100%);
    grid-template-rows: 1fr;
    justify-content: center;
    padding-inline: max(12px, (100% - 1440px) / 2 + 12px);
    padding-inline: calc(max(0px, round((100% - 1440px) / 2, 1px)) + 12px)
      calc(max(0px, 100% - 1440px - round((100% - 1440px) / 2, 1px)) + 12px);
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__tile {
    position: relative;
    min-width: 0;
    min-height: 0;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='profile'] {
    grid-area: 1 / 1 / 2 / 2;
    align-self: start;
    max-height: 100%;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='profile'] :deep(.tile__body) {
    flex: 0 1 auto;
  }
}

@media (min-width: 1024px) and (max-width: 1243px) {
  /* Marges complémentaires arrondies : le centre CSS ne doit pas introduire un demi-pixel au montage. */
  .tile-grid:not(.tile-grid--placed) {
    padding-inline: calc(12px + (100% - 892px) / 2) calc(100% - 880px - (100% - 892px) / 2);
    padding-inline: calc(12px + round((100% - 892px) / 2, 1px))
      calc(100% - 880px - round((100% - 892px) / 2, 1px));
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='experience'],
  .tile-grid:not(.tile-grid--placed) [data-tile='projects'],
  .tile-grid:not(.tile-grid--placed) [data-tile='ai'],
  .tile-grid:not(.tile-grid--placed) [data-tile='recommendations'] {
    display: none;
  }
}

/* Dès 1244 px : Profil à gauche sur les quatre rangées, quatre aperçus égaux à droite (D68, D93). */
@media (min-width: 1244px) {
  .tile-grid:not(.tile-grid--placed) {
    grid-template-columns: 868px 1fr;
    grid-template-rows: 1fr 1fr 1fr 1fr;
    justify-content: start;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='profile'] {
    grid-area: 1 / 1 / 5 / 2;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='experience'] {
    grid-area: 1 / 2 / 2 / 3;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='projects'] {
    grid-area: 2 / 2 / 3 / 3;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='ai'] {
    grid-area: 3 / 2 / 4 / 3;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='recommendations'] {
    grid-area: 4 / 2 / 5 / 3;
  }
}

/* Sans JavaScript au bureau : cinq contenus complets visibles, chacun dans sa tuile qui défile. */
@media (min-width: 1024px) and (scripting: none) {
  .tile-grid:not(.tile-grid--placed) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1fr);
    justify-content: stretch;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='profile'],
  .tile-grid:not(.tile-grid--placed) [data-tile='experience'],
  .tile-grid:not(.tile-grid--placed) [data-tile='projects'],
  .tile-grid:not(.tile-grid--placed) [data-tile='ai'],
  .tile-grid:not(.tile-grid--placed) [data-tile='recommendations'] {
    display: flex;
    grid-area: auto;
    max-height: none;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__preview {
    display: none;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__content {
    display: block;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__content--experience {
    display: flex;
    height: 100%;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__tile :deep(.tile__body) {
    flex: 1;
    overflow-y: auto;
  }
}

/* Repli de `scripting: none` pour Safari avant 17 (cible iOS 15, D91) : le script de thème D5 pose
   `data-js` avant toute lecture du système ou du stockage ; son absence identifie le sans-JavaScript,
   y compris si matchMedia ou localStorage lève ensuite. */
@media (min-width: 1024px) {
  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1fr);
    justify-content: stretch;
  }

  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) [data-tile='profile'],
  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) [data-tile='experience'],
  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) [data-tile='projects'],
  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) [data-tile='ai'],
  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) [data-tile='recommendations'] {
    display: flex;
    grid-area: auto;
    max-height: none;
  }

  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) .tile-grid__preview {
    display: none;
  }

  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) .tile-grid__content {
    display: block;
  }

  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) .tile-grid__content--experience {
    display: flex;
    height: 100%;
  }

  :root:not([data-js]) .tile-grid:not(.tile-grid--placed) .tile-grid__tile :deep(.tile__body) {
    flex: 1;
    overflow-y: auto;
  }
}

/* Avant le montage, sous 1024 px (D49) : les cinq sections dans le flux, sans décor de tuile.
   Sans JavaScript, la navigation du bas ne fonctionne pas et tout le contenu doit rester lisible. */
@media (max-width: 1023px) {
  .tile-grid {
    position: static;
    overflow: visible;
  }

  .tile-grid .tile-grid__tile {
    position: static;
    display: block;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
  }

  .tile-grid .tile-grid__tile:not([data-tile='profile']) {
    margin-top: var(--tile-padding);
  }

  .tile-grid__tile :deep(.tile__bar),
  .tile-grid__fade {
    display: none;
  }

  .tile-grid__tile :deep(.tile__body) {
    overflow: visible;
  }

  .tile-grid .tile-grid__content {
    max-width: none;
    padding: 0;
  }
}

/* Premier placement, nouvelle zone, nouvelles mesures : pas d'animation. */
.tile-grid--instant .tile-grid__tile {
  transition: none;
}

.tile-grid__content {
  box-sizing: border-box;
  max-width: var(--content-max);
  margin-inline: auto;
  padding: 1.25rem var(--tile-padding) 0;
}

.tile-grid__content--profile {
  padding: 1.5rem var(--tile-padding) 0.75rem;
}

/* XP : toute la hauteur de la tuile, la section gère ses marges et sa liste qui défile. */
.tile-grid__content--experience {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-width: none;
  padding: 0;
}

/* Fondu du bas des tuiles qui défilent. */
.tile-grid__fade {
  position: sticky;
  bottom: 0;
  height: 1.5rem;
  margin-top: 0.375rem;
  background: linear-gradient(to bottom, transparent, var(--card));
  pointer-events: none;
}
</style>
