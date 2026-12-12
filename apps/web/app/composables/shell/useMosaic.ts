// État de la mosaïque du bureau (lot F6, SPEC § 3.3 à § 4.2) : relie `computeLayout` aux mesures du DOM, sans toucher au DOM lui-même. La mesure est injectée
// (`measure` : hauteur d'un contenu composé à une largeur, sur un clone hors écran dans `TileGrid`).
//
// - Aucun recalcul visible (SPEC § 4.2) : à chaque nouvelle zone ou nouvelle mesure, toutes les hauteurs
//   dont la mise en page peut avoir besoin sont mesurées d'avance, pour la mosaïque ET pour chacune des
//   quatre tuiles agrandies (`prefetch`). Un clic sur
//   « agrandir » trouve alors tout en cache : la géométrie finale est connue dès la première image de
//   l'animation et rien ne bouge après.
// - Le rendu ne mesure jamais : la mise en page lit le cache (`known`), qui ne change qu'avec `version`.
// - `instant` coupe les transitions pendant deux images quand la mise en page change pour une autre raison
//   qu'un agrandissement (premier placement, redimensionnement, polices chargées, texte agrandi) : seuls
//   l'agrandissement et la réduction s'animent.
// - Forme du contenu : une tuile agrandie peut rendre un autre contenu (page IA à la place de la tuile IA,
//   L107-01 ; Statut complet à la place du court, RC106-1). Pour les tuiles déclarées ainsi (`variants`),
//   la hauteur de la tuile agrandie elle-même (`expanded` de `ContentHeight`) est rangée à part, et
//   `measure` reçoit la forme demandée : un contenu qui n'est pas rendu dans cette forme n'est pas mesuré
//   (`undefined`) ni mis en cache. Il l'est au changement suivant de la tuile agrandie (`sync`), dans
//   l'image même de l'agrandissement ou de la réduction, donc sans couper les transitions.
// - Bouton du pied de la tuile IA (L113-01) : sa hauteur à la largeur de la colonne de droite est mesurée
//   comme un contenu (`measureAiButton`, sur le même clone hors écran), mise en cache et comptée dans la
//   signature : elle change avec les réglages du texte et les polices (`remeasure`), jamais avec
//   l'animation (la largeur de la colonne de droite ne bouge pas).
import { computed, ref, shallowRef, type ComputedRef, type Ref } from 'vue';

import { computeLayout, TILE_ORDER } from '../../domain/layout.js';
import type {
  AiButtonHeight,
  ContentHeight,
  MosaicLayout,
  TileId,
  Zone,
} from '../../domain/layout-types.js';

/**
 * Écart entre le décor réel d'une tuile (44 px de barre + trois traits de 1,5 px = 48,5 px, `Tile.vue`) et
 * `TILE_CHROME.height` (48) de la logique de mise en page : ajouté aux hauteurs mesurées et retiré de la
 * hauteur disponible du Profil, pour qu'un contenu « qui tient » ne laisse pas un demi-pixel à défiler.
 */
export const CHROME_EXTRA = 0.5;

/** Largeur maximale du contenu d'une tuile (SPEC § 4.2 : 820 px, `--content-max`). */
export const CONTENT_MAX_WIDTH = 820;

/** Hauteur (px) du contenu de `tile` composé à `width` px, sans mise à l'échelle. */
export type MeasureContent = (tile: TileId, width: number) => number;

/**
 * Mesure de la forme demandée (`expanded` : contenu de la tuile agrandie elle-même), qui peut ne rien
 * rendre (`undefined`) quand le contenu n'est pas rendu dans cette forme : rien n'est alors mis en cache.
 */
export type MeasureRenderedContent = (
  tile: TileId,
  width: number,
  expanded: boolean,
) => number | undefined;

/**
 * Hauteur (boîte de bordure) du bouton du pied de la tuile IA, contenu composé à `width` px ;
 * `undefined` quand aucun bouton n'est rendu : rien n'est alors mis en cache.
 */
export type MeasureAiButton = (width: number) => number | undefined;

export interface UseMosaic {
  /** Mise en page courante ; `null` tant que la zone n'est pas connue (ou sous 1024 px). */
  layout: ComputedRef<MosaicLayout | null>;
  /** Vrai pendant deux images après un changement qui ne doit pas s'animer. */
  instant: Readonly<Ref<boolean>>;
  /** Nouvelle zone (largeur de la fenêtre, hauteur sous la barre du haut). */
  setZone: (zone: Zone) => void;
  /** Le contenu a changé (polices, réglages, langue) : toutes les mesures sont refaites. */
  remeasure: () => void;
  /**
   * La tuile agrandie a changé et son nouveau contenu est rendu : mesure ce qui manque, sans couper les
   * transitions (la géométrie corrigée part dans la même image que l'animation).
   */
  sync: () => void;
}

/** Tuile agrandie de chaque état possible : la mosaïque, puis chacune des quatre. */
const STATES: readonly (TileId | null)[] = [null, ...TILE_ORDER];

export function useMosaic(
  expanded: Readonly<Ref<TileId | null>>,
  measure: MeasureRenderedContent,
  /** Tuiles dont le contenu change de forme quand elles sont agrandies. */
  variants: readonly TileId[] = [],
  /** Bouton du pied de la tuile IA (L113-01) ; sans mesure, une ligne. */
  measureAiButton: MeasureAiButton = () => undefined,
): UseMosaic {
  const zone = shallowRef<Zone | null>(null);
  const version = ref(0);
  const instant = ref(true);
  const heights = new Map<string, number>();
  /** Hauteur du bouton du pied de la tuile IA, par largeur intérieure. */
  const buttons = new Map<number, number>();
  let frame = 0;
  /** Valeurs mesurées au dernier calcul (`prefetch`) ; `null` : à recalculer (nouvelle zone). */
  let signature: string | null = null;

  /** Clé d'une hauteur : tuile, forme (agrandie, pour une tuile variable) et largeur intérieure. */
  const keyOf = (tile: TileId, innerWidth: number, expandedForm: boolean): string =>
    `${tile}${expandedForm && variants.includes(tile) ? ':expanded' : ''}@${innerWidth}`;
  const known: ContentHeight = (tile, innerWidth, expandedForm) =>
    heights.get(keyOf(tile, innerWidth, expandedForm));
  const knownButton: AiButtonHeight = (innerWidth) => buttons.get(innerWidth);
  const measuringButton: AiButtonHeight = (innerWidth) => {
    if (!buttons.has(innerWidth)) {
      const height = measureAiButton(innerWidth);
      if (height === undefined) return undefined;
      buttons.set(innerWidth, height);
    }
    return buttons.get(innerWidth);
  };
  const measuring: ContentHeight = (tile, innerWidth, expandedForm) => {
    const key = keyOf(tile, innerWidth, expandedForm);
    if (!heights.has(key)) {
      const height = measure(tile, Math.min(innerWidth, CONTENT_MAX_WIDTH), expandedForm);
      if (height === undefined) return undefined;
      heights.set(key, Math.ceil(height + CHROME_EXTRA));
    }
    return heights.get(key);
  };

  function mosaicFor(
    current: Zone,
    state: TileId | null,
    contentHeight: ContentHeight,
    aiButtonHeight: AiButtonHeight,
  ): MosaicLayout | null {
    const layout = computeLayout({
      zone: current,
      expanded: state,
      contentHeight,
      aiButtonHeight,
    });
    return layout.mode === 'mosaic' ? layout : null;
  }

  /**
   * Mesure d'avance tout ce que les cinq états peuvent demander pour la zone courante ; rend une
   * signature des valeurs obtenues (hauteurs), pour savoir si une nouvelle mesure change quelque
   * chose.
   */
  function prefetch(current: Zone): string {
    const values: (number | undefined)[] = [];
    const recording: ContentHeight = (tile, innerWidth, expandedForm) => {
      const height = measuring(tile, innerWidth, expandedForm);
      values.push(height);
      return height;
    };
    const recordingButton: AiButtonHeight = (innerWidth) => {
      const height = measuringButton(innerWidth);
      values.push(height);
      return height;
    };
    for (const state of STATES) {
      mosaicFor(current, state, recording, recordingButton);
    }
    return values.join(';');
  }

  /** Coupe les transitions jusqu'à ce que la nouvelle géométrie ait été peinte (deux images). */
  function settle(): void {
    instant.value = true;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        instant.value = false;
      });
    });
  }

  /**
   * Mesure pour la zone courante ; ne touche à rien si les valeurs n'ont pas changé. Une nouvelle
   * géométrie coupe les transitions (`settle`), sauf quand elle accompagne un agrandissement (`animate`).
   */
  function refresh(animate = false): void {
    const current = zone.value;
    if (current === null) return;
    const next = prefetch(current);
    if (next === signature) return;
    signature = next;
    version.value += 1;
    if (!animate) settle();
  }

  function setZone(next: Zone): void {
    const current = zone.value;
    if (current !== null && current.width === next.width && current.height === next.height) return;
    zone.value = next;
    signature = null;
    refresh();
  }

  function remeasure(): void {
    heights.clear();
    buttons.clear();
    refresh();
  }

  function sync(): void {
    refresh(true);
  }

  const layout = computed(() => {
    void version.value;
    const current = zone.value;
    return current === null ? null : mosaicFor(current, expanded.value, known, knownButton);
  });

  return { layout, instant, setZone, remeasure, sync };
}
