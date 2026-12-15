<script setup lang="ts">
// Mosaïque des tuiles du bureau (lot F6, COMPOSANTS « TileGrid », SPEC v7 § 3.3 à § 4.4) : les cinq
// sections dans des `BaseTile` (`profil.cv`, `statut.md`, `experience.log`, `ia.md`,
// `recommandations.md`), placées en absolu dans la zone sous la barre du haut selon `computeLayout`
// (`useMosaic`). Composant partagé de la coquille, réservé au lead-architecte ; `AppShell` le rend à partir de 1024 px.
//
// - Zone : la taille de la racine, posée sur tout son parent positionné (le `<main>` de la coquille :
//   toute la largeur, la hauteur restante sous la barre du haut quelle que soit la hauteur réelle de
//   celle-ci), suivie par `ResizeObserver`. Les tuiles poussées sortent de la zone entière (rognée par
//   `overflow: hidden`).
// - Hauteurs naturelles : mesurées sur un clone hors écran du contenu de la tuile (identifiants retirés),
//   posé dans la racine pour hériter des mêmes styles. Nouvelle mesure quand un contenu change de hauteur
//   à largeur égale (`ResizeObserver` ; un changement de largeur vient de la mise en page elle-même et
//   s'anime, il ne relance rien), quand un réglage d'affichage change sur `<html>` (taille du texte,
//   police, espacement) et une fois les polices chargées (`document.fonts.ready`).
// - Profil (D41) : taille de texte normale, jamais réduit ; il défile comme IA et Recos quand son contenu
//   dépasse la tuile.
// - XP : la tuile ne défile pas, la liste de la section défile seule (hauteur définie par la tuile).
// - Tuile agrandie (D68, décision de Julien du 14 déc. 2026) : les quatre autres tuiles sont des aperçus
//   de même hauteur dans la colonne latérale, dans l'ordre des sections. Chaque aperçu est rogné, sans
//   défilement ni barre ni arrêt de tabulation sur le corps ; son contenu reste lu et atteignable, son
//   bouton l'agrandit. XP y masque sa zone de filtre (SPEC v7 § 13.6) ; le Statut y est centré ; l'IA y
//   garde étiquette, schéma (D63) et bouton, sans accroche ni phrase.
// - Aperçus limités (D76, SPEC v8 § V8-5) : une tuile de la colonne latérale dont la coquille fournit le
//   slot `<tuile>-preview` y montre ce bloc (`data-preview`, centré, marges de 12 × 20 px, sans
//   défilement) à la place de son corps rogné. Le contenu de la tuile reste monté, masqué en CSS : son
//   état est gardé et le clone mesuré (posé dans la racine, hors de la tuile) garde la forme de la
//   mosaïque. Texte agrandi ou espacé (WCAG 1.4.4, 1.4.10, 1.4.12) : l'aperçu s'aligne en haut et
//   défile au lieu d'être coupé ; un aperçu qui défile est alors une région atteignable au clavier
//   (`tabindex`, `role="region"`, nom de la tuile : P136-1, WCAG 2.1.1), mesurée par `updateScrolling`.
//   Sans ce slot (Statut), la tuile reste un aperçu rogné (D68).
// - Statut agrandi (L110-01) : à la hauteur de son contenu rendu, en CSS (`height: auto`), plafonnée à
//   la hauteur disponible ; au-delà seulement, son corps défile. Aucune mesure ne la fixe : polices
//   chargées après coup ou contenu qui change ne font plus apparaître de barre de défilement à tort. La
//   hauteur calculée reste en attribut `style` (départ et arrivée de l'animation, `interpolate-size`).
// - Statut et IA : barre de titre et ombre dans la couleur de leur section (SPEC v7 § 4.2 et § 4.3).
// - Animation : position et taille ensemble (`--dur-tile`, `--ease-tile`) ; une tuile sortie devient
//   `visibility: hidden` après `--dur-tile`, `inert` et `aria-hidden` tout de suite (`pushedOut`). Pas de
//   transition au premier placement ni quand la zone ou les mesures changent (`instant`).
// - Contenus qui changent avec l'agrandissement (`HomePage` : page IA à la place de la tuile IA, L107-01 ;
//   Statut complet à la place du court, RC106-1) : ce changement n'est pas une nouvelle mesure. À chaque
//   changement de tuile agrandie, les hauteurs observées des contenus repartent de zéro (le
//   `ResizeObserver` suivant ne compare rien) et ce qui manque est mesuré dans la même image (`sync`),
//   sans couper l'animation. Une de ces tuiles n'est mesurée que dans la forme rendue : sa hauteur
//   agrandie quand elle est agrandie, sa hauteur courte sinon.
// - Bouton de chaque tuile : demande `toggle` ; la tuile agrandie est celle de la coquille (`expanded`).
// - Slot de chaque tuile : reçoit `expanded` (tuile agrandie) et `side` (colonne latérale) ; le clone
//   mesuré reprend le contenu rendu dans cet état.
// - Avant le premier placement (page générée, D49) : la coquille rend déjà la mosaïque ; sa CSS (grille
//   des groupes de colonnes, piles flexibles dans les groupes, requêtes média) pose les tuiles aux places
//   de la vue d'ensemble que `computeLayout` leur donnera (mêmes constantes en px : `GAP`,
//   `PAGE_MAX_WIDTH`, `PROFILE_WIDTH`, `RIGHT_COLUMN_WIDTH`, `PORTABLE_EXPERIENCE_SHARE`,
//   `STATUS_MIN_HEIGHT`, `RECOMMENDATIONS_MIN_HEIGHT`, `AI_EXTRA_HEIGHT`, seuils ; accord vérifié par
//   `TileGrid-premount.spec.ts`, qui évalue ces règles et les compare à `computeLayout`, et dans le
//   navigateur par `test/hydration-shift.e2e.ts`). Les groupes (`tile-grid__group`) n'ont de boîte
//   qu'avant le placement ; ensuite (`display: contents`), les tuiles se placent dans la racine.
//   Le montage passe aux positions absolues calculées (`--placed`) sans déplacer de tuile. Sans
//   JavaScript, chaque tuile défile seule. Sous 1024 px (avant que la coquille ne choisisse les onglets),
//   seul le contenu du Profil est montré, sans décor de tuile, comme l'onglet Profil.
// - Pied de la tuile IA (L105-05, WCAG 1.4.4) : la bande réservée sous le corps suit la hauteur réelle du
//   bouton « Explorer » (deux lignes aux grandes tailles de texte), observée par le même `ResizeObserver`
//   (boîte de bordure, sans les transformations du survol) et passée à la CSS par `--ai-footer` sur la
//   racine, après le montage seulement (page générée sans `style`, 46 px par défaut). Positionné sur la
//   tuile, le bouton ne peut pas dimensionner le corps qui défile en CSS seule. Le bouton est cherché de
//   nouveau quand la tuile agrandie change (AiTile remplacé par la page IA, puis remonté). À 3 colonnes,
//   la hauteur de la tuile compte la même bande (L113-01) : le bouton est mesuré sur le clone hors écran
//   du contenu (`measureAiButton`), comme les hauteurs de contenu, donc connu dès le premier placement.
// - Ordre du focus, une tuile agrandie (RA-2, WCAG 2.4.3) : Tab et Maj+Tab suivent l'ordre visuel des
//   tuiles (tuile agrandie, puis colonne latérale de haut en bas) aux frontières de tuile
//   (`useTileFocusOrder`) ; l'ordre du document, donc des groupes et de la lecture (D53), ne change pas.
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

import { SECTION_FILES, type SectionSlotProps } from '../../composables/shell/sections.js';
import { useMosaic } from '../../composables/shell/useMosaic.js';
import { useTileFocusOrder } from '../../composables/shell/useTileFocusOrder.js';
import { contentSized } from '../../domain/layout.js';
import type { TileId } from '../../domain/layout-types.js';
import BaseTile from '../base/Tile.vue';

const props = defineProps<{
  /** Tuile agrandie ; `null` : mosaïque. */
  expanded: TileId | null;
}>();

const emit = defineEmits<{ toggle: [id: TileId] }>();

/** État de la tuile passé à son contenu : agrandie, ou dans la colonne latérale. */
type TileSlotProps = Pick<SectionSlotProps, 'expanded' | 'side'>;

const slots = defineSlots<{
  profile(props: TileSlotProps): unknown;
  status(props: TileSlotProps): unknown;
  experience(props: TileSlotProps): unknown;
  recommendations(props: TileSlotProps): unknown;
  ai(props: TileSlotProps): unknown;
  /** Aperçus limités de la colonne latérale (D76), facultatifs. */
  'profile-preview'?(props: Record<string, never>): unknown;
  'status-preview'?(props: Record<string, never>): unknown;
  'experience-preview'?(props: Record<string, never>): unknown;
  'recommendations-preview'?(props: Record<string, never>): unknown;
  'ai-preview'?(props: Record<string, never>): unknown;
}>();

/** Tuiles dont la hauteur de contenu compte dans la mise en page (XP prend toujours sa place). */
const MEASURED: readonly TileId[] = ['profile', 'status', 'recommendations', 'ai'];
/**
 * Colonnes de la vue d'ensemble, dans l'ordre des sections (`TILE_ORDER`, ordre de tabulation) : Profil
 * et Statut à gauche, XP au milieu, IA et Recos à droite.
 */
const GROUPS: readonly { name: string; tiles: readonly TileId[] }[] = [
  { name: 'left', tiles: ['profile', 'status'] },
  { name: 'middle', tiles: ['experience'] },
  { name: 'right', tiles: ['ai', 'recommendations'] },
];
/** Les cinq tuiles, dans l'ordre des colonnes. */
const TILE_IDS = GROUPS.flatMap((group) => group.tiles);
/** Réglages de `<html>` qui changent la composition du texte. */
const TEXT_ATTRIBUTES = ['data-text-size', 'data-font', 'data-spacing'];

const { t } = useI18n();

const root = ref<HTMLElement | null>(null);
const contents: Partial<Record<TileId, HTMLElement>> = {};
/** Tuiles dont le contenu change quand elles sont agrandies (slots de `HomePage`). */
const VARIANT: readonly TileId[] = ['status', 'ai'];
/** Bouton « Explorer » de la tuile IA (classe de AiTile, comme la CSS du pied) et sa hauteur. */
const AI_BUTTON = '.ai-tile__button';
let aiButton: Element | null = null;
const aiFooter = ref<number | null>(null);
/**
 * Hauteur du bouton du pied pour la CSS, liée par `v-bind` comme `placement()` : sans clé `style` avant la
 * première mesure. Un `:style` explicite, même `undefined`, est rendu `style=""` par le SSR de Vue, que la
 * CSP stricte refuse comme style en ligne (L105-06).
 */
const rootStyle = computed<{ style?: CSSProperties }>(() =>
  aiFooter.value === null ? {} : { style: { '--ai-footer': `${aiFooter.value}px` } },
);

/**
 * Hauteur du contenu de `tile` composé à `width` px, mesurée sur un clone hors écran ; rien quand le
 * contenu rendu n'est pas dans la forme demandée (`expanded` : celle de la tuile agrandie).
 */
function measure(tile: TileId, width: number, expanded: boolean): number | undefined {
  if (VARIANT.includes(tile) && expanded !== (props.expanded === tile)) return undefined;
  return offscreen(tile, width, (clone) => clone.getBoundingClientRect().height);
}

/**
 * Hauteur (boîte de bordure) du bouton « Explorer » de la tuile IA, contenu composé à `width` px, sur le
 * même clone hors écran (L113-01) : la mise en page la connaît avant le premier placement et pour toute
 * la colonne de droite, sans suivre le bouton rendu (qui change de largeur pendant l'animation). Rien
 * quand la tuile IA ne rend pas de bouton (page IA, contenu de repli).
 */
function measureAiButton(width: number): number | undefined {
  if (contents.ai!.querySelector(AI_BUTTON) === null) return undefined;
  return offscreen(
    'ai',
    width,
    (clone) => clone.querySelector(AI_BUTTON)!.getBoundingClientRect().height,
  );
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

const { layout, instant, setZone, remeasure, sync } = useMosaic(
  computed(() => props.expanded),
  measure,
  VARIANT,
  measureAiButton,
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

/**
 * XP ne défile jamais (sa liste défile seule) ; Profil, Statut, IA et Recos défilent, sauf en aperçu
 * dans la colonne latérale (D68) : corps rogné, ni défilement ni arrêt de tabulation.
 */
function scrollable(id: TileId): boolean {
  return id !== 'experience' && !isSide(id);
}

function isSide(id: TileId): boolean {
  return layout.value?.tiles[id].placement === 'side';
}

/** Tuile de la colonne latérale qui montre son aperçu limité (D76) : slot `<tuile>-preview` fourni. */
function hasPreview(id: TileId): boolean {
  return isSide(id) && slots[`${id}-preview`] !== undefined;
}

/** Tuiles dont l'aperçu défile (P136-1) : mesuré sur l'aperçu rendu, à chaque changement qui peut le toucher. */
const scrolling = reactive<Partial<Record<TileId, boolean>>>({});
/** Aperçus déjà suivis par l'observateur de tailles. */
const watched = new WeakSet<Element>();

/**
 * Attributs d'accessibilité de l'aperçu de `id` (P136-1, WCAG 2.1.1) : un aperçu qui défile est une région
 * atteignable au clavier, nommée d'après le titre de la tuile ; sinon (rogné sans barre, ou qui tient dans
 * la tuile), ni arrêt de tabulation, ni rôle, ni nom. Il ne contient jamais de contrôle : la région est son
 * seul arrêt.
 */
function previewAccess(id: TileId): Record<string, string | number> {
  return scrolling[id] === true
    ? { tabindex: 0, role: 'region', 'aria-label': t(`shell.headings.${id}`) }
    : {};
}

/**
 * Relève quels aperçus défilent : réglage de défilement posé par la CSS (texte agrandi ou espacé) et
 * contenu plus haut que la boîte. Un aperçu nouvellement rendu est suivi par l'observateur de tailles.
 */
function updateScrolling(): void {
  for (const id of TILE_IDS) {
    const preview = root.value!.querySelector<HTMLElement>(`[data-tile="${id}"] [data-preview]`);
    if (preview !== null && !watched.has(preview)) {
      watched.add(preview);
      observer!.observe(preview);
    }
    scrolling[id] =
      preview !== null &&
      getComputedStyle(preview).overflowY === 'auto' &&
      preview.scrollHeight > preview.clientHeight;
  }
}

/**
 * Hauteur de la tuile prise sur son contenu, en CSS (Statut agrandi, L110-01), tant qu'elle est la tuile
 * agrandie demandée (`expanded`) et placée comme telle (`contentSized`).
 */
function isFit(id: TileId): boolean {
  const current = layout.value;
  return props.expanded === id && current !== null && contentSized(current, id);
}

function isOut(id: TileId): boolean {
  return layout.value?.tiles[id].visible === false;
}

let observer: ResizeObserver | null = null;
let attributes: MutationObserver | null = null;
let alive = true;
/** Dernière taille observée de chaque contenu, pour ne remesurer qu'un changement de hauteur. */
let seen = new WeakMap<Element, { width: number; height: number }>();

/** Observe le bouton du pied actuellement rendu dans la tuile IA (aucun : page IA, contenu de repli). */
function followAiButton(): void {
  const button = contents.ai!.querySelector(AI_BUTTON);
  if (button === aiButton) return;
  if (aiButton !== null) observer!.unobserve(aiButton);
  aiButton = button;
  if (button === null) aiFooter.value = null;
  else observer!.observe(button, { box: 'border-box' });
}

// Avant le rendu d'un changement de tuile agrandie : une tuile à hauteur de contenu (Statut agrandi,
// L110-01) quitte `height: auto`. Sans rien faire, la transition partirait de `auto` résolu sur le contenu
// du nouveau rendu (forme courte) : la tuile se recroquevillerait d'un coup avant de partir. Sa hauteur
// affichée est donc figée en px et la classe retirée, style recalculé sans transition (une transition
// `auto` → px pas encore avancée serait reprise comme point de départ), avant que Vue ne pose la nouvelle
// place : l'animation part de la hauteur réellement affichée.
watch(
  () => props.expanded,
  () => {
    const tile = root.value!.querySelector<HTMLElement>('.tile-grid__tile--fit');
    if (tile === null) return;
    tile.style.transition = 'none';
    tile.style.height = `${tile.getBoundingClientRect().height}px`;
    tile.classList.remove('tile-grid__tile--fit');
    void tile.offsetHeight;
    tile.style.removeProperty('transition');
  },
  { flush: 'pre' },
);

// Après le rendu, avant l'image suivante : la tuile agrandie change le contenu de la tuile IA (montée,
// l'observateur existe). Nouveau contenu, nouvelles tailles de référence ; mesures manquantes sans couper
// l'animation.
watch(
  () => props.expanded,
  () => {
    seen = new WeakMap();
    followAiButton();
    updateScrolling();
    sync();
  },
  { flush: 'post' },
);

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
      if (entry.target === aiButton) {
        // Hauteur nulle : bouton masqué avec le contenu de la tuile IA en aperçu limité (D76) ; la
        // dernière hauteur reste, celle que le bouton retrouve au retour en mosaïque.
        const footer = entry.borderBoxSize[0]!.blockSize;
        if (footer > 0) aiFooter.value = footer;
        continue;
      }
      const { width, height } = entry.contentRect;
      const last = seen.get(entry.target);
      seen.set(entry.target, { width, height });
      if (last?.width === width && last.height !== height) changed = true;
    }
    if (changed) remeasure();
    // Un aperçu qui change de taille (tuile animée, fenêtre) défile ou cesse de défiler.
    updateScrolling();
  });
  observer.observe(element);
  for (const id of MEASURED) observer.observe(contents[id]!);
  followAiButton();
  attributes = new MutationObserver(() => {
    remeasure();
    updateScrolling();
  });
  attributes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: TEXT_ATTRIBUTES,
  });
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
    v-bind="rootStyle"
    :class="{
      'tile-grid--instant': instant,
      'tile-grid--placed': layout !== null,
      'tile-grid--overview': expanded === null,
    }"
  >
    <div
      v-for="group in GROUPS"
      :key="group.name"
      class="tile-grid__group"
      :class="`tile-grid__group--${group.name}`"
    >
      <BaseTile
        v-for="id in group.tiles"
        :key="id"
        class="tile-grid__tile"
        :class="{
          'tile-grid__tile--expanded': expanded === id,
          'tile-grid__tile--out': isOut(id),
          'tile-grid__tile--side': isSide(id),
          'tile-grid__tile--fit': isFit(id),
          'tile-grid__tile--preview': hasPreview(id),
        }"
        v-bind="placement(id)"
        :data-tile="id"
        :title="SECTION_FILES[id]"
        :label="t(`shell.headings.${id}`)"
        :expanded="expanded === id"
        :expand-label="t('common.expand', { name: t(`shell.headings.${id}`) })"
        :collapse-label="t('common.collapse', { name: t(`shell.headings.${id}`) })"
        :pushed-out="isOut(id)"
        :scrollable="scrollable(id)"
        @toggle="emit('toggle', id)"
      >
        <div
          :ref="(element) => setContent(id, element)"
          class="tile-grid__content"
          :class="`tile-grid__content--${id}`"
        >
          <slot :name="id" :expanded="expanded === id" :side="isSide(id)" />
          <div v-if="id !== 'experience'" class="tile-grid__fade" aria-hidden="true"></div>
        </div>
        <div
          v-if="hasPreview(id)"
          class="tile-grid__preview"
          data-preview
          v-bind="previewAccess(id)"
        >
          <slot :name="`${id}-preview`" />
        </div>
      </BaseTile>
    </div>
  </div>
</template>

<style scoped>
/* Toute la place du parent (positionné), sans dépendre d'une hauteur en pourcentage. */
.tile-grid {
  position: absolute;
  inset: 0;
  overflow: hidden;
  /* Hauteur animée jusqu'à `auto` et retour (Statut agrandi, L110-01). */
  interpolate-size: allow-keywords;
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

/* Tuile agrandie : au-dessus des autres, avec la bordure `--line` et l'ombre de toutes les tuiles, sans
   liseré d'accent (L106-07, carte 145, décision de Julien du 11 déc. 2026) ; le focus clavier reste
   visible par les contours `:focus-visible` du bouton et du corps (WCAG 2.4.7). */
.tile-grid .tile-grid__tile--expanded {
  z-index: 2;
}

/* Statut agrandi (L110-01, SPEC v7 § 4.4) : la hauteur de son contenu rendu, plafonnée à la zone moins
   ses deux marges de 12 px ; au-delà, le corps rétrécit et défile. `!important` l'emporte sur la hauteur
   calculée de l'attribut `style`, gardée pour le reste du placement. `interpolate-size` laisse la hauteur
   s'animer de la valeur calculée à `auto` (`--dur-tile`, réduit avec les autres durées) ; au repli, la
   hauteur affichée est d'abord figée en px (observateur `flush: 'pre'` du script). Un navigateur qui ne
   connaît pas `interpolate-size` anime la position et la largeur, la hauteur change d'un coup. */
.tile-grid .tile-grid__tile--fit {
  height: auto !important;
  max-height: calc(100% - 24px);
}

.tile-grid .tile-grid__tile--fit :deep(.tile__body) {
  flex: 0 1 auto;
}

/* Sortie de la zone : invisible une fois l'animation finie (SPEC § 4.2). */
.tile-grid .tile-grid__tile--out {
  visibility: hidden;
  transition-delay: 0s, 0s, 0s, 0s, var(--dur-tile);
}

/* Groupes de colonnes : aucune boîte une fois les tuiles placées, ni sous 1024 px (les tuiles se placent
   dans la racine ou suivent le flux). */
.tile-grid__group {
  display: contents;
}

/* Statut et IA : barre de titre et ombre dans la couleur de leur section (SPEC v7 § 4.2 et § 4.3) ; le
   texte de la barre est dans la couleur de la section sur le fond de barre de la section, jamais sur
   `--bar`. Les ombres ne valent qu'au bureau : sous 1024 px, la page générée montre les sections sans
   décor de tuile. */
@media (min-width: 1024px) {
  .tile-grid .tile-grid__tile[data-tile='status'] {
    box-shadow: var(--hl-sh);
  }

  .tile-grid .tile-grid__tile[data-tile='ai'] {
    box-shadow: var(--ia-sh);
  }
}

/* Profil, XP et Recos (L106-08, carte 144) : même mécanique, tokens `--file-*` de control-tokens.css,
   violets en thème sombre, barre lilas du handoff en clair. */
.tile-grid .tile-grid__tile[data-tile='profile'] :deep(.tile__bar),
.tile-grid .tile-grid__tile[data-tile='experience'] :deep(.tile__bar),
.tile-grid .tile-grid__tile[data-tile='recommendations'] :deep(.tile__bar) {
  border-bottom-color: var(--file-line);
  background-color: var(--file-bar);
}

.tile-grid .tile-grid__tile[data-tile='profile'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='experience'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='recommendations'] :deep(.tile__prompt) {
  color: var(--file-prompt);
}

.tile-grid .tile-grid__tile[data-tile='profile'] :deep(.tile__title),
.tile-grid .tile-grid__tile[data-tile='experience'] :deep(.tile__title),
.tile-grid .tile-grid__tile[data-tile='recommendations'] :deep(.tile__title) {
  color: var(--file-title);
}

.tile-grid .tile-grid__tile[data-tile='status'] :deep(.tile__bar) {
  border-bottom-color: var(--hl-line);
  background-color: var(--hl-bar);
}

.tile-grid .tile-grid__tile[data-tile='status'] :deep(.tile__prompt) {
  color: var(--hl);
}

.tile-grid .tile-grid__tile[data-tile='status'] :deep(.tile__title) {
  color: var(--hl-title);
}

.tile-grid .tile-grid__tile[data-tile='ai'] :deep(.tile__bar) {
  border-bottom-color: var(--ia-line);
  background-color: var(--ia-bar);
}

.tile-grid .tile-grid__tile[data-tile='ai'] :deep(.tile__prompt),
.tile-grid .tile-grid__tile[data-tile='ai'] :deep(.tile__title) {
  color: var(--ia);
}

/* Mosaïque, 2 et 3 colonnes (SPEC v7 § 4.3 et § 6.1, planches `C-portable-mosaique` et
   `C-desktop-mosaique`, L105-03) : le bouton « Explorer » de AiTile occupe le pied de la tuile IA, bande
   de 72 px réservée en marge basse, hors du corps qui défile : 10 px au-dessus, 46 px de bouton, 16 px
   dessous, sur toute la largeur de la tuile (20 px de marge). La bande suit la hauteur réelle du bouton
   (`--ai-footer`, L105-05) : sur deux lignes aux grandes tailles de texte, elle grandit d'autant et le
   bouton ne recouvre jamais le corps. À 3 colonnes, la même bande (bouton mesuré sur le clone et 26 px,
   72 px sur une ligne : `AI_EXTRA_HEIGHT`, L113-01) s'ajoute à la hauteur mesurée ; à 2 colonnes, la hauteur de la tuile est fixée
   (§ 3.3) et le corps défile au-dessus du pied. Positionné sur la tuile, le bouton ne compte pas dans la
   hauteur du contenu : la règle vaut aussi pour le clone mesuré (même classe de contenu, dans la grille,
   positionné), sinon la bande s'ajouterait à sa propre hauteur. Elle ne dépend d'aucun état : agrandir
   une autre tuile ne change pas la taille du contenu (pas de nouvelle mesure, l'animation reste). Bande
   réservée en vue d'ensemble (aucune tuile agrandie ; avant le montage aussi) et dans la colonne
   latérale (aperçu, D68). */
@media (min-width: 1024px) {
  .tile-grid .tile-grid__content--ai :deep(.ai-tile__button) {
    position: absolute;
    right: 20px;
    bottom: 16px;
    left: 20px;
    width: auto;
    margin-top: 0;
  }

  .tile-grid--overview .tile-grid__tile[data-tile='ai'],
  .tile-grid .tile-grid__tile--side[data-tile='ai']:not(.tile-grid__tile--preview) {
    padding-bottom: calc(var(--ai-footer, 46px) + 26px);
  }

  /* Aperçu de la colonne latérale (D68, maquette : pied hors du corps, rogné par le bas de la tuile) :
     le bouton reste 16 px au-dessus du bas de la tuile, mais jamais à moins de 10 px sous la barre de
     titre (44 px et son trait de 1,5 px). Sur un aperçu trop bas (1280 × 500 : environ 94 px de tuile),
     il sort par le bas de la tuile, qui le rogne, au lieu de passer sur la barre de titre. */
  .tile-grid .tile-grid__tile--side .tile-grid__content--ai :deep(.ai-tile__button) {
    top: max(calc(var(--tile-title-bar) + 11.5px), calc(100% - 16px - var(--ai-footer, 46px)));
    bottom: auto;
  }

  .tile-grid:not(.tile-grid--overview)
    .tile-grid__tile[data-tile='ai']:not(.tile-grid__tile--side)
    :deep(.ai-tile__button) {
    visibility: hidden;
  }
}

/* XP dans la colonne latérale (SPEC v7 § 13.6) : sans sa zone de filtre, qui y serait coupée ; la liste
   commence par le dernier poste. */
.tile-grid .tile-grid__tile--side :deep(.experience-section__filter) {
  display: none;
}

/* Colonne latérale (L111-01, D68, décisions de Julien du 11 et du 14 déc. 2026) : chaque tuile est un
   aperçu, rogné sans défilement ni barre (corps de la tuile, liste d'XP) ; son bouton l'agrandit comme
   ailleurs. Le fondu du bas marque la coupe. Rien ne change en mosaïque ni pour la tuile agrandie. */
.tile-grid .tile-grid__tile--side :deep(.tile__body),
.tile-grid .tile-grid__tile--side :deep(.experience-section__list) {
  overflow: hidden;
  scrollbar-width: none;
}

/* Aperçu limité (D76, SPEC v8 § V8-5, planches v8) : le contenu de la tuile, masqué, cède la place au
   bloc `data-preview`, centré verticalement et horizontalement, marges de 12 × 20 px, sans défilement ;
   ses composants posent leur contenu. Texte agrandi (115 et 130 %) ou espacé (WCAG 1.4.4, 1.4.10,
   1.4.12, comme les planches) : aligné en haut, il défile au lieu d'être coupé. */
.tile-grid .tile-grid__tile--preview .tile-grid__content {
  display: none;
}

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

:root[data-text-size='115'] .tile-grid__preview,
:root[data-text-size='130'] .tile-grid__preview,
:root[data-spacing='augmente'] .tile-grid__preview {
  justify-content: flex-start;
  overflow-y: auto;
  scrollbar-width: thin;
}

/* Statut dans la colonne latérale (D68, maquette « Pastilles animées ») : contenu centré verticalement
   dans son aperçu. `safe` : un contenu plus haut que l'aperçu garde son haut visible et se rogne en bas,
   sans jamais passer sous la barre de titre ; sans `safe`, la première déclaration s'applique. Le
   contenu garde toute la largeur et sa hauteur (pas de rétrécissement). */
.tile-grid .tile-grid__tile--side[data-tile='status'] :deep(.tile__body) {
  display: flex;
  flex-direction: column;
  justify-content: center;
  justify-content: safe center;
}

.tile-grid .tile-grid__tile--side[data-tile='status'] .tile-grid__content {
  flex-shrink: 0;
  width: 100%;
}

/* Avant le premier placement (D49), bureau : la vue d'ensemble de `computeLayout` sans mesure. Zone de
   1440 px au plus, centrée (décalage arrondi au pixel), marges et gouttières de 12 px (`GAP`) ; en px et
   non en rem : la mise en page calcule en px, quelle que soit la taille du texte. `round()` reproduit
   les arrondis de `computeLayout` ; la grille sans `round()` qui la précède est le repli d'un
   navigateur qui ne le connaît pas (écart d'un demi-pixel au plus). Les groupes de colonnes empilent
   leurs tuiles (gouttière de 12 px) : une tuile à hauteur de contenu (`flex: 0 0 auto`) est plafonnée
   par `max-height`, la tuile flexible prend la place restante. */
@media (min-width: 1024px) {
  .tile-grid:not(.tile-grid--placed) {
    display: grid;
    box-sizing: border-box;
    gap: 12px;
    padding: 12px;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__tile {
    position: relative;
    min-width: 0;
    min-height: 0;
  }

  /* Colonne gauche (SPEC v7 § 4.1 et § 4.2) : le Profil à la hauteur de son contenu, plafonnée pour
     laisser 170 px au Statut (`STATUS_MIN_HEIGHT` et une gouttière) ; le Statut 12 px dessous, à la
     hauteur du sien, plafonnée à la place restante. */
  .tile-grid:not(.tile-grid--placed) .tile-grid__group--left {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    min-height: 0;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='profile'] {
    flex: 0 0 auto;
    max-height: calc(100% - 182px);
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='status'] {
    flex: 0 1 auto;
  }

  /* Hauteur du contenu (le corps d'une tuile prend sinon la place restante, `flex: 1`) ; il rétrécit et
     défile quand la tuile atteint son plafond. Seul écart avec le placement monté : `computeLayout`
     arrondit la hauteur mesurée au pixel supérieur et compte 48 px de décor ; le bas d'une tuile à
     hauteur de contenu (et le haut du Statut, sous le Profil) bouge donc de moins de 3 px au montage
     (rien ne bouge dedans). */
  .tile-grid:not(.tile-grid--placed) [data-tile='profile'] :deep(.tile__body),
  .tile-grid:not(.tile-grid--placed) [data-tile='status'] :deep(.tile__body) {
    flex: 0 1 auto;
  }
}

/* 2 colonnes (1024 à 1199 px, SPEC v7 § 3.3) : Profil et Statut dans la colonne de 360 px ; XP en haut sur
   56 % de la hauteur (gouttière déduite), IA et Recos dessous, à parts égales. */
@media (min-width: 1024px) and (max-width: 1199px) {
  .tile-grid:not(.tile-grid--placed) {
    grid-template-rows: 56fr 44fr;
    grid-template-rows: round((100% - 12px) * 0.56, 1px) 1fr;
    grid-template-columns: 360px 1fr 1fr;
    grid-template-columns: 360px round((100% - 384px) / 2, 1px) 1fr;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__group--left {
    grid-area: 1 / 1 / 3 / 2;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='experience'] {
    grid-area: 1 / 2 / 2 / 4;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='ai'] {
    grid-area: 2 / 2 / 3 / 3;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='recommendations'] {
    grid-area: 2 / 3 / 3 / 4;
  }
}

/* 3 colonnes (≥ 1200 px, SPEC v7 § 4) : Profil et Statut dans la colonne de 420 px, XP au milieu,
   colonne de droite de 380 px : l'IA à la hauteur de son contenu plus 72 px (`AI_EXTRA_HEIGHT`, en marge
   basse), plafonnée pour laisser 240 px à Recos (`RECOMMENDATIONS_MIN_HEIGHT` et une gouttière), Recos
   dessous sur la place restante. */
@media (min-width: 1200px) {
  .tile-grid:not(.tile-grid--placed) {
    grid-template-rows: 1fr;
    grid-template-columns: 420px 1fr 380px;
    padding-inline: max(12px, (100% - 1440px) / 2 + 12px);
    padding-inline: calc(max(0px, round((100% - 1440px) / 2, 1px)) + 12px)
      calc(max(0px, 100% - 1440px - round((100% - 1440px) / 2, 1px)) + 12px);
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__group--left {
    grid-area: 1 / 1 / 2 / 2;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='experience'] {
    grid-area: 1 / 2 / 2 / 3;
  }

  .tile-grid:not(.tile-grid--placed) .tile-grid__group--right {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    min-height: 0;
    grid-area: 1 / 3 / 2 / 4;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='ai'] {
    flex: 0 0 auto;
    max-height: calc(100% - 252px);
    padding-bottom: 72px;
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='ai'] :deep(.tile__body) {
    flex: 0 1 auto;
    margin-bottom: -72px;
  }

  /* Bande du pied à la hauteur réelle du bouton (L113-R1) : avant le placement, le bouton est dans le flux
     au bas du corps, qui descend dans les 72 px de marge basse ; la tuile mesure donc contenu, bouton et
     26 px, comme au montage (bouton sur deux lignes compris), sans style en ligne. Marges : 10 px au-dessus
     du bouton (écart de la pile, `0.625rem`, déduit) ; dessous, 16 px jusqu'au bas de la tuile moins le
     bas de AiTile (`1rem`) et le fondu (`0.375rem` et `1.5rem`) qui le suivent ; à 20 px des bords de la
     tuile, comme positionné. Collé au bas du corps (`sticky`) quand la tuile est plafonnée, au-dessus du
     fondu. */
  .tile-grid:not(.tile-grid--placed) [data-tile='ai'] :deep(.ai-tile__button) {
    position: sticky;
    z-index: 1;
    bottom: 16px;
    width: auto;
    margin: calc(10px + 2.25rem) calc(20px - var(--tile-padding) - 1.25rem) calc(16px - 2.875rem);
  }

  .tile-grid:not(.tile-grid--placed) [data-tile='recommendations'] {
    flex: 1 1 0;
  }
}

/* Avant le montage, sous 1024 px (la coquille n'a pas encore choisi les onglets) : les cinq sections
   l'une sous l'autre (Profil en haut, à la place de l'onglet Profil), sans décor ni défilement propre,
   dans le flux de <main>. */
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

  /* Les quatre autres sections suivent le Profil dans le flux : sans JavaScript, la navigation du bas
     ne fonctionne pas et tout le contenu doit rester lisible. Le montage les retire. */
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

/* Fondu du bas des tuiles qui défilent : le texte ne se coupe pas net sur le bord ; en fin de défilement,
   il est sous le contenu et ne recouvre rien. */
.tile-grid__fade {
  position: sticky;
  bottom: 0;
  height: 1.5rem;
  margin-top: 0.375rem;
  background: linear-gradient(to bottom, transparent, var(--card));
  pointer-events: none;
}
</style>
